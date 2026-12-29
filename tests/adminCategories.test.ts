import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Owner, 23 Dec 2026: the Owner Admin's sections sit in five categories, and the Support Admin's tools in two.
test("Owner Admin groups its sections in Market, Verify, Status, Approval and Settings", () => {
  const admin = readFileSync("src/components/AdminDashboard.tsx", "utf8");
  const expected: [string, string[]][] = [
    ["Market", ["proposals", "automated", "candidates", "publication"]],
    ["Verify", ["evidence", "validation", "match-cards"]],
    ["Status", ["health", "chains", "database"]],
    ["Approval", ["referrals", "points", "competition", "ambassadors", "support", "comments"]],
    ["Settings", ["ownership", "fee-wallets", "fees", "pausing", "security"]],
  ];
  for (const [label, sections] of expected) {
    const list = sections.map((section) => `"${section}"`).join(", ");
    assert.ok(admin.includes(`label: "${label}", sections: [${list}]`), `${label} holds ${list}`);
  }
  // Every section is in exactly one category.
  const all = expected.flatMap(([, sections]) => sections);
  assert.equal(new Set(all).size, all.length);
  // The old single "Section" dropdown is gone.
  assert.doesNotMatch(admin, /admin-section-select/);
});

test("Support Admin groups its tools in Market and User support", () => {
  const page = readFileSync("src/pages/SupportAdminPage.tsx", "utf8");
  assert.ok(page.includes('label: "Market", sections: ["wealth", "flag", "quick", "market", "proposals"]'));
  assert.ok(page.includes('label: "User support", sections: ["wallet", "points", "escalate", "comments"]'));
  assert.doesNotMatch(page, /BrandedSelect/);
});
