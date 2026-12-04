/** Pure helpers for the market page overview (Milestone 3). */

export type Rule = { sourceId: string; metric: string; comparison: string; targetValue: number; currency?: string; observationTime: string };

/** Pure: "above 31.5 °C", "exactly 1" (yes/no markets read as YES), from a market's rule. */
export function conditionText(rule: Rule): string {
  const unit = rule.currency ? ` ${rule.currency}` : "";
  if (rule.comparison === "EQUALS" && rule.targetValue === 1) return "the source reports YES";
  const word = rule.comparison === "ABOVE" ? "above" : rule.comparison === "BELOW" ? "below" : rule.comparison === "AT_LEAST" ? "at least" : "exactly";
  return `the value is ${word} ${rule.targetValue.toLocaleString("en-US", { maximumFractionDigits: 8 })}${unit}`;
}

/** Pure: an SVG path for YES shares (0–100) across a fixed width. */
export function oddsPath(values: number[], width: number, height: number): string {
  if (values.length < 2) return "";
  return values.map((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const y = height - (Math.max(0, Math.min(100, value)) / 100) * height;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
}

