import { expect, test } from "vitest";
import { ConfigError } from "../../server/config.ts";
import { createMailCheck } from "../../server/mail/transport.ts";

test("[A14] a MAIL_TLS_CA_FILE that cannot be read stops the start", () => {
  const settings = { host: "127.0.0.1", port: 587, user: undefined, password: undefined, requireTls: true };
  const missing = new URL("./no-such-ca.pem", import.meta.url).pathname;
  expect(() => createMailCheck({ ...settings, tlsCaFile: missing })).toThrow(ConfigError);
  expect(() => createMailCheck({ ...settings, tlsCaFile: missing })).toThrow("MAIL_TLS_CA_FILE cannot be read");
  // Unset, nothing is read.
  expect(() => createMailCheck({ ...settings, tlsCaFile: undefined })).not.toThrow();
});
