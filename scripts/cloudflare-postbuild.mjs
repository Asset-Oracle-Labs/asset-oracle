// Cloudflare Workers Builds (WORKERS_CI=1) rejects public/_redirects' "/* /index.html 200" rule as an
// infinite loop. On Cloudflare the single-page-app fallback in wrangler.jsonc does the same job, so the
// file is removed there. Other hosts (testnet on Render) keep it.
import { rmSync } from "node:fs";
if (process.env.WORKERS_CI) {
  rmSync(new URL("../dist/_redirects", import.meta.url), { force: true });
  console.log("Cloudflare build: removed dist/_redirects (SPA fallback is in wrangler.jsonc).");
}
