import { expect, test } from "vitest";
import {
  ACQUIRE_TIMEOUT_MS,
  CANCEL_TIMEOUT_MS,
  CONNECT_TIMEOUT_MS,
  FORM_ANSWER_BOUND_MS,
  HEALTH_ANSWER_BOUND_MS,
  HEALTH_CHECK_DEADLINE_MS,
  OPERATION_DEADLINE_MS,
  REQUEST_TIMEOUT_MS,
} from "../../server/core/db/timing.ts";
import {
  MAIL_CHECK_BACKOFF_MS,
  MAIL_CHECK_CACHE_MS,
  MAIL_CHECK_DEADLINE_MS,
  MAIL_CONNECTION_TIMEOUT_MS,
  MAIL_GREETING_TIMEOUT_MS,
} from "../../server/timing.ts";

test("[A15] [A25] every timeout, the cancel timeout included, sits inside its bound (the forms' 6 s, the health answer's 5 s)", () => {
  // Each operation answers at its deadline at the latest; even waiting out a cancel would stay inside the bound.
  expect(OPERATION_DEADLINE_MS + CANCEL_TIMEOUT_MS).toBeLessThanOrEqual(FORM_ANSWER_BOUND_MS);
  expect(HEALTH_CHECK_DEADLINE_MS).toBeLessThan(HEALTH_ANSWER_BOUND_MS);
  // Inside an operation: waiting for a connection (which includes opening one), and any one request.
  for (const deadline of [OPERATION_DEADLINE_MS, HEALTH_CHECK_DEADLINE_MS]) {
    expect(ACQUIRE_TIMEOUT_MS).toBeLessThan(deadline);
    expect(CONNECT_TIMEOUT_MS).toBeLessThanOrEqual(ACQUIRE_TIMEOUT_MS);
    expect(REQUEST_TIMEOUT_MS).toBeLessThanOrEqual(deadline);
    expect(CANCEL_TIMEOUT_MS).toBeLessThan(deadline);
  }
  // The mail check (server/timing.ts, outside core) answers by its deadline, inside the same bound, and the
  // connection's own timeouts (A14's 3 s) end before it.
  expect(MAIL_CHECK_DEADLINE_MS).toBeLessThan(HEALTH_ANSWER_BOUND_MS);
  expect(MAIL_CONNECTION_TIMEOUT_MS).toBeLessThan(MAIL_CHECK_DEADLINE_MS);
  expect(MAIL_GREETING_TIMEOUT_MS).toBeLessThan(MAIL_CHECK_DEADLINE_MS);
  // The cache and the back-off are A15's 15 s and one minute.
  expect([MAIL_CHECK_CACHE_MS, MAIL_CHECK_BACKOFF_MS]).toEqual([15_000, 60_000]);
  // Every value is a real timeout: tedious and tarn read 0 as "wait for ever", Nodemailer as its own 2 min default.
  for (const value of [
    ACQUIRE_TIMEOUT_MS,
    CANCEL_TIMEOUT_MS,
    CONNECT_TIMEOUT_MS,
    REQUEST_TIMEOUT_MS,
    MAIL_CONNECTION_TIMEOUT_MS,
    MAIL_GREETING_TIMEOUT_MS,
  ]) {
    expect(value).toBeGreaterThan(0);
  }
});
