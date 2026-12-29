/** Milestone 3 follow-up (owner's choice, 5 Dec 2026): which drawn banner a Regional market card shows. */

export type RegionalScene = "rain" | "heat" | "air" | "waves" | "river" | "quake" | "wiki" | "award";

type SceneMarket = { resolutionRule?: { sourceId?: string | null; query?: Record<string, unknown> | null } | null };

const OPEN_METEO: Record<string, RegionalScene> = {
  precipitation: "rain", temperature_max: "heat", pm2_5: "air", wave_height: "waves", river_discharge: "river",
};

const LABELS: Record<RegionalScene, string> = {
  rain: "Rain", heat: "Heat", air: "Air quality", waves: "Waves", river: "River", quake: "Earthquakes", wiki: "Wikipedia", award: "Awards",
};

export function regionalSceneOf(market: SceneMarket): RegionalScene | null {
  const source = String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  const kind = String(market.resolutionRule?.query?.kind ?? "");
  if (source === "open-meteo") return OPEN_METEO[kind] ?? null;
  if (source === "usgs") return "quake";
  if (source === "wikipedia") return "wiki";
  // Culture > Awards (owner, 29 Dec 2026: "Add release pictures"): decided from the award's official winners list.
  if (source === "official-release" && String(market.resolutionRule?.query?.cultureTab ?? "") === "awards") return "award";
  return null;
}

/** "Rain · Lagos", "Earthquakes · Africa", "Wikipedia · Most read". */
export function regionalSceneLabel(market: SceneMarket, scene: RegionalScene): string {
  const query = market.resolutionRule?.query ?? {};
  const place = scene === "award" ? awardName(query.officialUrl)
    : scene === "wiki" ? "Most read"
    : scene === "quake" ? String(query.region ?? "World")
    : String(query.city ?? "").replace(/^the\s+/i, "");
  const label = LABELS[scene];
  return place ? `${label} · ${place.charAt(0).toUpperCase()}${place.slice(1)}` : label;
}

/** The award's name from its official page: grammy.com is the Grammys. Empty when it is not one we know. */
const AWARDS: Record<string, string> = { "grammy.com": "Grammys" };
function awardName(url: unknown): string {
  try { return AWARDS[new URL(String(url ?? "")).hostname.replace(/^www\./, "")] ?? ""; } catch { return ""; }
}

