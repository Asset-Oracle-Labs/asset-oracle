import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { attackAttention, attentionItems, findingProgress, findingTotals, gatewayState, hourlySeries, relativeTime, type ChainSecurity, type ContractState, type SecurityReport } from "../src/utils/securityAttention.ts";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const hours = (h: number) => new Date(NOW + h * 3_600_000).toISOString();
const ALLOWANCE = "0x1111111111111111111111111111111111111111";

const contract = (extra: Partial<ContractState> = {}): ContractState => ({
  key: "marketManager", name: "Markets", address: "0x2222222222222222222222222222222222222222", hasCode: true,
  owner: "0x3333333333333333333333333333333333333333", ownerIsContract: true, pendingOwner: null, paused: false,
  agentGateway: ALLOWANCE, expectedGateway: ALLOWANCE, ...extra,
});
const chain = (extra: Partial<ChainSecurity> = {}): ChainSecurity => ({
  key: "asset-chain", chainId: 42420, name: "Asset Chain", explorerUrl: "https://scan.assetchain.org",
  readOk: true, readError: null, newReleaseDeployed: true, notDeployed: [], contracts: [contract()], pending: [],
  disputes: [], disputeCheck: "ok", questionsChecked: 10, quickRounds: [], rewardsWeeks: [], ...extra,
});
const report = (extra: Partial<SecurityReport> = {}): SecurityReport => ({
  network: "mainnet", checkedAt: hours(0), findingsSource: "env", findingsError: null,
  audit: { reportDate: "22 December 2026", commit: "ad7dcff", verdict: "Not ready" },
  findings: [], keyHolders: [], signOff: [], chains: [chain()], ...extra,
});

test("a healthy report needs nobody", () => {
  assert.deepEqual(attentionItems(report(), NOW), []);
});

