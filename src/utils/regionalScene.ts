/** Milestone 3 follow-up (owner's choice, 5 Dec 2026): which drawn banner a Regional market card shows. */

export type RegionalScene = "rain" | "heat" | "air" | "waves" | "river" | "quake" | "fire" | "wiki";

type SceneMarket = { resolutionRule?: { sourceId?: string | null; query?: Record<string, unknown> | null } | null };

const OPEN_METEO: Record<string, RegionalScene> = {
  precipitation: "rain", temperature_max: "heat", pm2_5: "air", wave_height: "waves", river_discharge: "river",
};

const LABELS: Record<RegionalScene, string> = {
  rain: "Rain", heat: "Heat", air: "Air quality", waves: "Waves", river: "River", quake: "Earthquakes", fire: "Wildfires", wiki: "Wikipedia",
};

export function regionalSceneOf(market: SceneMarket): RegionalScene | null {
  const source = String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  const kind = String(market.resolutionRule?.query?.kind ?? "");
  if (source === "open-meteo") return OPEN_METEO[kind] ?? null;
  if (source === "usgs") return "quake";
  if (source === "nasa-firms") return "fire";
  if (source === "wikipedia") return "wiki";
  return null;
}

/** "Rain · Lagos", "Earthquakes · Africa", "Wildfires · Nigeria", "Wikipedia · Most read". */
export function regionalSceneLabel(market: SceneMarket, scene: RegionalScene): string {
  const query = market.resolutionRule?.query ?? {};
  const place = scene === "wiki" ? "Most read"
    : scene === "quake" ? String(query.region ?? "World")
    : scene === "fire" ? (({ NGA: "Nigeria", GHA: "Ghana", KEN: "Kenya", ZAF: "South Africa" } as Record<string, string>)[String(query.country ?? "")] ?? String(query.country ?? ""))
    : String(query.city ?? "").replace(/^the\s+/i, "");
  const label = LABELS[scene];
  return place ? `${label} · ${place.charAt(0).toUpperCase()}${place.slice(1)}` : label;
}
