import type {
  ChannelPeqBandPatch,
  ChannelTarget, DspInput,
  DspMessage, DspOutput,
  DspRequest,
  DspResponse,
  DspState,
  HelloMessage, OkResponse,
  StateUpdateMessage
} from "./protocol.ts";
import {useCallback, useEffect, useRef, useState} from "react";
import {useWebSocket} from "../transport/useWebsocket.ts";
import {useDspStore} from "./dspStore.ts";

class DspProtocolError extends Error {
  public readonly field?: string;
  public readonly code: string;

  constructor(code: string, field?: string) {
    super(
      field
        ? `${code}: ${field}`
        : code
    );
    this.code = code;
    this.field = field;

    this.name = "DspProtocolError";
  }
}

interface PendingRequest {
  resolve: (response: DspResponse) => void;
  reject: (error: Error) => void;
  timeout: number;
}

interface AuthoritativeState {
  revision: number;
  value: DspState;
}

const REQUEST_TIMEOUT_MS = 3000;
const HEARTBEAT_TIMEOUT = 10000;

export const useDspClient = (url: string) => {
  const nextIdRef = useRef(1);
  const revisionRef = useRef<number | null>(null);
  const [authoritative, setAuthoritative] = useState<AuthoritativeState | null>(null);

  const lastHeartbeatRef = useRef<number | null>(null);
  const reconnectRef = useRef<() => void>(() => {});

  const pendingRef = useRef(
    new Map<number, PendingRequest>()
  );

  const [hello, setHello] = useState<HelloMessage | null>(null);

  const handleMessage = (raw: unknown) => {
    if (typeof raw !== "object" || raw === null || !("type" in raw)) {
      console.warn("Invalid DSP Message", raw);
      return;
    }

    const message = raw as DspMessage;

    if (message.type === "levels") {
      useDspStore.getState().setLevels({
        inputs: message.inputs,
        outputs: message.outputs
      });
      return;
    }

    if(message.type === "heartbeat") {
      lastHeartbeatRef.current = Date.now();
      return;
    }

    if (message.type === "hello") {
      lastHeartbeatRef.current = Date.now();

      setHello(message);

      revisionRef.current = message.revision;
      setAuthoritative({
        revision: message.revision,
        value: message.state
      });

      return;
    }

    if (message.type === "state_update") {
      handleStateUpdate(message);
      return;
    }

    if (!("id" in message)) {
      console.warn("DSP Response missing ID", message);
      return;
    }

    const pending = pendingRef.current.get(message.id);

    if (!pending) {
      console.warn(`Received response for unknown request ${message.id}`, message);
      return;
    }

    pendingRef.current.delete(message.id);
    window.clearTimeout(pending.timeout);

    if (message.type === "error") {
      pending.reject(new DspProtocolError(message.error.code, message.error.field));
      return;
    }

    pending.resolve(message);
  };

  const websocket = useWebSocket(url, {onMessage: handleMessage});

  type DistributiveOmit<T, K extends PropertyKey> =
    T extends unknown ? Omit<T, K> : never;

  type DspRequestWithoutId = DistributiveOmit<DspRequest, "id">;

  const request = useCallback(
    <TResponse extends DspResponse>(
      request: DspRequestWithoutId) => {
      const id = nextIdRef.current++;

      return new Promise<TResponse>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          pendingRef.current.delete(id);

          reject(new Error(`DSP request ${id} timed out`));
        }, REQUEST_TIMEOUT_MS);

        pendingRef.current.set(id, {
          resolve: resolve as (response: DspResponse) => void,
          reject,
          timeout
        });

        try {
          websocket.send({
            ...request,
            id
          });
        } catch (error) {
          window.clearTimeout(timeout);
          pendingRef.current.delete(id);

          reject(error instanceof Error ? error : new Error("Could not send DSP request"));
        }
      });
    }, [websocket.send]);

  const handleStateUpdate = (update: StateUpdateMessage) => {
    const currentRevision = revisionRef.current;

    if (currentRevision == null) {
      reconnect();
      return;
    }

    // already processed or obsolete
    if (update.revision <= currentRevision) {
      return;
    }

    // an update is missing (gap)
    if (update.revision !== currentRevision + 1) {
      console.warn(`DSP revision gap: has ${currentRevision}, got ${update.revision}`);

      reconnect();
      return;
    }

    revisionRef.current = update.revision;

    setAuthoritative(current => {
      if (current === null) return current;

      return {
        revision: update.revision,
        value: applyStateUpdate(current.value, update)
      };
    });
  };

  const rejectPendingRequests = (reason: Error) => {
    for (const pending of pendingRef.current.values()) {
      window.clearTimeout(pending.timeout);
      pending.reject(reason);
    }

    pendingRef.current.clear();
  };

  const reconnect = () => {
    revisionRef.current = null;
    setAuthoritative(null);

    setHello(null);
    setAuthoritative(null);

    rejectPendingRequests(new Error("DSP connection was reset"));
    websocket.reconnect();
  };

  useEffect(() => {
    reconnectRef.current = reconnect;
  }, [reconnect]);

  useEffect(() => {
    if(!websocket.connected) {
      lastHeartbeatRef.current = null;
      return;
    }

    lastHeartbeatRef.current = Date.now();

    const watchdog = window.setInterval(() => {
        const lastHeartbeat = lastHeartbeatRef.current;

        if(lastHeartbeat === null) {
          return;
        }

        if(Date.now() - lastHeartbeat > HEARTBEAT_TIMEOUT) {
          console.warn("DSP heartbeat timed out");
          lastHeartbeatRef.current = null;
          reconnectRef.current();
        }
    }, 1000);

    return () => {
      window.clearInterval(watchdog);
    }
  }, [websocket.connected]);

  function applyStateUpdate(state: DspState, update: StateUpdateMessage) {
    let next = state;

    for (const change of update.changes) {
      switch (change.type) {
        case "channel_gain":
          next = updateChannel(next, change, channel => ({
            ...channel,
            gain_db: change.gain_db
          }));
          break;
        case "channel_muted":
          next = updateChannel(next, change, channel => ({
            ...channel,
            muted: change.muted
          }));
          break;
        case "channel_peq_enabled":
          next = updateChannel(next, change, channel => ({
            ...channel,
            peq: {...channel.peq, enabled: change.enabled}
          }));
          break;
        case "channel_peq_band_changed":
          next = updateChannel(next, change, channel => ({
            ...channel,
            peq: {...channel.peq, bands: channel.peq.bands.map((b, i) => i === change.band ? change.value : b)}
          }));
          break;
        case "channel_peq_band_added":
          next = updateChannel(next, change, channel => ({
            ...channel,
            peq: {...channel.peq, bands: [...channel.peq.bands, change.value]}
          }));
          break;
        case "channel_peq_band_deleted":
          next = updateChannel(next, change, channel => ({
            ...channel,
            peq: {...channel.peq, bands: channel.peq.bands.filter((_, i) => i !== change.band)}
          }));
          break;
        case "preset_modified": {
          next = {
            ...next,
            preset_modified: change.value
          };

          break;
        }
        default: console.warn("Unhandled update: ", change);
      }
    }

    return next;
  }

  function updateInput(state: DspState, input: number, updater: (input: DspInput) => DspInput): DspState {
    const inputs = [...state.dsp.inputs];

    const current = inputs[input];

    if (!current) {
      console.warn(`Invalid input ${input}`);
      return state;
    }

    inputs[input] = updater(current);

    return {
      ...state,
      dsp: {
        ...state.dsp,
        inputs
      }
    };
  }

  function updateOutput(state: DspState, output: number, updater: (output: DspOutput) => DspOutput): DspState {
    const outputs = [...state.dsp.outputs];

    const current = outputs[output];

    if (!current) {
      console.warn(`Invalid output ${output}`);
      return state;
    }

    outputs[output] = updater(current);

    return {
      ...state,
      dsp: {
        ...state.dsp,
        outputs
      }
    };
  }

  function updateChannel(state: DspState, target: ChannelTarget, updater: (channel: DspInput | DspOutput) => DspInput | DspOutput): DspState {
    switch (target.channel_type) {
      case "input":
        return updateInput(
          state,
          target.channel,
          input => updater(input) as DspInput
        );

      case "output":
        return updateOutput(
          state,
          target.channel,
          output => updater(output) as DspOutput
        );
    }
  }

  const setChannelGain = useCallback(async (target: ChannelTarget, gainDb: number) => {
    const response = await request<OkResponse>({
      type: `set_channel_gain`,
      ...target,
      gain_db: gainDb
    });

    return response.revision;
  }, [request]);

  const setChannelMuted = useCallback(async (target: ChannelTarget, muted: boolean) => {
    const response = await request<OkResponse>({
      type: `set_channel_muted`,
      ...target,
      muted
    });

    return response.revision;
  }, [request]);

  const setChannelPeqEnabled = useCallback(async (target: ChannelTarget, enabled: boolean) => {
    const response = await request<OkResponse>({
      type: "set_channel_peq_enabled",
      ...target,
      enabled
    });

    return response.revision;
  }, [request]);

  const setChannelPeqBand = useCallback(async (patch: ChannelPeqBandPatch, band: number) => {
    const response = await request<OkResponse>({
      type: "set_channel_peq_band",
      band,
      ...patch
    });

    return response.revision;
  }, [request]);

  return {
    connected: websocket.connected,

    hello,
    state: authoritative?.value ?? null,
    revision: authoritative?.revision ?? null,

    setChannelGain,
    setChannelMuted,
    setChannelPeqEnabled,
    setChannelPeqBand
  };
};
