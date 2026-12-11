import s from "./ChannelView.module.css";
import type {ChannelPeqBandPatch, ChannelTarget, FilterType} from "../../dsp/protocol.ts";
import EqHs from "../../assets/icons/eq-highshelf.svg?react";
import EqLs from "../../assets/icons/eq-lowshelf.svg?react";
import EqP from "../../assets/icons/eq-peaking.svg?react";
import {type FC, useEffect, useRef, useState} from "react";
import classNames from "classnames";
import {Tooltip} from "../Tooltip/Tooltip.tsx";
import {useValueControl} from "../Channel/useValueControl.ts";

interface PeqFilterButtonProps extends ChannelTarget {
  filterType: FilterType;
  setChannelPeqBand: (patch: ChannelPeqBandPatch, band: number) => Promise<number>;
  revision: number;
  bandIdx: number;
}

const filterMap = {
  "peak": {icon: <EqP/>, displayName: "Peak"},
  "low_shelf": {icon: <EqLs/>, displayName: "Low Shelf"},
  "high_shelf": {icon: <EqHs/>, displayName: "High Shelf"}
};

const PeqFilterButton: FC<PeqFilterButtonProps> = ({filterType: _filterType, setChannelPeqBand, revision, channel, channel_type, bandIdx}) => {
  const [filterOptionsOpen, setFilterOptionsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const {value, updateValue} = useValueControl<FilterType>({
    authoritativeValue: _filterType,
    revision,
    setValue: (value: FilterType) => setChannelPeqBand({filter_type: value, channel, channel_type}, bandIdx),
    errorMessage: "Could not set band type",
    throttleMs: 0
  })

  useEffect(() => {
    if (!filterOptionsOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setFilterOptionsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [filterOptionsOpen]);

  return (
    <div className={s.filterMenuContainer} ref={containerRef}>
      <button className={classNames(s.eqFilterBtn, filterOptionsOpen && s.filterBtnMenuOpen)} onClick={() => setFilterOptionsOpen(open => !open)}>
        <div className={s.eqFilterContainer}>
          {filterMap[value].icon}
        </div>
      </button>

      {filterOptionsOpen && (
        <div className={s.filterMenu}>
          {Object.entries(filterMap).map(entry =>
            <Tooltip key={entry[0]} text={entry[1].displayName}>
              <button onClick={() => {
                if(value != entry[0]) updateValue(entry[0] as FilterType);
                setFilterOptionsOpen(false);
              }} className={classNames(s.eqFilterOption, entry[0] == value && s.eqFilterOptionActive)}>
                {entry[1].icon}
              </button>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
};

export default PeqFilterButton;