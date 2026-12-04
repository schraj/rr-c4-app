// Shared browser launch for the briefing scripts: blocks every host but the legacy VM.
import { chromium } from 'playwright';
export const HOST = '20.115.166.31';
export const BASE = 'http://' + HOST;
export const CAS = 'https://' + HOST + '/cas/devlogin';
export const blocked = new Set();
export async function open() {
  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ' + HOST] });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } });
  await ctx.route('**/*', r => { const h = new URL(r.request().url()).hostname; if (h !== HOST) { blocked.add(h); return r.abort(); } return r.continue(); });
  const page = await ctx.newPage();
  page.on('dialog', d => { console.log('DIALOG: ' + d.message()); d.accept(); });
  return { browser, ctx, page };
}
export async function staffSignIn(page, user, path = '/Authorized/AdminIndex.aspx') {
  await page.goto(`${CAS}?username=${user}&returnUrl=${encodeURIComponent(path)}&app=${encodeURIComponent(BASE)}`);
  await page.waitForLoadState('networkidle').catch(() => {});
}
export const text = async p => (await p.locator('body').innerText()).replace(/\n{2,}/g, '\n');
export const out = (l, x) => console.log('### ' + l + '\n' + (typeof x === 'string' ? x : JSON.stringify(x, null, 1)));
