import { test } from "node:test";
import assert from "node:assert/strict";
import { headersFileFromRenderYaml } from "../scripts/headersFromRender.mjs";
import { OWLLET_FEE_PERCENT, OWLLET_WIDGET_ORIGIN, isOwlletWidgetUrl, owlletFeeNaira, owlletWidgetSrc, parseOwlletMessage } from "../src/utils/owlletPay.ts";

test("only Owllet's own widget page may be framed", () => {
  assert.equal(isOwlletWidgetUrl("https://pay.owlletpay.com/widget?session=ses_1&key=ow_pk_live_x&token=t"), true);
  assert.equal(isOwlletWidgetUrl("https://pay.owlletpay.com.evil.example/widget?session=ses_1"), false);
  assert.equal(isOwlletWidgetUrl("http://pay.owlletpay.com/widget?session=ses_1"), false);
  assert.equal(isOwlletWidgetUrl("https://pay.owlletpay.com/other?session=ses_1"), false);
  assert.equal(isOwlletWidgetUrl("not a url"), false);
  assert.match(owlletWidgetSrc("https://pay.owlletpay.com/widget?session=ses_1", "light"), /theme=light/);
});

test("widget messages are read only from Owllet's origin", () => {
  const completed = { source: "owlletpay-widget", event: "owlletpay:completed", sessionId: "ses_1" };
  assert.deepEqual(parseOwlletMessage(OWLLET_WIDGET_ORIGIN, completed), { kind: "completed" });
  assert.equal(parseOwlletMessage("https://evil.example", completed), null);
  assert.equal(parseOwlletMessage(OWLLET_WIDGET_ORIGIN, { ...completed, source: "other" }), null);
  assert.deepEqual(parseOwlletMessage(OWLLET_WIDGET_ORIGIN, { source: "owlletpay-widget", event: "owlletpay:status", status: "processing" }), { kind: "status", status: "processing" });
  assert.deepEqual(parseOwlletMessage(OWLLET_WIDGET_ORIGIN, { source: "owlletpay-widget", event: "owlletpay:ready" }), { kind: "ready" });
  assert.equal(parseOwlletMessage(OWLLET_WIDGET_ORIGIN, "owlletpay:completed"), null);
});

test("the site's headers let Owllet's widget load and use the camera for ID checks, and nothing else", () => {
  const file: string = headersFileFromRenderYaml();
  assert.match(file, /frame-src [^;]*https:\/\/pay\.owlletpay\.com/);
  assert.match(file, /Permissions-Policy: camera=\("https:\/\/pay\.owlletpay\.com"\), microphone=\(\), geolocation=\(\)/);
});

test("Owllet Pay's fee is shown as 0.5%, with the naira amount it comes to", () => {
  assert.equal(OWLLET_FEE_PERCENT, 0.5);
  assert.equal(owlletFeeNaira(10_000), 50);
  assert.equal(owlletFeeNaira(25_000), 125);
  assert.equal(owlletFeeNaira(5_000), 25);
});
