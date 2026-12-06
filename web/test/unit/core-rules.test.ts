import { expect, test } from "vitest";
import { normaliseEmail } from "../../server/core/index.ts";
import {
  creationFieldRefusal,
  isLookedUpAtSignIn,
  meetsPasswordRule,
  typedNameBytes,
  withinTypedNameCeiling,
} from "../../server/core/accounts/rules.ts";

// .NET's Char.IsWhiteSpace set, which String.Trim removes.
const DOTNET_WHITE_SPACE = [..."\u0009\u000A\u000B\u000C\u000D \u0085  ", ..."           ", ..."    　"];
// Characters .NET does not trim, though some look blank; JavaScript's trim removes U+FEFF.
const NOT_TRIMMED = ["﻿", "​", "᠎", "⁠", "­"];

test("[A3] normaliseEmail trims the .NET white-space set", () => {
  for (const space of DOTNET_WHITE_SPACE) {
    expect(normaliseEmail(`${space}${space}Lee.Applicant@Example.com${space}`)).toBe("Lee.Applicant@Example.com");
  }
  for (const other of NOT_TRIMMED) {
    expect(normaliseEmail(`${other}a@b.c${other}`)).toBe(`${other}a@b.c${other}`);
  }
  // Inner white space and letter case are kept.
  expect(normaliseEmail(" A b@C.d ")).toBe("A b@C.d");
});

// rr-c4-app#479: every posted credential field is trimmed before any limit applies, and a pattern for trailing white
// space backtracks over a long inner run in time that grows with its square (160,000 spaces took 12 s).
test("[A3] [A28] trimming a long inner run of white space takes milliseconds, and keeps the run", () => {
  for (const space of [" ", "\u3000", "\u0085"]) {
    const run = space.repeat(200_000);
    const started = performance.now();
    expect(normaliseEmail(`x${run}x`)).toBe(`x${run}x`);
    expect(normaliseEmail(`${run}x${run}x${run}`)).toBe(`x${run}x`);
    expect(normaliseEmail(run)).toBe("");
    expect(performance.now() - started, JSON.stringify(space)).toBeLessThan(200);
  }
});

test("[A4] the typed-name ceiling counts UTF-8 bytes with JSON's escapes", () => {
  expect(typedNameBytes("a@b.c")).toBe(5);
  expect(typedNameBytes("\t")).toBe(2); // \t
  expect(typedNameBytes("\u000B")).toBe(6); // \u000b
  expect(typedNameBytes('"')).toBe(2);
  expect(typedNameBytes("\\")).toBe(2);
  expect(typedNameBytes("é")).toBe(2);
  expect(typedNameBytes("　")).toBe(3);
  expect(typedNameBytes("😀")).toBe(4);
  expect(typedNameBytes("\uD800")).toBe(6); // a lone surrogate is written escaped
  expect(typedNameBytes("\u007F")).toBe(1);

  const name = "lee@example.com";
  const spaces = (n: number) => " ".repeat(n);
  expect(withinTypedNameCeiling(name + spaces(2000 - name.length))).toBe(true);
  expect(withinTypedNameCeiling(name + spaces(2001 - name.length))).toBe(false);
  // 1,000 vertical tabs are 1,000 UTF-16 units but 6,000 bytes as written.
  expect(withinTypedNameCeiling(name + "\u000B".repeat(330) + spaces(2000 - name.length - 1980))).toBe(true);
  expect(withinTypedNameCeiling(name + "\u000B".repeat(331) + spaces(2000 - name.length - 1986 + 1))).toBe(false);
});

test("[A26] [QR-06] field limits at creation and sign-in, on both sides of each boundary", () => {
  const valid = { email: "lee@example.com", password: "Passw0rd!", question: "Pet?", answer: "Rex" };
  const ofLength = (n: number, end = "") => "x".repeat(n - end.length) + end;
  expect(creationFieldRefusal(valid)).toBeUndefined();
  // E-mail: 128 after trimming.
  expect(creationFieldRefusal({ ...valid, email: ofLength(128, "@x.y") })).toBeUndefined();
  expect(creationFieldRefusal({ ...valid, email: `  ${ofLength(128, "@x.y")}\t` })).toBeUndefined();
  expect(creationFieldRefusal({ ...valid, email: ofLength(129, "@x.y") })).toBe("not-created");
  // Question: 255 after trimming.
  expect(creationFieldRefusal({ ...valid, question: ofLength(255) })).toBeUndefined();
  expect(creationFieldRefusal({ ...valid, question: ` ${ofLength(255)} ` })).toBeUndefined();
  expect(creationFieldRefusal({ ...valid, question: ofLength(256) })).toBe("not-created");
  // Answer: 128 after trimming.
  expect(creationFieldRefusal({ ...valid, answer: ofLength(128) })).toBeUndefined();
  expect(creationFieldRefusal({ ...valid, answer: `　${ofLength(128)}　` })).toBeUndefined();
  expect(creationFieldRefusal({ ...valid, answer: ofLength(129) })).toBe("not-created");
  // The typed e-mail, before trimming: 2,000 bytes as A4 counts them.
  expect(creationFieldRefusal({ ...valid, email: valid.email + " ".repeat(2000 - 15) })).toBeUndefined();
  expect(creationFieldRefusal({ ...valid, email: valid.email + " ".repeat(2001 - 15) })).toBe("not-created");
  // No upper limit on the password.
  expect(creationFieldRefusal({ ...valid, password: `${"p".repeat(100_000)}!` })).toBeUndefined();
  // Legacy's order: the password rule before the lengths.
  expect(creationFieldRefusal({ ...valid, password: "short", email: ofLength(129) })).toBe("password-rule");

  // Sign-in: a name longer than 255 after trimming is not looked up.
  expect(isLookedUpAtSignIn(normaliseEmail(` ${ofLength(255, "@x.y")} `))).toBe(true);
  expect(isLookedUpAtSignIn(normaliseEmail(ofLength(256, "@x.y")))).toBe(false);
});

test("[A26] the password rule: a non-Latin letter, an inner space, 7 and 8 characters", () => {
  // Letters of any script are letters, so they do not count as symbols.
  expect(meetsPasswordRule("pässwörd")).toBe(false);
  expect(meetsPasswordRule("пароль12")).toBe(false);
  expect(meetsPasswordRule("密码密码密码密码")).toBe(false);
  expect(meetsPasswordRule("abcdef٣٤")).toBe(false); // Arabic-Indic digits are digits
  expect(meetsPasswordRule("пароль1!")).toBe(true);
  // An inner space is not a letter or digit; spaces around the password are trimmed first.
  expect(meetsPasswordRule("abc defg")).toBe(true);
  expect(meetsPasswordRule("  abcdefg  ")).toBe(false);
  expect(meetsPasswordRule(" abc!efg ")).toBe(false);
  // 7 characters are too few, 8 enough.
  expect(meetsPasswordRule("abc!efg")).toBe(false);
  expect(meetsPasswordRule("abc!efgh")).toBe(true);
  // A character outside the Basic Multilingual Plane: .NET classes the pair by its high half and counts the low half
  // on its own as neither letter nor digit.
  expect(meetsPasswordRule("abcdef𝐀")).toBe(true);
  expect(meetsPasswordRule("abcdefg")).toBe(false);
});
