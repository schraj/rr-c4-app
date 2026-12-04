// `npm run setup:local`: fills .env's placeholders with random values and makes the local certificates.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envFile = new URL("../.env", import.meta.url);
if (!existsSync(envFile)) {
  console.error("No .env: run `cp .env.example .env` first.");
  process.exit(1);
}
// SQL Server wants upper and lower case, digits and a symbol in its password.
const random = () => `Rr4-${randomBytes(24).toString("base64url")}!a1`;
const text = readFileSync(envFile, "utf8").replace(
  /^(\w+)=replace-with-.*$/gm,
  (_line, name: string) => `${name}=${random()}`,
);
writeFileSync(envFile, text);
execFileSync(fileURLToPath(new URL("./dev-certs.sh", import.meta.url)), { stdio: "inherit" });
console.log("setup:local: .env filled in, certificates made. Next: npm run services:up");
