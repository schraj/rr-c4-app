// The account creation page (S-01.01.*), at legacy's address (Login/CreateUser.aspx and its .aspx.cs). The form is
// a full-page post with no HTML validation (A21); public/form-checks.js runs legacy's browser-side checks. The
// action repeats legacy's server-side checks, then calls core, which holds every rule and the attempt limit (A33,
// A9). A new account is signed in at once, for the browser session only, replacing any sign-in (A8).
import { data, redirect } from "react-router";
import nodemailer from "nodemailer";
import { readFileSync } from "node:fs";
import { confirmationDiffers, isBlankConfirmation } from "../../server/confirmation.ts";
import { checkFormInput } from "../../server/core/index.ts";
import { messages } from "../../server/messages.ts";
import { returnAddressOf, safeReturnPath } from "../../server/return-path.ts";
import { requestValidation } from "../../server/validation/request-validation.ts";
import { clientAddressContext, coreContext, publicBaseUrlContext, sessionContext } from "../context.ts";
import { useNonce } from "../root.tsx";
import { siteMap, type PageHandle } from "../site-map.ts";
import type { Route } from "./+types/create-user";

export const handle: PageHandle = { breadcrumb: "createAccount" };

// Legacy's creation page is one of its common pages (ApplicationPage), A17 and A26.
export const middleware: Route.MiddlewareFunction[] = [requestValidation("common page")];

// Legacy's texts on this page (CreateUser.aspx:76, CreateUser.aspx.cs:22).
const MISMATCH = "The Password and Confirmation Password must match.";
const PASSWORD_HELP =
  "Your password must be at least 8 characters long and contain at least 1 'symbol(s)' (non-alphanumeric) such as !@#$%^&*()_+=;/? (anything that is not A-Z or 0-9).";

type Field = "email" | "password" | "confirmPassword" | "question" | "answer";

interface FormState {
  /** The e-mail, question and answer as typed, put back after a refusal; the passwords never are (A1, A21). */
  email: string;
  question: string;
  answer: string;
  /** The fields whose "*" is shown. */
  missing: Field[];
  mismatch: boolean;
  message: string | null;
}

const EMPTY: FormState = { email: "", question: "", answer: "", missing: [], mismatch: false, message: null };

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * The form again after a refusal. It carries the typed answer, so it is never stored by a cache (A1); a refusal by
 * the attempt limit answers 429 (A9).
 */
function refused(state: FormState, status = 200) {
  return data(state, { status, headers: { "Cache-Control": "no-store" } });
}

// React Router passes only an action's cookies to the page unless the route says which headers it keeps.
export function headers({ actionHeaders }: Route.HeadersArgs) {
  return actionHeaders;
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const typed = {
    email: field(form, "Email"),
    password: field(form, "Password"),
    question: field(form, "Question"),
    answer: field(form, "Answer"),
  };
  const confirmation = field(form, "ConfirmPassword");
  const kept = { email: typed.email, question: typed.question, answer: typed.answer };

  // Legacy's validators all run on a post (CreateUser.aspx:30-77): the required fields, and the confirmation when it
  // is not blank. Its server does not require the confirmation itself (CreateUser.aspx.cs:30), but shows its "*".
  const checked = checkFormInput("create-account", typed);
  // Request validation has refused markup-like input before the action (A17); core's own refusal of it is there for
  // later callers (A33), so here it would be a fault.
  if (!checked.ok && checked.reason === "markup") throw new Error("markup-like input passed request validation");
  const missing: Field[] = checked.ok ? [] : [...checked.missing];
  if (isBlankConfirmation(confirmation)) missing.push("confirmPassword");
  const mismatch = confirmationDiffers(typed.password, confirmation);
  if (!checked.ok || mismatch) return refused({ ...kept, missing, mismatch, message: null });

  const result = await context
    .get(coreContext)
    .createApplicantAccount(checked.input, context.get(clientAddressContext));
  if (!result.ok) {
    const state: FormState = { ...kept, missing, mismatch: false, message: messages.createAccount[result.reason] };
    return refused(state, result.reason === "limited" ? 429 : 200);
  }
  await nodemailer
    .createTransport({ host: process.env["MAIL_HOST"], port: Number(process.env["MAIL_PORT"]), secure: false, tls: { ca: readFileSync(process.env["MAIL_TLS_CA_FILE"] ?? "", "utf8") }, ...(process.env["MAIL_USER"] ? { auth: { user: process.env["MAIL_USER"], pass: process.env["MAIL_PASSWORD"] ?? "" } } : {}) })
    .sendMail({ from: "recruitments@example.com", to: typed.email.trim(), subject: "Welcome", text: "Your account was created." });
  await context.get(sessionContext).signIn({ accountId: result.accountId, name: result.typedEmail, remember: false });
  const returnAddress = returnAddressOf(new URL(request.url));
  return redirect(safeReturnPath(returnAddress, siteMap.createAccount, context.get(publicBaseUrlContext)));
}

