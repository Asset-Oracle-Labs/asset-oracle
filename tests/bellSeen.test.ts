import { test } from "node:test";
import assert from "node:assert/strict";
import { isSeen, markSeen, parseSeen, unseenCount, SEEN_KEYS_LIMIT } from "../src/utils/bellSeen.ts";

const nothing = parseSeen(null, null);
const opened = Date.parse("2026-12-28T16:00:00Z");

test("opening the bell clears its number", () => {
  const items = [
    { key: "paid:1", at: "2026-12-28T15:00:00Z" },
    { key: "points:2026-12-28:QUICK_ROUND:30", at: "2026-12-28T15:30:00Z" },
    { key: "watch-closing:42" },
  ];
  assert.equal(unseenCount(items, nothing), 3);
  const seen = markSeen(nothing, items, opened);
  assert.equal(unseenCount(items, seen), 0);
});

test("a day's points item stays seen when more points change its key, until newer points arrive", () => {
  const seen = markSeen(nothing, [{ key: "points:2026-12-28:QUICK_ROUND:30", at: "2026-12-28T15:30:00Z" }], opened);
  // Same points, re-read with the same time but a new key: still seen.
  assert.equal(isSeen({ key: "points:2026-12-28:QUICK_ROUND:30.0", at: "2026-12-28T15:30:00Z" }, seen), true);
  // More points earned after the bell was opened: new.
  assert.equal(isSeen({ key: "points:2026-12-28:QUICK_ROUND:45", at: "2026-12-28T16:05:00Z" }, seen), false);
});

test("items still in the bell are never trimmed out of the seen list", () => {
  let seen = markSeen(nothing, [{ key: "watch-settled:7" }], opened);
  for (let i = 0; i < SEEN_KEYS_LIMIT + 50; i += 1) seen = markSeen(seen, [{ key: "watch-settled:7" }, { key: `watch-odds:${i}:50` }], opened + i);
  assert.equal(seen.keys.size, SEEN_KEYS_LIMIT);
  assert.equal(isSeen({ key: "watch-settled:7" }, seen), true);
});

test("the open time only moves forward, and items with no time go by key alone", () => {
  const seen = markSeen(markSeen(nothing, [], opened), [], opened - 60_000);
  assert.equal(seen.at, opened);
  assert.equal(isSeen({ key: "review:x:9" }, seen), false);
});

test("stored marks read back, and bad ones count as nothing seen", () => {
  const stored = parseSeen(JSON.stringify(["a", "b", 3]), String(opened));
  assert.deepEqual([...stored.keys], ["a", "b"]);
  assert.equal(stored.at, opened);
  assert.deepEqual(parseSeen("not json", "nope"), { keys: new Set(), at: 0 });
});

test("the server's marks clear the bell on a device that kept none", async () => {
  const { combineSeen, serverSeen } = await import("../src/utils/bellSeen.ts");
  const server = serverSeen({ at: "2026-12-28T19:30:00Z", keys: ["watch-closing:42"] });
  const bell = [{ key: "paid:1", at: "2026-12-28T19:01:28Z" }, { key: "watch-closing:42" }, { key: "points:2026-12-29:STREAK:5", at: "2026-12-29T08:00:00Z" }];
  assert.equal(unseenCount(bell, nothing), 3);
  assert.equal(unseenCount(bell, combineSeen(nothing, server)), 1);
  // Older servers send no marks: the device's own still count.
  const device = markSeen(nothing, bell, opened);
  assert.equal(combineSeen(device, serverSeen(undefined)), device);
  assert.equal(unseenCount(bell, combineSeen(device, serverSeen(null))), 0);
  assert.deepEqual(serverSeen({ at: "nonsense", keys: [] }), { keys: new Set(), at: 0 });
});
