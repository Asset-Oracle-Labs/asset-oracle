import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { API_BASE_URL } from "../config/env";
import { featureOn } from "../config/features";
import { DEFAULT_SETTINGS, LANGUAGES, SETTINGS_KEY, applyTheme, parseSettings, setCurrentSettings, type Settings } from "./settingsStore";
import { defaultCurrencyFor, localAmountText } from "./currencies";

type FxRates = { updatedAt: string; rates: Record<string, number> };
type SettingsValue = {
  enabled: boolean;
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  /** The currency in use: the chosen one, or the country's default for "auto". */
  displayCurrency: string;
  country: string | null;
  rates: FxRates | null;
  /** "≈ ₦14,570" for a USDT amount, or null. */
  local: (usdt: number) => string | null;
};

const SettingsContext = createContext<SettingsValue | null>(null);

function readSaved(): Settings {
  try { return parseSettings(window.localStorage.getItem(SETTINGS_KEY)); } catch { return { ...DEFAULT_SETTINGS }; }
}

/** Visitor settings (Milestone 2). With the "settings" switch off, defaults are used and nothing is saved. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const enabled = featureOn("settings");
  const [settings, setSettings] = useState<Settings>(() => (enabled ? readSaved() : { ...DEFAULT_SETTINGS }));
  setCurrentSettings(settings);

  const update = useCallback((patch: Partial<Settings>) => {
    if (!enabled) return;
    setSettings((previous) => {
      const next = parseSettings(JSON.stringify({ ...previous, ...patch }));
      try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* private mode: this visit only */ }
      setCurrentSettings(next);
      return next;
    });
  }, [enabled]);

  const geo = useQuery({
    queryKey: ["geo"],
    enabled: enabled && settings.currency === "auto",
    staleTime: 24 * 3_600_000,
    queryFn: async () => {
      const response = await fetch(`${API_BASE_URL}/api/geo`);
      const data = await response.json().catch(() => null) as { country?: string | null } | null;
      return data?.country ?? null;
    },
  });
  const country = geo.data ?? null;
  const displayCurrency = settings.currency === "auto" ? defaultCurrencyFor(country) : settings.currency;

  const fx = useQuery({
    queryKey: ["fx"],
    enabled: enabled && displayCurrency !== "USDT",
    staleTime: 3_600_000,
    queryFn: async (): Promise<FxRates> => {
      const response = await fetch(`${API_BASE_URL}/api/fx`);
      if (!response.ok) throw new Error("rates unavailable");
      return response.json() as Promise<FxRates>;
    },
  });
  const rates = fx.data ?? null;

  // The page language and the data saver follow the settings.
  useEffect(() => {
    const lang = LANGUAGES.find((item) => item.code === settings.language)?.htmlLang ?? "en";
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle("data-saver", settings.dataSaver);
  }, [settings.language, settings.dataSaver]);

  // Theme: Dark, Light, or the device's choice (and follow it if the device switches while the page is open).
  useEffect(() => {
    applyTheme(settings.theme);
    if (settings.theme !== "system" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const follow = () => applyTheme("system");
    media.addEventListener?.("change", follow);
    return () => media.removeEventListener?.("change", follow);
  }, [settings.theme]);

  const value = useMemo<SettingsValue>(() => ({
    enabled, settings, update, displayCurrency, country, rates,
    local: (usdt: number) => (enabled ? localAmountText(usdt, displayCurrency, rates?.rates) : null),
  }), [enabled, settings, update, displayCurrency, country, rates]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsValue {
  const value = useContext(SettingsContext);
  if (!value) {
    return {
      enabled: false, settings: DEFAULT_SETTINGS, update: () => undefined, displayCurrency: "USDT", country: null, rates: null, local: () => null,
    };
  }
  return value;
}

/** An amount in USDT shown as "•••• " when balances are hidden. */
export function useMaskedAmount(): (text: string) => string {
  const { settings } = useSettings();
  return (text: string) => (settings.hideBalances ? "••••" : text);
}
