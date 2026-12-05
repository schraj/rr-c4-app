// Mail relays in the test process (A14, A15): smtp-server with a certificate made for the run, recording what the
// application's mail connection did; a relay that greets and then never answers; and the MAIL_* settings that point
// the application at one, read through config.ts as the application reads them. Nothing here is committed to
// disk outside a temporary directory, and no relay accepts a message.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Socket } from "node:net";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { generate } from "selfsigned";
import { SMTPServer } from "smtp-server";
import { readSettings, type MailSettings } from "../../server/config.ts";

export interface Certificate {
  key: string;
  cert: string;
}

/** A self-signed certificate for 127.0.0.1 and localhost; it is its own authority. */
export async function makeCertificate(): Promise<Certificate> {
  const made = await generate([{ name: "commonName", value: "localhost" }], {
    keySize: 2048,
    extensions: [
      { name: "basicConstraints", cA: true },
      {
        name: "subjectAltName",
        altNames: [
          { type: 2, value: "localhost" },
          { type: 7, ip: "127.0.0.1" },
        ],
      },
    ],
  });
  return { key: made.private, cert: made.cert };
}

/** A temporary directory for CA files, removed by `remove`. */
export function caFiles() {
  const dir = mkdtempSync(join(tmpdir(), "rr-c4-mail-"));
  return {
    write(name: string, certificate: Certificate): string {
      const file = join(dir, name);
      writeFileSync(file, certificate.cert);
      return file;
    },
    remove: () => rmSync(dir, { recursive: true, force: true }),
  };
}

/** A user name and a password made for the run. */
export function credentials() {
  return { user: `rr-c4-wi7-${randomBytes(4).toString("hex")}`, password: randomBytes(18).toString("base64url") };
}

export type RelayKind =
  /** STARTTLS offered, AUTH offered (required unless `authOptional`), accepting the configured user. */
  | "normal"
  /** No STARTTLS: the command is disabled, so even a client that sends it unasked cannot upgrade. AUTH in clear is allowed. */
  | "no-starttls"
  /** STARTTLS offered, AUTH neither offered nor accepted. */
  | "no-auth"
  /** STARTTLS and AUTH offered, every login refused. */
  | "wrong-password";

export interface RelayRecord {
  connections: number;
  closes: number;
  /** TLS sessions set up. */
  secured: number;
  /** Each AUTH that reached the relay: the user, and whether the session was already over TLS. */
  auths: { user: string | undefined; secure: boolean }[];
  /** Messages offered: must stay 0, since no test sends one. */
  messages: number;
}

export interface Relay {
  readonly port: number;
  readonly record: RelayRecord;
  close(): Promise<void>;
}

export async function startRelay(
  kind: RelayKind,
  certificate: Certificate,
  login: { user: string; password: string } | undefined,
): Promise<Relay> {
  const record: RelayRecord = { connections: 0, closes: 0, secured: 0, auths: [], messages: 0 };
  const server = new SMTPServer({
    logger: false,
    secure: false,
    key: certificate.key,
    cert: certificate.cert,
    // The relay never refuses AUTH in clear by itself: a refusal must come from the application's side.
    allowInsecureAuth: true,
    authOptional: login === undefined || kind === "no-auth",
    disabledCommands: kind === "no-starttls" ? ["STARTTLS"] : kind === "no-auth" ? ["AUTH"] : [],
    onConnect(_session, callback) {
      record.connections += 1;
      callback();
    },
    onSecure(_socket, _session, callback) {
      record.secured += 1;
      callback();
    },
    onAuth(auth, session, callback) {
      record.auths.push({ user: auth.username, secure: session.secure });
      const accepted =
        kind !== "wrong-password" &&
        login !== undefined &&
        auth.username === login.user &&
        auth.password === login.password;
      if (accepted) callback(null, { user: auth.username });
      else callback(new Error("Invalid username or password"));
    },
    onData(stream, _session, callback) {
      record.messages += 1;
      stream.resume();
      stream.on("end", () => callback(new Error("this relay accepts no message")));
    },
    onClose() {
      record.closes += 1;
    },
  });
  server.on("error", () => undefined);
  server.listen(0, "127.0.0.1");
  await once(server.server, "listening");
  const port = (server.server.address() as { port: number }).port;
  return {
    port,
    record,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/** A relay that writes its greeting and then never answers; it records when the client's socket closes. */
export async function startStallingRelay() {
  const sockets = new Set<Socket>();
  let connections = 0;
  let closes = 0;
  const server = createServer((socket) => {
    connections += 1;
    sockets.add(socket);
    socket.on("error", () => socket.destroy());
    socket.on("close", () => {
      closes += 1;
      sockets.delete(socket);
    });
    socket.write("220 rr-c4 ESMTP\r\n");
    // Read and drop what the client sends, so the client's close is seen.
    socket.resume();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    port: (server.address() as { port: number }).port,
    get connections() {
      return connections;
    },
    get closes() {
      return closes;
    },
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

/**
 * The mail settings for a relay on 127.0.0.1, read through readSettings as the application reads them (A14: never
 * by hand). The other settings come from the test environment. A value left out is unset.
 */
export function mailSettings(mail: {
  port: number;
  user?: string;
  password?: string;
  requireTls?: "true" | "false";
  caFile?: string;
}): MailSettings {
  return readSettings({
    ...process.env,
    MAIL_HOST: "127.0.0.1",
    MAIL_PORT: String(mail.port),
    MAIL_USER: mail.user ?? "",
    MAIL_PASSWORD: mail.password ?? "",
    MAIL_REQUIRE_TLS: mail.requireTls ?? "",
    MAIL_TLS_CA_FILE: mail.caFile ?? "",
  }).mail;
}
