import type {ChannelLevels} from "./protocol.ts";
import {create} from "zustand/react";

interface DspStore {
  levels: ChannelLevels;

  setLevels: (levels: ChannelLevels) => void;
}

export const useDspStore = create<DspStore>()((set) => ({
  levels: {
    inputs: [],
    outputs: []
  },

  setLevels: (levels) => set({levels})
}));