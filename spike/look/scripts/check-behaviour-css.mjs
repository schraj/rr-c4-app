// behaviour.css may set only visibility, display, position, z-index and height, plus exactly `background: var(--bg)`
// (the opaque submenu): never another colour, font or background.
import { readFileSync } from "node:fs";
const ALLOWED = new Set(["visibility", "display", "position", "z-index", "height"]);
const file = process.argv[2] ?? "app/behaviour.css";
const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const bad = [];
for (const block of css.matchAll(/\{([^}]*)\}/g))
  for (const decl of block[1].split(";").map((d) => d.trim()).filter(Boolean)) {
    const prop = decl.split(":")[0].trim().toLowerCase();
    const value = decl.slice(decl.indexOf(":") + 1).trim();
    if (!ALLOWED.has(prop) && !(prop === "background" && value === "var(--bg)")) bad.push(decl);
  }
if (/@import|url\(/i.test(css)) bad.push("@import or url()");
if (bad.length) { console.error(`${file}: not allowed: ${bad.join(" | ")}`); process.exit(1); }
console.log(`${file}: ok (${css.trim().split("\n").length} lines)`);
