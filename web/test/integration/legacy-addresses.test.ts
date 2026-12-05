// Legacy's .aspx addresses lead to the same page without .aspx (A36, DR-13).
import { request as rawRequest } from "node:http";
import type { AddressInfo } from "node:net";
import type { Express } from "express";
import request from "supertest";
import { describe, expect, test } from "vitest";
import { startTestApp } from "../support/app.ts";

/** The status of a GET sent with the path exactly as given (supertest's URL parser would turn "\\" into "/"). */
async function rawStatus(app: Express, path: string): Promise<number> {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const { port } = server.address() as AddressInfo;
    return await new Promise<number>((resolve, reject) => {
      const req = rawRequest({ host: "127.0.0.1", port, path, method: "GET" }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      });
      req.on("error", reject);
      req.end();
    });
  } finally {
    server.close();
  }
}

describe("legacy addresses", () => {
  test("[A36] legacy's .aspx addresses redirect permanently to the same path without .aspx", async () => {
    const { app } = startTestApp();
    const cases: [string, string][] = [
      ["/login.aspx?ReturnUrl=%2fApplicant%2fDefault.aspx", "/login?ReturnUrl=%2fApplicant%2fDefault.aspx"],
      ["/LOGIN.ASPX", "/LOGIN"],
      ["/Login/CreateUser.aspx?ReturnURL=%2fviewPositions.aspx", "/Login/CreateUser?ReturnURL=%2fviewPositions.aspx"],
      ["/Default.aspx", "/"],
      ["/default.ASPX?x=1", "/?x=1"],
      ["/Error.aspx?reason=auth", "/Error?reason=auth"],
      ["/Applicant/Default.aspx", "/Applicant/"],
      ["/Login/Default.aspx", "/Login/"],
    ];
    for (const [from, to] of cases) {
      const response = await request(app).get(from).set("Host", "evil.example").expect(301);
      expect(response.headers["location"], from).toBe(to);
      expect(response.headers["content-security-policy"], from).toBeDefined();
    }
    const head = await request(app).head("/login.aspx").expect(301);
    expect(head.headers["location"]).toBe("/login");
    const followed = await request(app).get("/login").expect(200);
    expect(followed.text).toContain("Log In");
    // Never off the site, and only GET and HEAD.
    for (const path of ["//evil.example/x.aspx", "/\\evil.example/x.aspx", "/a\\b.aspx"]) {
      expect(await rawStatus(app, path), path).not.toBe(301);
    }
    await request(app).post("/login.aspx").type("form").send({ email: "a" }).expect(404);
  });

  test("[A36] no page links, posts or redirects to a .aspx address", async () => {
    const { app } = startTestApp();
    // Every page the application serves (the slice's pages as they are built).
    for (const path of ["/login"]) {
      const response = await request(app).get(path);
      expect(response.status, path).toBeLessThan(400);
      expect(response.headers["location"] ?? "", path).not.toMatch(/\.aspx/i);
      const targets = [...response.text.matchAll(/\b(?:href|action|formaction)="([^"]*)"/g)].map((m) => m[1]);
      for (const target of targets) expect(target, `${path}: ${target}`).not.toMatch(/\.aspx(?:$|[?#])/i);
    }
  });
});
