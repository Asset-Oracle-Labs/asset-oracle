/**
 * Number and date formatters, made once and reused.
 *
 * `value.toLocaleString(locale, options)` builds a new formatter on every call, which is slow (about a millisecond
 * each on a phone). The market cards format many numbers and dates, so a tap that re-drew them waited for hundreds of
 * those. These give exactly the same text, from one shared formatter per locale and options.
 */
const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

function keyOf(locale: string | undefined, options: object | undefined): string {
  return `${locale ?? ""}|${options ? JSON.stringify(options) : ""}`;
}

export function formatNumber(value: number, locale?: string, options?: Intl.NumberFormatOptions): string {
  const key = keyOf(locale, options);
  let formatter = numberFormats.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormats.set(key, formatter);
  }
  return formatter.format(value);
}

/** Same text as `date.toLocaleString(locale, options)` when options name the parts to show. */
export function formatDateParts(date: Date | number, locale?: string, options?: Intl.DateTimeFormatOptions): string {
  const key = keyOf(locale, options);
  let formatter = dateFormats.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    dateFormats.set(key, formatter);
  }
  return formatter.format(date);
}
