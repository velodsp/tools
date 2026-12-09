export type ChannelType = "input" | "output";

export type FilterType =
  | "peak"
  | "low_shelf"
  | "high_shelf";

export interface ChannelTarget {
  channel_type: ChannelType;
  channel: number;
}

export interface PeqBand {
  enabled: boolean;
  frequency_hz: number;
  gain_db: number;
  q: number;
  type: FilterType;
}

export interface Peq {
  enabled: boolean;
  bands: PeqBand[];
}

export interface DspInput {
  gain_db: number;
  muted: boolean;
  peq: Peq;
}

export interface DspOutput {
  gain_db: number;
  muted: boolean;
  peq: Peq;
}

export interface DspState {
  active_preset: number;
  preset_modified: boolean;

  dsp: {
    inputs: DspInput[];
    outputs: DspOutput[];
  };
}

export interface HelloMessage {
  type: "hello";
  protocol_version: number;
  firmware_version: string;
  revision: number;
  state: DspState;
}

export interface OkResponse {
  id: number;
  type: "ok";
  revision: number;
}

export interface ErrorResponse {
  id: number;
  type: "error";
  error: {
    code: string;
    field?: string;
    message?: string;
  };
}

export interface ChannelLevels {
  inputs: number[];
  outputs: number[];
}

export interface ChannelLevelsMessage extends ChannelLevels {
  type: "levels";
}

export interface ChannelGainChange extends ChannelTarget {
  type: "channel_gain";
  gain_db: number;
}

export interface SetChannelGainRequest extends ChannelTarget {
  type: "set_channel_gain";
  id: number;
  gain_db: number;
}

export interface ChannelMutedChange extends ChannelTarget {
  type: "channel_muted";
  muted: boolean;
}

export interface SetChannelMutedRequest extends ChannelTarget {
  type: "set_channel_muted";
  id: number;
  muted: boolean;
}

export interface ChannelPeqEnabledChange extends ChannelTarget {
  type: "channel_peq_enabled";
  enabled: boolean;
}

export interface SetChannelPeqEnabledRequest extends ChannelTarget {
  type: "set_channel_peq_enabled";
  id: number;
  enabled: boolean;
}

export interface ChannelPeqBandChanged extends ChannelTarget {
  type: "channel_peq_band_changed";
  band: number;
  value: {
    enabled: boolean;
    frequency_hz: number;
    q: number;
    gain_db: number;
    type: FilterType;
  };
}

export interface ChannelPeqBandPatch extends ChannelTarget {
  enabled?: boolean;
  frequency_hz?: number;
  q?: number;
  gain_db?: number;
  filter_type?: FilterType;
}

export interface SetChannelPeqBand extends ChannelPeqBandPatch {
  type: "set_channel_peq_band";
  band: number;
}

export interface ChannelPeqBandAdded extends ChannelTarget {
  type: "channel_peq_band_added";
  band: number;
  value: {
    enabled: boolean;
    frequency_hz: number;
    q: number;
    gain_db: number;
    type: FilterType;
  };
}

export interface ChannelPeqBandDeleted extends ChannelTarget {
  type: "channel_peq_band_deleted";
  band: number;
}

export interface PresetModifiedChange {
  type: "preset_modified";
  value: boolean;
}

export type DspStateChange =
  | ChannelGainChange
  | ChannelMutedChange
  | PresetModifiedChange
  | ChannelPeqEnabledChange
  | ChannelPeqBandChanged
  | ChannelPeqBandAdded
  | ChannelPeqBandDeleted;

export interface StateUpdateMessage {
  type: "state_update";
  revision: number;
  changes: DspStateChange[];
}

export interface HeartbeatMessage {
  type: "heartbeat";
}

export type DspRequest =
  | SetChannelGainRequest
  | SetChannelMutedRequest
  | SetChannelPeqEnabledRequest
  | SetChannelPeqBand;

export type DspResponse =
  | OkResponse
  | ErrorResponse;

export type DspMessage =
  | HelloMessage
  | DspResponse
  | StateUpdateMessage
  | HeartbeatMessage
  | ChannelLevelsMessage;

export const inputTarget = (channel: number): ChannelTarget => ({
  channel_type: "input",
  channel
});

export const outputTarget = (channel: number): ChannelTarget => ({
  channel_type: "output",
  channel
});
