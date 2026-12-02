// Cloudflare Workers Builds (WORKERS_CI=1) rejects public/_redirects' "/* /index.html 200" rule as an
// infinite loop. On Cloudflare the single-page-app fallback in wrangler.jsonc does the same job, so the
// file is removed there. Other hosts (testnet on Render) keep it.
// Cloudflare also does not read render.yaml, so the same security headers are written to dist/_headers.
import { rmSync, writeFileSync } from "node:fs";
import { headersFileFromRenderYaml } from "./headersFromRender.mjs";

if (process.env.WORKERS_CI) {
  rmSync(new URL("../dist/_redirects", import.meta.url), { force: true });
  console.log("Cloudflare build: removed dist/_redirects (SPA fallback is in wrangler.jsonc).");
  const headers = headersFileFromRenderYaml();
  if (!headers.includes("Content-Security-Policy") || !headers.includes("X-Frame-Options")) {
    throw new Error("Cloudflare build: security headers could not be read from render.yaml.");
  }
  writeFileSync(new URL("../dist/_headers", import.meta.url), headers);
  console.log("Cloudflare build: wrote dist/_headers (same security headers as render.yaml).");
}
