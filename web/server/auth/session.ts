// The sign-in session (DR-03, A7, A8): a sealed cookie made by iron-session, with no server store. This module is
// the only one that touches the cookie. A sign-in lasts 120 minutes from its last renewal; a request renews it only
// when more than 60 of them have passed, as legacy's forms ticket does (Web.config:93, sliding expiration). Signing
// in and signing out replace any renewal written earlier in the same response, so those responses never renew.
// The renewal is written by the root route's middleware, which React Router runs only after its cross-site check,
// so a refused post carries no cookie (A8).
import type { IncomingMessage, ServerResponse } from "node:http";
import { getIronSession, nodeCookies, type CookieJar, type SessionOptions } from "iron-session";
import type { Clock } from "../core/index.ts";

const COOKIE_NAME = "rr_auth";
const LIFETIME_SECONDS = 120 * 60;
const LIFETIME_MS = LIFETIME_SECONDS * 1000;
const RENEW_AFTER_MS = LIFETIME_MS / 2;
const TICKET_VERSION = 1;
let signedOutAt = 0;

export interface SessionSettings {
  /** SESSION_SECRET: no default (config.ts refuses a missing or example value). */
  secret: string;
  clock: Clock;
}

/** Who is signed in: the account, and the name exactly as it was typed at sign-in (A4, S-01.02.08). */
export interface SignedInUser {
  accountId: number;
  name: string;
}

export interface SignInDetails extends SignedInUser {
  /** "Remember me next time.": a cookie that outlives the browser, expiring with the sign-in. */
  remember: boolean;
}

interface Ticket {
  v: number;
  accountId: number;
  name: string;
  remember: boolean;
  /** When the sign-in was made or last renewed, in milliseconds, from the injected clock. */
  renewedAt: number;
}

function options(settings: SessionSettings, remember: boolean): SessionOptions {
  return {
    cookieName: COOKIE_NAME,
    password: settings.secret,
    ttl: LIFETIME_SECONDS,
    cookieOptions: {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      // Without "Remember me" the cookie has no expiry, so closing the browser ends the sign-in.
      maxAge: remember ? LIFETIME_SECONDS : undefined,
    },
  };
}

/** The response's cookies, where a new write of the sign-in cookie replaces an earlier one. */
function cookieJar(req: IncomingMessage, res: ServerResponse): CookieJar {
  const jar = nodeCookies(req, res);
  return {
    ...jar,
    write(name, value, cookieOptions) {
      const existing = res.getHeader("set-cookie");
      const written = existing === undefined ? [] : Array.isArray(existing) ? existing : [String(existing)];
      res.setHeader(
        "set-cookie",
        written.filter((cookie) => !cookie.startsWith(`${name}=`)),
      );
      jar.write(name, value, cookieOptions);
    },
  };
}

function isTicket(value: Partial<Ticket>): value is Ticket {
  return (
    value.v === TICKET_VERSION &&
    typeof value.accountId === "number" &&
    typeof value.name === "string" &&
    typeof value.remember === "boolean" &&
    typeof value.renewedAt === "number"
  );
}

/** This request's sign-in, read from its cookie, and the renewal it is due. */
export interface CurrentSignIn {
  /** Who is signed in, or null: a missing, tampered, expired or foreign-secret cookie counts as signed out. */
  user: SignedInUser | null;
  /**
   * Writes the renewed cookie on the response when the sign-in is more than 60 minutes old; otherwise does nothing.
   * Reading never writes: the renewal is written only by a request React Router goes on to handle, never by a post
   * it refuses as cross-site (A8).
   */
  renewIfDue(): Promise<void>;
}

/** The visitor signed in by this request's cookie, and the renewal it is due. */
export async function currentUser(
  req: IncomingMessage,
  res: ServerResponse,
  settings: SessionSettings,
): Promise<CurrentSignIn> {
  const session = await getIronSession<Ticket>(cookieJar(req, res), options(settings, false));
  const now = settings.clock.now().getTime();
  if (!isTicket(session) || session.renewedAt < signedOutAt || now - session.renewedAt > LIFETIME_MS) return { user: null, renewIfDue: async () => {} };
  const due = now - session.renewedAt > RENEW_AFTER_MS;
  return {
    user: { accountId: session.accountId, name: session.name },
    async renewIfDue() {
      if (!due) return;
      session.renewedAt = now;
      session.updateConfig(options(settings, session.remember));
      await session.save();
    },
  };
}

/** Signs this browser in, replacing any sign-in it had. */
export async function signIn(
  req: IncomingMessage,
  res: ServerResponse,
  settings: SessionSettings,
  details: SignInDetails,
): Promise<void> {
  const session = await getIronSession<Ticket>(cookieJar(req, res), options(settings, details.remember));
  session.v = TICKET_VERSION;
  session.accountId = details.accountId;
  session.name = details.name;
  session.remember = details.remember;
  session.renewedAt = settings.clock.now().getTime();
  await session.save();
}

/** Signs this browser out: its cookie is cleared, never renewed. Other browsers keep their sign-ins (QR-03). */
export async function signOut(req: IncomingMessage, res: ServerResponse, settings: SessionSettings): Promise<void> {
  const session = await getIronSession<Ticket>(cookieJar(req, res), options(settings, false));
  signedOutAt = settings.clock.now().getTime();
  session.destroy();
}
