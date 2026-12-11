import classNames from "classnames";
import s from "./ChannelView.module.css";
import type {ChannelPeqBandPatch, ChannelTarget, FilterType, PeqBand} from "../../dsp/protocol.ts";
import {type FC, useRef} from "react";
import {useToggleControl} from "../Channel/useToggleControl.ts";
import {useValueControl} from "../Channel/useValueControl.ts";
import NumericInput from "../NumericInput.tsx";
import {
  clampPeqQ,
  decodePeqShape, encodePeqShape,
  formatDb, formatHz,
  formatQ,
  MAX_PEQ_HZ,
  MIN_PEQ_HZ,
  parseDbInput, parseHzInput, parsePeqQInput
} from "../Channel/parseUtils.ts";
import {MAX_PEQ_GAIN_DB, MIN_PEQ_GAIN_DB} from "../Channel/sliderMappingUtils.ts";
import PeqFilterButton from "./PeqFilterButton.tsx";

interface PeqBandColumnProps extends ChannelTarget {
  revision: number;
  band: PeqBand;
  idx: number;
  setChannelPeqBand: (patch: ChannelPeqBandPatch, band: number) => Promise<number>;
}

const PeqBandColumn: FC<PeqBandColumnProps> = ({band, idx, revision, setChannelPeqBand, channel, channel_type}) => {
  const {toggled: enableToggled, toggle: toggleEnable} = useToggleControl({
    authoritativeToggled: band.enabled, revision,
    setToggled: (toggled: boolean) => setChannelPeqBand({enabled: toggled, channel, channel_type}, idx)
  });

  const uiQ = decodePeqShape(band.q, band.type, band.gain_db);

  const qRef = useRef(uiQ);
  const gainRef = useRef(band.gain_db);

  const setFilterType = (type: FilterType) => {
    const gainDb = gainRef.current;

    const nextQ = clampPeqQ(qRef.current, type, gainDb);

    if (nextQ === null) {
      throw new RangeError("Invalid Q for selected filter type");
    }

    const request = setChannelPeqBand({
      filter_type: type,
      q: encodePeqShape(nextQ, type, gainDb),
      channel,
      channel_type
    }, idx);

    qRef.current = nextQ;
    setLocalQ(nextQ, request);

    return request;
  };

  const {value: gain, updateValue: updateGain, flushValue: flushGain} = useValueControl<number>({
    authoritativeValue: band.gain_db,
    revision,

    setValue: (value: number) => {
      gainRef.current = value;

      if (band.type === "peak") {
        return setChannelPeqBand({gain_db: value, channel, channel_type}, idx);
      }

      // gain change can change the valid q range
      const nextQ = clampPeqQ(qRef.current, band.type, value);

      if (nextQ === null) {
        throw new RangeError("Invalid shelf Q range");
      }

      // send both gain and calculated s
      const request = setChannelPeqBand({
        gain_db: value,
        q: encodePeqShape(nextQ, band.type, value),
        channel,
        channel_type
      }, idx);

      qRef.current = nextQ;

      setLocalQ(nextQ, request);

      return request;
    },

    errorMessage: "Could not set band gain"
  });

  const {value: q, updateValue: updateQ, setLocalValue: setLocalQ, flushValue: flushQ} = useValueControl<number>({
    authoritativeValue: uiQ,
    revision,

    setValue: (value: number) => {
      qRef.current = value;

      return setChannelPeqBand({
        q: encodePeqShape(value, band.type, gainRef.current), channel, channel_type
      }, idx);
    },

    errorMessage: "Could not set band Q"
  });

  qRef.current = q;
  gainRef.current = gain;

  const {value: frequency, updateValue: updateFrequency, flushValue: flushFrequency} = useValueControl<number>({
    authoritativeValue: band.frequency_hz,
    revision,
    setValue: (value: number) => setChannelPeqBand({frequency_hz: value, channel, channel_type}, idx),
    errorMessage: "Could not set band frequency"
  });

  return (
    <div className={classNames(s.bandRow, !band.enabled && s.bandDisabled)}>
      <div className={s.bandNo}>
        <p>{idx + 1}</p>
      </div>
      <NumericInput disabled={!band.enabled} wrapperClassName={s.bandFreq} value={frequency} onCommit={(val) => {
        updateFrequency(val);
        void flushFrequency();
      }} parse={val => parseHzInput(val, MIN_PEQ_HZ, MAX_PEQ_HZ)} format={formatHz} maxLength={7} unit={"Hz"}/>
      <NumericInput disabled={!band.enabled} wrapperClassName={s.bandQInput} value={q} onCommit={(val) => {
        qRef.current = val;
        updateQ(val);
        void flushQ();
      }} parse={val => parsePeqQInput(val, band.type, gain)} format={formatQ} maxLength={6}/>
      <NumericInput disabled={!band.enabled} wrapperClassName={s.bandGain} value={gain} onCommit={(val) => {
        updateGain(val);
        void flushGain();
      }} parse={val => parseDbInput(val, MIN_PEQ_GAIN_DB, MAX_PEQ_GAIN_DB)} format={formatDb} maxLength={5}
                    unit={"dB"}/>
      <PeqFilterButton filterType={band.type} setFilterType={setFilterType} revision={revision}/>
      <button onClick={() => toggleEnable()}
              className={classNames(s.bandEnable, enableToggled && s.bandEnabled)}>{enableToggled ? "On" : "Off"}</button>
    </div>
  );
};

export default PeqBandColumn;