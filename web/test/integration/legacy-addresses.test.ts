// Legacy's .aspx addresses lead to the same page without .aspx (A36, DR-13).
import { request as rawRequest } from "node:http";
import type { AddressInfo } from "node:net";
import type { Express } from "express";
import request from "supertest";
import { describe, expect, test } from "vitest";
import { insertAccount } from "../../server/core/testing.ts";
import { startTestApp } from "../support/app.ts";
import { account, createMigratedDatabase, removeAccounts } from "../support/core.ts";
import { postCreate, postSignIn, signInThroughPage } from "../support/pages.ts";

const PASSWORD = "Passw0rd!";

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
    const creation = await request(app)
      .get("/Login/CreateUser.aspx?ReturnURL=%2fviewPositions.aspx")
      .redirects(1)
      .expect(200);
    expect(creation.text).toContain("Create Account");
    // The error page's old address leads to the error page itself, its type from the reason (S-01.07.01).
    const error = await request(app).get("/Error.aspx?reason=x").redirects(1).expect(200);
    expect(error.text).toContain("An Error Has Occured Of Type: Unknown Error");
    const data = await request(app).get("/Error.aspx?reason=data").redirects(1).expect(200);
    expect(data.text).toContain("An Error Has Occured Of Type: Data Access Error");
    // Never off the site, and only GET and HEAD.
    for (const path of ["//evil.example/x.aspx", "/\\evil.example/x.aspx", "/a\\b.aspx"]) {
      expect(await rawStatus(app, path), path).not.toBe(301);
    }
    await request(app).post("/login.aspx").type("form").send({ email: "a" }).expect(404);
  });

  test("[A36] OPTIONS on a legacy address is not redirected: it gets React Router's 405, as an unknown path does", async () => {
    const { app } = startTestApp();
    for (const path of ["/login.aspx", "/Default.aspx", "/no-such-page"]) {
      const response = await request(app).options(path);
      expect(response.status, path).toBe(405);
      expect(response.headers["location"], path).toBeUndefined();
    }
  });

  test("[A34] [A36] a legacy address's redirect is not an HTML response: it has no body", async () => {
    const { app } = startTestApp();
    for (const path of ["/login.aspx", "/Default.aspx?x=1"]) {
      const response = await request(app).get(path).set("Accept", "text/html").buffer(true).parse(rawText).expect(301);
      expect(response.headers["content-type"], path).toBeUndefined();
      expect(response.body, path).toBe("");
    }
  });

  test("[A36] no page links, posts or redirects to a .aspx address", async () => {
    const database = await createMigratedDatabase("rr_c4_addresses");
    const { app, core, close } = startTestApp({ db: database.settings });
    const email = "rr-c4-wi4-addresses@example.com";
    const createdEmails = ["rr-c4-wi5-addresses-1@example.com", "rr-c4-wi5-addresses-2@example.com"];
    try {
      const created = await insertAccount(core, account({ email, password: PASSWORD }));
      if (!created.ok) throw new Error(`setup: ${email} was not created (${created.reason})`);
      const cookie = await signInThroughPage(app, { userName: email, password: PASSWORD });

      // Every page the application serves, signed out and signed in, with every address it names: links, form
      // actions, button targets and script-link targets. The "not available" pages answer 404 (A22).
      const pages: [string, number][] = [
        ["/", 200],
        ["/login", 200],
        ["/login?ReturnUrl=%2fApplicant%2fDefault.aspx", 200],
        ["/login?ReturnUrl=Default.aspx", 200],
        ["/Login/CreateUser", 200],
        ["/Login/CreateUser?ReturnURL=Default.aspx", 200],
        ["/Login/ResetPassword", 404],
        ["/viewPositions", 404],
        ["/Authorized/AdminIndex", 404],
        ["/Review/Index", 404],
        ["/cas/login", 404],
        // The error page, with its "Go to the Homepage" link, and the same page for a refusal (A17).
        ["/Error", 200],
        ["/Error?reason=data", 200],
        ["/login?q=%3Cb%3Ex", 500],
      ];
      for (const signedIn of [undefined, cookie]) {
        const shown: [string, number][] =
          signedIn === undefined ? pages : [...pages, ["/Applicant/ViewApplicationsInProgress", 404]];
        for (const [path, status] of shown) {
          let sent = request(app).get(path);
          if (signedIn !== undefined) sent = sent.set("Cookie", signedIn);
          const response = await sent;
          expect(response.status, path).toBe(status);
          const targets = [...response.text.matchAll(/\b(?:href|src|action|formaction|data-to)="([^"]*)"/g)].map(
            (m) => m[1] ?? "",
          );
          expect(targets.length, path).toBeGreaterThan(0);
          // The address's path; a query may carry back what the visitor sent (the Kerberos post keeps the page's own
          // query, as legacy's postback does).
          for (const target of targets) {
            expect(target.split(/[?#]/, 1)[0], `${path}: ${target}`).not.toMatch(/\.aspx$/i);
          }
        }
      }

      // The home page's post without script shows the page again, with no redirect.
      const home = await request(app).post("/").type("form").send({}).redirects(0).expect(200);
      expect(home.headers["location"]).toBeUndefined();
      expect(home.text).toContain('data-to="/viewPositions"');
      // Every redirect: sign-in (with and without a return address), sign-out and the applicant guard.
      const locations: [string, string | undefined][] = [];
      for (const query of ["", "?ReturnUrl=%2fApplicant%2fx"]) {
        const signIn = await postSignIn(app, { userName: email, password: PASSWORD, query }).expect(302);
        locations.push([`sign-in${query}`, signIn.headers["location"]]);
      }
      for (const [index, query] of ["", "?ReturnURL=%2fApplicant%2fx"].entries()) {
        const creation = await postCreate(app, { email: createdEmails[index] ?? "", query }).expect(302);
        locations.push([`creation${query}`, creation.headers["location"]]);
      }
      const out = await request(app).post("/logout").set("Cookie", cookie).redirects(0).expect(302);
      locations.push(["sign-out", out.headers["location"]]);
      const guard = await request(app).get("/Applicant/ViewApplicationsInProgress").redirects(0).expect(302);
      locations.push(["applicant guard", guard.headers["location"]]);
      for (const [what, location] of locations) {
        expect(location, what).toBeDefined();
        expect((location ?? "").split(/[?#]/, 1)[0], what).not.toMatch(/\.aspx$/i);
      }
    } finally {
      await close();
      await removeAccounts(database.db, [email, ...createdEmails]);
      await database.drop();
    }
  });
});

/** supertest's parser for a body read as text, whatever its type. */
function rawText(response: unknown, done: (error: Error | null, body: string) => void) {
  const stream = response as NodeJS.ReadableStream;
  let body = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk: string) => (body += chunk));
  stream.on("end", () => done(null, body));
}
