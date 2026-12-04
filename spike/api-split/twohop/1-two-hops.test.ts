import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { api, call, cookieOf, FAILURE, LIMITED, median, signInForm, startApi, startWeb, stop, ticketOf, type Proc } from "./procs.js";

let apiProc: Proc, webProc: Proc;
beforeAll(async () => { apiProc = await startApi(); webProc = await startWeb(); });
afterAll(async () => { await stop(webProc); await stop(apiProc); });
beforeEach(async () => { expect((await api("/__test/limits/reset", { method: "POST" })).status).toBe(204); });

const LEE = "lee.spike@example.com";
const wrongVia = (from: "127.0.0.1" | "::1", headers: Record<string, string> = {}) =>
  call({ from, method: "POST", path: "/login.aspx", form: signInForm(LEE, "wrong"), headers });
const directWrong = (asserted: string) => api("/v1/sessions", { method: "POST", headers: { "x-client-address": asserted }, json: { name: LEE, password: "wrong", remember: false } });

describe("client address and limits through both hops", () => {
  it("(a) [A31] a sign-in through the web counts against the visitor's address, not the web's", async () => {
    for (let i = 0; i < 10; i++) {
      const r = await wrongVia("::1");
      expect(r.status).toBe(200);
      expect(r.body).toContain(FAILURE);
    }
    // the visitor ::1 has used its 10; the web's own address to the API (127.0.0.1) has used none
    expect((await directWrong("::1")).status).toBe(429);
    expect((await directWrong("127.0.0.1")).status).toBe(401);
  });

  it("(b) [A6] [A31] forged X-Forwarded-For and X-Client-Address sent to the web do not change the key", async () => {
    for (let i = 1; i <= 10; i++) {
      const r = await wrongVia("127.0.0.1", { "X-Forwarded-For": `203.0.113.${i}`, "X-Client-Address": `198.51.100.${i}`, "X-Real-IP": `192.0.2.${i}` });
      expect(r.status).toBe(200);
      expect(r.body).toContain(FAILURE);
    }
    const r = await wrongVia("127.0.0.1", { "X-Forwarded-For": "203.0.113.200", "X-Client-Address": "198.51.100.200" });
    expect(r.status).toBe(429);
    expect(r.body).toContain(LIMITED);
    // none of the forged addresses received a point
    expect((await directWrong("203.0.113.1")).status).toBe(401);
    expect((await directWrong("198.51.100.1")).status).toBe(401);
  });

  it("(c) [A29] a direct call without the key, or with a wrong one, gets 401 and is not counted", async () => {
    const before = JSON.parse((await api("/__test/stats")).body).signIns;
    for (const k of [undefined, "wrong-key"]) {
      for (let i = 0; i < 15; i++) {
        const r = await call({ from: "127.0.0.1", port: 3202, method: "POST", path: "/v1/sessions", headers: k ? { "x-api-key": k } : {}, json: { name: LEE, password: "wrong", remember: false } });
        expect(r.status).toBe(401);
        expect(JSON.parse(r.body)).toEqual({ code: "unauthenticated" });
      }
    }
    expect(JSON.parse((await api("/__test/stats")).body).signIns).toBe(before);
    expect((await directWrong("127.0.0.1")).status).toBe(401); // still under the limit
  });

  it("(e) [A29] a request with an Origin header to the API is refused", async () => {
    const r = await api("/v1/sessions", { method: "POST", headers: { origin: "http://127.0.0.1:3102" }, json: { name: LEE, password: "Passw0rd!", remember: false } });
    expect(r.status).toBe(403);
    expect((await api("/v1/health", { headers: { origin: "null" } })).status).toBe(403);
  });

  it("(f) [A9] [QR-12] 11 wrong sign-ins from one address hit the per-account-and-client limit; another address is unaffected", async () => {
    for (let i = 1; i <= 10; i++) expect((await wrongVia("127.0.0.1")).body).toContain(FAILURE);
    const eleventh = await wrongVia("127.0.0.1");
    expect(eleventh.status).toBe(429);
    expect(eleventh.body).toContain(LIMITED);
    const rightButBlocked = await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm(LEE, "Passw0rd!") });
    expect(rightButBlocked.status).toBe(429);
    const other = await wrongVia("::1");
    expect(other.status).toBe(200);
    expect(other.body).toContain(FAILURE);
    const otherRight = await call({ from: "::1", method: "POST", path: "/login.aspx", form: signInForm(LEE, "Passw0rd!") });
    expect(otherRight.status).toBe(302);
    expect(cookieOf(otherRight)).toBeTruthy();
  });
});

