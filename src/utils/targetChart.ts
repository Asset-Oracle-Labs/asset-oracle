/**
 * The market card's mini chart (owner, 24 Dec 2026, mini chart version 3 for every card): the price line with a
 * dashed line at the target, an open dot where the line starts and a live dot at the price now, coloured for the
 * side that is ahead. This file holds the sums; MarketDataPanel draws it.
 */

export type TargetComparison = "ABOVE" | "AT_LEAST" | "BELOW" | "EQUALS";

export type TargetChart = {
  /** SVG path of the price line in a 300 x height box. */
  line: string;
  /** The same line closed along the bottom, for the soft fill under it. */
  area: string;
  /** Height of the target line from the top, in the same box. */
  targetY: number;
  startY: number;
  endY: number;
  /** Which side would win if the market closed now; null for "equal to" markets, where neither is ahead. */
  leader: "yes" | "no" | null;
};

export const TARGET_CHART_WIDTH = 300;
export const TARGET_CHART_HEIGHT = 72;

export function targetComparison(value: unknown): TargetComparison | null {
  return value === "ABOVE" || value === "AT_LEAST" || value === "BELOW" || value === "EQUALS" ? value : null;
}

/** The side ahead now: YES when the price now already meets the market's condition. */
export function leadingSide(now: number, target: number, comparison: TargetComparison): "yes" | "no" | null {
  if (comparison === "EQUALS") return null;
  const met = comparison === "ABOVE" ? now > target : comparison === "AT_LEAST" ? now >= target : now < target;
  return met ? "yes" : "no";
}

/** Null with fewer than two points or a target that isn't a number. */
export function targetChart(values: number[], target: number, comparison: TargetComparison): TargetChart | null {
  const points = values.filter((value) => Number.isFinite(value));
  if (points.length < 2 || !Number.isFinite(target)) return null;
  // The scale always holds the target, so the dashed line is on the chart even when the price is far from it.
  const low = Math.min(target, ...points);
  const high = Math.max(target, ...points);
  const pad = (high - low) * 0.12 || Math.abs(target) * 0.01 || 1;
  const min = low - pad;
  const max = high + pad;
  const h = TARGET_CHART_HEIGHT;
  const y = (value: number) => h - ((value - min) / (max - min)) * h;
  const step = TARGET_CHART_WIDTH / (points.length - 1);
  const coords = points.map((value, index) => `${(index * step).toFixed(1)} ${y(value).toFixed(1)}`);
  const line = `M${coords.join(" L")}`;
  return {
    line,
    area: `${line} L${TARGET_CHART_WIDTH} ${h} L0 ${h}Z`,
    targetY: y(target),
    startY: y(points[0]),
    endY: y(points[points.length - 1]),
    leader: leadingSide(points[points.length - 1], target, comparison),
  };
}
