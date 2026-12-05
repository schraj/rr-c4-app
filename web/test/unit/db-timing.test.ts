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
  // Every value is a real timeout: tedious and tarn read 0 as "wait for ever".
  for (const value of [ACQUIRE_TIMEOUT_MS, CANCEL_TIMEOUT_MS, CONNECT_TIMEOUT_MS, REQUEST_TIMEOUT_MS]) {
    expect(value).toBeGreaterThan(0);
  }
});
