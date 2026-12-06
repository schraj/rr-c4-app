import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { expect, test } from "vitest";
import { ConfigError, readSettings } from "../../server/config.ts";

const example = parseEnv(readFileSync(new URL("../../../.env.example", import.meta.url), "utf8"));

test("[A20] the example configuration's values are refused at start", () => {
  expect(() => readSettings(example)).toThrow(ConfigError);
  // Each placeholder on its own is refused, naming its setting.
  const filled = { ...example, DB_PASSWORD: "Local-1", SESSION_SECRET: "x".repeat(32), MAIL_PASSWORD: "Local-2" };
  expect(() => readSettings(filled)).not.toThrow();
  for (const name of ["DB_PASSWORD", "SESSION_SECRET", "MAIL_PASSWORD"]) {
    expect(() => readSettings({ ...filled, [name]: example[name] })).toThrow(name);
  }
});

test("[A14] the start is refused with credentials and TLS off, or with half a credential pair", () => {
  const filled = { ...example, DB_PASSWORD: "Local-1", SESSION_SECRET: "x".repeat(32), MAIL_PASSWORD: "Local-2" };
  const mail = (values: Record<string, string>) => readSettings({ ...filled, ...values }).mail;
  // Credentials with TLS switched off: refused, naming the setting.
  expect(() => mail({ MAIL_REQUIRE_TLS: "false" })).toThrow(ConfigError);
  expect(() => mail({ MAIL_REQUIRE_TLS: "false" })).toThrow("MAIL_REQUIRE_TLS");
  // Half a pair, either half: refused, naming both.
  for (const half of [{ MAIL_USER: "" }, { MAIL_PASSWORD: "" }] as Record<string, string>[]) {
    expect(() => mail(half)).toThrow(ConfigError);
    expect(() => mail(half)).toThrow(/MAIL_USER and MAIL_PASSWORD/);
  }
  // Unset reads as true; only true and false are accepted.
  expect(mail({ MAIL_REQUIRE_TLS: "" }).requireTls).toBe(true);
  expect(mail({ MAIL_REQUIRE_TLS: "true" }).requireTls).toBe(true);
  for (const value of ["TRUE", "0", "no", "yes"]) {
    expect(() => mail({ MAIL_REQUIRE_TLS: value })).toThrow("MAIL_REQUIRE_TLS must be true or false");
  }
  // Without credentials, TLS may be switched off for a relay that has none.
  const none = mail({ MAIL_USER: "", MAIL_PASSWORD: "", MAIL_REQUIRE_TLS: "false" });
  expect(none).toMatchObject({ user: undefined, password: undefined, requireTls: false });
});

test("[A9] TRUSTED_PROXY_ADDRESSES is empty unless set, and accepts only IP addresses", () => {
  const filled = { ...example, DB_PASSWORD: "Local-1", SESSION_SECRET: "x".repeat(32), MAIL_PASSWORD: "Local-2" };
  expect(readSettings({ ...filled, TRUSTED_PROXY_ADDRESSES: undefined }).trustedProxies).toEqual([]);
  expect(readSettings({ ...filled, TRUSTED_PROXY_ADDRESSES: "" }).trustedProxies).toEqual([]);
  expect(readSettings({ ...filled, TRUSTED_PROXY_ADDRESSES: "10.0.0.2, ::1" }).trustedProxies).toEqual(["10.0.0.2", "::1"]);
  for (const bad of ["proxy.example", "10.0.0.0/8", "10.0.0.2,", "*"]) {
    expect(() => readSettings({ ...filled, TRUSTED_PROXY_ADDRESSES: bad }), bad).toThrow("TRUSTED_PROXY_ADDRESSES");
  }
});

test("[A20] the database's certificate is verified unless DB_TRUST_SERVER_CERT is exactly true", () => {
  const filled = { ...example, DB_PASSWORD: "Local-1", SESSION_SECRET: "x".repeat(32), MAIL_PASSWORD: "Local-2" };
  expect(readSettings({ ...filled, DB_TRUST_SERVER_CERT: undefined }).db.trustServerCertificate).toBe(false);
  expect(readSettings({ ...filled, DB_TRUST_SERVER_CERT: "" }).db.trustServerCertificate).toBe(false);
  expect(readSettings({ ...filled, DB_TRUST_SERVER_CERT: "false" }).db.trustServerCertificate).toBe(false);
  expect(readSettings({ ...filled, DB_TRUST_SERVER_CERT: "true" }).db.trustServerCertificate).toBe(true);
  expect(() => readSettings({ ...filled, DB_TRUST_SERVER_CERT: "yes" })).toThrow("DB_TRUST_SERVER_CERT");
});
