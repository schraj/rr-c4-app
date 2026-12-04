import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KEY, makeApp } from "./helpers.js";

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 4, 9, 0, 0);
const signIn = (app: ReturnType<typeof makeApp>, name: string, remember = false) =>
  request(app).post("/v1/sessions").set("X-Api-Key", KEY).set("X-Client-Address", "198.51.100.20").send({ name, password: "Passw0rd!", remember });
const session = (app: ReturnType<typeof makeApp>, ticket: string) =>
  request(app).get("/v1/session").set("X-Api-Key", KEY).set("X-Client-Address", "198.51.100.20").set("X-Session-Ticket", ticket);

describe("tickets", () => {
  // Date is faked so the injected clock and iron-session's own expiry check move together.
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(T0); });
  afterEach(() => vi.useRealTimers());

  it("[A8] [QR-01] the ticket carries the name as typed and is renewed only after 60 minutes", async () => {
    const app = makeApp(() => Date.now());
    const s = await signIn(app, "  LEE.Spike@example.com");
    expect(s.status).toBe(201);
    expect(s.body.name).toBe("  LEE.Spike@example.com");
    expect(s.body.expiresAt).toBeNull();
    const t1: string = s.body.ticket;

    vi.setSystemTime(T0 + 59 * MIN);
    const a = await session(app, t1);
    expect(a.status).toBe(200);
    expect(a.body).toMatchObject({ name: "  LEE.Spike@example.com", remember: false, ticket: null });

    vi.setSystemTime(T0 + 61 * MIN);
    const b = await session(app, t1);
    expect(b.status).toBe(200);
    expect(typeof b.body.ticket).toBe("string");
    const t2: string = b.body.ticket;

    vi.setSystemTime(T0 + 121 * MIN);
    expect((await session(app, t1)).status).toBe(401); // the original lapsed 120 min after issue
    const c = await session(app, t2);
    expect(c.status).toBe(200);
    expect(c.body.ticket).toBeNull(); // renewed at 61, so only 60 minutes old now
  });

  it("[A8] [QR-02] a remembered ticket reports its expiry, which moves on renewal", async () => {
    const app = makeApp(() => Date.now());
    const s = await signIn(app, "lee.spike@example.com", true);
    expect(s.body.expiresAt).toBe(T0 + 120 * MIN);
    vi.setSystemTime(T0 + 90 * MIN);
    const r = await session(app, s.body.ticket);
    expect(r.body.expiresAt).toBe(T0 + 210 * MIN);
  });

  it("[A8] a tampered ticket, a ticket sealed with another secret, or none counts as signed out", async () => {
    const app = makeApp(() => Date.now());
    const t: string = (await signIn(app, "lee.spike@example.com")).body.ticket;
    const tampered = t.slice(0, -4) + (t.endsWith("AAAA") ? "BBBB" : "AAAA");
    expect((await session(app, tampered)).status).toBe(401);
    expect((await session(app, "")).status).toBe(401);
    const { createApp } = await import("../src/app.js");
    const other = createApp({ config: { clientKey: KEY, ticketSecret: "t".repeat(40), testRoutes: false, host: "127.0.0.1", port: 0 } });
    expect((await session(other, t)).status).toBe(401);
  });
});
