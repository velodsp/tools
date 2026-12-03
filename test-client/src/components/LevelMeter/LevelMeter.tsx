import {type FC, useEffect, useRef } from "react";
import s from "./LevelMeter.module.css";
import {useDspStore} from "../../dsp/dspStore.ts";

interface LevelMeterProps {
  chType: string;
  chIdx: number;
}

const MIN_DBFS = -50;
const MAX_DBFS = 0;

const decayDbPerSecond = 9;
const attackTimeMs = 50;

const LevelMeter: FC<LevelMeterProps> = ({chType, chIdx}) => {
  const levelDbfs = useDspStore(state => state.levels[chType === "input" ? "inputs" : "outputs"][chIdx] ?? -Infinity);

  const fillRef = useRef<HTMLDivElement>(null);

  const displayRef = useRef(MIN_DBFS);
  const targetRef = useRef(MIN_DBFS);
  const rafRef = useRef<number | null>(null);

  const attackRef = useRef(attackTimeMs);
  const decayRef = useRef(decayDbPerSecond);

  useEffect(() => {
    attackRef.current = Math.max(1, attackTimeMs);
    decayRef.current = Math.max(0, decayDbPerSecond);
  }, [attackTimeMs, decayDbPerSecond]);

  useEffect(() => {
    targetRef.current = Number.isFinite(levelDbfs) ? Math.max(MIN_DBFS, Math.min(MAX_DBFS, levelDbfs)) : MIN_DBFS;

    if (rafRef.current !== null) return;

    let previousTime: number | null = null;

    const frame = (time: number) => {
      const dt = previousTime === null ? 0 : (time - previousTime) / 1000;

      previousTime = time;

      const current = displayRef.current;
      const target = targetRef.current;

      let next: number;

      if (target > current) {
        // exponential attack
        // attackTimeMs represents the time to reach 90% of the target
        const tau = attackRef.current / (1000 * Math.LN10);
        const alpha = 1 - Math.exp(-dt / tau);

        next = current + (target - current) * alpha;
      } else {
        // linear decay in dB/s
        next = Math.max(target, current - decayRef.current * dt);
      }

      // avoid infinite approaching
      if (Math.abs(target - next) < 0.02) {
        next = target;
      }

      if (next !== current) {
        displayRef.current = next;

        const level = (next - MIN_DBFS) / (MAX_DBFS - MIN_DBFS);

        fillRef.current?.style.setProperty("transform", `scaleY(${level})`);
      }

      if (next !== target) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [levelDbfs]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  return (
    <div className={s.meter}>
      <div ref={fillRef}
        className={s.meterFill}
        style={{transform: "scaleY(0)"}}
      />
    </div>
  );
};

export default LevelMeter;