import { useMemo, useState } from "react";
import { useSettings } from "../settings/SettingsContext";
import { LANGUAGES, type Language, type Settings } from "../settings/settingsStore";
import { POPULAR_CURRENCIES, currencyName, defaultCurrencyFor } from "../settings/currencies";
import { t } from "../i18n/t";
import BrandedSelect from "../components/BrandedSelect";
import "./settingsPage.css";
import { NETWORK } from "../config/network";

type SettingsPageProps = { onOpenPortfolio: () => void };

/** Display settings (Milestone 2): currency, language, odds, times, quick stakes, data saver, hidden balances. */
export default function SettingsPage({ onOpenPortfolio }: SettingsPageProps) {
  const { settings, update, rates, country } = useSettings();
  const [savedNote, setSavedNote] = useState(false);
  const [quickText, setQuickText] = useState(settings.quickStakes.join(", "));

  function save(patch: Partial<Settings>) {
    update(patch);
    setSavedNote(true);
    window.setTimeout(() => setSavedNote(false), 1_500);
  }

  const allCurrencies = useMemo(() => {
    const codes = Object.keys(rates?.rates ?? {}).filter((code) => /^[A-Z]{3}$/.test(code));
    const popular = new Set<string>(POPULAR_CURRENCIES);
    return codes.filter((code) => !popular.has(code)).sort();
  }, [rates]);

  const autoCurrency = defaultCurrencyFor(country);

  return (
    <section className="page-section settings-page" aria-labelledby="settings-title">
      <header className="settings-head">
        <h1 id="settings-title">{t("settings.title")}</h1>
        <p>{t("settings.intro")}</p>
        {savedNote && <span className="settings-saved" role="status">{t("settings.saved")}</span>}
      </header>

      {/* Local money amounts are mainnet only (owner, 21 Dec 2026), so testnet has no currency choice. */}
      {!NETWORK.isTestnet && (
        <div className="settings-card">
          <label htmlFor="set-currency">{t("settings.currency")}</label>
          <BrandedSelect
            id="set-currency"
            ariaLabel={t("settings.currency")}
            value={settings.currency}
            onChange={(value) => save({ currency: value })}
            options={[
              { value: "auto", label: t("settings.currencyAuto", { currency: autoCurrency }) },
              { value: "USDT", label: "USDT" },
              ...[...POPULAR_CURRENCIES, ...allCurrencies].map((code) => ({ value: code, label: `${code} · ${currencyName(code)}` })),
            ]}
          />
          <small>{t("settings.currencyHelp")}</small>
          <small><a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">{t("settings.ratesCredit")}</a></small>
        </div>
      )}

      <div className="settings-card">
        <label htmlFor="set-language">{t("settings.language")}</label>
        <BrandedSelect
          id="set-language"
          ariaLabel={t("settings.language")}
          value={settings.language}
          onChange={(value) => save({ language: value as Language })}
          options={LANGUAGES.map((item) => ({ value: item.code, label: item.name }))}
        />
        <small>{t("settings.languageHelp")}</small>
      </div>

      <fieldset className="settings-card">
        <legend>{t("settings.theme")}</legend>
        <label className="settings-choice"><input type="radio" name="theme" checked={settings.theme === "light"} onChange={() => save({ theme: "light", themePicked: true })} /> {t("settings.themeLight")}</label>
        <label className="settings-choice"><input type="radio" name="theme" checked={settings.theme === "dark"} onChange={() => save({ theme: "dark", themePicked: true })} /> {t("settings.themeDark")}</label>
        <label className="settings-choice"><input type="radio" name="theme" checked={settings.theme === "system"} onChange={() => save({ theme: "system", themePicked: true })} /> {t("settings.themeSystem")}</label>
      </fieldset>

      <fieldset className="settings-card">
        <legend>{t("settings.odds")}</legend>
        <label className="settings-choice"><input type="radio" name="odds" checked={settings.oddsFormat === "percent"} onChange={() => save({ oddsFormat: "percent" })} /> {t("settings.oddsPercent")}</label>
        <label className="settings-choice"><input type="radio" name="odds" checked={settings.oddsFormat === "multiplier"} onChange={() => save({ oddsFormat: "multiplier" })} /> {t("settings.oddsMultiplier")}</label>
      </fieldset>

      <fieldset className="settings-card">
        <legend>{t("settings.time")}</legend>
        <label className="settings-choice"><input type="radio" name="time" checked={settings.timeDisplay === "lagos"} onChange={() => save({ timeDisplay: "lagos" })} /> {t("settings.timeLagos")}</label>
        <label className="settings-choice"><input type="radio" name="time" checked={settings.timeDisplay === "device"} onChange={() => save({ timeDisplay: "device" })} /> {t("settings.timeDevice")}</label>
      </fieldset>

      <div className="settings-card">
        <label htmlFor="set-quick">{t("settings.quick")}</label>
        <input
          id="set-quick"
          inputMode="decimal"
          value={quickText}
          onChange={(event) => setQuickText(event.target.value.replace(/[^0-9., ]/g, ""))}
          onBlur={() => {
            const amounts = quickText.split(/[ ,]+/).map(Number).filter((value) => Number.isFinite(value) && value > 0);
            save({ quickStakes: amounts });
            setQuickText((amounts.length ? amounts : settings.quickStakes).slice(0, 4).join(", "));
          }}
        />
        <small>{t("settings.quickHelp")}</small>
      </div>

      <div className="settings-card">
        <label className="settings-toggle">
          <input type="checkbox" checked={settings.dataSaver} onChange={(event) => save({ dataSaver: event.target.checked })} />
          <span><strong>{t("settings.dataSaver")}</strong><small>{t("settings.dataSaverHelp")}</small></span>
        </label>
        <label className="settings-toggle">
          <input type="checkbox" checked={settings.hideBalances} onChange={(event) => save({ hideBalances: event.target.checked })} />
          <span><strong>{t("settings.hideBalances")}</strong><small>{t("settings.hideBalancesHelp")}</small></span>
        </label>
      </div>

      <div className="settings-card">
        <h2>{t("settings.more")}</h2>
        <button type="button" className="settings-link" onClick={onOpenPortfolio}>{t("settings.responsible")} →</button>
        <button type="button" className="settings-link" onClick={onOpenPortfolio}>{t("settings.telegram")} →</button>
      </div>
    </section>
  );
}
