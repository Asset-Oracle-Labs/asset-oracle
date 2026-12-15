import { useCallback, useEffect, useState } from "react";
import { runWithTransition } from "../ui/transition";

/**
 * A page tab that lives in the address bar, so a refresh or a shared link opens the same tab:
 * /admin/validators, /validators/finalization, /referrals/leaderboards, /portfolio/history…
 *
 * `depth` is the path segment that holds this tab (1 = /page/<tab>, 2 = /page/<section>/<tab>).
 * When the address has no tab yet, the last tab chosen during this visit is used and written to
 * the address (without adding a Back step). Choosing a tab replaces the address, so Back still
 * leaves the page instead of stepping through tabs.
 */
const remembered = new Map<string, string>();

function segments(): string[] {
  return window.location.pathname.split("/").filter(Boolean);
}

function readTab<T extends string>(depth: number, allowed: readonly T[]): T | undefined {
  const value = decodeURIComponent(segments()[depth] ?? "");
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

function writeTab(depth: number, tab: string): void {
  const parts = segments().slice(0, depth);
  if (parts.length < depth) return; // Not on the page that owns this tab.
  const path = `/${[...parts, encodeURIComponent(tab)].join("/")}`;
  if (path !== window.location.pathname) {
    window.history.replaceState(window.history.state, "", `${path}${window.location.search}`);
  }
}

export function useRouteTab<T extends string>(key: string, allowed: readonly T[], fallback: T, depth = 1): [T, (next: T) => void] {
  const initial = (): T => readTab(depth, allowed) ?? ((remembered.get(key) as T | undefined) ?? fallback);
  const [tab, setTab] = useState<T>(initial);

  // Show the tab in the address as soon as the page opens.
  useEffect(() => {
    writeTab(depth, tab);
    // Only on mount and when the owning segment changes; later changes go through `choose`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depth]);

  // Back and Forward (or a link to another tab) update the tab.
  useEffect(() => {
    const sync = () => {
      const fromUrl = readTab(depth, allowed);
      if (fromUrl) setTab(fromUrl);
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [depth, allowed]);

  const choose = useCallback((next: T) => {
    remembered.set(key, next);
    runWithTransition(() => setTab(next), { fade: false });
    writeTab(depth, next);
  }, [key, depth]);

  return [tab, choose];
}

/**
 * Like useRouteTab, but the choice lives in the address's query string (?status=disputed), for views
 * inside a page whose path is already taken (a market's own page, the market list filters, panels).
 * The default value is left out of the address to keep links short.
 */
function readQuery<T extends string>(param: string, allowed: readonly T[]): T | undefined {
  const value = new URLSearchParams(window.location.search).get(param) ?? "";
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

function writeQuery(param: string, value: string, fallback: string): void {
  const params = new URLSearchParams(window.location.search);
  if (value === fallback) params.delete(param);
  else params.set(param, value);
  const query = params.toString();
  const next = `${window.location.pathname}${query ? `?${query}` : ""}`;
  if (next !== `${window.location.pathname}${window.location.search}`) {
    window.history.replaceState(window.history.state, "", next);
  }
}

export function useQueryTab<T extends string>(key: string, param: string, allowed: readonly T[], fallback: T): [T, (next: T) => void] {
  const [tab, setTab] = useState<T>(() => readQuery(param, allowed) ?? ((remembered.get(key) as T | undefined) ?? fallback));

  useEffect(() => {
    writeQuery(param, tab, fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param]);

  useEffect(() => {
    const sync = () => setTab(readQuery(param, allowed) ?? fallback);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [param, allowed, fallback]);

  const choose = useCallback((next: T) => {
    remembered.set(key, next);
    runWithTransition(() => setTab(next), { fade: false });
    writeQuery(param, next, fallback);
  }, [key, param, fallback]);

  return [tab, choose];
}
