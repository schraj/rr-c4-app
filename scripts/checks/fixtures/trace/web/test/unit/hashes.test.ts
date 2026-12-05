import { describe, test } from "vitest";

const CASES = [
  ["one", 1],
  ["two", 2],
] as const;

test("[A1] hashes verify", () => {});

for (const n of [1, 2]) {
  test(`[A1] [QR-01] case ${n}`, () => {});
}

describe("[A1] a group", () => {
  for (const [name, n] of CASES) {
    test(`case ${name} is ${n}`, () => {});
  }
});

test("[A7] a number no statement has", () => {});
test("[A4] a number not used", () => {});
test("no number at all", () => {});
test("[A1] a title about [A2], which carries only A1", () => {});
