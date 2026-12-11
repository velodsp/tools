import s from "./Tooltip.module.css";
import type {ReactNode} from "react";

export function Tooltip({ text, children }: {text: string, children: ReactNode}) {
  return (
    <span className={s.tooltipContainer}>
      {children}
      <span className={s.tooltip}>{text}</span>
    </span>
  );
}