test("open highs, wrong gateways, unlisted changes and late disputes are Act now; the rest is Check", () => {
  const items = attentionItems(report({
    findings: [
      { id: "AUD-H1", severity: "HIGH", component: "Rules", title: "Sell floor", status: "OPEN", steps: [] },
      { id: "AUD-H2", severity: "HIGH", component: "Rules", title: "Buy price", status: "FIX_IN_REVIEW", steps: [] },
    ],
    chains: [chain({
      contracts: [
        contract({ agentGateway: "" }),
        contract({ key: "parlay", name: "Parlay", agentGateway: "0x4444444444444444444444444444444444444444" }),
        contract({ key: "verify", name: "Verify", agentGateway: null, expectedGateway: null, ownerIsContract: false, paused: true }),
      ],
      pending: [
        { contract: "Verify", kind: "VALIDATOR", detail: "Validator seat 2", current: null, next: ALLOWANCE, effectiveAt: hours(30), planned: false },
        { contract: "Quick Rounds BTC", kind: "OPERATOR", detail: "Price operator", current: null, next: ALLOWANCE, effectiveAt: hours(30), planned: true },
      ],
      disputes: [
        { questionId: "7", marketId: "12", filedAt: hours(-50), targetAt: hours(-2), timeoutAt: hours(118), votes: 1 },
        { questionId: "8", marketId: "13", filedAt: hours(-30), targetAt: hours(18), timeoutAt: hours(138), votes: 2 },
      ],
    })],
  }), NOW);
  const bad = items.filter((item) => item.tone === "bad").map((item) => item.text);
  const warn = items.filter((item) => item.tone === "warn").map((item) => item.text);
  assert.equal(bad.length, 5);
  assert.match(bad.join("\n"), /AUD-H1 is open/);
  assert.doesNotMatch(items.map((item) => item.text).join("\n"), /AUD-H2/, "a high with its fix in review is not repeated here");
  assert.match(bad.join("\n"), /Markets: agent gateway not set/);
  assert.match(bad.join("\n"), /Parlay: agent gateway is 0x4444…4444/);
  assert.match(bad.join("\n"), /validator seat 2 change .* nobody listed, can take effect in 30 h/);
  assert.match(bad.join("\n"), /Market #12: the dispute is past the 48-hour target with 1 of 3 votes/);
  assert.match(warn.join("\n"), /1 contract is owned by a single key/);
  assert.match(warn.join("\n"), /Verify is paused/);
  assert.match(warn.join("\n"), /Market #13: the dispute's 48-hour target is in 18 h/);
  assert.equal(items[0].tone, "bad", "Act now comes first");
});

test("a chain that couldn't be read says so once, and a wrong rewards root is Act now while it can be cancelled", () => {
  const items = attentionItems(report({
    findingsError: "SECURITY_FINDINGS_JSON was not loaded. findings[0].severity: must be one of HIGH.",
    chains: [
      chain({ readOk: false, readError: "Asset Chain's RPC did not answer in 12 seconds.", contracts: [contract({ agentGateway: "" })] }),
      chain({ chainId: 56, name: "BNB Smart Chain", rewardsWeeks: [
        { weekId: "2952", total: "120 USDT", postedAt: hours(-2), cancellableUntil: hours(22), cancelled: false, rootMatches: false },
        { weekId: "2951", total: "90 USDT", postedAt: hours(-170), cancellableUntil: hours(-146), cancelled: false, rootMatches: false },
      ] }),
    ],
  }), NOW);
  assert.deepEqual(items.map((item) => item.tone), ["bad", "warn", "warn"]);
  assert.match(items[0].text, /Rewards week 2952: the posted root doesn't match/);
  assert.match(items[2].text, /did not answer/);
});

test("fix progress and totals leave withdrawn findings out", () => {
  const findings = [
    { id: "A-H1", severity: "HIGH" as const, component: "x", title: "x", status: "OPEN" as const, steps: [{ label: "a", done: true }, { label: "b", done: false }] },
    { id: "A-L1", severity: "LOW" as const, component: "x", title: "x", status: "FIXED" as const, steps: [], verifiedAt: "ad7dcff" },
    { id: "A-H3", severity: "HIGH" as const, component: "x", title: "x", status: "WITHDRAWN" as const, steps: [] },
  ];
  assert.deepEqual(findingProgress(findings[0]), { done: 1, total: 2 });
  const totals = findingTotals(findings);
  assert.equal(totals.total, 2);
  assert.equal(totals.resolved, 1);
  assert.deepEqual(totals.bySeverity.HIGH, { open: 1, resolved: 0 });
  assert.equal(`${totals.stepsDone}/${totals.stepsTotal}`, "2/3");
});

test("gateway and time wording", () => {
  assert.equal(gatewayState(contract({ agentGateway: null })), null);
  assert.equal(gatewayState(contract({ expectedGateway: null })), null, "not checked before the Agent Allowance is deployed");
  assert.equal(gatewayState(contract({ agentGateway: ALLOWANCE.toUpperCase().replace("0X", "0x") })), "ok");
  assert.equal(relativeTime(hours(5), NOW), "in 5 h");
  assert.equal(relativeTime(hours(-72), NOW), "3 days ago");
});

test("Security is an owner-only section under Settings", () => {
  const admin = readFileSync("src/components/AdminDashboard.tsx", "utf8");
  assert.match(admin, /security: "Security"/);
  assert.match(admin, /role === "OWNER" && activeSection === "security" && <OwnerSecurityPanel/);
  // Not one of the Settings groups that other admin wallets see.
  assert.doesNotMatch(admin, /SETTINGS_SECTION_GROUP[^;]*security/);
  // The panel uses only theme colours, so the Light theme needs nothing new.
  const css = readFileSync("src/components/OwnerSecurityPanel.css", "utf8");
  assert.doesNotMatch(css.replace(/white-space/g, ""), /#[0-9a-fA-F]{3,8}\b|rgba?\(|\b(white|black)\b/);
});

const attacks = (over: Partial<import("../src/utils/securityAttention.ts").AttackSummary> = {}) => ({
  generatedAt: hours(0), counted: "backend" as const,
  last24h: { total: 120, probes: 90, addresses: 14, byKind: { unknown_path: 100, rate_limited: 15, owner_denied: 4, bad_signature: 1 } },
  last7d: { total: 700, probes: 500, addresses: 60, byKind: { unknown_path: 600, rate_limited: 80, owner_denied: 15, bad_signature: 5 } },
  hourly: [{ hour: new Date(Math.floor(NOW / 3_600_000) * 3_600_000).toISOString(), count: 9 }],
  topPaths: [], busiestAddresses: [], ...over,
});

test("security attention: the hourly view fills the 24 hours, oldest first", () => {
  const series = hourlySeries(attacks(), NOW);
  assert.equal(series.length, 24);
  assert.equal(series[23].count, 9);
  assert.equal(series[0].count, 0);
});

test("security attention: a day of blocked requests well above the week's average is worth a check", () => {
  assert.equal(attackAttention(attacks()), null, "an ordinary day");
  assert.equal(attackAttention(null), null);
  const busy = attackAttention(attacks({ last24h: { ...attacks().last24h, total: 2_000 } }));
  assert.equal(busy?.tone, "warn");
  assert.match(busy?.text ?? "", /2,000 blocked requests/);
  assert.ok(attentionItems(report({ attacks: attacks({ last24h: { ...attacks().last24h, total: 2_000 } }) }), NOW).some((item) => /blocked requests/.test(item.text)));
});
