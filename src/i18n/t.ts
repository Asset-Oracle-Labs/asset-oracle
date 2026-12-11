import { currentSettings, type Language } from "../settings/settingsStore";
import { EN, MESSAGES, type MessageKey } from "./messages";

/** Pure: the text for a key in a language, with {name} values filled in; English when the language lacks it. */
export function translate(language: Language, key: MessageKey, values: Record<string, string | number> = {}): string {
  const text = MESSAGES[language]?.[key] ?? EN[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

/** The text in the visitor's chosen language. Components re-render when settings change (the app reads them). */
export function t(key: MessageKey, values?: Record<string, string | number>): string {
  return translate(currentSettings().language, key, values);
}

/** A page name in the menu ("Markets"), translated when there is a translation. */
export function navLabel(page: string): string {
  const key = `nav.${page}` as MessageKey;
  return key in EN ? t(key) : page;
}
