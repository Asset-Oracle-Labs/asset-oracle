import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { LINK_COMMENT_WARNING, linkAmountWarning, LINK_AMOUNT_WARNING_TOKENS, parseParlayPicks, readAgentAccount, readAgentPrefill, readAgentProposal, readLinkChain } from "../src/utils/agentLink.ts";

test("an assistant's link fills in a plain amount, direction and tab", () => {
  const none = { trade: null, side: null, price: null, parlay: [] };
  assert.deepEqual(readAgentPrefill("?asset=btc&dir=up&amount=5&via=agent"), { fromAgent: true, amount: "5", direction: "up", tab: null, ...none });
  assert.deepEqual(readAgentPrefill("?side=yes&amount=2.5&via=agent"), { fromAgent: true, amount: "2.5", direction: null, tab: null, ...none, side: "yes" });
  assert.equal(readAgentPrefill("?tab=mine&via=agent").tab, "mine");
});

test("anything that isn't a plain value is ignored", () => {
  for (const amount of ["-1", "0", "1e3", "1,000", "abc", "1.1234567", "", "9999999999"]) {
    assert.equal(readAgentPrefill(`?amount=${encodeURIComponent(amount)}`).amount, null, amount);
  }
  assert.equal(readAgentPrefill("?dir=sideways").direction, null);
  assert.equal(readAgentPrefill("?tab=admin").tab, null);
});

test("a page opened normally is not marked as prepared by an assistant", () => {
  assert.equal(readAgentPrefill("?side=no").fromAgent, false);
  assert.equal(readAgentPrefill("").fromAgent, false);
});

test("a trade link fills in the action, side, amount and a price below 1", () => {
  const link = readAgentPrefill("?trade=sell&side=no&amount=4&price=0.62&via=agent");
  assert.equal(link.trade, "sell");
  assert.equal(link.side, "no");
  assert.equal(link.amount, "4");
  assert.equal(link.price, "0.62");
  assert.equal(readAgentPrefill("?trade=cashout").trade, "cashout");
  for (const price of ["1", "1.5", "0", "0.0", "-0.5", "0.1234567", "abc", ".5e1"]) {
    assert.equal(readAgentPrefill(`?price=${encodeURIComponent(price)}`).price, null, price);
  }
  assert.equal(readAgentPrefill("?price=.5").price, ".5");
  assert.equal(readAgentPrefill("?trade=withdraw").trade, null);
});

test("a parlay link gives 2 to 5 distinct picks, or none", () => {
  assert.deepEqual(parseParlayPicks("12y,15n,20Y"), [
    { marketId: "12", yesSide: true }, { marketId: "15", yesSide: false }, { marketId: "20", yesSide: true },
  ]);
  for (const raw of ["12y", "12y,12n", "12y,15x", "0y,15n", "1y,2y,3y,4y,5y,6y", "12y;15n", "", null]) {
    assert.deepEqual(parseParlayPicks(raw), [], String(raw));
  }
  assert.equal(readAgentPrefill("?parlay=3y,4n&amount=10&via=agent").parlay.length, 2);
});

test("an assistant's proposal link fills the proposal form, within the form's limits", () => {
  const search = new URLSearchParams({
    via: "agent", question: "  Will Nigeria beat Ghana in their next friendly match?  ", details: "Context for traders.",
    category: "Sports", sport: "football", closes: "2027-01-31T18:00:00.000Z", resolves: "2027-02-01T18:00:00.000Z",
    criteria: "YES if Nigeria wins after 90 minutes.",
  }).toString();
  const draft = readAgentProposal(`?${search}`);
  assert.deepEqual(draft, {
    question: "Will Nigeria beat Ghana in their next friendly match?", description: "Context for traders.", category: "Sports",
    sport: "football", closesAt: "2027-01-31T18:00:00.000Z", resolvesAt: "2027-02-01T18:00:00.000Z", criteria: "YES if Nigeria wins after 90 minutes.",
  });
  assert.equal(readAgentProposal(`?${search.replace("via=agent", "via=other")}`), null);
  assert.equal(readAgentProposal("?via=agent&details=no+question"), null);
  const odd = readAgentProposal(`?via=agent&question=${"x".repeat(300)}&category=Admin&sport=football&closes=tomorrow`);
  assert.equal(odd?.question.length, 240);
  assert.equal(odd?.category, "Digital Assets");
  assert.equal(odd?.sport, null);
  assert.equal(odd?.closesAt, "");
});

test("an assistant's account links fill a comment, a practice pick, a limit or a break, and nothing else", () => {
  const comment = readAgentAccount("?via=agent&comment=YES%2C%20%20rates%20%20rise&follow=1");
  assert.equal(comment.comment, "YES, rates rise");
  assert.equal(comment.follow, true);
  assert.deepEqual(readAgentAccount("?via=agent&practice=no&points=250").practice, { yesSide: false, points: "250" });
  assert.equal(readAgentAccount("?via=agent&practice=no&points=501").practice, null);
  assert.equal(readAgentAccount("?via=agent&limit=50").limit, "50");
  assert.equal(readAgentAccount("?via=agent&limit=none").limit, "none");
  assert.equal(readAgentAccount("?via=agent&limit=0").limit, null);
  assert.deepEqual(readAgentAccount("?via=agent&break=cool-off&days=7").playBreak, { kind: "cool-off", days: 7 });
  assert.equal(readAgentAccount("?via=agent&break=forever&days=7").playBreak, null);
  assert.deepEqual(readAgentAccount("?comment=hello&limit=50"), { comment: null, follow: false, practice: null, limit: null, playBreak: null });
});

test("a link's chain is used only when the build can switch to it", () => {
  const switchable = [42420, 56, 8453];
  assert.equal(readLinkChain("?side=yes&amount=5&chain=56&via=agent", switchable), 56);
  assert.equal(readLinkChain("?chain=8453", switchable), 8453);
  assert.equal(readLinkChain("?chain=1", switchable), null);
  assert.equal(readLinkChain("?chain=56abc", switchable), null);
  assert.equal(readLinkChain("?chain=", switchable), null);
  assert.equal(readLinkChain("?side=yes", switchable), null);
  assert.equal(readLinkChain("?chain=56", [42421]), null);
});

test("deep audit D16: a large amount filled in by a link is flagged until the person changes it", () => {
  assert.equal(LINK_AMOUNT_WARNING_TOKENS, 100);
  assert.match(linkAmountWarning("250", "250") ?? "", /came from the link you opened/);
  assert.match(linkAmountWarning("100", " 100 ") ?? "", /100/);
  assert.equal(linkAmountWarning("99.99", "99.99"), null);
  assert.equal(linkAmountWarning("250", "20"), null); // the person typed their own amount
  assert.equal(linkAmountWarning(null, "500"), null); // nothing came from a link
});

test("full audit N9: a comment from a link is a draft the person must choose and then post", () => {
  assert.match(LINK_COMMENT_WARNING, /came from the link you opened, not from you/);
  assert.match(LINK_COMMENT_WARNING, /Use this text/);
  assert.match(LINK_COMMENT_WARNING, /press Post/);
  const source = readFileSync("src/components/engagement/MarketComments.tsx", "utf8");
  // The box starts empty: the link's text is never typed into it on its own.
  assert.match(source, /useState\(""\)/);
  assert.doesNotMatch(source, /useState\(agentComment/);
});
