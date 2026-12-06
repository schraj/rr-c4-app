// The attempt limits are written once, in core/limits/policy.ts, and the other tests run at those constants. This
// test pins the constants themselves to DR-07's numbers, so that a changed constant cannot change its tests with it.
import { expect, test } from "vitest";
import * as policy from "../../server/core/limits/policy.ts";

test("[A9] [QR-12] [QR-13] the limits are DR-07's numbers", () => {
  expect(policy.SIGN_IN_WINDOW_SECONDS).toBe(900);
  expect(policy.SIGN_IN_BLOCK_SECONDS).toBe(900);
  expect(policy.SIGN_IN_PER_ACCOUNT_AND_CLIENT).toBe(10);
  expect(policy.SIGN_IN_PER_ACCOUNT).toBe(50);
  expect(policy.SIGN_IN_PER_CLIENT).toBe(100);
  expect(policy.CREATION_PER_CLIENT).toBe(20);
  expect(policy.CREATION_WINDOW_SECONDS).toBe(3600);
});
