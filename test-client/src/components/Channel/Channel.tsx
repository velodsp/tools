import s from "./Channel.module.css";
import {type FC} from "react";
import type {DspInput, DspOutput} from "../../dsp/protocol.ts";
import {dbToSlider, MAX_CHANNEL_GAIN_DB, MIN_CHANNEL_GAIN_DB, sliderToDb} from "./sliderMappingUtils.ts";
import classNames from "classnames";
import {useValueControl} from "./useValueControl.ts";
import {useToggleControl} from "./useToggleControl.ts";
import {formatDb, parseDbInput} from "./parseUtils.ts";
import Fader from "../Fader/Fader.tsx";
import EqPreview from "../EqGraphSvg/EqPreview.tsx";
import {useNavigate} from "react-router";
import NumericInput from "../NumericInput.tsx";
import LevelMeter from "../LevelMeter/LevelMeter.tsx";

interface ChannelProps {
  channel: DspInput | DspOutput;
  revision: number;

  setChannelGain: (gainDb: number) => Promise<number>;
  setChannelMuted: (muted: boolean) => Promise<number>;
  setChannelPeqEnabled: (enabled: boolean) => Promise<number>;
  chType: "input" | "output";
  chIdx: number;
}

const dbMarkers = [10, 5, 0, -5, -10, -20, -40, -70];

const Channel: FC<ChannelProps> = ({
                                     chType,
                                     chIdx,
                                     channel,
                                     revision,
                                     setChannelGain,
                                     setChannelMuted,
                                     setChannelPeqEnabled
                                   }) => {
  const navigate = useNavigate();
  const {value: gain, updateValue: updateGain, flushValue: flushGain} = useValueControl<number>({
    authoritativeValue: channel.gain_db,
    revision,
    setValue: setChannelGain,
    errorMessage: "Could not set gain"
  });
  const {toggled: muted, toggle: toggleMuted} = useToggleControl({
    authoritativeToggled: channel.muted,
    revision,
    setToggled: setChannelMuted
  });
  const {toggled: peqEnabled, toggle: togglePeqEnabled} = useToggleControl({
    authoritativeToggled: channel.peq.enabled,
    revision,
    setToggled: setChannelPeqEnabled
  });

  return (
    <div className={s.channel}>
      <button className={s.channelEdit}
              onClick={() => navigate(`/channel/${chType}/${chIdx + 1}`)}>
        {(chType === "input" ? "In" : "Out") + "-" + (chIdx + 1)}
      </button>
      <div className={s.quickToggles}>
        <button className={classNames(s.quickToggle, peqEnabled && s.quickToggleEnabled)}
                onClick={() => togglePeqEnabled()}>EQ
        </button>
        <button className={s.quickToggle}>G</button>
        <button className={s.quickToggle}>C</button>
        <button className={s.quickToggle}>L</button>
      </div>
      <div className={classNames(s.peq, peqEnabled && s.peqEnabled)}>
        <span className={s.eqSpan}>EQ{!peqEnabled && " (Off)"}</span>
        <svg viewBox={`0 0 96 72`}
             role={"img"} aria-label={`Frequency response`}
             preserveAspectRatio={"none"}>
          <EqPreview peq={channel.peq}/>
        </svg>
      </div>
      <div className={s.levelContainer}>
        <div className={s.dbScale}>
          {dbMarkers.map((db) => (
            <div key={db} className={s.dbMarker} style={{bottom: `${dbToSlider(db) * 100}%`}}>
              <span className={s.dbLabel}>{db}</span>
              <span className={s.dbTick} style={{...(db === 0 && {background: "white"})}}/>
            </div>
          ))}
        </div>
        <Fader value={dbToSlider(gain)} onChange={(value) => updateGain(Math.round(sliderToDb(value) * 10) / 10)}
               onCommit={() => flushGain()}
               onDoubleClick={() => {
                 updateGain(0);
                 void flushGain();
               }}/>
        <LevelMeter chType={chType} chIdx={chIdx}/>
      </div>
      <div className={s.controls}>
        <NumericInput value={gain} onCommit={(val) => {
          updateGain(val);
          void flushGain();
        }} parse={(val) => parseDbInput(val, MIN_CHANNEL_GAIN_DB, MAX_CHANNEL_GAIN_DB)} format={formatDb} unit={"dB"}
                      maxLength={5}/>
        <button aria-pressed={muted} onClick={toggleMuted}
                className={classNames(s.muteButton, muted && s.muted)}>MUTE
        </button>
      </div>
    </div>
  );
};

export default Channel;