// `npm run setup:local`: fills .env's placeholders with random values, makes MAIL_TLS_CA_FILE an absolute path, and
// makes the local certificates.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const envFile = new URL("../.env", import.meta.url);
if (!existsSync(envFile)) {
  console.error("No .env: run `cp .env.example .env` first.");
  process.exit(1);
}
// SQL Server wants upper and lower case, digits and a symbol in its password.
const random = () => `Rr4-${randomBytes(24).toString("base64url")}!a1`;
// The application and the tests run in web/, so a relative path would be read from there; .env.example's path is
// relative to the repository's root, where dev-certs.sh writes the certificate.
const root = fileURLToPath(new URL("..", import.meta.url));
const text = readFileSync(envFile, "utf8")
  .replace(/^(\w+)=replace-with-.*$/gm, (_line, name: string) => `${name}=${random()}`)
  .replace(/^MAIL_TLS_CA_FILE=(.+)$/m, (line, value: string) => {
    const path = value.replace(/^"(.*)"$/, "$1");
    // Quoted, since the path may hold a space and the README's commands also read .env with the shell.
    return isAbsolute(path) ? line : `MAIL_TLS_CA_FILE="${resolve(root, path)}"`;
  });
writeFileSync(envFile, text);
execFileSync(fileURLToPath(new URL("./dev-certs.sh", import.meta.url)), { stdio: "inherit" });
console.log("setup:local: .env filled in, certificates made. Next: npm run services:up");
