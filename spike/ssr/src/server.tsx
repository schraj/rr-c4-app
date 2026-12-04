import crypto from "node:crypto";
import express from "express";
import { renderToString } from "react-dom/server";
import { LoginPage, type LoginProps } from "./LoginPage";

const MAX = 5; const hits = new Map<string, number>();
const app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  const nonce = crypto.randomBytes(16).toString("base64");
  res.locals.nonce = nonce;
  res.setHeader("Content-Security-Policy", `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'`);
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.static("dist", { index: false }));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
function page(props: LoginProps) {
  const html = renderToString(<LoginPage {...props} />);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>spike ssr</title><script type="module" src="/client.js"></script></head><body><div id="root" data-props="${esc(JSON.stringify(props))}">${html}</div></body></html>`;
}
app.get("/login.aspx", (_req, res) => { res.type("html").send(page({ userName: "", password: "", missing: false, error: null })); });
app.post("/login.aspx", express.urlencoded({ extended: false }), (req, res) => {
  const ip = req.ip ?? ""; const n = (hits.get(ip) ?? 0) + 1; hits.set(ip, n);
  const userName = String(req.body.UserName ?? ""); const password = String(req.body.Password ?? "");
  if (n > MAX) { res.status(429).type("html").send(page({ userName, password, missing: false, error: "Too many attempts." })); return; }
  if (!userName || !password) { res.status(200).type("html").send(page({ userName, password, missing: true, error: null })); return; }
  if (userName === "good@example.com" && password === "Passw0rd!") { res.redirect(303, "/"); return; }
  res.status(200).type("html").send(page({ userName, password, missing: false, error: "Your login attempt was not successful. Please try again." }));
});
app.post("/__reset", (_req, res) => { hits.clear(); res.sendStatus(204); });
app.get("/", (_req, res) => { res.type("html").send("<!DOCTYPE html><h1 id=home>Home</h1>"); });
const port = Number(process.env.PORT ?? 3102);
app.listen(port, "127.0.0.1", () => console.log(`ssr listening on ${port} pid ${process.pid}`));
