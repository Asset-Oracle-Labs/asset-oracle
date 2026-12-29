import { useId } from "react";

export type EconomicIconKind =
  | { type: "currency"; code: string }
  | { type: "yield" }
  | { type: "oil" }
  | { type: "volatility" }
  // US official data (BLS releases and FRED series), each with its own designed picture in public/economics.
  | { type: "data"; topic: EconomicDataTopic };

/** Designed badge pictures in public/economics/<topic>.webp. */
export type EconomicDataTopic =
  | "inflation" | "core-inflation" | "unemployment" | "jobs" | "ppi"
  // FRED series (owner, 29 Dec 2026): drawn badges in the same gold-ring style.
  | "treasury-3m" | "treasury-2y" | "treasury-5y" | "treasury-10y" | "treasury-30y" | "yield-gap"
  | "inflation-expectations-5y" | "inflation-expectations-10y" | "sofr" | "fed-rate" | "gdp" | "job-openings"
  | "retail-sales" | "industrial-output" | "jobless-claims" | "continuing-claims" | "weekly-index"
  | "mortgage-30y" | "mortgage-15y" | "financial-stress"
  // RWA > Real estate (owner, 29 Dec 2026).
  | "home-prices" | "housing-starts" | "new-home-sales"
  // Official releases (owner, 29 Dec 2026).
  | "kenya-inflation" | "nigeria-inflation" | "ghana-inflation" | "south-africa-inflation" | "official-release";

type CoinPalette = { symbol: string; light: string; mid: string; dark: string; ink: string; label: string };

const CURRENCY_PALETTES: Record<string, CoinPalette> = {
  USD: { symbol: "$", light: "#7be07b", mid: "#1f9d1f", dark: "#0b5c0b", ink: "#ffffff", label: "US dollar" },
  EUR: { symbol: "€", light: "#9fb8ff", mid: "#1f3fbf", dark: "#0b1e6e", ink: "#ffd400", label: "Euro" },
  GBP: { symbol: "£", light: "#9fb8ff", mid: "#1f3fbf", dark: "#0b1e6e", ink: "#ffffff", label: "British pound" },
  EGP: { symbol: "E£", light: "#f0a0a0", mid: "#c0392b", dark: "#5c1010", ink: "#ffffff", label: "Egyptian pound" },
  CNY: { symbol: "¥", light: "#ff9b8a", mid: "#d42a1f", dark: "#6e1d14", ink: "#ffde00", label: "Chinese yuan" },
  NGN: { symbol: "₦", light: "#7be0a4", mid: "#1f9d57", dark: "#0b5c30", ink: "#ffffff", label: "Nigerian naira" },
  GHS: { symbol: "₵", light: "#ffe58a", mid: "#e9b100", dark: "#8a6500", ink: "#3b2a00", label: "Ghanaian cedi" },
  ZAR: { symbol: "R", light: "#86dcc8", mid: "#16856f", dark: "#0a4a3f", ink: "#ffffff", label: "South African rand" },
  KES: { symbol: "KSh", light: "#ff9b8a", mid: "#c0392b", dark: "#6e1d14", ink: "#ffffff", label: "Kenyan shilling" },
};
const GENERIC_COIN: CoinPalette = { symbol: "$", light: "#d3dcee", mid: "#7287b0", dark: "#34456b", ink: "#ffffff", label: "Currency" };
const YIELD_COIN: CoinPalette = { symbol: "%", light: "#9fb8ff", mid: "#3b5bdb", dark: "#1b2a73", ink: "#ffffff", label: "Treasury yield" };

