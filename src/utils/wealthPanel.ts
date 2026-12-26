import type { DataPanelModel } from "../components/MarketDataPanel";
import { formatNumber } from "./intlCache";

/** A person's net worth in billions of US dollars, like "$28.6 billion". */
export function billionsText(value: number): string {
  return `$${formatNumber(value, "en-US", { maximumFractionDigits: 2 })} billion`;
}

/** "abdul-samad-rabiu" becomes "Abdul Samad Rabiu". */
function nameFromKey(key: string): string {
  return key.split("-").filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
}

/**
 * RWA > Wealth markets ("Will X be worth more than $N billion on Forbes?", owner 26 Dec 2026): validator-decided
 * (official-release) with the person and the week's line saved in the market's query. The card shows the person's
 * name, their initials and the line; the market's own target (1) is only its YES/NO outcome and is never shown, and
 * there is no chart (no free net-worth feed). Null for every other market.
 */
export function wealthPanelOf(source: string, query: Record<string, unknown>): Omit<DataPanelModel, "accent"> | null {
  const person = typeof query.person === "string" ? query.person.trim() : "";
  const line = query.lineBillions;
  if (source !== "official-release" || !/^[a-z][a-z-]{1,40}$/.test(person) || typeof line !== "number" || !Number.isFinite(line) || line <= 0) {
    return null;
  }
  const text = billionsText(line);
  return {
    tag: "NET WORTH",
    source: "FORBES",
    title: nameFromKey(person),
    subtitle: "Forbes real-time net worth",
    headline: { label: "Line · above", value: text },
    targetText: text,
    formatValue: billionsText,
  };
}
