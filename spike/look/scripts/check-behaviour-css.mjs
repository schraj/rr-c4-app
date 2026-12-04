// behaviour.css may set only visibility, display, position and height: never colour, font or background.
import { readFileSync } from "node:fs";
const ALLOWED = new Set(["visibility", "display", "position", "height"]);
const file = process.argv[2] ?? "app/behaviour.css";
const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const bad = [];
for (const block of css.matchAll(/\{([^}]*)\}/g))
  for (const decl of block[1].split(";").map((d) => d.trim()).filter(Boolean)) {
    const prop = decl.split(":")[0].trim().toLowerCase();
    if (!ALLOWED.has(prop)) bad.push(decl);
  }
if (/@import|url\(/i.test(css)) bad.push("@import or url()");
if (bad.length) { console.error(`${file}: not allowed: ${bad.join(" | ")}`); process.exit(1); }
console.log(`${file}: ok (${css.trim().split("\n").length} lines)`);
