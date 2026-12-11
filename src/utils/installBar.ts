/** Pure: where the bar rests: on the header's bottom line, or near the top once the header has scrolled away. */
export function barTop(headerBottom: number | null): number {
  return Math.max(8, Math.round(headerBottom ?? 0));
}
