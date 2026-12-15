import { formatTiny } from "./tinyNumber";
import { formatNumber } from "./intlCache";
/** A market figure for people to read: tiny values keep their significant digits instead of showing as 0. */
export function formatFigure(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  const tiny = formatTiny(value, 6);
  if (tiny) return tiny;
  if (value !== 0 && Math.abs(value) < 1) return formatNumber(value, "en-US", { maximumSignificantDigits: 6 });
  return formatNumber(value, "en-US", { maximumFractionDigits: 4 });
}
