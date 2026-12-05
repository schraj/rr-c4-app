// The timeouts of the mail connection and of /health's mail check, in one file. The database's own, and the bound
// /health answers within, are in core/db/timing.ts, which code outside core may not import (A23, A33); the unit
// test "[A15] [A25] every timeout …" checks the two files against each other.

/** How long opening the connection to the relay may take, and how long its greeting may take (A14). */
export const MAIL_CONNECTION_TIMEOUT_MS = 3000;
export const MAIL_GREETING_TIMEOUT_MS = 3000;

/** The health check's mail check: one that has not answered by then counts as failing, and its socket is closed (A15). */
export const MAIL_CHECK_DEADLINE_MS = 30000;
/** A successful mail check is reused for this long (A15). */
export const MAIL_CHECK_CACHE_MS = 15_000;
/** After a failed mail check, the relay is not tried again for this long (A15). */
export const MAIL_CHECK_BACKOFF_MS = 60_000;
