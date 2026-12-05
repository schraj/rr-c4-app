// The only place a mail connection is built (A14): Nodemailer over SMTP, from the MAIL_* settings. TLS is required
// unless MAIL_REQUIRE_TLS=false, and STARTTLS is used whenever the relay offers it even then; the relay's
// certificate is verified (against MAIL_TLS_CA_FILE when set); with credentials, authentication is forced, so a
// relay that hides AUTH is refused rather than used unauthenticated. config.ts refuses credentials without TLS.
// The slice sends no mail: /health uses the connection to check the relay (A15).
import { readFileSync } from "node:fs";
import { Socket } from "node:net";
import nodemailer from "nodemailer";
import { ConfigError, type MailSettings } from "../config.ts";
import { MAIL_CONNECTION_TIMEOUT_MS, MAIL_GREETING_TIMEOUT_MS } from "../timing.ts";

/** A check's outcome. A failure carries Nodemailer's error code only: its message can echo the relay's reply. */
export type MailCheckResult = { ok: true } | { ok: false; code: string };

/** Opens a connection, sets up TLS and signs in as a send would, sends no message, and closes it. Never rejects. */
export type MailCheck = (deadlineMs: number) => Promise<MailCheckResult>;

/** The certificate authority is read once, at start: a file that cannot be read stops the start. */
function readCa(file: string): string {
  try {
    return readFileSync(file, "utf8");
  } catch {
    throw new ConfigError("MAIL_TLS_CA_FILE cannot be read");
  }
}

export function createMailCheck(settings: MailSettings): MailCheck {
  const ca = settings.tlsCaFile === undefined ? undefined : readCa(settings.tlsCaFile);
  const credentials =
    settings.user === undefined || settings.password === undefined
      ? {}
      : { auth: { user: settings.user, pass: settings.password }, forceAuth: true };
  const options = {
    host: settings.host,
    port: settings.port,
    secure: false,
    requireTLS: settings.requireTls,
    ignoreTLS: !settings.requireTls,
    // rejectUnauthorized stays at its default, true: there is no setting to turn the check off.
    tls: ca === undefined ? {} : { ca },
    ...credentials,
    connectionTimeout: MAIL_CONNECTION_TIMEOUT_MS,
    greetingTimeout: MAIL_GREETING_TIMEOUT_MS,
  };

  return async (deadlineMs) => {
    // The check owns its socket: Nodemailer connects it (under the timeouts above), and the check destroys it when
    // it answers, at its deadline at the latest. After the greeting Nodemailer times nothing but inactivity.
    const socket = new Socket();
    const transport = nodemailer.createTransport({ ...options, socket });
    let timer: NodeJS.Timeout | undefined;
    const deadline = new Promise<MailCheckResult>((resolve) => {
      timer = setTimeout(() => resolve({ ok: false, code: "DEADLINE" }), deadlineMs);
    });
    try {
      return await Promise.race([transport.verify().then((): MailCheckResult => ({ ok: true })), deadline]);
    } catch (error) {
      const code = (error as { code?: unknown } | undefined)?.code;
      return { ok: false, code: typeof code === "string" ? code : "UNKNOWN" };
    } finally {
      clearTimeout(timer);
      socket.destroy();
      transport.close();
    }
  };
}
