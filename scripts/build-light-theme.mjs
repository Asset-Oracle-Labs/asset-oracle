#!/usr/bin/env node
/**
 * Builds src/theme-light.css: the Light theme (owner's request, 6 Dec 2026).
 *
 * The site's styles are written for the dark theme with fixed colours. This script reads every stylesheet and writes,
 * for each rule that sets a colour, the same rule under :root[data-theme="light"] with the colour turned into its
 * light-theme partner: dark surfaces become off-white and white, light text becomes navy, bright accents are
 * darkened enough to read on white, dark borders become soft beige lines. Brand colours (coins, Regional types,
 * red / orange / yellow countdowns) keep their hue.
 *
 * Run after changing any stylesheet:  node scripts/build-light-theme.mjs
 * The test "light theme is up to date" fails when the file is stale.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { globSync } from "node:fs";
import postcss from "postcss";

const OUT = "src/theme-light.css";
const PREFIX = ':root[data-theme="light"]';

// Exact partners for the brand's main colours, by role.
const EXACT = {
  bg: { "071a24": "#F7F5F0", "0b2a35": "#FFFFFF", "102f3a": "#F1EEE6", "123945": "#ECE8DF", "0f2a33": "#FFFFFF", "0f3a47": "#E3F4F1", "173b46": "#ECE8DF", "0b1f2a": "#F7F5F0", "04181d": "#F7F5F0" },
  text: { "f2fcff": "#0B1F2A", "e8f6f8": "#0B1F2A", "f2fafc": "#0B1F2A", "ffffff": "#0B1F2A", "8da9b3": "#5B6B73", "9db8c2": "#56666E", "12d9f5": "#0A7F99", "63f3ff": "#0A7F99", "2ee6c8": "#0B7A69", "00b8a9": "#0B7A69" },
  border: { "1d6675": "#DDD7CB", "16485a": "#E4E0D6", "3a5c66": "#CFC9BC", "123945": "#E4E0D6" },
};

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const hex2 = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb(h, s, l) {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
const fmt = ([r, g, b], a) => (a >= 0.999 ? `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase() : `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${+a.toFixed(3)})`);
const NAVY = [11, 31, 42];

/** Pure: a colour's light-theme partner for a role (bg, text, border, shadow). Exported for tests. */
export function lightColour(r, g, b, a, role) {
  if (role === "scrim") role = "bg-scrim";
  const key = `${hex2(r)}${hex2(g)}${hex2(b)}`;
  if (a >= 0.999 && EXACT[role]?.[key]) return EXACT[role][key];
  const [h, s, l] = rgbToHsl(r, g, b);
  const vivid = s > 0.4 && l > 0.3 && l < 0.85;
  if (role === "shadow") {
    if (l < 0.35) return fmt(NAVY, a * 0.22);
    return fmt(vivid ? hslToRgb(h, s, Math.min(l, 0.45)) : NAVY, a * 0.5);
  }
  if (role === "text") {
    if (l < 0.3) return fmt([r, g, b], a); // dark text on bright buttons stays
    if (vivid) return fmt(hslToRgb(h, Math.min(s, 0.85), Math.min(l, 0.38)), a);
    if (l > 0.7) return fmt(NAVY, a);
    return fmt(hslToRgb(h, Math.min(s, 0.15), clamp(l - 0.25, 0.3, 0.45)), a);
  }
  if (role === "border") {
    if (vivid) return fmt(hslToRgb(h, s, Math.min(l, 0.42)), a);
    if (l > 0.7) return fmt(NAVY, Math.min(1, a * 1.3));
    return fmt(hslToRgb(h, Math.min(s, 0.12), 0.85), a);
  }
  // Backgrounds (and the dimmer behind pop-ups).
  const scrim = role === "bg-scrim";
  role = scrim ? "scrim" : role;
  if (vivid) return fmt([r, g, b], a < 0.5 ? Math.min(1, a * 1.5) : a);
  if (l > 0.75) return a < 0.5 ? fmt(NAVY, a) : fmt([r, g, b], a);
  if (a < 0.85) return fmt(NAVY, scrim ? a * 0.5 : a * 0.08); // see-through layers: a faint tint, or a dimmer behind pop-ups
  return fmt(hslToRgb(h, Math.min(s, 0.3) * 0.5, clamp(0.99 - l * 0.3, 0.9, 0.99)), a);
}

const NAMED = { white: [255, 255, 255], black: [0, 0, 0] };
const COLOUR = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)|\b(white|black)\b/g;

function mapValue(value, role) {
  let changed = false;
  const out = value.replace(COLOUR, (match, hex, r, g, b, alpha, name) => {
    let rgb, a = 1;
    if (hex) {
      const h = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
      rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
      if (h.length === 8) a = parseInt(h.slice(6, 8), 16) / 255;
    } else if (name) {
      rgb = NAMED[name];
    } else {
      rgb = [Number(r), Number(g), Number(b)];
      if (alpha !== undefined) a = alpha.endsWith("%") ? Number(alpha.slice(0, -1)) / 100 : Number(alpha);
    }
    const next = lightColour(rgb[0], rgb[1], rgb[2], a, role);
    if (next.toLowerCase() !== match.toLowerCase()) changed = true;
    return next;
  });
  return changed ? out : null;
}

