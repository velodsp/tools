import {useParams} from "react-router";
import type {ChannelPeqBandPatch, DspInput, DspOutput, DspState} from "../../dsp/protocol.ts";
import type {FC} from "react";
import ChannelViewContent from "./ChannelViewContent.tsx";

interface ChannelViewProps {
  state: DspState | null;
  revision: number | null;
  setChannelPeqBand: (patch: ChannelPeqBandPatch, band: number) => Promise<number>;
}

const ChannelView: FC<ChannelViewProps> = ({state, revision, setChannelPeqBand}) => {
  const {type: chType, number} = useParams();
  const chNumber = parseInt(number ?? "");

  if (state === null || revision === null || isNaN(chNumber) || (chType !== "input" && chType !== "output")) return null;

  const channels: DspInput[] | DspOutput[] = chType === "input" ? state.dsp.inputs : state.dsp.outputs;
  const channelIdx = chNumber - 1;
  const channel = channels[channelIdx];

  if (channel === undefined) {
    return null;
  }

  return (
    <ChannelViewContent
      key={`${chType}-${chNumber}`}
      channel={channel}
      channelIdx={channelIdx}
      chType={chType}
      chNumber={chNumber}
      revision={revision}
      setChannelPeqBand={setChannelPeqBand}
    />
  );
};

export default ChannelView;