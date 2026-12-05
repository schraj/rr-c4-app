// Creation hashes the password and the answer before its database work starts, so time spent waiting in the
// hashes' queue (secrets.ts, HASHES_AT_ONCE) never counts against the database deadline (A25, A1).
import { expect, test, vi } from "vitest";

let insideOperation = false;
const hashedInside: boolean[] = [];

vi.mock("argon2", () => ({
  argon2id: 2,
  hash: async () => {
    hashedInside.push(insideOperation);
    return "$argon2id$v=19$m=65536,t=3,p=4$c2FsdA$aGFzaA";
  },
  verify: async () => false,
}));
vi.mock("../../server/core/db/accounts.ts", () => ({
  findAccountByEmail: async () => undefined,
  insertAccountWithProfile: async () => 1,
}));

const { createBelowLimiter } = await import("../../server/core/accounts/create.ts");
const { checkFormInput } = await import("../../server/core/validation.ts");

test("[A25] creation hashes the password and the answer before the database operation and its deadline start", async () => {
  const database = {
    operation: async <T>(work: (db: never) => Promise<T>): Promise<T> => {
      insideOperation = true;
      try {
        return await work(undefined as never);
      } finally {
        insideOperation = false;
      }
    },
  };
  const deps = {
    database,
    limiter: {},
    clock: { now: () => new Date("2026-12-05T00:00:00Z"), elapsed: () => 0 },
    logger: { warn: () => undefined },
  } as unknown as Parameters<typeof createBelowLimiter>[0];
  const checked = checkFormInput("create-account", {
    email: "rr-c4-unit@example.com",
    password: "Passw0rd!",
    question: "Question?",
    answer: "Answer",
  });
  if (!checked.ok) throw new Error("the set-up's fields were refused");
  const result = await createBelowLimiter(deps, checked.input);
  expect(result).toEqual({ ok: true, accountId: 1, typedEmail: "rr-c4-unit@example.com" });
  expect(hashedInside).toEqual([false, false]);
});