function Coin({ palette, uid }: { palette: CoinPalette; uid: string }) {
  const long = palette.symbol.length > 2;
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-face`} x1="14%" y1="8%" x2="86%" y2="92%">
          <stop offset="0" stopColor={palette.light} />
          <stop offset="0.55" stopColor={palette.mid} />
          <stop offset="1" stopColor={palette.dark} />
        </linearGradient>
        <linearGradient id={`${uid}-edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.mid} />
          <stop offset="1" stopColor={palette.dark} />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="19" ry="3.2" fill="rgba(0,0,0,0.28)" />
      <circle cx="32" cy="34" r="26" fill={`url(#${uid}-edge)`} />
      <circle cx="32" cy="30" r="26" fill={`url(#${uid}-face)`} />
      <circle cx="32" cy="30" r="21.5" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" />
      <circle cx="32" cy="30" r="19.6" fill="none" stroke="rgba(0,0,0,0.2)" strokeWidth="1" />
      <ellipse cx="23" cy="16" rx="13" ry="6" fill="rgba(255,255,255,0.34)" transform="rotate(-24 23 16)" />
      <text x="33" y={long ? 36 : 39.5} textAnchor="middle" fontSize={long ? 15 : 25} fontWeight="800"
        fontFamily="system-ui, 'Segoe UI', Roboto, sans-serif" fill="rgba(0,0,0,0.3)">{palette.symbol}</text>
      <text x="32" y={long ? 35 : 38.5} textAnchor="middle" fontSize={long ? 15 : 25} fontWeight="800"
        fontFamily="system-ui, 'Segoe UI', Roboto, sans-serif" fill={palette.ink}>{palette.symbol}</text>
    </>
  );
}

