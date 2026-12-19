import { test } from "node:test";
import assert from "node:assert/strict";
import { headersFileFromRenderYaml, renderHeaderRules } from "../scripts/headersFromRender.mjs";
import { readFileSync } from "node:fs";

test("the Cloudflare (mainnet) site gets the same security headers as Render (testnet)", () => {
  const file: string = headersFileFromRenderYaml();
  assert.match(file, /^\/\*\n/m);
  assert.match(file, /  Content-Security-Policy: default-src 'self'; script-src 'self'/);
  assert.match(file, /frame-ancestors 'none'/);
  assert.match(file, /  X-Frame-Options: DENY/);
  assert.match(file, /  X-Content-Type-Options: nosniff/);
  assert.match(file, /  Strict-Transport-Security: max-age=31536000; includeSubDomains/);
  // YAML quotes must not leak into the values. (Quotes inside a value are fine: Permissions-Policy names the one
  // origin allowed the camera, Owllet Pay's ID check, as camera=("https://pay.owlletpay.com").)
  assert.ok(!/:[ \t]*["']|["'][ \t]*$/m.test(file), "values are written without YAML quotes");
});

test("every header rule in render.yaml is carried over", () => {
  const yaml = readFileSync(new URL("../render.yaml", import.meta.url), "utf8");
  const declared = (yaml.match(/^\s*-\s*path:/gm) ?? []).length;
  assert.equal(renderHeaderRules(yaml).length, declared);
});
