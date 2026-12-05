// The load-context keys: per-request values the Express server hands to React Router (server/app.ts),
// read by entry.server.tsx and by route loaders and actions.
import { createContext } from "react-router";
import type { Core } from "../server/core/index.ts";
import type { Logger } from "../server/logger.ts";

/** The CSP nonce of this response (A10). */
export const nonceContext = createContext<string>();
/** The server's logger, for handleError (A11). */
export const loggerContext = createContext<Logger>();
/** The one core instance server/index.ts built at start-up (A33). */
export const coreContext = createContext<Core>();