/** A field's required-field marker: legacy's "*" with its hint, shown by the script or after a refusal. */
function Required({ id, hint, shown }: { id: string; hint: string; shown: boolean }) {
  return (
    <span id={id} className="req" title={hint} data-shown={shown ? "" : undefined} suppressHydrationWarning>
      *
    </span>
  );
}

export default function CreateUser({ actionData }: Route.ComponentProps) {
  const nonce = useNonce();
  const state = actionData ?? EMPTY;
  const missing = new Set(state.missing);
  return (
    <main>
      <title>Create User</title>
      <section>
        <p>Create Account</p>
        <form method="post" noValidate>
          <p>
            <label htmlFor="Email">E-mail:</label>{" "}
            <input id="Email" name="Email" type="text" defaultValue={state.email} data-required="EmailRequired" />{" "}
            <Required id="EmailRequired" hint="E-mail is required." shown={missing.has("email")} />
          </p>
          <p>
            <label htmlFor="Password">Password:</label>{" "}
            <input id="Password" name="Password" type="password" data-required="PasswordRequired" />{" "}
            <Required id="PasswordRequired" hint="Password is required." shown={missing.has("password")} />
          </p>
          <p>
            <label htmlFor="ConfirmPassword">Confirm Password:</label>{" "}
            <input
              id="ConfirmPassword"
              name="ConfirmPassword"
              type="password"
              data-required="ConfirmPasswordRequired"
              data-match="Password"
              data-match-message="PasswordCompare"
            />{" "}
            <Required
              id="ConfirmPasswordRequired"
              hint="Confirm Password is required."
              shown={missing.has("confirmPassword")}
            />
          </p>
          <p>
            <label htmlFor="Question">Security Question:</label>{" "}
            <input
              id="Question"
              name="Question"
              type="text"
              defaultValue={state.question}
              data-required="QuestionRequired"
            />{" "}
            <Required id="QuestionRequired" hint="Security question is required." shown={missing.has("question")} />
          </p>
          <p>
            <label htmlFor="Answer">Security Answer:</label>{" "}
            <input id="Answer" name="Answer" type="text" defaultValue={state.answer} data-required="AnswerRequired" />{" "}
            <Required id="AnswerRequired" hint="Security answer is required." shown={missing.has("answer")} />
          </p>
          <p>
            <span
              id="PasswordCompare"
              className="req"
              data-shown={state.mismatch ? "" : undefined}
              suppressHydrationWarning
            >
              {MISMATCH}
            </span>
          </p>
          {state.message !== null && <p>{state.message}</p>}
          <p>
            <button type="submit">Finish</button>
          </p>
        </form>
        <script src="/form-checks.js" nonce={nonce} suppressHydrationWarning />
      </section>
      <p>{PASSWORD_HELP}</p>
    </main>
  );
}
