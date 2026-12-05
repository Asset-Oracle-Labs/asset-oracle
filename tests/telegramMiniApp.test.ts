import { strict as assert } from "node:assert";
import { test } from "node:test";
import { leavesSite } from "../src/utils/telegramMiniApp.ts";

const SITE = "https://testnet.assetoracleapp.xyz";

test("wallet and other outside links go out through Telegram; the site's own pages do not", () => {
  assert.equal(leavesSite("https://metamask.app.link/wc?uri=wc%3Aabc", SITE), true);
  assert.equal(leavesSite("https://link.trustwallet.com/wc?uri=x", SITE), true);
  assert.equal(leavesSite("/markets/browse", SITE), false);
  assert.equal(leavesSite(`${SITE}/portfolio`, SITE), false);
  assert.equal(leavesSite("trust://wc?uri=x", SITE), false);
  assert.equal(leavesSite("javascript:void(0)", SITE), false);
});
