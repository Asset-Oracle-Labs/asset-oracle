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

/** Account actions an assistant prepared: a comment, following a market, a practice pick, a limit or a break. */
export type AgentAccountPrefill = {
  /** Comment text, cut to the comment box's 280 characters. */
  comment: string | null;
  follow: boolean;
  practice: { yesSide: boolean; points: string } | null;
  /** A daily limit in whole tokens, or "none" to remove it. */
  limit: string | null;
  playBreak: { kind: "cool-off" | "exclusion"; days: number } | null;
};

export function readAgentAccount(search: string): AgentAccountPrefill {
  const none: AgentAccountPrefill = { comment: null, follow: false, practice: null, limit: null, playBreak: null };
  let params: URLSearchParams;
  try { params = new URLSearchParams(search); } catch { return none; }
  if (params.get("via") !== "agent") return none;
  const comment = (params.get("comment") ?? "").replace(/\s+/g, " ").trim().slice(0, 280);
  const practiceSide = params.get("practice")?.toLowerCase();
  const points = params.get("points")?.trim() ?? "";
  const limit = params.get("limit")?.trim() ?? "";
  const kind = params.get("break");
  const days = Number(params.get("days"));
  return {
    comment: comment.length >= 2 ? comment : null,
    follow: params.get("follow") === "1",
    practice: (practiceSide === "yes" || practiceSide === "no") && /^[1-9]\d{0,2}$/.test(points) && Number(points) <= 500
      ? { yesSide: practiceSide === "yes", points } : null,
    limit: limit === "none" || /^[1-9]\d{0,6}$/.test(limit) ? limit : null,
    playBreak: (kind === "cool-off" || kind === "exclusion") && Number.isInteger(days) && days > 0 && days <= 3650 ? { kind, days } : null,
  };
}

/** The line shown above fields an assistant filled in. */
/**
 * Deep security audit (12 Dec 2026), D16: anyone can share a real Asset Oracle link with a big amount filled in, for
 * example on a market they have moved. From this amount up, the page says plainly that the link chose it.
 */
export const LINK_AMOUNT_WARNING_TOKENS = 100;

/** The warning to show while the amount box still holds a large amount that came from the link, or null. */
export function linkAmountWarning(prefilled: string | null, current: string, threshold = LINK_AMOUNT_WARNING_TOKENS): string | null {
  if (prefilled === null || current.trim() !== prefilled || !(Number(prefilled) >= threshold)) return null;
  return `The amount ${prefilled} came from the link you opened, not from you. Whoever made the link chose it, so check it's what you want before you confirm.`;
}

/**
 * Full security audit (12 Dec 2026), N9: anyone can share a real Asset Oracle link that fills in a comment, so a
 * person could post someone else's words under their own wallet. A link's comment is shown as a draft beside the
 * box, never typed into it: the person must choose to use it and then press Post.
 */
export const LINK_COMMENT_WARNING = "This comment came from the link you opened, not from you. Whoever made the link wrote it, and if you post it, it shows under your wallet for everyone. Read it first. Nothing is posted unless you choose Use this text and then press Post.";

export const AGENT_PREFILL_NOTE = "Your AI assistant filled this in. Check it here, then confirm in your own wallet. Nothing is sent until you do.";

/**
 * The chain a link names with `chain=N` (mainnet: 56 BNB Smart Chain or 8453 Base), when it is one this build can
 * switch to. The site runs on the wallet's chain, so the page asks the person to switch before they confirm.
 */
export function readLinkChain(search: string, switchable: readonly number[]): number | null {
  const raw = new URLSearchParams(search).get("chain")?.trim() ?? "";
  if (!/^[1-9][0-9]{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return switchable.includes(id) ? id : null;
}
