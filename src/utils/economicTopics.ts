import type { EconomicDataTopic } from "../components/EconomicIcon";

/**
 * Which designed badge (public/economics/<topic>.webp) an Economics or RWA market shows, from the FRED or BLS series it
 * reads (resolutionRule.query.seriesId). Matched by the data, never by the market's wording.
 */
export const ECONOMIC_DATA_TOPICS: Record<string, EconomicDataTopic> = {
  // BLS release series.
  CUUR0000SA0: "inflation", CUUR0000SA0L1E: "core-inflation", LNS14000000: "unemployment", CES0000000001: "jobs", WPSFD4: "ppi",
  // FRED series used by the market templates.
  CPIAUCNS: "inflation", CPILFENS: "core-inflation", UNRATE: "unemployment", PAYEMS: "jobs", PPIFIS: "ppi",
  DGS3MO: "treasury-3m", DGS2: "treasury-2y", DGS5: "treasury-5y", DGS10: "treasury-10y", DGS30: "treasury-30y",
  T10Y2Y: "yield-gap", T5YIE: "inflation-expectations-5y", T10YIE: "inflation-expectations-10y", SOFR: "sofr",
  DFEDTARU: "fed-rate", A191RL1Q225SBEA: "gdp", JTSJOL: "job-openings", RSAFS: "retail-sales", INDPRO: "industrial-output",
  ICSA: "jobless-claims", CCSA: "continuing-claims", WEI: "weekly-index", MORTGAGE30US: "mortgage-30y",
  MORTGAGE15US: "mortgage-15y", STLFSI4: "financial-stress",
  // RWA > Real estate (owner, 29 Dec 2026).
  CSUSHPINSA: "home-prices", HOUST: "housing-starts", HSN1F: "new-home-sales",
};

export function economicDataTopicOf(seriesId: string): EconomicDataTopic | null {
  return ECONOMIC_DATA_TOPICS[seriesId.trim().toUpperCase()] ?? null;
}
