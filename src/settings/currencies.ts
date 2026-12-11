/**
 * Display currencies. Amounts are always paid in USDT; these only show what an amount is worth, roughly, in another
 * currency (USDT counted as US dollars). Rates come from the backend (/api/fx), every currency against USD.
 */
export const POPULAR_CURRENCIES = ["USD", "EUR", "GBP", "NGN", "KES", "ZAR", "GHS", "BRL", "INR"] as const;

/** A visitor's country → its currency, for the default. Countries not listed fall back to USDT. */
const COUNTRY_CURRENCY: Record<string, string> = {
  NG: "NGN", GH: "GHS", KE: "KES", ZA: "ZAR", EG: "EGP", MA: "MAD", UG: "UGX", TZ: "TZS", ZM: "ZMW", ET: "ETB", RW: "RWF",
  SN: "XOF", CI: "XOF", ML: "XOF", BF: "XOF", NE: "XOF", TG: "XOF", BJ: "XOF", GW: "XOF",
  CM: "XAF", GA: "XAF", CG: "XAF", TD: "XAF", CF: "XAF", GQ: "XAF",
  DZ: "DZD", TN: "TND", AO: "AOA", MZ: "MZN", BW: "BWP", NA: "NAD", MW: "MWK", ZW: "USD", SL: "SLE", LR: "LRD", GM: "GMD",
  CD: "CDF", SD: "SDG", SS: "SSP", SO: "SOS", MU: "MUR", MG: "MGA", BI: "BIF", DJ: "DJF", ER: "ERN", LS: "LSL", SZ: "SZL", CV: "CVE",
  US: "USD", CA: "CAD", MX: "MXN", BR: "BRL", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN",
  GB: "GBP", IE: "EUR", FR: "EUR", DE: "EUR", ES: "EUR", IT: "EUR", PT: "EUR", NL: "EUR", BE: "EUR", AT: "EUR", FI: "EUR", GR: "EUR",
  CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", TR: "TRY", UA: "UAH",
  AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", IL: "ILS", IN: "INR", PK: "PKR", BD: "BDT", LK: "LKR",
  CN: "CNY", HK: "HKD", JP: "JPY", KR: "KRW", SG: "SGD", MY: "MYR", ID: "IDR", PH: "PHP", TH: "THB", VN: "VND",
  AU: "AUD", NZ: "NZD",
};

/** Pure: the default display currency for a country (two-letter code), or "USDT" when unknown. */
export function defaultCurrencyFor(country: string | null | undefined): string {
  return COUNTRY_CURRENCY[(country ?? "").toUpperCase()] ?? "USDT";
}

/** Pure: "≈ ₦14,570" for an amount in USDT, or null when there is no rate (or the display currency is USDT). */
export function localAmountText(usdt: number, currency: string, rates: Record<string, number> | null | undefined, locale?: string): string | null {
  if (!Number.isFinite(usdt) || currency === "USDT" || !rates) return null;
  const rate = rates[currency];
  if (!Number.isFinite(rate) || rate <= 0) return null;
  const value = usdt * rate;
  try {
    const formatted = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: value >= 100 ? 0 : 2 }).format(value);
    return `≈ ${formatted}`;
  } catch {
    return `≈ ${value.toLocaleString(locale, { maximumFractionDigits: 2 })} ${currency}`;
  }
}

/** Pure: a currency's name in the visitor's language ("Nigerian Naira"), or the code itself. */
export function currencyName(code: string, locale?: string): string {
  if (code === "USDT") return "USDT only";
  try {
    const names = new Intl.DisplayNames(locale ? [locale] : undefined, { type: "currency" });
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}
