/**
 * Pure helpers for the owner's fingerprint check (passkeys). The backend decides who needs it; see
 * docs/ADMIN_PASSKEYS.md in the backend. These helpers only read its answers.
 */

export const PASSKEY_REQUIRED_CODE = "PASSKEY_REQUIRED";
/** Fired on window when the server refuses an owner action until the fingerprint check is done. */
export const PASSKEY_REQUIRED_EVENT = "asset-oracle:passkey-required";

export type AdminPasskey = {
  id: string;
  label: string;
  site: string;
  createdAt: string;
  lastUsedAt: string | null;
  synced: boolean | null;
};

export type AdminPasskeyStatus = {
  available: boolean;
  role: string | null;
  required: boolean;
  sessionVerified: boolean;
  recoveryUntil: string | null;
  canAdd: boolean;
  canRemove: boolean;
  maxPasskeys: number;
  passkeys: AdminPasskey[];
};

/**
 * What the admin page should show:
 * - "off": this wallet doesn't use the check (or the server is older and has no passkeys yet)
 * - "setup": no device yet; owner actions still work with the wallet alone
 * - "confirm": devices exist and this sign-in hasn't confirmed yet; the server refuses owner actions until it does
 * - "ready": confirmed for this sign-in
 */
export type PasskeyGate = "off" | "setup" | "confirm" | "ready";

export function passkeyGate(status: AdminPasskeyStatus | null): PasskeyGate {
  if (!status || !status.available) return "off";
  if (!status.required) return "setup";
  return status.sessionVerified ? "ready" : "confirm";
}

export function isPasskeyRequiredResponse(data: unknown): boolean {
  return Boolean(data && typeof data === "object" && (data as { code?: unknown }).code === PASSKEY_REQUIRED_CODE);
}

export function notifyPasskeyRequired(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PASSKEY_REQUIRED_EVENT));
}

/** A starting name for a new device, from the browser's description of itself. The owner can change it. */
export function guessDeviceName(userAgent: string): string {
  if (/iPhone/i.test(userAgent)) return "iPhone";
  if (/iPad/i.test(userAgent)) return "iPad";
  if (/Android/i.test(userAgent)) return /Mobile/i.test(userAgent) ? "Android phone" : "Android tablet";
  if (/Macintosh|Mac OS X/i.test(userAgent)) return "Mac";
  if (/Windows/i.test(userAgent)) return "Windows PC";
  if (/CrOS/i.test(userAgent)) return "Chromebook";
  if (/Linux/i.test(userAgent)) return "Linux computer";
  return "This device";
}

/** Plain words for what went wrong in the browser's passkey prompt. */
export function passkeyPromptError(error: unknown, adding: boolean): string {
  const name = (error as { name?: unknown } | null)?.name;
  const code = (error as { code?: unknown } | null)?.code;
  if (code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" || name === "InvalidStateError") return "This device is already added.";
  if (name === "NotAllowedError" || name === "AbortError") return "Cancelled or timed out. Try again.";
  if (name === "SecurityError") return "This site address can't use fingerprints. Open the admin page on the main site address.";
  if (name === "NotSupportedError") return adding ? "This device can't save a fingerprint for this site." : "This device can't do the fingerprint check.";
  const message = error instanceof Error ? error.message : "";
  return message && message.length <= 160 ? message : "The fingerprint check didn't finish. Try again.";
}

export function shortDate(iso: string | null): string {
  if (!iso) return "never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "unknown";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos", hour12: false }).format(date) + " WAT";
}
