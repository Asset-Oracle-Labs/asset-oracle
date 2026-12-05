import { strict as assert } from "node:assert";
import { test } from "node:test";
import { insideTelegram, startTelegramMiniApp } from "../src/utils/telegramMiniApp.ts";
import { serverMessageOrFriendly } from "../src/utils/friendlyError.ts";

function fakeWindow(hash: string, proxy?: { postEvent: (type: string, data: string) => void }) {
  const classes = new Set<string>();
  const win = { location: { hash }, parent: undefined, document: { documentElement: { classList: { add: (name: string) => classes.add(name) } } }, TelegramWebviewProxy: proxy } as unknown as Window;
  return { win, classes };
}

test("Telegram Mini App: ready, expand, site colours and no swipe-to-close, only inside Telegram", () => {
  const events: string[] = [];
  const inside = fakeWindow("", { postEvent: (type) => events.push(type) });
  assert.equal(insideTelegram(inside.win), true);
  assert.equal(startTelegramMiniApp(inside.win), true);
  assert.deepEqual(events, ["web_app_ready", "web_app_expand", "web_app_set_header_color", "web_app_set_background_color", "web_app_set_bottom_bar_color", "web_app_setup_swipe_behavior"]);
  assert.ok(inside.classes.has("in-telegram"));
  const outside = fakeWindow("#section=rules");
  assert.equal(insideTelegram(outside.win), false);
  assert.equal(startTelegramMiniApp(outside.win), false);
  assert.equal(insideTelegram(fakeWindow("#tgWebAppData=abc&tgWebAppPlatform=android").win), true);
});

test("our own short server answers are shown; anything else stays friendly", () => {
  const ours = Object.assign(new Error("Links aren't allowed in comments."), { status: 400 });
  assert.equal(serverMessageOrFriendly(ours, "Couldn't post."), "Links aren't allowed in comments.");
  const expired = Object.assign(new Error("Wallet session expired."), { status: 401 });
  assert.notEqual(serverMessageOrFriendly(expired, "Couldn't post."), "Wallet session expired.");
  assert.equal(serverMessageOrFriendly(new Error("execution reverted 0x1234"), "Couldn't post."), "Action failed.");
});
