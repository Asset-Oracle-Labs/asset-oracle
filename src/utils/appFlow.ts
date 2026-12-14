import { brandLogoFor, type BrandLogo } from "./brandLogos";

/**
 * AfriFlux stablecoin app markets (owner, 14 Dec 2026: "they did not have image at all", "I'm not satisfied with the
 * design"): each card gets its own banner with the app's logo as the hero. A race shows both apps' logos side by side.
 * Everything comes from the market's data query (venue, versusVenue, the line), never from its wording.
 */
export type AppSide = { name: string; initials: string; logo: BrandLogo | null };
export type AppFlowModel =
  | { kind: "single"; app: AppSide; line: number | null }
  | { kind: "race"; app: AppSide; versus: AppSide };

type FlowRule = { sourceId?: unknown; metric?: unknown; targetValue?: unknown; query?: unknown } | null | undefined;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Pure: "Grey Finance" → "GF", "Spenda" → "SP". Shown when an app has no logo yet, or its logo fails to load. */
export function appInitials(name: string): string {
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] ?? "?").slice(0, 2).toUpperCase();
}

function side(name: string, metric: string): AppSide {
  return { name, initials: appInitials(name), logo: brandLogoFor({ sourceId: "afriflux", metric, query: { venue: name } }) };
}

/** Pure: the banner for an AfriFlux market, or null for any other market. */
export function appFlowModelOf(rule: FlowRule): AppFlowModel | null {
  if (text(rule?.sourceId).toLowerCase() !== "afriflux") return null;
  const query = (rule?.query ?? {}) as Record<string, unknown>;
  const venue = text(query.venue);
  if (!venue) return null;
  const metric = text(rule?.metric);
  const versusVenue = text(query.versusVenue);
  if (versusVenue) return { kind: "race", app: side(venue, metric), versus: side(versusVenue, metric) };
  const snapshot = (query.snapshot ?? {}) as { value?: unknown };
  const target = rule?.targetValue;
  const line = typeof target === "number" && Number.isFinite(target) ? target
    : typeof snapshot.value === "number" && Number.isFinite(snapshot.value) ? snapshot.value : null;
  return { kind: "single", app: side(venue, metric), line };
}

/** Pure: 2,910,000 → "$2.91M", 416,000 → "$416K". */
export function compactDollars(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `$${Number((value / 1e9).toPrecision(3))}B`;
  if (abs >= 1e6) return `$${Number((value / 1e6).toPrecision(3))}M`;
  if (abs >= 1e3) return `$${Number((value / 1e3).toPrecision(3))}K`;
  return `$${Math.round(value)}`;
}
