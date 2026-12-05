// The load-context keys: per-request values the Express server hands to React Router (server/app.ts),
// read by entry.server.tsx and by route loaders and actions.
import { createContext } from "react-router";
import type { SignInDetails, SignedInUser } from "../server/auth/session.ts";
import type { ClientAddress, Core } from "../server/core/index.ts";
import type { Logger } from "../server/logger.ts";

/**
 * Whether this request is an error Express raised, handed to React Router as /__express-error/:status by
 * server/express-errors.ts (A35); false for every other request.
 */
export const handedOffContext = createContext<boolean>(false);
/** The CSP nonce of this response (A10). */
export const nonceContext = createContext<string>();
/** The server's logger, for handleError (A11). */
export const loggerContext = createContext<Logger>();
/** The one core instance server/index.ts built at start-up (A33). */
export const coreContext = createContext<Core>();
/** The client's address, the socket's peer, for core's attempt limits (A9). */
export const clientAddressContext = createContext<ClientAddress>();
/** PUBLIC_BASE_URL: the application's own origin, against which a return address is checked (A5, A6). */
export const publicBaseUrlContext = createContext<URL>();
/** CONTACT_EMAIL: the footer's "Questions or Comments?" address (S-01.04.04), from configuration only (A6). */
export const contactEmailContext = createContext<string>();

/** This request's sign-in (auth/session.ts, A7, A8). */
export interface RequestSession {
  /** Who is signed in, or null. */
  readonly user: SignedInUser | null;
  /** Renews the sign-in's cookie when it is due; called once per request by the root route's middleware. */
  renewIfDue(): Promise<void>;
  signIn(details: SignInDetails): Promise<void>;
  signOut(): Promise<void>;
}
export const sessionContext = createContext<RequestSession>();
