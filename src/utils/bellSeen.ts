/**
 * What the bell counts as new (owner's request, 28 Dec 2026: the number goes away once the bell is opened).
 *
 * Two marks are kept on this device. `keys`: the items that were in the bell when it was opened. `at`: when the bell
 * was last opened. Anything with a time at or before `at` is seen, even if its key changed since (a day's points item
 * gets a new key each time more points come in) or fell out of the kept list of keys. Items with no time (markets you
 * follow, results under review) go by key alone.
 * The server keeps the same two marks per wallet (29 Dec 2026), because some phone wallets' built-in browsers don't keep
 * what the site saves on the device. The bell goes by both together (`combineSeen`).
 */

export type SeenState = { keys: Set<string>; at: number };
export type Seeable = { key: string; at?: string };

export const SEEN_KEYS_LIMIT = 300;

/** Pure: whether one bell item is already seen. */
export function isSeen(item: Seeable, seen: SeenState): boolean {
  if (seen.keys.has(item.key)) return true;
  if (!item.at) return false;
  const time = Date.parse(item.at);
  return Number.isFinite(time) && time <= seen.at;
}

/** Pure: how many of `items` are new. */
export function unseenCount(items: readonly Seeable[], seen: SeenState): number {
  return items.filter((item) => !isSeen(item, seen)).length;
}

/**
 * Pure: the marks after the bell is opened at `now` with `items` in it. The keys of the items in the bell go last,
 * so trimming to the limit only ever drops keys that are no longer in the bell.
 */
export function markSeen(seen: SeenState, items: readonly Seeable[], now: number): SeenState {
  const current = new Set(items.map((item) => item.key));
  const kept = [...seen.keys].filter((key) => !current.has(key));
  const keys = [...kept, ...current].slice(-SEEN_KEYS_LIMIT);
  return { keys: new Set(keys), at: Math.max(seen.at, now) };
}

/** Pure: the server's marks for the wallet as the bell's own. Missing or unreadable marks count as nothing seen. */
export function serverSeen(seen: { at: string | null; keys: readonly string[] } | null | undefined): SeenState {
  const at = seen?.at ? Date.parse(seen.at) : 0;
  return { keys: new Set(seen?.keys ?? []), at: Number.isFinite(at) ? at : 0 };
}

/** Pure: seen on this device or on the server. */
export function combineSeen(device: SeenState, server: SeenState): SeenState {
  if (server.at === 0 && server.keys.size === 0) return device;
  return { keys: new Set([...device.keys, ...server.keys]), at: Math.max(device.at, server.at) };
}

/** Pure: the marks read back from storage. Anything unreadable counts as nothing seen. */
export function parseSeen(rawKeys: string | null, rawAt: string | null): SeenState {
  let keys = new Set<string>();
  try {
    const list = JSON.parse(rawKeys ?? "[]") as unknown;
    if (Array.isArray(list)) keys = new Set(list.filter((key): key is string => typeof key === "string"));
  } catch { /* nothing seen */ }
  const at = Number(rawAt);
  return { keys, at: Number.isFinite(at) && at > 0 ? at : 0 };
}
