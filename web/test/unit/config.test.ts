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
