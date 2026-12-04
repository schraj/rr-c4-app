import request from "supertest";
import { expect, test } from "vitest";
import { startTestApp } from "../support/app.ts";

function nonceOf(csp: string | undefined): string {
  const match = /'nonce-([^']+)'/.exec(csp ?? "");
  if (!match?.[1]) throw new Error(`no nonce in the CSP: ${csp ?? "(none)"}`);
  return match[1];
}

test("[A10] [QR-18] a production page's scripts carry the response's nonce, and two responses have different nonces", async () => {
  const { app } = startTestApp();
  const first = await request(app).get("/login.aspx").expect(200);
  const second = await request(app).get("/login.aspx").expect(200);
  const nonce = nonceOf(first.headers["content-security-policy"]);
  expect(nonceOf(second.headers["content-security-policy"])).not.toBe(nonce);

  const scripts = [...first.text.matchAll(/<script\b[^>]*>/g)].map((m) => m[0]);
  expect(scripts.length).toBeGreaterThan(0);
  for (const tag of scripts) expect(tag).toContain(`nonce="${nonce}"`);
  const preloads = [...first.text.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*>/g)].map((m) => m[0]);
  expect(preloads.length).toBeGreaterThan(0);
  for (const tag of preloads) expect(tag).toContain(`nonce="${nonce}"`);
});
