/**
 * Owllet Pay widget helpers (Add money and Cash out). Pure, so they can be tested without a browser.
 * Owllet's widget is framed from https://pay.owlletpay.com and reports progress with postMessage.
 */
export const OWLLET_WIDGET_ORIGIN = "https://pay.owlletpay.com";
/** If Owllet's "ready" message hasn't arrived after this long, offer a reload (Owllet's own advice). */
export const OWLLET_READY_TIMEOUT_MS = 30_000;
/** Chains Owllet serves (BNB Smart Chain and Base). Asset Chain isn't supported by Owllet yet. */
export const OWLLET_CHAIN_IDS: readonly number[] = [56, 8453];

export type OwlletDirection = "add" | "cashout";

/** Only Owllet's own widget page may be framed, whatever the backend answers. */
export function isOwlletWidgetUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.origin === OWLLET_WIDGET_ORIGIN && url.pathname === "/widget" && url.searchParams.has("session");
  } catch {
    return false;
  }
}

/** The widget address with the site's theme. */
export function owlletWidgetSrc(value: string, theme: "dark" | "light"): string {
  const url = new URL(value);
  url.searchParams.set("theme", theme);
  return url.toString();
}

export type OwlletWidgetEvent =
  | { kind: "ready" }
  | { kind: "status"; status: string }
  | { kind: "completed" }
  | { kind: "failed" }
  | { kind: "tracking_error" }
  | { kind: "kyc_required" };

/** Read a postMessage from the widget. Anything not from Owllet's own page is ignored. */
export function parseOwlletMessage(origin: string, data: unknown): OwlletWidgetEvent | null {
  if (origin !== OWLLET_WIDGET_ORIGIN || !data || typeof data !== "object") return null;
  const message = data as { source?: unknown; event?: unknown; status?: unknown; data?: { status?: unknown } };
  if (message.source !== "owlletpay-widget" || typeof message.event !== "string") return null;
  switch (message.event) {
    case "owlletpay:ready": return { kind: "ready" };
    case "owlletpay:completed": return { kind: "completed" };
    case "owlletpay:failed": return { kind: "failed" };
    case "owlletpay:tracking_error": return { kind: "tracking_error" };
    case "owlletpay:kyc_required": return { kind: "kyc_required" };
    case "owlletpay:status": {
      const status = typeof message.status === "string" ? message.status : typeof message.data?.status === "string" ? message.data.status : "";
      return status ? { kind: "status", status } : null;
    }
    default: return null;
  }
}
