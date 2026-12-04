import net from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { API_PORT, call, cookieOf, FAILURE, signInForm, startApi, startWeb, stop, ticketOf, type Proc } from "./procs.js";

let apiProc: Proc | undefined, webProc: Proc;
let ticket = "";
beforeAll(async () => {
  apiProc = await startApi();
  webProc = await startWeb();
  ticket = ticketOf(await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm("lee.spike@example.com", "Passw0rd!") }))!;
  expect(ticket).toBeTruthy();
  await stop(apiProc); // stopped by its recorded PID
});
afterAll(async () => { await stop(webProc); await stop(apiProc); });

describe("API down (process stopped: connection refused)", () => {
  it("the sign-in page still renders", async () => {
    const r = await call({ from: "127.0.0.1", path: "/login.aspx" });
    console.log("[down] GET /login.aspx", r.status, `${r.ms.toFixed(1)} ms`);
    expect(r.status).toBe(200);
    expect(r.body).toContain("Log In");
  });
  it("a sign-in shows the ordinary failure message, quickly", async () => {
    const r = await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm("lee.spike@example.com", "Passw0rd!") });
    console.log("[down] POST /login.aspx", r.status, `${r.ms.toFixed(1)} ms`);
    expect(r.status).toBe(200);
    expect(r.body).toContain(FAILURE);
    expect(cookieOf(r)).toBeUndefined();
    expect(r.ms).toBeLessThan(1000);
  });
  it("a signed-in page renders as signed out, and the cookie is kept", async () => {
    const r = await call({ from: "127.0.0.1", path: "/", headers: { cookie: `rr_session=${ticket}` } });
    console.log("[down] GET / signed-in", r.status, `${r.ms.toFixed(1)} ms`);
    expect(r.status).toBe(200);
    expect(r.body).toContain('id="sign-in-link"');
    expect(cookieOf(r)).toBeUndefined();
  });
  it("[QR-11] /health is 503 naming api", async () => {
    const r = await call({ from: "127.0.0.1", path: "/health" });
    console.log("[down] GET /health", r.status, r.body, `${r.ms.toFixed(1)} ms`);
    expect(r.status).toBe(503);
    expect(JSON.parse(r.body).failing).toEqual(["api"]);
  });
});

describe("API hanging (accepts the connection, never answers)", () => {
  let hang: net.Server;
  const sockets = new Set<net.Socket>();
  beforeAll(async () => {
    hang = net.createServer((s) => { sockets.add(s); s.on("error", () => {}); });
    await new Promise<void>((r) => hang.listen(API_PORT, "127.0.0.1", () => r()));
  });
  afterAll(async () => { for (const s of sockets) s.destroy(); await new Promise((r) => hang.close(r)); });

  it("a sign-in shows the ordinary failure message after the web's 7 s timeout", async () => {
    const r = await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm("lee.spike@example.com", "Passw0rd!") });
    console.log("[hang] POST /login.aspx", r.status, `${r.ms.toFixed(0)} ms`);
    expect(r.body).toContain(FAILURE);
    expect(r.ms).toBeGreaterThan(6900);
    expect(r.ms).toBeLessThan(8000);
  });
  it("a signed-in page renders as signed out after the 7 s timeout, cookie kept", async () => {
    const r = await call({ from: "127.0.0.1", path: "/", headers: { cookie: `rr_session=${ticket}` } });
    console.log("[hang] GET / signed-in", r.status, `${r.ms.toFixed(0)} ms`);
    expect(r.body).toContain('id="sign-in-link"');
    expect(cookieOf(r)).toBeUndefined();
    expect(r.ms).toBeLessThan(8000);
  });
  it("[QR-11] /health answers 503 within its 5 s bound", async () => {
    const r = await call({ from: "127.0.0.1", path: "/health" });
    console.log("[hang] GET /health", r.status, `${r.ms.toFixed(0)} ms`);
    expect(r.status).toBe(503);
    expect(r.ms).toBeLessThan(5500);
  });
});
