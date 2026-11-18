/**
 * Small, failure-tolerant storage for data that is safe to show again on the next visit.
 * Every read and write is wrapped, because storage can be full, disabled, or throw in
 * some in-app wallet browsers. Nothing secret is ever stored here.
 */
import { NETWORK } from "../config/network";

// Saved data belongs to one network and one market contract, so a new contract starts fresh.
const BASE = "asset-oracle:cache:v1:";
const PREFIX = `${BASE}${NETWORK.name}:${(NETWORK.marketManagerAddress ?? "none").toLowerCase()}:`;

// Remove data saved for an older contract once, so it can never show again.
try {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    for (let index = storage.length - 1; index >= 0; index--) {
      const key = storage.key(index);
      if (key && key.startsWith(BASE) && !key.startsWith(PREFIX)) storage.removeItem(key);
    }
  }
} catch {
  // Storage unavailable: nothing to clean.
}

type Stored<T> = { savedAt: number; value: T };

function storageFor(kind: "local" | "session"): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/** The stored value and when it was saved, or undefined when absent or older than maxAgeMs. */
export function readPersisted<T>(key: string, maxAgeMs: number, kind: "local" | "session" = "local"): Stored<T> | undefined {
  const storage = storageFor(kind);
  if (!storage) return undefined;
  try {
    const raw = storage.getItem(PREFIX + key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Stored<T>;
    if (!parsed || typeof parsed.savedAt !== "number" || Date.now() - parsed.savedAt > maxAgeMs) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

export function writePersisted<T>(key: string, value: T, kind: "local" | "session" = "local"): void {
  const storage = storageFor(kind);
  if (!storage) return;
  try {
    storage.setItem(PREFIX + key, JSON.stringify({ savedAt: Date.now(), value }));
  } catch {
    // Storage full or unavailable: the in-memory cache still works for this visit.
  }
}

/** JSON cannot hold bigint; store them as strings tagged so they come back as bigint. */
export function bigintReplacer(_key: string, value: unknown): unknown {
  return typeof value === "bigint" ? { __bigint: value.toString() } : value;
}

export function bigintReviver(_key: string, value: unknown): unknown {
  if (value && typeof value === "object" && "__bigint" in value) {
    const raw = (value as { __bigint: unknown }).__bigint;
    if (typeof raw === "string" && /^-?\d+$/.test(raw)) return BigInt(raw);
  }
  return value;
}
