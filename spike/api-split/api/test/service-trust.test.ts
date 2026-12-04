import request from "supertest";
import { describe, expect, it } from "vitest";
import { KEY, makeApp } from "./helpers.js";

const wrong = { name: "lee.spike@example.com", password: "nope", remember: false };
const stats = async (app: ReturnType<typeof makeApp>) => (await request(app).get("/__test/stats").set("X-Api-Key", KEY)).body;

describe("API service trust", () => {
  it("[A29] a call without the key gets 401 and is not counted", async () => {
    const app = makeApp();
    for (let i = 0; i < 20; i++) {
      const r = await request(app).post("/v1/sessions").set("X-Client-Address", "198.51.100.7").send(wrong);
      expect(r.status).toBe(401);
      expect(r.body).toEqual({ code: "unauthenticated" });
    }
    expect((await stats(app)).signIns).toBe(0);
    // the limiter saw none of them: ten keyed wrong attempts still reach the password check
    for (let i = 0; i < 10; i++) {
      const r = await request(app).post("/v1/sessions").set("X-Api-Key", KEY).set("X-Client-Address", "198.51.100.7").send(wrong);
      expect(r.status).toBe(401);
      expect(r.body.code).toBe("invalid");
    }
  });

  it("[A29] a wrong key gets 401 and is not counted", async () => {
    const app = makeApp();
    for (const k of ["x", KEY + "x", KEY.slice(1), ""]) {
      const r = await request(app).post("/v1/sessions").set("X-Api-Key", k).send(wrong);
      expect(r.status).toBe(401);
      expect(r.body).toEqual({ code: "unauthenticated" });
    }
    expect((await stats(app)).signIns).toBe(0);
  });

  it("[A29] a request carrying an Origin header is refused, even with the right key, and not counted", async () => {
    const app = makeApp();
    for (const origin of ["http://evil.example", "http://127.0.0.1:3101", "null"]) {
      const r = await request(app).post("/v1/sessions").set("Origin", origin).set("X-Api-Key", KEY).send(wrong);
      expect(r.status).toBe(403);
      expect(r.body).toEqual({ code: "forbidden-origin" });
      const g = await request(app).get("/v1/session").set("Origin", origin).set("X-Api-Key", KEY).set("X-Session-Ticket", "x");
      expect(g.status).toBe(403);
    }
    expect((await stats(app)).signIns).toBe(0);
  });

  it("[A31] X-Forwarded-For is ignored; the asserted X-Client-Address keys the limit", async () => {
    const app = makeApp();
    for (let i = 1; i <= 10; i++) {
      const r = await request(app).post("/v1/sessions").set("X-Api-Key", KEY)
        .set("X-Client-Address", "198.51.100.7").set("X-Forwarded-For", `203.0.113.${i}`).send(wrong);
      expect(r.status).toBe(401);
    }
    const blocked = await request(app).post("/v1/sessions").set("X-Api-Key", KEY)
      .set("X-Client-Address", "198.51.100.7").set("X-Forwarded-For", "203.0.113.99").send(wrong);
    expect(blocked.status).toBe(429);
    const other = await request(app).post("/v1/sessions").set("X-Api-Key", KEY).set("X-Client-Address", "198.51.100.8").send(wrong);
    expect(other.status).toBe(401);
  });

  it("[A9] addresses in one IPv6 /64 share a bucket; a malformed address is refused", async () => {
    const app = makeApp();
    for (let i = 1; i <= 10; i++) {
      await request(app).post("/v1/sessions").set("X-Api-Key", KEY).set("X-Client-Address", `2001:db8:1:2::${i}`).send(wrong);
    }
    const r = await request(app).post("/v1/sessions").set("X-Api-Key", KEY).set("X-Client-Address", "2001:db8:1:2:ffff::1").send(wrong);
    expect(r.status).toBe(429);
    const bad = await request(app).post("/v1/sessions").set("X-Api-Key", KEY).set("X-Client-Address", "not-an-address").send(wrong);
    expect(bad.status).toBe(400);
  });

  it("[A9] a refused attempt never reaches the password check, even with the right password", async () => {
    const app = makeApp();
    for (let i = 0; i < 10; i++) await request(app).post("/v1/sessions").set("X-Api-Key", KEY).set("X-Client-Address", "198.51.100.9").send(wrong);
    const r = await request(app).post("/v1/sessions").set("X-Api-Key", KEY).set("X-Client-Address", "198.51.100.9")
      .send({ ...wrong, password: "Passw0rd!" });
    expect(r.status).toBe(429);
  });

  it("[A20] the API refuses to start without a key or secret", async () => {
    const { loadConfig } = await import("../src/config.js");
    expect(() => loadConfig({ TICKET_SECRET: "s".repeat(40) })).toThrow(/API_CLIENT_KEY/);
    expect(() => loadConfig({ API_CLIENT_KEY: "change-me-change-me-change-me-change-me", TICKET_SECRET: "s".repeat(40) })).toThrow(/API_CLIENT_KEY/);
    expect(() => loadConfig({ API_CLIENT_KEY: KEY })).toThrow(/TICKET_SECRET/);
    expect(loadConfig({ API_CLIENT_KEY: KEY, TICKET_SECRET: "s".repeat(40) }).host).toBe("127.0.0.1");
  });
});
