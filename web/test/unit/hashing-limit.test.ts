// The limit on hashes at once (A1, section 11): a burst of hashes and verifications never holds more than
// HASHES_AT_ONCE of libuv's threads, so a host-name look-up or a file read still finds one free.
import { expect, test, vi } from "vitest";

let running = 0;
let most = 0;
async function occupy<T>(value: T): Promise<T> {
  running += 1;
  most = Math.max(most, running);
  await new Promise((resolve) => setTimeout(resolve, 5));
  running -= 1;
  return value;
}

vi.mock("argon2", () => ({
  argon2id: 2,
  hash: () => occupy("$argon2id$v=19$m=65536,t=3,p=4$c2FsdA$aGFzaA"),
  verify: () => occupy(false),
}));

const { HASHES_AT_ONCE, hashAnswer, hashPassword, verifyPassword } = await import(
  "../../server/core/accounts/secrets.ts"
);

test("[A1] a burst of hashes and verifications runs at most HASHES_AT_ONCE at a time, and every one finishes", async () => {
  const work = Array.from({ length: 30 }, (_, index) =>
    index % 3 === 0
      ? hashPassword(`Passw0rd!${index}`)
      : index % 3 === 1
        ? hashAnswer(`answer ${index}`)
        : verifyPassword(undefined, `Passw0rd!${index}`),
  );
  const results = await Promise.all(work);
  expect(results).toHaveLength(30);
  expect(HASHES_AT_ONCE).toBe(2);
  expect(most).toBe(HASHES_AT_ONCE);
});
