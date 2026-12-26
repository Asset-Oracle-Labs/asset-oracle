import { strict as assert } from "node:assert";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";

const file = (path: string) => new URL(`../${path}`, import.meta.url);

test("the site icon is a real file at every address browsers ask for", () => {
  const html = readFileSync(file("index.html"), "utf8");
  // Phone and wallet browsers often ask for /favicon.ico directly; the SPA fallback would answer with the page.
  const ico = readFileSync(file("public/favicon.ico"));
  assert.deepEqual([...ico.subarray(0, 4)], [0, 0, 1, 0], "favicon.ico is an icon file");
  for (const name of ["favicon.ico", "favicon-48.png", "favicon-96.png", "favicon-192.png", "apple-touch-icon.png"]) {
    assert.match(html, new RegExp(`href="/${name.replace(".", "\\.")}\\?v=`), name);
    assert.ok(existsSync(file(`public/${name}`)), name);
  }
  // Mainnet and testnet share the icon, so the build no longer swaps in mainnet-only files.
  assert.doesNotMatch(readFileSync(file("vite.config.ts"), "utf8"), /favicon-mainnet/);
});

test("each PNG site icon is the size its tag says", () => {
  for (const [name, size] of [["favicon-48.png", 48], ["favicon-96.png", 96], ["favicon-192.png", 192], ["apple-touch-icon.png", 180]] as const) {
    const png = readFileSync(file(`public/${name}`));
    assert.equal(png.readUInt32BE(16), size, name);
    assert.equal(png.readUInt32BE(20), size, name);
  }
});
