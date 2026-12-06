// The security headers on every kind of response (A10, QR-18, D-10), read without following redirects. The values
// are written here, from section 7 of the design, not read from helmet's configuration.
import { request as httpRequest } from "node:http";
import { connect, type AddressInfo } from "node:net";
import type { Express } from "express";
import request from "supertest";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import type { Settings } from "../../server/config.ts";
import type { Clock } from "../../server/core/index.ts";
import { insertAccount } from "../../server/core/testing.ts";
import { listen } from "../../server/index.ts";
import { BODY_LIMIT_BYTES } from "../../server/validation/request-validation.ts";
import { startTestApp } from "../support/app.ts";
import { account, createMigratedDatabase, removeAccounts } from "../support/core.ts";
import { insertBeforePages, raising } from "../support/express-stack.ts";
import { postCreate, postSignIn, signInThroughPage } from "../support/pages.ts";
import { caFiles, credentials, mailSettings, makeCertificate, startRelay } from "../support/relay.ts";
import { startTcpProxy } from "../support/tcp-proxy.ts";

const PASSWORD = "Passw0rd!";
// DR-07's limits: sign-in per account and client, creation per client.
const PER_ACCOUNT_AND_CLIENT = 10;
const CREATIONS_PER_CLIENT = 20;

/** Section 7's policy, with the response's nonce in place of NONCE. */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'nonce-NONCE'",
  "style-src 'self'",
  "img-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join(";");

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_security_headers");
});
afterAll(async () => {
  await database.drop();
});
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
  await removeAccounts(database.db, written.splice(0));
});

function application(overrides: Partial<Settings> = {}, clock?: Clock) {
  const started = startTestApp({ db: database.settings, ...overrides }, clock);
  closers.push(started.close);
  return started;
}

function address(local: string): string {
  const email = `rr-c4-wi6-${local}@example.com`;
  written.push(email);
  return email;
}

interface Answer {
  status: number;
  headers: Record<string, string | string[] | undefined>;
}

/** Sends one raw request, so that its headers go out exactly as written. */
async function rawRequest(app: Express, path: string, headers: Record<string, string>): Promise<Answer> {
  const server = app.listen(0, "127.0.0.1");
  closers.push(() => new Promise((resolve) => server.close(() => resolve())));
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return new Promise((resolve, reject) => {
    const sent = httpRequest({ host: "127.0.0.1", port, path, headers }, (response) => {
      response.resume();
      resolve({ status: response.statusCode ?? 0, headers: response.headers });
    });
    sent.on("error", reject);
    sent.end();
  });
}

/** Sends raw bytes to a listener started as the application starts it, and reads the whole answer. */
async function rawBytes(app: Express, bytes: string): Promise<{ status: number; headers: Map<string, string> }> {
  const listener = listen(app, 0, "127.0.0.1");
  closers.push(() => new Promise((resolve) => listener.close(() => resolve())));
  await new Promise((resolve) => listener.once("listening", resolve));
  const { port } = listener.address() as AddressInfo;
  const text = await new Promise<string>((resolve, reject) => {
    const socket = connect(port, "127.0.0.1", () => socket.end(bytes));
    let answer = "";
    socket.setEncoding("latin1");
    socket.on("data", (chunk: string) => (answer += chunk));
    socket.on("end", () => resolve(answer));
    socket.on("error", reject);
  });
  const [statusLine = "", ...lines] = (text.split("\r\n\r\n")[0] ?? "").split("\r\n");
  const headers = new Map(
    lines.map((line) => [line.slice(0, line.indexOf(":")).toLowerCase(), line.slice(line.indexOf(":") + 1).trim()]),
  );
  return { status: Number(statusLine.split(" ")[1]), headers };
}

test("[A10] [QR-18] Node's own answers to a malformed request (400) and to oversized headers (431) carry the security headers", async () => {
  const { app } = application();
  const answers = [
    [400, await rawBytes(app, "GET / HTTP/1.1\r\nHost: localhost\r\nnot a header line\r\n\r\n")],
    [431, await rawBytes(app, `GET / HTTP/1.1\r\nHost: localhost\r\nX-Big: ${"a".repeat(70_000)}\r\n\r\n`)],
  ] as const;
  for (const [status, answer] of answers) {
    expect(answer.status).toBe(status);
    const nonce = /'nonce-([^']+)'/.exec(answer.headers.get("content-security-policy") ?? "")?.[1] ?? "";
    expect(answer.headers.get("content-security-policy")).toBe(CSP.replace("NONCE", nonce));
    expect(answer.headers.get("x-frame-options")).toBe("DENY");
    expect(answer.headers.get("x-content-type-options")).toBe("nosniff");
    expect(answer.headers.get("connection")).toBe("close");
  }
});

