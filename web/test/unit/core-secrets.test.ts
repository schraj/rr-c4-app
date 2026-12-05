import * as argon2 from "argon2";
import { afterEach, expect, test, vi } from "vitest";
import { DUMMY_HASH, hashAnswer, hashPassword, verifyPassword } from "../../server/core/accounts/secrets.ts";

// verify is wrapped in a spy, so a test can see which hash each check used.
vi.mock(import("argon2"), async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, verify: vi.fn(original.verify) };
});

afterEach(() => {
  vi.mocked(argon2.verify).mockClear();
});

/** The PHC string after the format version, and its cost settings. */
function parsed(stored: string) {
  expect(stored.startsWith("v1:$argon2id$")).toBe(true);
  const phc = stored.slice("v1:".length);
  const settings = /^\$argon2id\$v=(\d+)\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(phc);
  expect(settings).not.toBeNull();
  return { phc, settings: settings?.slice(1) };
}

test("[A1] [QR-08] password and answer hashes are versioned argon2id and verify", async () => {
  const password = "  Corr3ct-h0rse!  ";
  const stored = await hashPassword(password);
  const { phc } = parsed(stored);
  expect(stored).not.toContain("Corr3ct");
  expect(await verifyPassword(stored, password)).toBe(true);
  // The password is trimmed before hashing and before verifying (A28).
  expect(await verifyPassword(stored, "Corr3ct-h0rse!")).toBe(true);
  expect(await verifyPassword(stored, "corr3ct-h0rse!")).toBe(false);
  expect(await argon2.verify(phc, "Corr3ct-h0rse!")).toBe(true);
  // Two hashes of one password differ: each has its own salt.
  expect(await hashPassword(password)).not.toBe(stored);

  // The answer is trimmed and upper-cased before hashing (Q-36).
  const answer = await hashAnswer("\t blue Whale ");
  const answerPhc = parsed(answer).phc;
  expect(answer).not.toMatch(/blue|BLUE/);
  expect(await argon2.verify(answerPhc, "BLUE WHALE")).toBe(true);
  expect(await argon2.verify(answerPhc, "blue whale")).toBe(false);
});

test("[A1] an unknown name is verified against the dummy hash with the account hashes' cost settings", async () => {
  const account = parsed(await hashPassword("Some-password1"));
  const dummy = parsed(DUMMY_HASH);
  // Same algorithm, version, memory, time and parallelism as a fresh account hash: the same work.
  expect(dummy.settings).toEqual(account.settings);

  vi.mocked(argon2.verify).mockClear();
  expect(await verifyPassword(undefined, "Some-password1")).toBe(false);
  expect(argon2.verify).toHaveBeenCalledTimes(1);
  expect(vi.mocked(argon2.verify).mock.calls[0]?.[0]).toBe(dummy.phc);
});
