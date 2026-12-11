/**
 * Settings a visitor chooses (Milestone 2), saved in this browser only. When the "settings" switch is off (testnet by
 * default) every setting stays at its default, so the site looks exactly as before.
 */
export type Language = "en" | "es" | "fr" | "pt" | "sw" | "pcm";
export type Settings = {
  /** "auto" = from the visitor's country; "USDT" = no conversion; otherwise a currency code. */
  currency: string;
  language: Language;
  oddsFormat: "percent" | "multiplier";
  timeDisplay: "device" | "lagos";
  quickStakes: number[];
  dataSaver: boolean;
  hideBalances: boolean;
  /** Dark (the default again from 11 Dec 2026, owner's choice), Light (off-white), or follow the phone or computer. */
  theme: "dark" | "light" | "system";
  /**
   * True once the visitor picked a theme on the Settings page. Light was the default from 6 to 11 Dec 2026 and every
   * saved setting carried it, so a saved "light" without this mark was never a choice and now reads as Dark.
   */
  themePicked: boolean;
};

export const LANGUAGES: ReadonlyArray<{ code: Language; name: string; htmlLang: string }> = [
  { code: "en", name: "English", htmlLang: "en" },
  { code: "es", name: "Español", htmlLang: "es" },
  { code: "fr", name: "Français", htmlLang: "fr" },
  { code: "pt", name: "Português", htmlLang: "pt" },
  { code: "sw", name: "Kiswahili", htmlLang: "sw" },
  { code: "pcm", name: "Naijá (Pidgin)", htmlLang: "pcm" },
];

export const DEFAULT_SETTINGS: Settings = {
  currency: "auto",
  language: "en",
  oddsFormat: "percent",
  timeDisplay: "lagos",
  quickStakes: [2, 5, 10],
  dataSaver: false,
  hideBalances: false,
  theme: "dark",
  themePicked: false,
};

export const SETTINGS_KEY = "ao-settings-v1";

/** Pure: a saved value read safely; anything unexpected falls back to the default. */
export function parseSettings(raw: string | null): Settings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  let value: Record<string, unknown>;
  try { value = JSON.parse(raw) as Record<string, unknown>; } catch { return { ...DEFAULT_SETTINGS }; }
  const currency = typeof value.currency === "string" && /^(auto|USDT|[A-Z]{3})$/.test(value.currency) ? value.currency : DEFAULT_SETTINGS.currency;
  const language = LANGUAGES.some((item) => item.code === value.language) ? value.language as Language : DEFAULT_SETTINGS.language;
  const quick = Array.isArray(value.quickStakes)
    ? value.quickStakes.map(Number).filter((n) => Number.isFinite(n) && n >= 1 && n <= 100_000).slice(0, 4)
    : [];
  return {
    currency,
    language,
    oddsFormat: value.oddsFormat === "multiplier" ? "multiplier" : "percent",
    timeDisplay: value.timeDisplay === "device" ? "device" : "lagos",
    quickStakes: quick.length > 0 ? quick : [...DEFAULT_SETTINGS.quickStakes],
    dataSaver: value.dataSaver === true,
    hideBalances: value.hideBalances === true,
    ...parseTheme(value),
  };
}

/**
 * Pure: the saved theme. Dark unless the visitor picked Light or "Same as my device"; a "light" saved before
 * 11 Dec 2026 without the picked mark was the old default, so it becomes Dark. public/splash.js keeps the same rule.
 */
export function parseTheme(value: Record<string, unknown>): Pick<Settings, "theme" | "themePicked"> {
  const themePicked = value.themePicked === true;
  if (value.theme === "system" || (value.theme === "light" && themePicked)) return { theme: value.theme, themePicked };
  return { theme: "dark", themePicked: themePicked && value.theme === "dark" };
}

/** Pure: "62% YES" or "pays ≈ 1.6×". The multiplier ignores fees and changes until the market closes. */
export function oddsLabel(sharePercent: number, format: Settings["oddsFormat"]): string {
  if (format === "percent" || sharePercent <= 0) return `${sharePercent}%`;
  const multiple = 100 / sharePercent;
  return `${multiple >= 10 ? Math.round(multiple) : multiple.toFixed(1)}×`;
}

let current: Settings = { ...DEFAULT_SETTINGS };
/** The settings in force, for helpers outside React (time formatting). Kept in step by the provider. */
export function currentSettings(): Settings { return current; }
export function setCurrentSettings(next: Settings): void { current = next; }

/** Pure: the time zone for showing market times. */
export function displayTimeZone(settings: Settings): string | undefined {
  return settings.timeDisplay === "lagos" ? "Africa/Lagos" : undefined;
}

/** Pure: the theme to show: the saved choice, or the device's own when the choice is "system". */
export function resolveTheme(choice: Settings["theme"], deviceLight: boolean): "dark" | "light" {
  return choice === "system" ? (deviceLight ? "light" : "dark") : choice;
}

/** Puts the theme on the page (also before React starts, so the page never flashes the other theme). */
export function applyTheme(choice: Settings["theme"], doc: Document = document): void {
  const deviceLight = typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-color-scheme: light)").matches);
  const theme = resolveTheme(choice, deviceLight);
  doc.documentElement.dataset.theme = theme;
  doc.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#F7F5F0" : "#071A24");
}