test("[A10] [QR-18] Node's own answer to a request too slow to arrive (408) carries the security headers", async () => {
  // Node raises ERR_HTTP_REQUEST_TIMEOUT only after its own timers (minutes, checked every 30 s); the error is handed
  // to the listener's clientError handler as Node hands it, on a connection that has sent nothing yet.
  const { app } = application();
  const listener = listen(app, 0, "127.0.0.1");
  closers.push(() => new Promise((resolve) => listener.close(() => resolve())));
  await new Promise((resolve) => listener.once("listening", resolve));
  const { port } = listener.address() as AddressInfo;
  const accepted = new Promise<import("node:net").Socket>((resolve) => listener.once("connection", resolve));
  const text = await new Promise<string>((resolve, reject) => {
    const socket = connect(port, "127.0.0.1");
    let answer = "";
    socket.setEncoding("latin1");
    socket.on("data", (chunk: string) => (answer += chunk));
    socket.on("end", () => resolve(answer));
    socket.on("error", reject);
    void accepted.then((serverSide) =>
      listener.emit(
        "clientError",
        Object.assign(new Error("Request timeout"), { code: "ERR_HTTP_REQUEST_TIMEOUT" }),
        serverSide,
      ),
    );
  });
  const [statusLine = "", ...lines] = (text.split("\r\n\r\n")[0] ?? "").split("\r\n");
  const headers = new Map(
    lines.map((line) => [line.slice(0, line.indexOf(":")).toLowerCase(), line.slice(line.indexOf(":") + 1).trim()]),
  );
  expect(Number(statusLine.split(" ")[1])).toBe(408);
  const nonce = /'nonce-([^']+)'/.exec(headers.get("content-security-policy") ?? "")?.[1] ?? "";
  expect(headers.get("content-security-policy")).toBe(CSP.replace("NONCE", nonce));
  expect(headers.get("x-frame-options")).toBe("DENY");
  expect(headers.get("x-content-type-options")).toBe("nosniff");
});

