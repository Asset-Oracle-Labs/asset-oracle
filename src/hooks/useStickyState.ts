import { useCallback, useState } from "react";

// View choices (tab, filter, sort) for this visit. They survive leaving a page and coming back,
// and are forgotten when the site is closed.
const memory = new Map<string, unknown>();

/** Like useState, but the value is kept for this visit under `key` when the page is left. */
export function useStickyState<T>(key: string, initial: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => (memory.has(key) ? (memory.get(key) as T) : initial));
  const update = useCallback((next: T) => {
    memory.set(key, next);
    setValue(next);
  }, [key]);
  return [value, update];
}
