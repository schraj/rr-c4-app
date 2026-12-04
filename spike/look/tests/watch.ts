import { test as base, expect, type Page, type Request } from "@playwright/test";

export type Seen = { method: string; url: string; type: string; status?: number; failure?: string };
export type Watch = { requests: Seen[]; csp: string[]; problems: () => string[] };

const ASSET_TYPES = new Set(["stylesheet", "image", "font"]);

// Records every request of the page, and CSP violations raised inside it.
export async function watch(page: Page): Promise<Watch> {
  const requests: Seen[] = [];
  const csp: string[] = [];
  const byReq = new Map<Request, Seen>();
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) =>
      console.log(`__CSPV ${e.effectiveDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}`));
  });
  page.on("console", (m) => { if (m.text().startsWith("__CSPV ")) csp.push(m.text().slice(7)); });
  page.on("request", (r) => { const s = { method: r.method(), url: r.url(), type: r.resourceType() }; byReq.set(r, s); requests.push(s); });
  page.on("response", (r) => { const s = byReq.get(r.request()); if (s) s.status = r.status(); });
  page.on("requestfailed", (r) => { const s = byReq.get(r); if (s) s.failure = r.failure()?.errorText ?? "failed"; });
  return {
    requests,
    csp,
    // The rule under test: no stylesheet, image or font request fails or answers >= 400, and no CSP violation.
    problems: () => [
      ...requests.filter((s) => ASSET_TYPES.has(s.type) && (s.failure || (s.status ?? 0) >= 400))
        .map((s) => `${s.type} ${s.url} status=${s.status ?? "none"} failure=${s.failure ?? "none"}`),
      ...csp.map((c) => `csp ${c}`),
    ],
  };
}

export async function settle(page: Page) {
  await page.waitForLoadState("load");
  await page.waitForLoadState("networkidle");
}

export const test = base;
export { expect };
