/**
 * Usernames and referral codes (owner, 21 Dec 2026). The same limits as the backend's services/profileRules.ts, so
 * the setup page can say what's wrong while someone types. The server checks again and decides what's taken.
 */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 15;
export const CODE_MIN = 5;
export const CODE_MAX = 8;

const RESERVED_PARTS = [
  "assetoracle", "admin", "support", "official", "moderator", "ambassador", "validator", "helpdesk", "customercare",
  "owllet", "anthropic", "claude",
];
const RESERVED_WHOLE = new Set([
  "asset", "oracle", "ao", "aoteam", "team", "staff", "owner", "founder", "ceo", "mod", "mods", "help", "system",
  "root", "null", "undefined", "anonymous", "everyone", "here", "you", "me", "dreazy", "dreazyempire", "treasury",
  "security", "verify", "markets", "referrals", "settings", "portfolio",
]);

export function isReservedName(value: string): boolean {
  const name = value.toLowerCase().replace(/_/g, "");
  return RESERVED_WHOLE.has(name) || RESERVED_PARTS.some((part) => name.includes(part));
}

/** Why a username can't be used, or null when it's fine to ask the server. */
export function usernameProblem(raw: string, allowReserved = false): string | null {
  const value = raw.trim();
  if (!value) return "Enter a username.";
  if (value.length < USERNAME_MIN || value.length > USERNAME_MAX) return `Usernames are ${USERNAME_MIN} to ${USERNAME_MAX} characters.`;
  if (!/^[A-Za-z0-9_]+$/.test(value)) return "Use letters, numbers and underscores only, with no spaces.";
  if (/^_|_$/.test(value) || value.includes("__")) return "Underscores can't come first, last or twice in a row.";
  if (/^0x/i.test(value)) return "Usernames can't start with 0x, so they never look like a wallet.";
  if (!allowReserved && isReservedName(value)) return "That name is kept for the Asset Oracle team. Pick another.";
  return null;
}

/** Why a referral code can't be used, or null when it's fine to ask the server. */
export function codeProblem(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "Enter a referral code.";
  if (value.length < CODE_MIN || value.length > CODE_MAX) return `Referral codes are ${CODE_MIN} to ${CODE_MAX} letters or numbers.`;
  if (!/^[A-Za-z0-9]+$/.test(value)) return "Use letters and numbers only, with no spaces or symbols.";
  if (isReservedName(value)) return "That code is kept for the Asset Oracle team. Pick another.";
  return null;
}

/** A first guess at a code from the username: its letters and numbers, at most 8, or "" when too short. */
export function suggestCode(username: string): string {
  const letters = username.replace(/[^A-Za-z0-9]/g, "").slice(0, CODE_MAX).toUpperCase();
  return letters.length >= CODE_MIN ? letters : "";
}

/** How a wallet shows on a leaderboard: "@chidi" when it has a username, else the short address. */
export function displayName(username: string | null | undefined, shortAddress: string): string {
  return username ? `@${username}` : shortAddress;
}

/** "6 days left" / "1 day left" / "less than a day left" until the deadline. */
export function timeLeft(until: string | null | undefined, now = Date.now()): string {
  if (!until) return "";
  const ms = new Date(until).getTime() - now;
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const days = Math.floor(ms / 86_400_000);
  if (days < 1) return "less than a day left";
  return days === 1 ? "1 day left" : `${days} days left`;
}
