import { formatNumber } from "./intlCache";

/**
 * Short notation for tiny numbers (owner, 14 Dec 2026): when a number has 3 or more zeros straight after the decimal
 * point, the zeros are counted and the count is written small: 0.0002 → 0.₃2, 0.0000000016065 → 0.₈16065.
 * 0.02 and 0.002 stay as they are. The digits after the zeros are kept, so nothing is rounded away.
 */
const SUBSCRIPT = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

export const MIN_ZEROS_FOR_SHORT = 3;

function subscript(count: number): string {
  return String(count).split("").map((digit) => SUBSCRIPT[Number(digit)]).join("");
}

/** Pure: a plain decimal string ("0.0000000016065") in short notation, or unchanged when it has fewer than 3 zeros. */
export function shortTinyText(plain: string): string {
  const match = /^(-?)0\.(0+)(\d+)$/.exec(plain);
  if (!match || match[2].length < MIN_ZEROS_FOR_SHORT) return plain;
  return `${match[1]}0.${subscript(match[2].length)}${match[3]}`;
}

/** Pure: a number below 0.001 in short notation with up to `significant` digits, or null for any other number. */
export function formatTiny(value: number, significant = 6): string | null {
  if (!Number.isFinite(value) || value === 0 || Math.abs(value) >= 0.001) return null;
  const plain = formatNumber(value, "en-US", { maximumSignificantDigits: significant, useGrouping: false });
  const short = shortTinyText(plain);
  return short === plain ? null : short;
}

/** Pure: every tiny number written out in a text (a market question) put into short notation. */
export function shortTinyInText(text: string): string {
  return text.replace(/(^|[^\d.,])(-?0\.0{3,}\d+)/g, (_whole, before: string, number: string) => `${before}${shortTinyText(number)}`);
}
