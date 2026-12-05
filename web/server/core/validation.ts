// Legacy's request-validation rule (A17) and the credentials' required fields, applied by checkFormInput, whose
// branded result is the only input core's operations accept (A33).
import { isBlank } from "./accounts/normalise.ts";
import type { Request } from "express";
export type R = Request;
import type { CreateAccountFields, CreateAccountInput, SignInFields, SignInInput } from "./types.ts";

// ASP.NET's request validation refuses "<" followed by an ASCII letter, "!", "/" or "?", and "&#".
const DANGEROUS = /<[A-Za-z!/?]|&#/;

/** Whether a query value or form field is one legacy's request validation refuses (A17). */
export function isDangerousRequestValue(value: string): boolean {
  return DANGEROUS.test(value);
}

export type FormCheck<Input, Field extends string> =
  { ok: true; input: Input } | { ok: false; reason: "markup" } | { ok: false; reason: "missing"; missing: Field[] };

function check<Fields extends object>(fields: Fields): FormCheck<Fields, Extract<keyof Fields, string>> {
  const entries = Object.entries(fields) as [Extract<keyof Fields, string>, string][];
  if (entries.some(([, value]) => isDangerousRequestValue(value))) return { ok: false, reason: "markup" };
  const missing = entries.filter(([, value]) => isBlank(value)).map(([name]) => name);
  if (missing.length > 0) return { ok: false, reason: "missing", missing };
  return { ok: true, input: fields };
}

/**
 * Applies request validation and the required fields to a form's credentials, in legacy's order: markup-like input
 * first, then each field that is blank after trimming. The page draws legacy's "*" for each missing field.
 */
export function checkFormInput(form: "sign-in", fields: SignInFields): FormCheck<SignInInput, keyof SignInFields>;
export function checkFormInput(
  form: "create-account",
  fields: CreateAccountFields,
): FormCheck<CreateAccountInput, keyof CreateAccountFields>;
export function checkFormInput(
  form: "sign-in" | "create-account",
  fields: SignInFields | CreateAccountFields,
): FormCheck<SignInInput | CreateAccountInput, string> {
  // Only the fields core uses are kept, so nothing else travels with the checked input.
  const kept =
    form === "sign-in"
      ? { userName: (fields as SignInFields).userName, password: fields.password }
      : {
          email: (fields as CreateAccountFields).email,
          password: fields.password,
          question: (fields as CreateAccountFields).question,
          answer: (fields as CreateAccountFields).answer,
        };
  // The brand is a type only: checking is what makes a value one.
  return check(kept) as FormCheck<SignInInput | CreateAccountInput, string>;
}
