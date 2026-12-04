import { writeFileSync } from "node:fs";
import { buildDocument } from "./openapi.js";
const out = process.argv[2] ?? "openapi.json";
writeFileSync(out, JSON.stringify(buildDocument(), null, 2) + "\n");
console.log(`wrote ${out}`);
