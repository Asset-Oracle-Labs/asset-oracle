import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Owner's rule (21 Dec 2026): these show on mainnet only, never on the testnet site.
test("mainnet-only features stay hidden on testnet", () => {
  assert.match(source("src/components/MarketDetailPage.tsx"), /!NETWORK\.isTestnet && validOnchainMarketId && <PracticePanel/);
  assert.match(source("src/pages/StatsPage.tsx"), /!NETWORK\.isTestnet && <article><span><Award/);
  const keys = source("src/components/ApiKeysPanel.tsx");
  assert.match(keys, /!NETWORK\.isTestnet && <ApiPlanPanel/);
  assert.match(keys, /!NETWORK\.isTestnet && <AgentCreditsPanel/);
  assert.match(source("src/components/LocalAmount.tsx"), /if \(NETWORK\.isTestnet/);
  assert.match(source("src/pages/SettingsPage.tsx"), /!NETWORK\.isTestnet && \(\s*<div className="settings-card">\s*<label htmlFor="set-currency">/);
  assert.match(source("src/components/Portfolio.tsx"), /!NETWORK\.isTestnet && address && isAddress\(address\) && <ResponsiblePlayPanel/);
  const app = source("src/App.tsx");
  assert.match(app, /!NETWORK\.isTestnet && <RiskNotice \/>/);
  assert.match(app, /onOpenAgents=\{NETWORK\.isTestnet \? undefined :/);
  assert.match(source("src/pages/AgentsPage.tsx"), /!NETWORK\.isTestnet && \(\s*<div className="site-section">\s*<h2>No tap for every action/);
  const footer = source("src/components/Footer.tsx");
  assert.match(footer, /NETWORK\.isTestnet \? \[\] : \[\{ label: "Connect your AI"/);
  // Chains bar and partners band: mainnet only (owner, 21 Dec 2026).
  assert.match(footer, /\{!NETWORK\.isTestnet && <PartnerBand \/>\}/);
  assert.match(footer, /\{!NETWORK\.isTestnet && <ChainBar \/>\}/);
  assert.match(source("src/components/engagement/PredictorBoards.tsx"), /!NETWORK\.isTestnet && competition\.data\.prizes/);
});