test("[A10] [QR-18] every kind of response carries the security headers with their values", async () => {
  const started = application();
  const email = address("headers");
  const created = await insertAccount(started.core, account({ email, password: PASSWORD }));
  if (!created.ok) throw new Error(`setup: ${email} was not created`);
  const cookie = await signInThroughPage(started.app, { userName: email, password: PASSWORD });
  const get = (path: string, who?: string) => {
    const sent = request(started.app).get(path).redirects(0);
    return who === undefined ? sent : sent.set("Cookie", who);
  };
  const answers: [string, number, Answer][] = [];
  const seen = (what: string, status: number, answer: Answer) => answers.push([what, status, answer]);

  // Pages, their data responses, the not-available, not-found and error pages, and a refusal by request validation.
  seen("home", 200, await get("/"));
  seen("sign-in", 200, await get("/login"));
  seen("creation", 200, await get("/Login/CreateUser"));
  seen("sign-in data", 200, await get("/login.data"));
  seen("not available, signed out", 404, await get("/viewPositions"));
  seen("not available, signed in", 404, await get("/viewPositions", cookie));
  seen("applicant page, signed in", 404, await get("/Applicant/ViewApplicationsInProgress", cookie));
  seen("not found", 404, await get("/rr-c4-no-such-page"));
  seen("error page", 200, await get("/Error?reason=data"));
  seen("request validation", 500, await get("/login?q=%3Cb%3Ex"));
  // Redirects: a legacy address, sign-in, creation, sign-out and the applicant guard.
  seen("legacy address", 301, await get("/login.aspx"));
  seen("sign-in", 302, await postSignIn(started.app, { userName: email, password: PASSWORD }));
  seen("creation", 302, await postCreate(started.app, { email: address("headers-created") }));
  seen("sign-out", 302, await request(started.app).post("/logout").set("Cookie", cookie).redirects(0));
  seen("applicant guard", 302, await get("/Applicant/ViewApplicationsInProgress"));
  // Refusals of the forms, and of their limits (DR-07).
  for (let attempt = 1; attempt <= PER_ACCOUNT_AND_CLIENT; attempt += 1) {
    const failed = await postSignIn(started.app, { userName: email, password: "Wrong-passw0rd" });
    if (attempt === 1) seen("sign-in refused", 200, failed);
  }
  seen("sign-in limit", 429, await postSignIn(started.app, { userName: email, password: PASSWORD }));
  for (let attempt = 1; attempt <= CREATIONS_PER_CLIENT; attempt += 1) {
    const refused = await postCreate(started.app, { email: address(`headers-${attempt}`), password: "short" });
    if (attempt === 1) seen("creation refused", 200, refused);
  }
  seen("creation limit", 429, await postCreate(started.app, { email: address("headers-over"), password: "short" }));
  // Static files, the assets directory without its redirect, and the icon.
  seen("static file", 200, await get("/form-checks.js"));
  seen("GET /assets", 404, await get("/assets"));
  seen("GET /assets/", 404, await get("/assets/"));
  seen("favicon", 204, await get("/favicon.ico"));
  // The request limit (A26): the error page at sign-in, Session Expiration's redirect at creation.
  const overLimit = `UserName=x&Password=x&Email=x&Answer=${"x".repeat(BODY_LIMIT_BYTES)}`;
  seen("body limit, sign-in", 500, await request(started.app).post("/login").type("form").send(overLimit));
  seen("body limit, creation", 302, await request(started.app).post("/Login/CreateUser").type("form").send(overLimit));
  // A Host header the router cannot read (A6).
  seen("unreadable Host", 400, await rawRequest(started.app, "/login", { Host: "[fe80::1%eth0]" }));
  // A test route switched off (A12).
  seen("test route off", 404, await request(started.app).post("/__test/accounts").send({}).redirects(0));
  // An error raised in Express, drawn by the root, and the plain text of a hand-off that fails (A35).
  const raisingError = () => new Error("rr-c4-wi6 raised in Express");
  insertBeforePages(
    started.app,
    raising(raisingError, (path) => path === "/rr-c4-raise"),
  );
  seen("raised in Express", 500, await get("/rr-c4-raise"));
  const stopped = application(
    {},
    {
      now() {
        throw new Error("rr-c4-wi6 the clock has stopped");
      },
      elapsed: () => performance.now(),
    },
  );
  insertBeforePages(stopped.app, raising(raisingError));
  const plain = await request(stopped.app).get("/login").redirects(0);
  expect(plain.headers["content-type"]).toMatch(/^text\/plain/);
  seen("plain-text 500", 500, plain);

  // /health, healthy (an in-process relay with STARTTLS and AUTH) and unhealthy (the relay refusing connections).
  const certificate = await makeCertificate();
  const files = caFiles();
  closers.push(async () => files.remove());
  const login = credentials();
  const relay = await startRelay("normal", certificate, login);
  closers.push(() => relay.close());
  const caFile = files.write("relay.pem", certificate);
  const healthy = application({ mail: mailSettings({ port: relay.port, ...login, caFile }) });
  seen("health, healthy", 200, await request(healthy.app).get("/health").redirects(0));
  const down = await startTcpProxy({ host: "127.0.0.1", port: relay.port });
  closers.push(() => down.close());
  down.setMode("refuse");
  const unhealthy = application({ mail: mailSettings({ port: down.port, ...login, caFile }) });
  seen("health, unhealthy", 503, await request(unhealthy.app).get("/health").redirects(0));

  const nonces = new Set<string>();
  for (const [what, status, answer] of answers) {
    expect(answer.status, what).toBe(status);
    const csp = String(answer.headers["content-security-policy"]);
    const nonce = /'nonce-([A-Za-z0-9+/]{22}==)'/.exec(csp)?.[1];
    expect(nonce, `${what}: ${csp}`).toBeDefined();
    nonces.add(nonce ?? "");
    expect(csp, what).toBe(CSP.replace("NONCE", nonce ?? ""));
    expect(answer.headers["x-frame-options"], what).toBe("DENY");
    expect(answer.headers["x-content-type-options"], what).toBe("nosniff");
    expect(answer.headers["referrer-policy"], what).toBe("same-origin");
    // Helmet's other defaults, which section 7 keeps.
    expect(answer.headers["strict-transport-security"], what).toBe("max-age=31536000; includeSubDomains");
    expect(answer.headers["cross-origin-opener-policy"], what).toBe("same-origin");
    expect(answer.headers["cross-origin-resource-policy"], what).toBe("same-origin");
  }
  // A new nonce on every response.
  expect(nonces.size).toBe(answers.length);
});
