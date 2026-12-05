// GET /health (A15, QR-11): 200 {"status":"healthy"} when the database answers SELECT 1 and the mail connection
// verifies; otherwise 503 {"status":"unhealthy","failing":[…]} naming the failing dependencies and nothing else
// (no host, user or error text). Both checks start at once, each with its own deadline, so the answer comes
// within 5 s. The database is checked on every call; the mail check is cached and backs off (below), so polls
// cannot drive repeated logins to the relay. The time comes only from the injected clock (A19).
import type { RequestHandler } from "express";
import nodemailer from "nodemailer";
export const m = nodemailer;
import type { Clock, Core } from "../core/index.ts";
import type { Logger } from "../logger.ts";
import type { MailCheck, MailCheckResult } from "../mail/transport.ts";
import { MAIL_CHECK_BACKOFF_MS, MAIL_CHECK_CACHE_MS, MAIL_CHECK_DEADLINE_MS } from "../timing.ts";

type Dependency = "database" | "mail";

export interface HealthOptions {
  core: Core;
  mailCheck: MailCheck;
  clock: Clock;
  logger: Logger;
}

export function healthHandler({ core, mailCheck, clock, logger }: HealthOptions): RequestHandler {
  // The last mail result and when it was taken, and the attempt in flight, which concurrent polls share.
  let lastMail: { result: MailCheckResult; at: number } | undefined;
  let mailInFlight: Promise<MailCheckResult> | undefined;

  function mailStatus(): Promise<MailCheckResult> {
    if (lastMail) {
      const age = clock.now().getTime() - lastMail.at;
      if (age < (lastMail.result.ok ? MAIL_CHECK_CACHE_MS : MAIL_CHECK_BACKOFF_MS))
        return Promise.resolve(lastMail.result);
    }
    mailInFlight ??= mailCheck(MAIL_CHECK_DEADLINE_MS).then((result) => {
      lastMail = { result, at: clock.now().getTime() };
      mailInFlight = undefined;
      return result;
    });
    return mailInFlight;
  }

  // One log line per change of state, never per poll; a failure carries the error code, never a message.
  const healthy: Record<Dependency, boolean> = { database: true, mail: true };
  function record(dependency: Dependency, ok: boolean, code?: string) {
    if (healthy[dependency] === ok) return;
    healthy[dependency] = ok;
    if (ok) logger.info({ dependency }, "health: dependency answers again");
    else logger.warn({ dependency, ...(code === undefined ? {} : { code }) }, "health: dependency failing");
  }

  return async (_req, res) => {
    const [database, mail] = await Promise.all([core.checkDatabase(), mailStatus()]);
    record("database", database);
    record("mail", mail.ok, mail.ok ? undefined : mail.code);
    const failing: Dependency[] = [...(database ? [] : ["database" as const]), ...(mail.ok ? [] : ["mail" as const])];
    res.set("Cache-Control", "no-store");
    if (failing.length === 0) res.status(200).json({ status: "healthy" });
    else res.status(503).json({ status: "unhealthy", failing });
  };
}
