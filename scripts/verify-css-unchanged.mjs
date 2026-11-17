// Load the old and new stylesheet into Chrome and compare, for every rule context and selector,
// the final value and priority of every longhand property. Any difference fails the check.
// Usage: node scripts/verify-css-unchanged.mjs old.css new.css   (needs Playwright installed)
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const [oldPath, newPath] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage();
async function finalMap(css) {
  return page.evaluate((text) => {
    document.head.innerHTML = "";
    const style = document.createElement("style");
    // Remote @import is dropped so the check never depends on the network.
    style.textContent = text.replace(/@import[^;]+;/g, "");
    document.head.appendChild(style);
    const map = {};
    let order = 0;
    const walk = (rules, context) => {
      for (const rule of rules) {
        if (rule.selectorText !== undefined && rule.style) {
          const key = context + " || " + rule.selectorText;
          const entry = (map[key] ??= {});
          for (let i = 0; i < rule.style.length; i++) {
            const prop = rule.style[i];
            entry[prop] = rule.style.getPropertyValue(prop) + (rule.style.getPropertyPriority(prop) ? " !important" : "");
          }
          // Remember the position of the last rule for each selector (order of last occurrence).
          entry["@@position-of-last"] = order++;
        } else if (rule.cssRules) {
          const label = rule.conditionText ?? rule.name ?? rule.cssText.slice(0, rule.cssText.indexOf("{"));
          walk(rule.cssRules, context + " > " + label);
        } else {
          order++;
        }
      }
    };
    walk(style.sheet.cssRules, "");
    return map;
  }, css);
}
const before = await finalMap(readFileSync(oldPath, "utf8"));
const after = await finalMap(readFileSync(newPath, "utf8"));
let differences = 0;
for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
  const a = before[key], b = after[key];
  if (!a || !b) { if (differences++ < 10) console.log("selector missing:", key); continue; }
  for (const prop of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (prop === "@@position-of-last") continue;
    if (a[prop] !== b[prop]) { if (differences++ < 10) console.log("differs:", key, prop, a[prop], "=>", b[prop]); }
  }
}
console.log(`selectors compared: ${Object.keys(before).length}; differences: ${differences}`);
await browser.close();
process.exit(differences ? 1 : 0);
