// Reads and validates every setting once, at start-up (docs/system-design.md, section 6).
// A missing or invalid value stops the start with a message naming the setting.
import { isIP } from "node:net";
import type { DatabaseSettings } from "./core/index.ts";

export type { DatabaseSettings };

export class ConfigError extends Error {
  override name = "ConfigError";
}

export interface MailSettings {
  host: string;
  port: number;
  user: string | undefined;
  password: string | undefined;
  requireTls: boolean;
  tlsCaFile: string | undefined;
}

export interface Settings {
  db: DatabaseSettings;
  sessionSecret: string;
  mail: MailSettings;
  testRoutesEnabled: boolean;
  port: number;
  contactEmail: string;
  publicBaseUrl: URL;
  /** TRUSTED_PROXY_ADDRESSES: the proxies whose X-Forwarded-For names the client (A9); none unless set. */
  trustedProxies: string[];
}

type Env = Record<string, string | undefined>;

// Every secret in .env.example starts with this text; the application refuses it (A8, A20).
export const PLACEHOLDER_PREFIX = "replace-with-";

function optional(env: Env, name: string): string | undefined {
  const value = env[name];
  return value === undefined || value === "" ? undefined : value;
}

function required(env: Env, name: string): string {
  const value = optional(env, name);
  if (value === undefined) throw new ConfigError(`${name} is required`);
  return value;
}

function secret(env: Env, name: string): string {
  const value = required(env, name);
  if (value.startsWith(PLACEHOLDER_PREFIX)) throw new ConfigError(`${name} still holds the example placeholder`);
  return value;
}

function port(env: Env, name: string, fallback: number): number {
  const raw = optional(env, name);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65535) throw new ConfigError(`${name} must be a port number`);
  return value;
}

function flag(env: Env, name: string, fallback: boolean): boolean {
  const raw = optional(env, name);
  if (raw === undefined) return fallback;
  if (raw === "true") return true;
  if (raw === "false") return false;
  throw new ConfigError(`${name} must be true or false`);
}

/** The DB_* settings only: what the migration tool needs (web/kysely.config.ts), validated as at start-up. */
export function readDatabaseSettings(env: Env = process.env): DatabaseSettings {
  return {
    host: required(env, "DB_HOST"),
    port: port(env, "DB_PORT", 1433),
    database: required(env, "DB_NAME"),
    user: required(env, "DB_USER"),
    password: secret(env, "DB_PASSWORD"),
    trustServerCertificate: flag(env, "DB_TRUST_SERVER_CERT", false),
  };
}

function readMailSettings(env: Env): MailSettings {
  const user = optional(env, "MAIL_USER");
  const password = optional(env, "MAIL_PASSWORD");
  if ((user === undefined) !== (password === undefined)) {
    throw new ConfigError("MAIL_USER and MAIL_PASSWORD must be set together or not at all");
  }
  if (password !== undefined && password.startsWith(PLACEHOLDER_PREFIX)) {
    throw new ConfigError("MAIL_PASSWORD still holds the example placeholder");
  }
  const requireTls = flag(env, "MAIL_REQUIRE_TLS", true);
  if (!requireTls && user !== undefined) {
    throw new ConfigError("MAIL_REQUIRE_TLS=false is refused while mail credentials are set");
  }
  return {
    host: required(env, "MAIL_HOST"),
    port: port(env, "MAIL_PORT", 587),
    user,
    password,
    requireTls,
    tlsCaFile: optional(env, "MAIL_TLS_CA_FILE"),
  };
}

function addresses(env: Env, name: string): string[] {
  const raw = optional(env, name);
  if (raw === undefined) return [];
  const list = raw.split(",").map((entry) => entry.trim());
  if (list.some((entry) => isIP(entry) === 0)) throw new ConfigError(`${name} must be a comma-separated list of IP addresses`);
  return list;
}

export function readSettings(env: Env = process.env): Settings {
  const sessionSecret = secret(env, "SESSION_SECRET");
  if (sessionSecret.length < 32) throw new ConfigError("SESSION_SECRET must be at least 32 characters");
  const base = optional(env, "PUBLIC_BASE_URL") ?? "http://localhost:3000";
  let publicBaseUrl: URL;
  try {
    publicBaseUrl = new URL(base);
  } catch {
    throw new ConfigError("PUBLIC_BASE_URL must be an absolute address");
  }
  return {
    db: readDatabaseSettings(env),
    sessionSecret,
    mail: readMailSettings(env),
    // Exactly "true" switches the test routes on; anything else, malformed values included, leaves them off (A12).
    testRoutesEnabled: env["TEST_ROUTES_ENABLED"] === "true",
    port: port(env, "PORT", 3000),
    contactEmail: required(env, "CONTACT_EMAIL"),
    publicBaseUrl,
    trustedProxies: addresses(env, "TRUSTED_PROXY_ADDRESSES"),
  };
}
