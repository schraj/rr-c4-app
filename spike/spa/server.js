import express from "express";
const app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.static("dist", { index: false }));
app.post("/api/login", express.json(), (req, res) => {
  if (req.body.userName === "good@example.com" && req.body.password === "Passw0rd!") { res.sendStatus(204); return; }
  res.status(400).json({ error: "Your login attempt was not successful. Please try again." });
});
app.post("/__reset", (_req, res) => res.sendStatus(204));
app.get("/{*splat}", (_req, res) => res.sendFile("index.html", { root: "dist" }));
const port = Number(process.env.PORT ?? 3103);
app.listen(port, "127.0.0.1", () => console.log(`spa listening on ${port} pid ${process.pid}`));
