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
};

export function readAgentPrefill(search: string): AgentPrefill {
  let params: URLSearchParams;
  try { params = new URLSearchParams(search); } catch { params = new URLSearchParams(); }
  const rawAmount = params.get("amount")?.trim() ?? "";
  const amount = /^\d{1,9}(\.\d{1,6})?$/.test(rawAmount) && Number(rawAmount) > 0 ? rawAmount : null;
  const dir = params.get("dir")?.toLowerCase();
  const tab = params.get("tab")?.toLowerCase();
  return {
    fromAgent: params.get("via") === "agent",
    amount,
    direction: dir === "up" || dir === "down" ? dir : null,
    tab: tab === "live" || tab === "mine" || tab === "settled" ? tab : null,
  };
}

/** The line shown above fields an assistant filled in. */
export const AGENT_PREFILL_NOTE = "Your AI assistant filled this in. Check it here, then confirm in your own wallet. Nothing is sent until you do.";