function Barrel({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1d2230" />
          <stop offset="0.35" stopColor="#5b667f" />
          <stop offset="0.6" stopColor="#3a4358" />
          <stop offset="1" stopColor="#171b27" />
        </linearGradient>
        <linearGradient id={`${uid}-top`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8d99b3" />
          <stop offset="1" stopColor="#3a4358" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="19" ry="3.2" fill="rgba(0,0,0,0.28)" />
      <path d="M13 14 C10 26 10 42 13 54 C20 59 44 59 51 54 C54 42 54 26 51 14 Z" fill={`url(#${uid}-body)`} />
      <path d="M11.6 26 C22 31 42 31 52.4 26" fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth="2.2" />
      <path d="M11.2 42 C22 47 42 47 52.8 42" fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth="2.2" />
      <path d="M11.6 24.6 C22 29.6 42 29.6 52.4 24.6" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
      <ellipse cx="32" cy="14" rx="19" ry="6" fill={`url(#${uid}-top)`} />
      <ellipse cx="32" cy="14" rx="14" ry="3.8" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
      <path d="M32 31 C27.5 37.5 26.6 41 29 44.6 C31 47.6 35 47.6 37 44.6 C39.4 41 36.5 37.5 32 31 Z" fill="#f4a300" />
      <path d="M30.4 39.4 C29.6 41 29.8 42.6 31 43.6" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.3" strokeLinecap="round" />
    </>
  );
}

function Gauge({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-face`} x1="14%" y1="8%" x2="86%" y2="92%">
          <stop offset="0" stopColor="#4a5470" />
          <stop offset="1" stopColor="#161a28" />
        </linearGradient>
        <linearGradient id={`${uid}-edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#262c40" />
          <stop offset="1" stopColor="#0c0f19" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="19" ry="3.2" fill="rgba(0,0,0,0.28)" />
      <circle cx="32" cy="34" r="26" fill={`url(#${uid}-edge)`} />
      <circle cx="32" cy="30" r="26" fill={`url(#${uid}-face)`} />
      <circle cx="32" cy="30" r="22" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
      <path d="M14 36 A18 18 0 0 1 23 20.4" fill="none" stroke="#2ecc71" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M24.2 19.8 A18 18 0 0 1 39.8 19.8" fill="none" stroke="#f5b82e" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M41 20.4 A18 18 0 0 1 50 36" fill="none" stroke="#e5484d" strokeWidth="4.6" strokeLinecap="round" />
      <line x1="32" y1="36" x2="40.4" y2="24.2" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="32" cy="36" r="3.6" fill="#ffffff" />
      <circle cx="32" cy="36" r="1.5" fill="#161a28" />
      <ellipse cx="22" cy="14" rx="12" ry="5" fill="rgba(255,255,255,0.18)" transform="rotate(-24 22 14)" />
    </>
  );
}

export function economicIconLabel(kind: EconomicIconKind): string {
  switch (kind.type) {
    case "currency": return `${CURRENCY_PALETTES[kind.code]?.label ?? kind.code} coin`;
    case "yield": return "Treasury yield";
    case "oil": return "Crude oil barrel";
    case "volatility": return "Volatility gauge";
    case "data": return DATA_LABELS[kind.topic];
  }
}

const DATA_LABELS: Record<EconomicDataTopic, string> = {
  inflation: "Inflation", "core-inflation": "Core inflation", unemployment: "Unemployment", jobs: "Jobs", ppi: "Producer prices",
  "treasury-3m": "3-month Treasury bill", "treasury-2y": "2-year Treasury", "treasury-5y": "5-year Treasury",
  "treasury-10y": "10-year Treasury", "treasury-30y": "30-year Treasury", "yield-gap": "10-year minus 2-year gap",
  "inflation-expectations-5y": "5-year inflation expectations", "inflation-expectations-10y": "10-year inflation expectations",
  sofr: "Overnight lending rate", "fed-rate": "Fed interest rate", gdp: "GDP growth", "job-openings": "Job openings",
  "retail-sales": "Retail sales", "industrial-output": "Industrial output", "jobless-claims": "New jobless claims",
  "continuing-claims": "Continuing jobless claims", "weekly-index": "Weekly economic index",
  "mortgage-30y": "30-year mortgage rate", "mortgage-15y": "15-year mortgage rate", "financial-stress": "Financial stress",
  "home-prices": "US home prices", "housing-starts": "US housing starts", "new-home-sales": "US new home sales",
  "kenya-inflation": "Kenya inflation", "nigeria-inflation": "Nigeria inflation", "ghana-inflation": "Ghana inflation",
  "south-africa-inflation": "South Africa inflation", "official-release": "Official release",
};

/** Currencies with a designed 3D coin picture (public/currency/<code>.webp); others fall back to the drawn coin. */
const CURRENCY_IMAGES = new Set(["USD", "EUR", "GBP", "NGN", "GHS", "KES", "ZAR", "EGP", "CNY"]);

/** A small 3D-style illustration for Economics markets: a designed coin picture for major currencies, otherwise drawn in SVG. */
export default function EconomicIcon({ kind, size }: { kind: EconomicIconKind; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const dimension = size ? { width: size, height: size } : { width: "100%", height: "100%" };
  if (kind.type === "data") {
    return (
      <img src={`/economics/${kind.topic}.webp`} alt={economicIconLabel(kind)} {...dimension}
        style={{ objectFit: "contain", display: "block" }} loading="lazy" decoding="async" />
    );
  }
  if (kind.type === "currency" && CURRENCY_IMAGES.has(kind.code)) {
    return (
      <img
        src={`/currency/${kind.code.toLowerCase()}.webp`}
        alt={economicIconLabel(kind)}
        {...dimension}
        style={{ objectFit: "contain", display: "block" }}
        loading="lazy"
        decoding="async"
      />
    );
  }
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={economicIconLabel(kind)} {...dimension}>
      {kind.type === "currency" && <Coin uid={uid} palette={CURRENCY_PALETTES[kind.code] ?? { ...GENERIC_COIN, symbol: kind.code.slice(0, 3), label: kind.code }} />}
      {kind.type === "yield" && <Coin uid={uid} palette={YIELD_COIN} />}
      {kind.type === "oil" && <Barrel uid={uid} />}
      {kind.type === "volatility" && <Gauge uid={uid} />}
    </svg>
  );
}
