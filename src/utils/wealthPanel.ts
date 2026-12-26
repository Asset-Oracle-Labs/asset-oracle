import type { DataPanelModel } from "../components/MarketDataPanel";
import { formatNumber } from "./intlCache";

/** A person's net worth in billions of US dollars, like "$28.6 billion" (the market's question uses this). */
export function billionsText(value: number): string {
  return `$${formatNumber(value, "en-US", { maximumFractionDigits: 2 })} billion`;
}

/** The same figure short enough for the card's big number, like "$28.6B". */
export function billionsShort(value: number): string {
  return `$${formatNumber(value, "en-US", { maximumFractionDigits: 2 })}B`;
}

/** "abdul-samad-rabiu" becomes "Abdul Samad Rabiu". */
function nameFromKey(key: string): string {
  return key.split("-").filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
}

/**
 * Wealth people with a photo in public/people/<key>.webp (256×256, white background, shown in a circle like public/logos). Each one must
 * be a photo Asset Oracle may use, with its credit in public/people/CREDITS.md. Anyone not listed shows initials.
 */
export const WEALTH_PHOTOS: ReadonlySet<string> = new Set<string>([
  "elon-musk",
  "jeff-bezos",
  "mark-zuckerberg",
  "larry-page",
  "michael-dell",
  "aliko-dangote",
  "abdul-samad-rabiu",
  "mike-adenuga",
  "femi-otedola",
  "othman-benjelloun",
  "strive-masiyiwa",
  "changpeng-zhao",
  "paolo-ardoino",
  "chris-larsen",
  "justin-sun",
  "brian-armstrong",
  "pavel-durov",
]);

function wealthPerson(query: Record<string, unknown>): string | null {
  const person = typeof query.person === "string" ? query.person.trim() : "";
  return /^[a-z][a-z-]{1,40}$/.test(person) ? person : null;
}

/** The person's photo for a Wealth market, or null when there is none yet. */
export function wealthPhotoOf(source: string, query: Record<string, unknown>): { url: string; alt: string } | null {
  const person = wealthPerson(query);
  if (source !== "official-release" || !person || !WEALTH_PHOTOS.has(person)) return null;
  return { url: `/people/${person}.webp`, alt: nameFromKey(person) };
}

/**
 * RWA > Wealth markets ("Will X be worth more than $N billion on Forbes?", owner 26 Dec 2026): validator-decided
 * (official-release) with the person and the week's line saved in the market's query. The card shows one short tag,
 * the person's photo (initials until there is one) and name on one line, and the line as its big number. The
 * market's own target (1) is only its YES/NO outcome and is never shown, and there is no chart (no free net-worth
 * feed). Null for every other market.
 */
export function wealthPanelOf(source: string, query: Record<string, unknown>): Omit<DataPanelModel, "accent"> | null {
  const person = wealthPerson(query);
  const line = query.lineBillions;
  if (source !== "official-release" || !person || typeof line !== "number" || !Number.isFinite(line) || line <= 0) {
    return null;
  }
  return {
    tag: "Net worth · Forbes",
    source: "",
    title: nameFromKey(person),
    subtitle: "",
    headline: { label: "Line", value: billionsShort(line) },
    targetText: billionsText(line),
    formatValue: billionsShort,
    variant: "wealth",
  };
}
