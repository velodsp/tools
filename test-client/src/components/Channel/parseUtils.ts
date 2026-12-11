import type {FilterType} from "../../dsp/protocol.ts";
import {shelfQToS, shelfSToQ} from "../../utils/eqUtils.ts";

export function parseDbInput(input: string, minGainDb: number, maxGainDb: number) {
  const normalized = input.trim().replace(",", ".");

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
    return null;
  }

  const value = Number(normalized);

  if (value < minGainDb) return minGainDb;
  if (value > maxGainDb) return maxGainDb;

  return Number.isFinite(value) ? value : null;
}

export function formatDb(gainDb: number) {
  return `${(Math.trunc(gainDb * 10) / 10 <= 0 ? "" : "+")}${gainDb.toFixed(1)}`;
}

export const MIN_PEQ_Q = 0.1;
export const MAX_PEQ_Q = 51;

export const MIN_PEQ_S = 0.001;
export const MAX_PEQ_S = 51;

const SHELF_S_MAX_MARGIN = 0.999;

function getMaxShelfS(gainDb: number) {
  const A = Math.pow(10, gainDb / 40);
  const C = A + 1 / A;
  const denominator = C - 2;

  if (denominator <= 0) return MAX_PEQ_S;

  return Math.min(MAX_PEQ_S, (C / denominator) * SHELF_S_MAX_MARGIN);
}

export function getPeqQRange(type: FilterType, gainDb: number) {
  if (type === "peak") {
    return {
      min: MIN_PEQ_Q,
      max: MAX_PEQ_Q
    };
  }

  if (type === "low_shelf" || type === "high_shelf") {
    if (!Number.isFinite(gainDb)) return null;

    const minQFromS = shelfSToQ(MIN_PEQ_S, gainDb);
    const maxQFromS = shelfSToQ(getMaxShelfS(gainDb), gainDb);

    const min = Math.max(MIN_PEQ_Q, minQFromS);
    const max = Math.min(MAX_PEQ_Q, maxQFromS);

    return min <= max ? {min, max} : null;
  }

  return null;
}

export function clampPeqQ(q: number, type: FilterType, gainDb: number) {
  if (!Number.isFinite(q)) return null;

  const range = getPeqQRange(type, gainDb);
  if (!range) return null;

  return Math.max(range.min, Math.min(q, range.max));
}

export function parsePeqQInput(input: string, type: FilterType, gainDb: number) {
  const normalized = input.trim().replace(",", ".");

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
    return null;
  }

  return clampPeqQ(Number(normalized), type, gainDb);
}

export function formatQ(q: number) {
  return `${Math.round(q * 100) / 100}`;
}

export const MIN_PEQ_HZ = 10;
export const MAX_PEQ_HZ = 20000;

export function parseHzInput(input: string, minHz: number, maxHz: number) {
  const normalized = input.trim().replace(",", ".");

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
    return null;
  }

  const value = Number(normalized);

  if (value < minHz) return minHz;
  if (value > maxHz) return maxHz;

  return Number.isFinite(value) ? value : null;
}

export function formatHz(hz: number) {
  return `${Math.round(hz * 10) / 10}`;
}

export function decodePeqShape(dspValue: number, type: FilterType, gainDb: number): number {
  if (type === "peak") {
    return clampPeqQ(dspValue, type, gainDb) ?? MIN_PEQ_Q;
  }

  if (!Number.isFinite(gainDb) || !Number.isFinite(dspValue)) {
    throw new RangeError("Invalid shelf shape");
  }

  const maxS = getMaxShelfS(gainDb);
  const safeS = Math.max(MIN_PEQ_S, Math.min(dspValue, maxS));

  const q = shelfSToQ(safeS, gainDb);
  const clampedQ = clampPeqQ(q, type, gainDb);

  if (clampedQ === null) {
    throw new RangeError("Invalid shelf Q");
  }

  return clampedQ;
}

export function encodePeqShape(uiQ: number, type: FilterType, gainDb: number): number {
  const safeQ = clampPeqQ(uiQ, type, gainDb);

  if (safeQ === null) {
    throw new RangeError("Invalid PEQ Q");
  }

  if (type === "peak") return safeQ;

  return shelfQToS(safeQ, gainDb);
}

export const DEFAULT_PEAK_Q = 0.70710678;
export const DEFAULT_SHELF_S = 1.0;

export function getDefaultPeqDspShape(type: FilterType) {
  switch (type) {
    case "peak":
      return DEFAULT_PEAK_Q;

    case "low_shelf":
    case "high_shelf":
      return DEFAULT_SHELF_S;

    default:
      return null;
  }
}
