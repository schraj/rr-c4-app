// The mail connection's TLS and authentication rules (A14, QR-19), seen at the receiving relay. Each test builds the
// connection through mail/transport from settings read by config.ts, and runs the check /health uses, which opens
// a connection and signs in as a send would, but sends no message.
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { MAIL_CHECK_DEADLINE_MS } from "../../server/timing.ts";
import { createMailCheck } from "../../server/mail/transport.ts";
import {
  caFiles,
  credentials,
  mailSettings,
  makeCertificate,
  startRelay,
  type Certificate,
  type Relay,
  type RelayKind,
} from "../support/relay.ts";

let relayCertificate: Certificate;
let otherCertificate: Certificate;
let files: ReturnType<typeof caFiles>;
let relayCa: string;
let otherCa: string;
let relay: Relay | undefined;

beforeAll(async () => {
  relayCertificate = await makeCertificate();
  otherCertificate = await makeCertificate();
  files = caFiles();
  relayCa = files.write("relay.pem", relayCertificate);
  otherCa = files.write("other.pem", otherCertificate);
});
afterAll(() => files.remove());
afterEach(async () => {
  if (relay) expect(relay.record.messages).toBe(0);
  await relay?.close();
  relay = undefined;
});

async function start(
  kind: RelayKind,
  login: { user: string; password: string } | undefined,
  certificate = relayCertificate,
) {
  relay = await startRelay(kind, certificate, login);
  return relay;
}

test("[A14] [QR-19] the relay sees TLS, then AUTH", async () => {
  const login = credentials();
  const relay = await start("normal", login);
  const check = createMailCheck(mailSettings({ port: relay.port, ...login, caFile: relayCa }));
  expect(await check(MAIL_CHECK_DEADLINE_MS)).toEqual({ ok: true });
  expect(relay.record.secured).toBe(1);
  // One AUTH, as the configured user, on a session that was already over TLS.
  expect(relay.record.auths).toEqual([{ user: login.user, secure: true }]);
});

test("[A14] [QR-19] with TLS not required, a relay offering STARTTLS is still used over TLS", async () => {
  const relay = await start("normal", undefined);
  const check = createMailCheck(mailSettings({ port: relay.port, requireTls: "false", caFile: relayCa }));
  expect(await check(MAIL_CHECK_DEADLINE_MS)).toEqual({ ok: true });
  expect(relay.record.secured).toBe(1);
  expect(relay.record.auths).toEqual([]);
});

test("[A14] [QR-19] refuses a relay without STARTTLS while TLS is required", async () => {
  const login = credentials();
  // The relay would take AUTH in clear; only the application's side can refuse.
  const relay = await start("no-starttls", login);
  const check = createMailCheck(mailSettings({ port: relay.port, ...login, caFile: relayCa }));
  expect(await check(MAIL_CHECK_DEADLINE_MS)).toMatchObject({ ok: false });
  expect(relay.record.connections).toBe(1);
  expect(relay.record.secured).toBe(0);
  expect(relay.record.auths).toEqual([]);
});

test("[A14] [QR-19] refuses an untrusted certificate", async () => {
  const login = credentials();
  const relay = await start("normal", login);
  // A self-signed relay with no authority configured, and with another authority configured.
  for (const caFile of [undefined, otherCa]) {
    const check = createMailCheck(mailSettings({ port: relay.port, ...login, caFile }));
    expect(await check(MAIL_CHECK_DEADLINE_MS)).toMatchObject({ ok: false });
  }
  expect(relay.record.connections).toBe(2);
  expect(relay.record.auths).toEqual([]);
});

test("[A14] [QR-19] refuses a relay that hides AUTH when credentials are set", async () => {
  const login = credentials();
  const relay = await start("no-auth", login);
  const check = createMailCheck(mailSettings({ port: relay.port, ...login, caFile: relayCa }));
  expect(await check(MAIL_CHECK_DEADLINE_MS)).toMatchObject({ ok: false });
  // It got as far as TLS, and was not used unauthenticated.
  expect(relay.record.secured).toBe(1);
  expect(relay.record.auths).toEqual([]);
});
