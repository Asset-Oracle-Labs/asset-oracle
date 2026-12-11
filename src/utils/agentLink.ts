/**
 * Links that an AI assistant prepares through Asset Oracle's MCP server open the normal pages with some fields filled
 * in and `via=agent`. Nothing is sent: the person checks the fields and confirms in their own wallet, and every usual
 * check still runs. This reads those fields, accepting only plain values the page could show itself.
 */
export type AgentPrefill = {
  fromAgent: boolean;
  /** A plain decimal amount with at most 6 places, as typed into the amount box. */
  amount: string | null;
  /** Quick Rounds direction. */
  direction: "up" | "down" | null;
  /** Quick Rounds tab. */
  tab: "live" | "mine" | "settled" | null;
  /** Mainnet position exchange: cash out, buy now, or place an order at a price. */
  trade: "cashout" | "buynow" | "sell" | "buy" | null;
  /** Market side: YES or NO. */
  side: "yes" | "no" | null;
  /** Price per 1 of stake for an order, a plain decimal below 1. */
  price: string | null;
  /** Mainnet parlay picks (2 to 5), as market numbers and sides. */
  parlay: Array<{ marketId: string; yesSide: boolean }>;
};

/** "12y,15n,20y" → picks; anything else, a repeat, or more than 5 picks gives none. */
export function parseParlayPicks(raw: string | null): Array<{ marketId: string; yesSide: boolean }> {
  const text = raw?.trim().toLowerCase() ?? "";
  if (!text) return [];
  const parts = text.split(",");
  if (parts.length < 2 || parts.length > 5) return [];
  const picks: Array<{ marketId: string; yesSide: boolean }> = [];
  for (const part of parts) {
    const match = /^([1-9][0-9]{0,18})([yn])$/.exec(part.trim());
    if (!match || picks.some((pick) => pick.marketId === match[1])) return [];
    picks.push({ marketId: match[1], yesSide: match[2] === "y" });
  }
  return picks;
}

export function readAgentPrefill(search: string): AgentPrefill {
  let params: URLSearchParams;
  try { params = new URLSearchParams(search); } catch { params = new URLSearchParams(); }
  const rawAmount = params.get("amount")?.trim() ?? "";
  const amount = /^\d{1,9}(\.\d{1,6})?$/.test(rawAmount) && Number(rawAmount) > 0 ? rawAmount : null;
  const dir = params.get("dir")?.toLowerCase();
  const tab = params.get("tab")?.toLowerCase();
  const trade = params.get("trade")?.toLowerCase();
  const side = params.get("side")?.toLowerCase();
  const rawPrice = params.get("price")?.trim() ?? "";
  const price = /^0?\.\d{1,6}$/.test(rawPrice) && Number(rawPrice) > 0 && Number(rawPrice) < 1 ? rawPrice : null;
  return {
    fromAgent: params.get("via") === "agent",
    amount,
    direction: dir === "up" || dir === "down" ? dir : null,
    tab: tab === "live" || tab === "mine" || tab === "settled" ? tab : null,
    trade: trade === "cashout" || trade === "buynow" || trade === "sell" || trade === "buy" ? trade : null,
    side: side === "yes" || side === "no" ? side : null,
    price,
    parlay: parseParlayPicks(params.get("parlay")),
  };
}

/** A new market proposal an assistant checked against the rules (prepare_market_proposal), to fill the form with. */
export type AgentProposalDraft = {
  question: string;
  description: string;
  category: "Digital Assets" | "Sports" | "Economics" | "RWA" | "Regional";
  sport: "football" | "basketball" | "tennis" | "american-football" | null;
  /** ISO 8601 times, as the server checked them. */
  closesAt: string;
  resolvesAt: string;
  criteria: string;
};

const PROPOSAL_CATEGORIES = ["Digital Assets", "Sports", "Economics", "RWA", "Regional"] as const;
const PROPOSAL_SPORTS = ["football", "basketball", "tennis", "american-football"] as const;

/** The proposal in an assistant's link, or null. Text is kept within the form's limits; the server checks it again. */
export function readAgentProposal(search: string): AgentProposalDraft | null {
  let params: URLSearchParams;
  try { params = new URLSearchParams(search); } catch { return null; }
  if (params.get("via") !== "agent") return null;
  const text = (key: string, max: number) => (params.get(key) ?? "").trim().slice(0, max);
  const time = (key: string) => {
    const value = text(key, 40);
    return value && !Number.isNaN(Date.parse(value)) ? value : "";
  };
  const question = text("question", 240);
  if (!question) return null;
  const category = PROPOSAL_CATEGORIES.find((item) => item === params.get("category")) ?? "Digital Assets";
  const sport = category === "Sports" ? PROPOSAL_SPORTS.find((item) => item === params.get("sport")) ?? null : null;
  return {
    question,
    description: text("details", 2000),
    category,
    sport,
    closesAt: time("closes"),
    resolvesAt: time("resolves"),
    criteria: text("criteria", 2000),
  };
}

/** The line shown above fields an assistant filled in. */
export const AGENT_PREFILL_NOTE = "Your AI assistant filled this in. Check it here, then confirm in your own wallet. Nothing is sent until you do.";
