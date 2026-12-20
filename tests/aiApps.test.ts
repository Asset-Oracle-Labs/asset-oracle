import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { AI_APPS, EXAMPLE_PROMPTS, MCP_CONNECTOR_URL, PILL_LOGOS } from "../src/config/aiApps.ts";

test("the connector address is Asset Oracle's own MCP endpoint", () => {
  assert.match(MCP_CONNECTOR_URL, /^https:\/\/api(-testnet)?\.assetoracleapp\.xyz\/mcp$/);
});

test("every app tile has steps, a unique anchor, and any snippet uses the connector address", () => {
  const ids = new Set<string>();
  for (const app of AI_APPS) {
    assert.ok(app.steps.length > 0, app.name);
    assert.ok(!ids.has(app.id), app.id);
    ids.add(app.id);
    if (app.snippet) assert.ok(app.snippet.code.includes(MCP_CONNECTOR_URL), app.name);
  }
  assert.ok(PILL_LOGOS.length >= 3);
  assert.ok(EXAMPLE_PROMPTS.length > 0);
});

test("AI app wording never claims a partnership or endorsement", () => {
  const files = ["src/config/aiApps.ts", "src/pages/AgentsPage.tsx", "src/components/ConnectAiPill.tsx"];
  for (const file of files) {
    const text = readFileSync(file, "utf8").replace(/not affiliated with or endorsed by/g, "");
    assert.doesNotMatch(text, /\bpartner(ed|s|ship)?\b|\bofficial\b|\bendorsed\b/i, file);
  }
});

test("every app tile has its logo file in public/logos/ai", () => {
  for (const app of AI_APPS) assert.ok(existsSync(`public/logos/ai/${app.logo}.svg`), app.name);
});
