// Builds a Cloudflare `_headers` file from the header rules in render.yaml, so the mainnet site
// (Cloudflare) sends exactly the same security headers as the testnet site (Render): the
// Content-Security-Policy, X-Frame-Options DENY and the rest. render.yaml stays the one place to edit them.
import { readFileSync } from "node:fs";

/** Reads every `- path / name / value` header rule from render.yaml's text. */
export function renderHeaderRules(yamlText) {
  const rules = [];
  const pattern = /-\s*path:\s*(\S+)\s*\n\s*name:\s*(.+?)\s*\n\s*value:\s*(.+?)\s*$/gm;
  for (const match of yamlText.matchAll(pattern)) {
    let value = match[3].trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    rules.push({ path: match[1], name: match[2].trim(), value });
  }
  return rules;
}

/** Cloudflare `_headers` format: a path line, then its headers indented below it. */
export function cloudflareHeaders(rules) {
  const byPath = new Map();
  for (const rule of rules) {
    if (!byPath.has(rule.path)) byPath.set(rule.path, []);
    byPath.get(rule.path).push(`  ${rule.name}: ${rule.value}`);
  }
  return [...byPath].map(([path, lines]) => [path, ...lines].join("\n")).join("\n\n") + "\n";
}

/**
 * Render (testnet) adds Strict-Transport-Security by itself; Cloudflare's Workers static assets do not, so the
 * mainnet build adds it here: browsers then always use https for the site for a year, subdomains included.
 */
export const CLOUDFLARE_ONLY_RULES = [
  { path: "/*", name: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

export function headersFileFromRenderYaml(url = new URL("../render.yaml", import.meta.url)) {
  return cloudflareHeaders([...renderHeaderRules(readFileSync(url, "utf8")), ...CLOUDFLARE_ONLY_RULES]);
}
