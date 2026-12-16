import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * GitBook publishes each docs page under its SUMMARY.md section (for example "## Developers" makes
 * /developers/api-terms). A link to /api-terms alone opens "Page not found", so every docs link the site
 * builds from SITE.docsUrl must name a real page with its section folder.
 */
function slug(heading: string): string {
  return heading.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function publishedPaths(): Set<string> {
  const summary = readFileSync(join("docs", "SUMMARY.md"), "utf8");
  const paths = new Set<string>([""]);
  let section = "";
  for (const line of summary.split("\n")) {
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) section = slug(heading[1]);
    const page = line.match(/^\*\s+\[[^\]]+\]\(([^)]+)\.md\)/);
    if (!page) continue;
    const name = page[1].toLowerCase();
    if (name === "readme") continue;
    paths.add(section ? `${section}/${name}` : name);
  }
  return paths;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry) ? [path] : [];
  });
}

test("every docs link on the site opens a published GitBook page", () => {
  const pages = publishedPaths();
  assert.ok(pages.has("developers/api-terms"), "SUMMARY.md lists the API Terms under Developers");
  const links: string[] = [];
  for (const file of sourceFiles("src")) {
    for (const match of readFileSync(file, "utf8").matchAll(/SITE\.docsUrl\}\/([a-z0-9/_-]+)/g)) {
      links.push(`${file}: ${match[1]}`);
      assert.ok(pages.has(match[1]), `${file} links to /${match[1]}, which is not a page in docs/SUMMARY.md`);
    }
  }
  assert.ok(links.length >= 4, "the terms, Verify and Data links were found");
});