describe("tickets through both hops", () => {
  it("[A8] the web stores the opaque ticket in an HttpOnly cookie and shows the name as typed", async () => {
    const typed = "  LEE.Spike@Example.com";
    const r = await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm(typed, "Passw0rd!") });
    expect(r.status).toBe(302);
    const c = cookieOf(r)!;
    expect(c).toMatch(/HttpOnly/);
    expect(c).toMatch(/SameSite=Lax/);
    expect(c).toMatch(/Secure/);
    expect(c).not.toMatch(/Max-Age|Expires/); // not remembered: browser-session cookie
    expect(ticketOf(r)).toMatch(/^Fe26\.2\*/); // iron seal, opaque to the web
    const home = await call({ from: "127.0.0.1", path: "/", headers: { cookie: `rr_session=${ticketOf(r)}` } });
    expect(home.body).toContain(`<p id="signed-in-as">${typed.replace(/^ +/, (m) => m)}</p>`);
    const remembered = await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm(typed, "Passw0rd!", true) });
    expect(cookieOf(remembered)).toMatch(/Max-Age=(7199|7200)(;|$)/);
  });

  it("[A8] [QR-01] the web stores a renewed ticket only when the API returns one (over 60 minutes)", async () => {
    const t1 = ticketOf(await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm(LEE, "Passw0rd!") }))!;
    const fresh = await call({ from: "127.0.0.1", path: "/", headers: { cookie: `rr_session=${t1}` } });
    expect(cookieOf(fresh)).toBeUndefined();
    await api("/__test/clock", { method: "POST", json: { offsetMs: 61 * 60_000 } });
    try {
      const old = await call({ from: "127.0.0.1", path: "/", headers: { cookie: `rr_session=${t1}` } });
      const c = cookieOf(old)!;
      expect(c).toMatch(/HttpOnly; SameSite=Lax; Path=\/; Secure$/);
      expect(ticketOf(old)).not.toBe(t1);
    } finally {
      await api("/__test/clock", { method: "POST", json: { offsetMs: 0 } });
    }
  });

  it("[A7] the web package never unseals: no iron-session dependency and none in its build", () => {
    const pkg = JSON.parse(readFileSync("../web/package.json", "utf8"));
    expect(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })).not.toContain("iron-session");
    const files = readdirSync("../web/build/server", { recursive: true }).map(String).filter((f) => f.endsWith(".js"));
    for (const f of files) expect(readFileSync(`../web/build/server/${f}`, "utf8")).not.toMatch(/iron-session|unsealData|Fe26\.2\*\*/);
  });

  it("[A8] [QR-03] sign-out is the web clearing its cookie, with no call to the API", async () => {
    const r = await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm(LEE, "Passw0rd!") });
    const ticket = ticketOf(r)!;
    const before = JSON.parse((await api("/__test/stats")).body).requests;
    const out = await call({ from: "127.0.0.1", method: "POST", path: "/logout.aspx", headers: { cookie: `rr_session=${ticket}` } });
    const after = JSON.parse((await api("/__test/stats")).body).requests;
    expect(out.status).toBe(302);
    expect(cookieOf(out)).toMatch(/^rr_session=;.*Max-Age=0/);
    expect(after - before).toBe(1); // only the stats call itself
    // stateless: a copy of the ticket taken before sign-out still works until it lapses (as legacy's ticket does)
    const replay = await call({ from: "127.0.0.1", path: "/", headers: { cookie: `rr_session=${ticket}` } });
    expect(replay.body).toContain('id="signed-in-as"');
  });

  it("[A8] a tampered cookie counts as signed out and is cleared", async () => {
    const r = await call({ from: "127.0.0.1", path: "/", headers: { cookie: "rr_session=Fe26.2**garbage" } });
    expect(r.body).toContain('id="sign-in-link"');
    expect(cookieOf(r)).toMatch(/Max-Age=0/);
  });

  it("[latency] the GET /v1/session hop per page: median of 200 local requests", async () => {
    const t = ticketOf(await call({ from: "127.0.0.1", method: "POST", path: "/login.aspx", form: signInForm(LEE, "Passw0rd!") }))!;
    const signedIn = () => call({ from: "127.0.0.1", path: "/", headers: { cookie: `rr_session=${t}` } });
    const anon = () => call({ from: "127.0.0.1", path: "/" });
    for (let i = 0; i < 30; i++) { await signedIn(); await anon(); } // warm-up
    const a: number[] = [], s: number[] = [], hop: number[] = [];
    for (let i = 0; i < 200; i++) {
      const x = await anon(); a.push(x.ms);
      const y = await signedIn(); s.push(y.ms);
      expect(y.body).toContain('id="signed-in-as"');
      hop.push(Number(/api;dur=([\d.]+)/.exec(String(y.headers["server-timing"]))![1]));
    }
    const res = { anonMedianMs: median(a), signedInMedianMs: median(s), extraMs: median(s) - median(a), hopMedianMs: median(hop), hopP95Ms: [...hop].sort((p, q) => p - q)[189] };
    console.log("[latency]", JSON.stringify(res));
  });
});
