import type {ChannelPeqBandPatch, DspInput, DspOutput} from "../../dsp/protocol.ts";
import {useEffect, useMemo, useRef, useState} from "react";
import {getDefaultPeqDspShape} from "../Channel/parseUtils.ts";

interface OptimisticEdit {
  id: number;
  band: number;
  patch: ChannelPeqBandPatch;
  targetRevision: number | null;
}

export function useOptimisticPeq({
                                   channel,
                                   channelIdx,
                                   channelType,
                                   revision,
                                   setChannelPeqBand
                                 }: {
  channel: DspInput | DspOutput;
  channelIdx: number;
  channelType: "input" | "output";
  revision: number;
  setChannelPeqBand: (patch: ChannelPeqBandPatch, band: number) => Promise<number>;
}) {
  const [edits, setEdits] = useState<OptimisticEdit[]>([]);
  const nextId = useRef(0);

  const latestRevision = useRef(revision);
  latestRevision.current = revision;

  useEffect(() => {
    setEdits(current =>
      current.filter(edit =>
        edit.targetRevision === null || edit.targetRevision > revision));
  }, [revision]);

  const updateBand = async (patch: ChannelPeqBandPatch, band: number) => {
    const id = ++nextId.current;

    setEdits(current => [
      ...current,
      {id, band, patch, targetRevision: null}
    ]);

    try {
      const targetRevision = await setChannelPeqBand({...patch, channel: channelIdx, channel_type: channelType}, band);

      setEdits(current => current
        .map(edit => edit.id === id ? {...edit, targetRevision} : edit)
        .filter(edit => edit.id !== id || latestRevision.current < targetRevision));

      return targetRevision;
    } catch (err) {
      setEdits(current => current.filter(edit => edit.id !== id));
      throw err;
    }
  };

  const displayChannel = useMemo(() => {
    if (edits.length === 0) return channel;

    return {
      ...channel,
      peq: {
        ...channel.peq,
        bands: channel.peq.bands.map((serverBand, index) =>
          edits
            .filter(edit => edit.band === index)
            .reduce((band, edit) => {
              const {filter_type, ...patch} = edit.patch;

              const nextBand = {...band, ...patch, ...(filter_type !== undefined ? {type: filter_type} : {})};

              if (filter_type !== undefined && patch.q === undefined) {
                const defaultShape = getDefaultPeqDspShape(filter_type);

                if (defaultShape !== null) {
                  nextBand.q = defaultShape;
                }
              }

              return nextBand;
            }, serverBand))
      }
    };
  }, [channel, edits]);

  return {displayChannel, updateBand};
}