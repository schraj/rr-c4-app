import { createHash, timingSafeEqual } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import { findByName, passwordMatches } from "./accounts.js";
import { clientGroup } from "./client-address.js";
import type { Config } from "./config.js";
import { createLimits } from "./limits.js";
import { z } from "zod";
import { SessionResponse, SignInRequest, SignInResponse } from "./schemas.js";
import { createTickets, RENEW_AFTER_MS, TICKET_TTL_S } from "./ticket.js";

export type Deps = { config: Config; now?: () => number };

// Express does not type responses; this ties each success body to its contract schema at compile time.
const reply = <S extends z.ZodType>(res: Response, status: number, _schema: S, body: z.infer<S>) => void res.status(status).json(body);

const digest = (s: string) => createHash("sha256").update(s).digest();

export function createApp({ config, now: clock = Date.now }: Deps) {
  // Test-only: a clock offset settable through /__test/clock, so two-process tests can cross the 60-minute renewal.
  let offsetMs = 0;
  const now = () => clock() + offsetMs;
  let limits = createLimits();
  const tickets = createTickets(config.ticketSecret);
  const keyDigest = digest(config.clientKey);
  const stats = { requests: 0, signIns: 0 };

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", false);

  app.use((req, res, next) => {
    stats.requests++;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    // A29: the browser never reaches the API. Any request a browser would mark as cross-origin is refused.
    if (req.headers.origin !== undefined) return void res.status(403).json({ code: "forbidden-origin" });
    const key = req.get("x-api-key");
    if (!key || !timingSafeEqual(digest(key), keyDigest)) return void res.status(401).json({ code: "unauthenticated" });
    // A31: only the web's key may assert the visitor's address; it is the only key there is.
    const asserted = req.get("x-client-address");
    const group = clientGroup(asserted ?? req.socket.remoteAddress ?? "");
    if (!group) return void res.status(400).json({ code: "bad-request" });
    res.locals.client = group;
    next();
  });

  app.post("/v1/sessions", express.json({ limit: "100kb" }), async (req, res) => {
    const parsed = SignInRequest.safeParse(req.body);
    if (!parsed.success) return void res.status(400).json({ code: "bad-request" });
    const { name, password, remember } = parsed.data;
    const account = findByName(name);
    const accountKey = account ? `id:${account.id}` : `name:${name.trim().toUpperCase()}`;
    const taken = await limits.take(res.locals.client, accountKey);
    if (!taken.ok) return void res.status(429).json({ code: "limited" });
    stats.signIns++;
    if (!account || !passwordMatches(account, password)) return void res.status(401).json({ code: "invalid" });
    await taken.giveBack();
    const issuedAt = now();
    const ticket = await tickets.seal({ accountId: account.id, name, remember, issuedAt });
    reply(res, 201, SignInResponse, { ticket, name, expiresAt: remember ? issuedAt + TICKET_TTL_S * 1000 : null });
  });

  app.get("/v1/session", async (req, res) => {
    const seal = req.get("x-session-ticket") ?? "";
    const t = seal ? await tickets.open(seal) : null;
    if (!t) return void res.status(401).json({ code: "signed-out" });
    const at = now();
    let ticket: string | null = null;
    let issuedAt = t.issuedAt;
    if (at - t.issuedAt > RENEW_AFTER_MS) {
      issuedAt = at;
      ticket = await tickets.seal({ ...t, issuedAt });
    }
    reply(res, 200, SessionResponse, { name: t.name, remember: t.remember, ticket, expiresAt: t.remember ? issuedAt + TICKET_TTL_S * 1000 : null });
  });

  app.get("/v1/health", (_req, res) => void res.json({ status: "healthy" }));

  if (config.testRoutes) {
    app.post("/__test/limits/reset", (_req, res) => { limits = createLimits(); res.sendStatus(204); });
    app.get("/__test/stats", (_req, res) => void res.json(stats));
    app.post("/__test/clock", express.json(), (req, res) => { offsetMs = Number(req.body?.offsetMs ?? 0); res.sendStatus(204); });
  }

  app.use((_req: Request, res: Response) => void res.status(404).json({ code: "bad-request" }));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number }).status;
    if (status && status >= 400 && status < 500) return void res.status(400).json({ code: "bad-request" });
    console.error("api error", (err as Error)?.name);
    res.status(500).json({ code: "error" });
  });
  return app;
}
