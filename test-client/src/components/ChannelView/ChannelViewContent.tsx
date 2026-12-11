import s from "./ChannelView.module.css";
import classNames from "classnames";
import PeqBandColumn from "./PeqBandColumn.tsx";
import EqOverview from "../EqGraphSvg/EqOverview.tsx";
import {useOptimisticPeq} from "./useOptimisticPeq.ts";
import type {ChannelPeqBandPatch, DspInput, DspOutput} from "../../dsp/protocol.ts";
import type {FC} from "react";

interface ChannelViewContentProps {
  channel: DspInput | DspOutput;
  channelIdx: number;
  chType: "input" | "output";
  chNumber: number;
  revision: number;
  setChannelPeqBand: (
    patch: ChannelPeqBandPatch,
    band: number
  ) => Promise<number>;
}

const ChannelViewContent: FC<ChannelViewContentProps> = ({channel, channelIdx, setChannelPeqBand, chNumber, revision, chType }) => {
  const {displayChannel, updateBand} = useOptimisticPeq({
    channel,
    channelIdx,
    channelType: chType,
    revision,
    setChannelPeqBand
  });

  return (
    <div className={s.layout}>
      <div className={s.header}>
        <p>{chType === "input" ? "In" : "Out"}-{chNumber}</p>
      </div>
      <div className={s.middle}>
        <div className={s.bands}>
          <div className={classNames(s.bandRow, s.bandHeader)}>
            <p className={s.bandNoHeader}>No.</p>
            <p className={s.bandFreq}>Freq</p>
            <p className={s.bandQ}>Q</p>
            <p className={s.bandGain}>Gain</p>
            <p className={s.bandType}>Type</p>
          </div>
          {
            displayChannel.peq.bands.map(((b, i) => (
              <PeqBandColumn key={i} band={b} idx={i} revision={revision} setChannelPeqBand={updateBand} channel={channelIdx}
                             channel_type={chType}/>
            )))
          }
        </div>
        <div className={s.peqGraph}>
          <EqOverview channel={displayChannel} chNumber={chNumber}/>
        </div>
        <div className={s.channelSummary}>
        </div>
      </div>
    </div>
  );
};

export default ChannelViewContent;