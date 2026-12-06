// The applications the suite runs against (targets.json): each one's addresses, taken from the environment when
// the variable that targets.json names is set there, otherwise from the file. The legacy target has no address in
// the file: LEGACY_BASE_URL and LEGACY_MAIL_URL give it (CI sets them from the legacy environment action).
import { readFileSync } from "node:fs";

interface TargetEntry {
  baseURL: string;
  baseURLEnv: string;
  mailURL: string;
  mailURLEnv: string;
  driver: string;
}

export interface Target {
  /** The application's address. */
  baseURL: string;
  /** The address of the mail catcher the application sends to, without a trailing "/". */
  mailURL: string;
  /** The driver of the target, a key of drivers/index.ts. */
  driver: string;
}

const entries = (
  JSON.parse(readFileSync(new URL("./targets.json", import.meta.url), "utf8")) as {
    targets: Record<string, TargetEntry>;
  }
).targets;

/** The names of the targets, in the file's order. */
export const targetNames: string[] = Object.keys(entries);

export function targetOf(name: string): Target {
  const entry = entries[name];
  if (entry === undefined) throw new Error(`targets.json has no target "${name}"`);
  return {
    baseURL: process.env[entry.baseURLEnv] || entry.baseURL,
    mailURL: (process.env[entry.mailURLEnv] || entry.mailURL).replace(/\/+$/, ""),
    driver: entry.driver,
  };
}
