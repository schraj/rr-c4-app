import { readFileSync } from "node:fs";
import { expect, expectTypeOf, test } from "vitest";
import { clientAddressOf } from "../../server/client-address.ts";
import * as coreEntry from "../../server/core/index.ts";
import type { Core, CreateAccountInput, SignInInput } from "../../server/core/index.ts";
import type { Database } from "../../server/core/db/tables.ts";
import { closeCore, openCore } from "../../server/core/open.ts";
import { CREATE_ACCOUNT_REFUSALS, SIGN_IN_REFUSALS } from "../../server/core/results.ts";
import { messages } from "../../server/messages.ts";

const { checkFormInput } = coreEntry;

test("[A33] core/index.ts exports exactly checkFormInput, isDangerousRequestValue, normaliseEmail and types", () => {
  expect(Object.keys(coreEntry).sort()).toEqual(["checkFormInput", "isDangerousRequestValue", "normaliseEmail"]);
});

test("[A33] the core handle has no database or limiter member", async () => {
  expectTypeOf<keyof Core>().toEqualTypeOf<"attemptSignIn" | "createApplicantAccount" | "checkDatabase">();
  // Opening core makes no connection, so no database is needed here.
  const core = openCore({
    settings: {
      db: {
        host: "127.0.0.1",
        port: 1,
        database: "none",
        user: "none",
        password: "none",
        trustServerCertificate: false,
      },
    },
    clock: { now: () => new Date(0), elapsed: () => 0 },
    logger: { info: () => undefined, warn: () => undefined },
  });
  expect(Object.keys(core).sort()).toEqual(["attemptSignIn", "checkDatabase", "createApplicantAccount"]);
  for (const member of Object.values(core)) expect(typeof member).toBe("function");
  expect(Object.getOwnPropertySymbols(core)).toEqual([]);
  await closeCore(core);
});

test("[A33] [QR-06] core refuses blank and markup-like credentials with no form in front of it", () => {
  // Blank after .NET's trim, which also removes U+0085 and U+3000.
  for (const blank of ["", "   ", "\t\r\n", "\u0085", "　 "]) {
    expect(checkFormInput("sign-in", { userName: blank, password: "Passw0rd!" })).toEqual({
      ok: false,
      reason: "missing",
      missing: ["userName"],
    });
    expect(checkFormInput("create-account", { email: "a@b.c", password: blank, question: blank, answer: "x" })).toEqual(
      { ok: false, reason: "missing", missing: ["password", "question"] },
    );
  }
  // Legacy's request validation: "<" before a letter, "!", "/" or "?", and "&#", in any field; checked first.
  for (const markup of ["<b>", "x<script", "<!--", "</p", "<?xml", "&#60;"]) {
    expect(checkFormInput("sign-in", { userName: "a@b.c", password: markup })).toEqual({ ok: false, reason: "markup" });
    expect(checkFormInput("create-account", { email: markup, password: "", question: "q", answer: "a" })).toEqual({
      ok: false,
      reason: "markup",
    });
  }
  // Their neighbours pass, and the checked input holds the values exactly as typed.
  const typed = { userName: " A<1 < b &amp; x< ", password: " pa&ss<>w0rd! " };
  expect(checkFormInput("sign-in", typed)).toEqual({ ok: true, input: typed });
  // Only checked input reaches core's operations.
  expectTypeOf<SignInInput>().not.toEqualTypeOf<typeof typed>();
  expectTypeOf(typed).not.toExtend<SignInInput>();
  expectTypeOf({ email: "", password: "", question: "", answer: "" }).not.toExtend<CreateAccountInput>();
  expectTypeOf<Parameters<Core["attemptSignIn"]>[0]>().toEqualTypeOf<SignInInput>();
  expectTypeOf<Parameters<Core["createApplicantAccount"]>[0]>().toEqualTypeOf<CreateAccountInput>();
  // A client address is made only from a socket.
  expectTypeOf("10.0.0.1").not.toExtend<Parameters<Core["attemptSignIn"]>[1]>();
  expectTypeOf(clientAddressOf({ remoteAddress: "10.0.0.1" })).toExtend<Parameters<Core["attemptSignIn"]>[1]>();
});

test("[A33] every reason code each operation can return maps to legacy's text", () => {
  expect(Object.keys(messages.signIn).sort()).toEqual([...SIGN_IN_REFUSALS].sort());
  expect(Object.keys(messages.createAccount).sort()).toEqual([...CREATE_ACCOUNT_REFUSALS].sort());
  expect(messages.signIn).toEqual({
    invalid: "Your login attempt was not successful. Please try again.",
    unavailable: "Your login attempt was not successful. Please try again.",
    limited: "Too many attempts. Please try again later.",
  });
  expect(messages.createAccount).toEqual({
    "password-rule": "Password length minimum: 8. Non-alphanumeric characters required: 1.",
    "not-created": "Your account was not created. Please try again.",
    unavailable: "Your account was not created. Please try again.",
    duplicate: "The e-mail address that you entered is already in use. Please enter a different e-mail address.",
    limited: "Too many attempts. Please try again later.",
  });
  // The types require a text for each code: a missing one does not compile.
  expectTypeOf(messages.signIn).toEqualTypeOf<Record<coreEntry.SignInRefusal, string>>();
  expectTypeOf(messages.createAccount).toEqualTypeOf<Record<coreEntry.CreateAccountRefusal, string>>();
});

test("[A18] the table types list the columns of schema.expected.json", () => {
  const expected = JSON.parse(
    readFileSync(new URL("../../server/core/db/schema.expected.json", import.meta.url), "utf8"),
  ) as { tables: Record<string, { columns: Record<string, unknown> }> };
  // The columns each table type has; the type checks below fail to compile if a list and its type differ.
  const typed = {
    accounts: ["id", "email", "password_hash", "security_question", "security_answer_hash", "is_active", "created_at"],
    account_events: ["id", "account_id", "kind", "at"],
    profiles: ["id", "account_id", "first_name", "last_name", "address1", "city", "state"],
  } as const;
  expectTypeOf<keyof Database>().toEqualTypeOf<keyof typeof typed>();
  expectTypeOf<keyof Database["accounts"]>().toEqualTypeOf<(typeof typed.accounts)[number]>();
  expectTypeOf<keyof Database["account_events"]>().toEqualTypeOf<(typeof typed.account_events)[number]>();
  expectTypeOf<keyof Database["profiles"]>().toEqualTypeOf<(typeof typed.profiles)[number]>();
  expect(Object.keys(expected.tables).sort()).toEqual(Object.keys(typed).sort());
  for (const [table, columns] of Object.entries(typed)) {
    expect(Object.keys(expected.tables[table]?.columns ?? {}).sort()).toEqual([...columns].sort());
  }
});