function roleOf(prop) {
  if (/^(background|background-color|background-image)$/.test(prop)) return "bg";
  if (/^(color|caret-color|-webkit-text-fill-color|text-decoration-color|accent-color)$/.test(prop)) return "text";
  if (/^(border|outline|column-rule)/.test(prop)) return "border";
  if (/(shadow)$/.test(prop) || prop === "filter") return "shadow";
  if (prop === "fill" || prop === "stroke") return "text";
  return null;
}

/** Custom colour variables: their role from their name (--ao-bg, --ao-border, --ao-card-shadow, --ao-text…). */
function varRole(name) {
  if (/shadow|glow/.test(name)) return "shadow";
  if (/border|line|ring/.test(name)) return "border";
  if (/text|muted|ink|fg/.test(name)) return "text";
  if (/bg|background|surface|panel|card|secondary|highlight-bg/.test(name)) return "bg";
  return null; // accents keep their colour
}

function scope(selector) {
  return selector.split(",").map((part) => {
    const s = part.trim();
    if (s.startsWith(":root")) return s.replace(/^:root/, PREFIX);
    if (/^html\b/.test(s)) return s.replace(/^html/, `html[data-theme="light"]`);
    return `${PREFIX} ${s}`;
  }).join(",\n");
}

const VARS = {
  "--background": "#F7F5F0", "--secondary": "#FFFFFF", "--surface": "#F1EEE6", "--accent": "#0891AD", "--teal": "#0E9F8A",
  "--highlight": "#0A7F99", "--text": "#0B1F2A", "--muted": "#5B6B73", "--border": "#DDD7CB",
};

export function buildLightTheme(files) {
  const out = postcss.root();
  for (const file of files) {
    const root = postcss.parse(readFileSync(file, "utf8"), { from: file });
    root.walkRules((rule) => {
      if (rule.parent?.type === "atrule" && /keyframes/.test(rule.parent.name)) return;
      const decls = [];
      rule.each((node) => {
        if (node.type !== "decl") return;
        if (node.prop in VARS) { decls.push(postcss.decl({ prop: node.prop, value: VARS[node.prop], important: node.important })); return; }
        if (node.prop === "color-scheme") { decls.push(postcss.decl({ prop: "color-scheme", value: "light" })); return; }
        let role = node.prop.startsWith("--") ? varRole(node.prop) : roleOf(node.prop);
        if (role === "bg" && /backdrop|overlay|scrim|shade|modal-bg/.test(rule.selector)) role = "scrim";
        if (!role) return;
        const value = mapValue(node.value, role);
        if (value) decls.push(postcss.decl({ prop: node.prop, value, important: node.important }));
      });
      if (decls.length === 0) return;
      const next = postcss.rule({ selector: scope(rule.selector) });
      decls.forEach((decl) => next.append(decl));
      let target = out;
      // Keep media and supports wrappers.
      const wrappers = [];
      for (let p = rule.parent; p && p.type === "atrule"; p = p.parent) wrappers.unshift(p);
      for (const w of wrappers) {
        const copy = postcss.atRule({ name: w.name, params: w.params });
        target.append(copy);
        target = copy;
      }
      target.append(next);
    });
  }
  return out.toString();
}

/** Colours set inside components (style={...}) are matched by what the browser writes in the style attribute. */
const INLINE = `
${PREFIX} .header, ${PREFIX} header.header { background: rgba(255, 255, 255, 0.92) !important; }
${PREFIX} input, ${PREFIX} textarea, ${PREFIX} select { background-color: #FFFFFF; color: #0B1F2A; }
${PREFIX} .search-box input { background: transparent !important; }
${PREFIX} .brand-wordmark-asset { color: #0B1F2A; }
${PREFIX} .brand-wordmark-oracle { color: #005F99; }
${PREFIX} [style*="color: rgb(242, 252, 255)"] { color: #0B1F2A !important; }
${PREFIX} [style*="color: rgb(141, 169, 179)"] { color: #5B6B73 !important; }
${PREFIX} [style*="color: rgb(18, 217, 245)"] { color: #0A7F99 !important; }
${PREFIX} [style*="color: rgb(99, 243, 255)"] { color: #0A7F99 !important; }
${PREFIX} [style*="background: rgb(7, 26, 36)"], ${PREFIX} [style*="background-color: rgb(7, 26, 36)"] { background: #F7F5F0 !important; }
${PREFIX} [style*="background: rgb(11, 42, 53)"], ${PREFIX} [style*="background-color: rgb(11, 42, 53)"] { background: #FFFFFF !important; }
${PREFIX} [style*="border: 1px solid rgb(29, 102, 117)"] { border-color: #DDD7CB !important; }
${PREFIX} [style*="border-top: 1px solid rgba(29, 102, 117"] { border-top-color: #E4E0D6 !important; }
`;

export function sourceFiles() {
  return globSync("src/**/*.css").filter((file) => !file.endsWith("theme-light.css")).sort();
}

export function renderLightTheme() {
  return `/* GENERATED by scripts/build-light-theme.mjs — do not edit by hand. Light theme (Settings → Theme). */\n${buildLightTheme(sourceFiles())}\n${INLINE}`;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, ""))) {
  writeFileSync(OUT, renderLightTheme());
  console.log(`wrote ${OUT}`);
}
