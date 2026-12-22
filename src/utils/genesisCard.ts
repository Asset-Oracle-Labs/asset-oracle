/**
 * The blue AssetClaw Genesis card (owner-approved sample, 14 Dec 2026): one card style for the Genesis 625 mint
 * markets (weekly, and daily since 22 Dec 2026), the daily Asset Chain Pulse market and the daily whale trade market. The figures come from the snapshot the
 * server took when the market was listed (query.genesisCard); they are context only and never decide the market.
 * Owner's request (14 Dec 2026): the older Genesis sales markets still open on the site use the same card, so the
 * design can be checked on a live market. Pure, easy to test.
 */
export type GenesisKind = "mints" | "pulse" | "whales" | "sales";

type Rule = { sourceId?: unknown; metric?: unknown; comparison?: unknown; targetValue?: unknown; query?: Record<string, unknown> | null } | null | undefined;

const KINDS: Record<string, GenesisKind> = {
  nft_mints_7d: "mints", nft_mints_24h: "mints", chain_pulse: "pulse", whale_trades_24h: "whales", nft_sales_24h: "sales", nft_sales_7d: "sales",
};

export const GENESIS_SUPPLY = 625;
/** Where Genesis 625 Claws are minted. */
export const GENESIS_MINT_URL = "https://assetpad.app/assetclaw-genesis-625";
/** The special Claws, by number. */
const SPECIALS: readonly { id: number; name: string }[] = [
  { id: 1, name: "Genesis" }, { id: 30, name: "Launch Day" }, { id: 625, name: "Final" },
];

export function genesisKindOf(rule: Rule): GenesisKind | null {
  if (String(rule?.sourceId ?? "").trim().toLowerCase() !== "assetclaw") return null;
  return KINDS[String(rule?.metric ?? "").trim().toLowerCase()] ?? null;
}

/** The next special Claw still to be minted after `minted`, as "#030 Launch Day", or null when all are minted. */
export function nextSpecial(minted: number): string | null {
  const next = SPECIALS.find((special) => special.id > minted);
  return next ? `#${String(next.id).padStart(3, "0")} ${next.name}` : null;
}

const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const usd = (value: number) => `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

export type GenesisCardModel = {
  kind: GenesisKind;
  /** The kicker over the banner. */
  kicker: string;
  /** The line over the bar or in the box. Parts in `strong` are drawn bold. */
  left: { text: string; strong?: string; after?: string };
  right?: { text: string; strong?: string; tone: "gold" | "cyan" };
  /** A bar from 0 to 100, with an optional target marker, both in percent. */
  bar?: { fill: number; marker?: number };
  /** The whale box's date, when there is one. */
  boxDate?: string;
};

/** Pure: what the card shows. `formatDate` turns an ISO time into a short date in the viewer's time zone. */
export function genesisCardModel(rule: Rule, formatDate: (iso: string) => string): GenesisCardModel | null {
  const kind = genesisKindOf(rule);
  if (!kind) return null;
  const raw = rule?.query?.genesisCard;
  const snap = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const target = finite(rule?.targetValue);
  if (kind === "mints") {
    const minted = finite(snap.minted);
    const supply = finite(snap.supply) ?? GENESIS_SUPPLY;
    const special = minted === null ? null : nextSpecial(minted);
    return {
      kind, kicker: `GENESIS 625 · ${String(rule?.metric ?? "").trim().toLowerCase() === "nft_mints_24h" ? "DAILY" : "WEEKLY"}`,
      left: minted === null ? { text: `${GENESIS_SUPPLY} Claws in the collection` } : { text: "", strong: `${minted} / ${supply}`, after: " minted" },
      ...(special ? { right: { text: "Next special: ", strong: special, tone: "gold" as const } } : {}),
      ...(minted === null ? {} : { bar: { fill: Math.max(1, Math.min(100, (minted / supply) * 100)) } }),
    };
  }
  if (kind === "sales") {
    // The fewest sales that make it YES: "above 5" is 6, "at least 1" is 1.
    const comparison = String(rule?.comparison ?? "").trim().toUpperCase();
    const needed = target === null ? null
      : comparison === "ABOVE" || comparison === "GREATER_THAN" ? Math.floor(target) + 1
      : comparison === "AT_LEAST" || comparison === "GREATER_THAN_OR_EQUAL" ? Math.ceil(target) : null;
    const weekly = String(rule?.metric ?? "").trim().toLowerCase() === "nft_sales_7d";
    return {
      kind, kicker: `GENESIS 625 SALES · ${weekly ? "WEEKLY" : "DAILY"}`,
      left: { text: `${GENESIS_SUPPLY} Claws in the collection` },
      ...(needed === null || needed < 1 ? {} : { right: { text: "Needs ", strong: `${needed} ${needed === 1 ? "sale" : "sales"}`, tone: "gold" as const } }),
    };
  }
  if (kind === "pulse") {
    const score = finite(snap.score);
    const label = text(snap.label);
    return {
      kind, kicker: "ASSET CHAIN PULSE · DAILY",
      left: score === null ? { text: "Pulse runs from 0 to 100" } : { text: "Pulse at listing ", strong: String(Math.round(score)), after: label ? ` · ${label}` : "" },
      ...(target === null ? {} : { right: { text: "Target ", strong: String(target), tone: "cyan" as const } }),
      bar: { fill: score === null ? 0 : Math.max(0, Math.min(100, score)), ...(target === null ? {} : { marker: Math.max(0, Math.min(100, target)) }) },
    };
  }
  const lastUsd = finite(snap.lastUsd);
  const lastAt = text(snap.lastAt);
  const symbol = text(snap.lastSymbol);
  const side = text(snap.lastSide);
  const hasSnap = Object.keys(snap).length > 0;
  return {
    kind, kicker: "WHALE TRADES · DAILY",
    left: lastUsd !== null
      ? { text: "Last whale: ", strong: [usd(lastUsd), symbol, side?.toLowerCase()].filter(Boolean).join(" ") }
      : { text: hasSnap ? "No trade of $500 or more in the last 7 days" : "Counts single trades of $500 or more" },
    ...(lastUsd !== null && lastAt ? { boxDate: formatDate(lastAt) } : {}),
  };
}
