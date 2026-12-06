// Unexpected errors on the production build (A11, A35, S-01.07.02, QR-09): what the visitor sees, what is logged and
// what is not, the hand-off of an error Express raises to React Router's root and its last resort, and the request
// limit (A26).
import { request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import type { Express } from "express";
import request from "supertest";
import type { Response } from "supertest";
import { RequestError } from "tedious";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import type { Settings } from "../../server/config.ts";
import type { Clock, Core } from "../../server/core/index.ts";
import { PLAIN_ERROR } from "../../server/express-errors.ts";
import { BODY_LIMIT_BYTES } from "../../server/validation/request-validation.ts";
import { startTestApp } from "../support/app.ts";
import { createMigratedDatabase, expectNoRows, removeAccounts } from "../support/core.ts";
import { insertBeforePages, raising } from "../support/express-stack.ts";
import { captureProcessOutput } from "../support/output.ts";
import { FAILURE, NOT_CREATED, authCookieLines, postCreate, postSignIn } from "../support/pages.ts";

const UNKNOWN = "An Error Has Occured Of Type: Unknown Error";
const HELP = "Please try your request again. If problems continue contact AppRequests@caes.ucdavis.edu for support.";
const PASSWORD = "Passw0rd!";

let database: Awaited<ReturnType<typeof createMigratedDatabase>>;
const closers: (() => Promise<void>)[] = [];
const written: string[] = [];
const output = captureProcessOutput();

beforeAll(async () => {
  database = await createMigratedDatabase("rr_c4_errors");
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

/** The records logged at level error (pino's 50). */
function errorsLogged(records: Record<string, unknown>[]) {
  return records.filter((record) => record["level"] === 50);
}

/** What a response shows a visitor and carries in its headers, to search for internals. */
function everything(response: { text?: string; headers: object }): string {
  return `${response.text ?? ""}\n${JSON.stringify(response.headers)}`;
}

/** The error page with "Unknown Error", status 500 and no internals: no stack, class name, message or SQL. */
function expectErrorPage(response: Response, what: string, internals: string[]) {
  expect(response.status, what).toBe(500);
  expect(response.headers["content-type"], what).toMatch(/^text\/html/);
  // The whole line, so that a longer type ("Unknown Error (…)") is not taken for it.
  expect(response.text, what).toContain(`<p>${UNKNOWN}</p>`);
  expect(response.text, what).toContain(HELP);
  expect(response.text, what).not.toMatch(/\bat \S+ \(|\.ts:\d+|\.js:\d+|SELECT|INSERT|Error:/);
  for (const internal of internals) expect(everything(response), what).not.toContain(internal);
}

/** Replaces one operation of the core instance with one that throws, as a fault inside it would. */
function failing(core: Core, operation: "attemptSignIn" | "createApplicantAccount", error: () => Error) {
  Object.assign(core, { [operation]: () => Promise.reject(error()) });
}

test("[A11] [QR-09] an unexpected error is logged once with path and time, and the response shows no internals", async () => {
  const marker = "rr-c4-wi6-internal-detail";
  const typedName = address("unexpected");
  const typedSecret = "rr-c4-typed-Secret!";

  // In an action: sign-in and creation, each with a fault inside core.
  const started = application();
  failing(started.core, "attemptSignIn", () => new TypeError(marker));
  failing(started.core, "createApplicantAccount", () => new RangeError(marker));
  const signIn = await postSignIn(started.app, {
    userName: typedName,
    password: typedSecret,
    query: "?ReturnUrl=%2Frr-c4-query-value",
  });
  expectErrorPage(signIn, "sign-in", [marker, "TypeError", typedName, typedSecret]);
  expect(authCookieLines(signIn)).toEqual([]);
  const creation = await postCreate(started.app, { email: typedName, password: typedSecret, answer: "rr-c4-answer" });
  expectErrorPage(creation, "creation", [marker, "RangeError", typedName, typedSecret]);

  // While drawing a page: the footer's mail link, from configuration, cannot be written.
  const unwritable = {
    toString(): string {
      throw new Error(marker);
    },
  };
  const drawing = application({ contactEmail: unwritable as unknown as string });
  const page = await request(drawing.app).get("/").redirects(0);
  expectErrorPage(page, "render", [marker]);

  const logged = [...errorsLogged(started.records), ...errorsLogged(drawing.records)];
  expect(logged.map((record) => [record["method"], record["path"], record["errorClass"]])).toEqual([
    ["POST", "/login", "TypeError"],
    ["POST", "/Login/CreateUser", "RangeError"],
    ["GET", "/", expect.any(String)],
  ]);
  for (const record of logged) expect(typeof record["time"]).toBe("number");
  const everythingLogged = `${JSON.stringify([...started.records, ...drawing.records])}\n${output.written()}`;
  for (const value of [typedName, typedSecret, "rr-c4-answer", "rr-c4-query-value", "@example.com"]) {
    expect(everythingLogged).not.toContain(value);
  }
});

test("[A11] [QR-09] values in a failing database message reach neither the log, standard error nor the response", async () => {
  // Error 2628 echoes the value it cut; the markers stand for those values.
  const marker = "rr-c4-wi6-marker-value";
  const databaseError = () => {
    const error = new RequestError(`String or binary data would be truncated. Truncated value: '${marker}'.`);
    error.number = 2628;
    return error;
  };
  const started = application();
  failing(started.core, "attemptSignIn", databaseError);
  const signIn = await postSignIn(started.app, { userName: address("db-message"), password: PASSWORD });
  expectErrorPage(signIn, "sign-in", [marker, "truncated", "RequestError"]);

  // The same error raised where Express would, at a path with an address in it.
  insertBeforePages(
    started.app,
    raising(databaseError, (path) => path.startsWith("/rr-c4-wi6/")),
  );
  const atAddress = await request(started.app).get("/rr-c4-wi6/lee.marker@example.com/x?q=rr-c4-q").redirects(0);
  expectErrorPage(atAddress, "an address in the path", [marker, "lee.marker"]);

  const logged = errorsLogged(started.records);
  expect(logged.map((record) => [record["path"], record["errorClass"], record["msg"]])).toEqual([
    ["/login", "RequestError", "database error 2628"],
    ["/rr-c4-wi6/[masked]/x", "RequestError", "database error 2628"],
  ]);
  const everythingLogged = `${JSON.stringify(started.records)}\n${output.written()}`;
  for (const value of [marker, "truncated", "lee.marker", "@example.com", "rr-c4-q"]) {
    expect(everythingLogged).not.toContain(value);
  }
});

test("[A11] [QR-09] an address in a path that cannot be decoded is not logged; the visitor gets the error page with status 400, as legacy answers 400", async () => {
  // A stray "%" makes the router's decoding throw a URIError whose own message is the raw path segment.
  const started = application();
  const response = await request(started.app).get("/rr-c4-s9/lee.percent@example.com%/x?q=rr-c4-q").redirects(0);
  expect(response.status).toBe(400);
  expect(response.headers["content-type"]).toMatch(/^text\/html/);
  expect(response.text).toContain(UNKNOWN);
  expect(response.text).not.toContain("lee.percent");

  const logged = errorsLogged(started.records);
  expect(logged.map((record) => [record["path"], record["errorClass"]])).toEqual([
    ["/rr-c4-s9/[masked]/x", "URIError"],
  ]);
  const everythingLogged = `${JSON.stringify(started.records)}\n${output.written()}`;
  for (const value of ["lee.percent", "@example.com", "rr-c4-q"]) expect(everythingLogged).not.toContain(value);
});

test("[A11] a request-validation refusal and a 404 are not logged", async () => {
  const started = application();
  const refusals = [
    await request(started.app).get("/login?q=%3Cb%3Ex").redirects(0),
    await postSignIn(started.app, { userName: "<b>x", password: PASSWORD }),
    await postCreate(started.app, { email: address("refused"), question: "a&#65;" }),
  ];
  for (const refused of refusals) expect(refused.status).toBe(500);
  for (const path of ["/rr-c4-no-such-page", "/assets/rr-c4-no-such-file.js", "/__express-error/500"]) {
    expect((await request(started.app).get(path).redirects(0)).status, path).toBe(404);
  }
  expect(errorsLogged(started.records)).toEqual([]);
});

/** A server with a middleware of the test's own that raises an error for every path under /rr-c4-raise/. */
function raisingApplication(clock?: Clock) {
  const started = application({}, clock);
  insertBeforePages(
    started.app,
    raising(
      () => new Error("rr-c4-wi6 raised in Express"),
      (path) => path.startsWith("/rr-c4-raise/") || path === "/login",
    ),
  );
  return started;
}

/** The two stylesheets of the home page, by address. */
async function homeStylesheets(app: Express): Promise<string[]> {
  const home = await request(app).get("/").expect(200);
  return stylesheetsOf(home.text);
}

function stylesheetsOf(html: string): string[] {
  return [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map(
    (m) => /\bhref="([^"]*)"/.exec(m[0])?.[1] ?? "",
  );
}

function nonceOf(response: Response): string | undefined {
  return /'nonce-([^']+)'/.exec(response.headers["content-security-policy"] ?? "")?.[1];
}

test("[A35] [A11] an error raised in an Express middleware is rendered by the root without script, for GET and POST", async () => {
  const started = raisingApplication();
  const expected = await homeStylesheets(started.app);
  expect(expected).toHaveLength(2);
  const responses = [
    ["GET", await request(started.app).get("/rr-c4-raise/page?x=1").redirects(0)],
    ["POST", await request(started.app).post("/rr-c4-raise/form").type("form").send({ a: "1" }).redirects(0)],
    ["POST /login", await postSignIn(started.app, { userName: address("raised"), password: PASSWORD })],
  ] as const;
  for (const [what, response] of responses) {
    expectErrorPage(response, what, ["rr-c4-wi6 raised in Express"]);
    expect(response.text, what).toContain("<p>ERROR</p>");
    expect(stylesheetsOf(response.text), what).toEqual(expected);
    expect(response.text, what).not.toMatch(/<script\b|rel="modulepreload"/);
    const nonce = nonceOf(response);
    expect(nonce, what).toBeDefined();
    for (const link of response.text.match(/<link\b[^>]*>/g) ?? []) expect(link, what).toContain(`nonce="${nonce}"`);
    expect(response.headers["x-frame-options"], what).toBe("DENY");
    expect(response.headers["x-content-type-options"], what).toBe("nosniff");
  }
});

test("[A35] [A11] an error raised in an Express middleware is logged once with its own path", async () => {
  const started = raisingApplication();
  await request(started.app).get("/rr-c4-raise/page?q=rr-c4-query").redirects(0).expect(500);
  await request(started.app).post("/rr-c4-raise/form?q=rr-c4-query").type("form").send({ a: "1" }).expect(500);
  expect(
    errorsLogged(started.records).map((record) => [record["method"], record["path"], record["errorClass"]]),
  ).toEqual([
    ["GET", "/rr-c4-raise/page", "Error"],
    ["POST", "/rr-c4-raise/form", "Error"],
  ]);
  expect(JSON.stringify(started.records)).not.toContain("__express-error");
  expect(JSON.stringify(started.records)).not.toContain("rr-c4-query");
});

/** Sends one request to a listening server and reports how its answer ended: complete, or cut. */
async function rawAnswer(app: Express, path: string) {
  const server = app.listen(0, "127.0.0.1");
  closers.push(() => new Promise((resolve) => server.close(() => resolve())));
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return new Promise<{ status: number; complete: boolean; body: string }>((resolve) => {
    const sent = httpRequest({ host: "127.0.0.1", port, path }, (response) => {
      let body = "";
      response.on("data", (chunk: Buffer) => (body += chunk.toString("utf8")));
      response.on("close", () => resolve({ status: response.statusCode ?? 0, complete: response.complete, body }));
    });
    sent.on("error", () => resolve({ status: 0, complete: false, body: "" }));
    sent.end();
  });
}

test("[A35] [A11] a failure inside the hand-off gives one minimal 500 with the security headers and no loop, and an error after the headers are sent aborts the transfer", async () => {
  // The hand-off fails: every load context needs the clock, and this one has stopped.
  const stopped: Clock = {
    now() {
      throw new Error("rr-c4-wi6 the clock has stopped");
    },
    elapsed: () => performance.now(),
  };
  const started = raisingApplication(stopped);
  const answer = await request(started.app).get("/rr-c4-raise/page?q=rr-c4-query").redirects(0);
  expect(answer.status).toBe(500);
  expect(answer.headers["content-type"]).toMatch(/^text\/plain/);
  expect(answer.text).toBe(PLAIN_ERROR);
  expect(answer.text).toContain(`${UNKNOWN}\n${HELP}\nGo to the Homepage: /`);
  expect(answer.headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+'/);
  expect(answer.headers["x-frame-options"]).toBe("DENY");
  expect(answer.headers["x-content-type-options"]).toBe("nosniff");
  expect(answer.headers["referrer-policy"]).toBe("same-origin");
  expect(errorsLogged(started.records).map((record) => [record["path"], record["msg"]])).toEqual([
    ["/rr-c4-raise/page", "rr-c4-wi6 raised in Express"],
  ]);

  // An error after the headers were sent: the client sees the transfer cut, never a complete answer.
  const partial = application();
  insertBeforePages(partial.app, (req, res, next) => {
    if (req.path !== "/rr-c4-partial") return next();
    res.writeHead(200, { "Content-Type": "text/html" });
    res.write("<p>rr-c4-partial");
    next(new Error("rr-c4-wi6 after the headers"));
  });
  const cut = await rawAnswer(partial.app, "/rr-c4-partial");
  expect(cut.complete).toBe(false);
  expect(cut.body).not.toContain(UNKNOWN);
  expect(errorsLogged(partial.records).map((record) => record["path"])).toEqual(["/rr-c4-partial"]);
});

/** A page's script elements, without their nonces and inline contents. */
function scriptsOf(html: string): string[] {
  return (html.match(/<script\b[^>]*>/g) ?? []).map((tag) => tag.replace(/\snonce="[^"]*"/, ""));
}

function titleOf(html: string): string | undefined {
  return /<title>([^<]*)<\/title>/.exec(html)?.[1];
}

test("[A35] a direct request to /__express-error/500 is answered as an unknown path for GET, POST, another letter case and .data", async () => {
  const started = application();
  const compare = async (method: "get" | "post", path: string, unknown: string) => {
    const send = (to: string) => {
      const sent = request(started.app)[method](to).redirects(0);
      return method === "post" ? sent.type("form").send({ a: "1" }) : sent;
    };
    const direct = await send(path);
    const plain = await send(unknown);
    const what = `${method.toUpperCase()} ${path}`;
    expect(direct.status, what).toBe(404);
    expect([direct.status, direct.headers["content-type"]], what).toEqual([
      plain.status,
      plain.headers["content-type"],
    ]);
    expect(titleOf(direct.text), what).toBe(titleOf(plain.text));
    expect(scriptsOf(direct.text), what).toEqual(scriptsOf(plain.text));
  };
  for (const method of ["get", "post"] as const) {
    await compare(method, "/__express-error/500", "/no-such-page");
    await compare(method, "/__EXPRESS-ERROR/500", "/no-such-page");
    await compare(method, "/__express-error/500.data", "/no-such-page.data");
  }
  expect(errorsLogged(started.records)).toEqual([]);
});

/** A form body of exactly `bytes` bytes: the given fields, with the last one's value padded with "x". */
function formOfSize(fields: Record<string, string>, padded: string, bytes: number): string {
  const head = new URLSearchParams({ ...fields, [padded]: "" }).toString();
  return `${head}${"x".repeat(bytes - Buffer.byteLength(head))}`;
}

/** Sends a body without a declared length, in chunks, as a streaming client does. */
async function postChunked(app: Express, path: string, body: string) {
  const server = app.listen(0, "127.0.0.1");
  closers.push(() => new Promise((resolve) => server.close(() => resolve())));
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  return new Promise<{ status: number; location: string | undefined; body: string }>((resolve, reject) => {
    const sent = httpRequest(
      {
        host: "127.0.0.1",
        port,
        path,
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "Transfer-Encoding": "chunked" },
      },
      (response) => {
        let text = "";
        response.on("data", (chunk: Buffer) => (text += chunk.toString("utf8")));
        response.on("end", () =>
          resolve({ status: response.statusCode ?? 0, location: response.headers.location, body: text }),
        );
      },
    );
    sent.on("error", reject);
    for (let at = 0; at < body.length; at += 1 << 20) sent.write(body.slice(at, at + (1 << 20)));
    sent.end();
  });
}

test("[A26] a body over 11,000 KB gets the error page", async () => {
  expect(BODY_LIMIT_BYTES).toBe(11_264_000);
  const started = application();
  const email = address("body-limit");
  const over = BODY_LIMIT_BYTES + 1;

  // Sign-in, a plain page: the error page, logged as the unexpected error it is; nobody is signed in.
  const signInForm = (bytes: number) => formOfSize({ Password: PASSWORD }, "UserName", bytes);
  const signIn = await request(started.app).post("/login").type("form").send(signInForm(over)).redirects(0);
  expectErrorPage(signIn, "sign-in, declared", []);
  expect(authCookieLines(signIn)).toEqual([]);
  const streamed = await postChunked(started.app, "/login", signInForm(over));
  expect([streamed.status, streamed.body.includes(UNKNOWN)], "sign-in, streamed").toEqual([500, true]);
  expect(errorsLogged(started.records).map((record) => [record["path"], record["errorClass"]])).toEqual([
    ["/login", "BodyTooLargeError"],
    ["/login", "BodyTooLargeError"],
  ]);

  // Creation and the home page, legacy's common pages: sent to the error page "Session Expiration"; nothing stored.
  const createForm = (bytes: number) =>
    formOfSize({ Email: email, Password: PASSWORD, ConfirmPassword: PASSWORD, Question: "q" }, "Answer", bytes);
  const creation = await request(started.app).post("/Login/CreateUser").type("form").send(createForm(over));
  expect([creation.status, creation.headers["location"]], "creation, declared").toEqual([302, "/Error?reason=session"]);
  const creationStreamed = await postChunked(started.app, "/Login/CreateUser", createForm(over));
  expect([creationStreamed.status, creationStreamed.location], "creation, streamed").toEqual([
    302,
    "/Error?reason=session",
  ]);
  const home = await request(started.app)
    .post("/")
    .type("form")
    .send(formOfSize({}, "x", over))
    .redirects(0);
  expect([home.status, home.headers["location"]], "home").toEqual([302, "/Error?reason=session"]);
  const shown = await request(started.app).get("/Error?reason=session").expect(200);
  expect(shown.text).toContain("An Error Has Occured Of Type: Session Expiration");
  await expectNoRows(database.db, email);

  // At the limit exactly, each form is handled as usual: a name over 255 fails as a wrong password does, an answer
  // over 128 is not created.
  const atLimit = await request(started.app).post("/login").type("form").send(signInForm(BODY_LIMIT_BYTES));
  expect([atLimit.status, atLimit.text.includes(FAILURE)]).toEqual([200, true]);
  const createdAtLimit = await request(started.app)
    .post("/Login/CreateUser")
    .type("form")
    .send(createForm(BODY_LIMIT_BYTES));
  expect([createdAtLimit.status, createdAtLimit.text.includes(NOT_CREATED)]).toEqual([200, true]);
  await expectNoRows(database.db, email);
  // The address the refused forms carried is still free.
  expect((await postCreate(started.app, { email })).status).toBe(302);
});
