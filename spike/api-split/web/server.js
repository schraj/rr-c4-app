import crypto from "node:crypto";
import express from "express";

const server = express();
server.disable("x-powered-by");
server.set("trust proxy", false);
server.use((req, res, next) => {
  const nonce = crypto.randomBytes(16).toString("base64");
  // SPIKE_BREAK_NONCE=1 hands the page a nonce the header does not carry (bite check for the CSP test).
  res.locals.nonce = process.env.SPIKE_BREAK_NONCE === "1" ? "wrong-nonce" : nonce;
  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'`,
  );
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});
server.use("/assets", express.static("build/client/assets", { immutable: true, maxAge: "1y" }));
server.use(express.static("build/client", { maxAge: "1h" }));
const { app } = await import("./build/server/index.js");
server.use(app);
const port = Number(process.env.PORT ?? 3101);
// WEB_HOSTS lets the tests listen on both loopback families, so two distinct visitor addresses exist on one machine.
for (const host of (process.env.WEB_HOSTS ?? "127.0.0.1").split(",")) {
  server.listen(port, host, () => console.log(`web listening ${host}:${port} pid ${process.pid}`));
}
