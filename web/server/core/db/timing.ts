// Every timeout of the application's database access, in one file (A25), with the bounds they must fit inside.

/** The answer of a sign-in or creation post must come within this, whatever the database does (A25). */
export const FORM_ANSWER_BOUND_MS = 6000;
/** /health must answer within this (A15). */
export const HEALTH_ANSWER_BOUND_MS = 5000;

/** One sign-in or creation: acquisition and every query must finish within this; none starts after it. */
export const OPERATION_DEADLINE_MS = 20000;
/** The health check's database check (A15). */
export const HEALTH_CHECK_DEADLINE_MS = 4500;

/** How long a request waits for a pooled connection (tarn's acquire timeout). */
export const ACQUIRE_TIMEOUT_MS = 2000;
/** How long opening a connection may take (tedious's connect timeout). */
export const CONNECT_TIMEOUT_MS = 2000;
/** How long tedious waits for the server to acknowledge a cancel before it closes the connection. */
export const CANCEL_TIMEOUT_MS = 1000;
/** The ceiling for a query outside an operation; inside one, each query gets the time left before the deadline. */
export const REQUEST_TIMEOUT_MS = OPERATION_DEADLINE_MS;
/** The pool's size. */
export const POOL_MAX = 10;
