// The sign-in page (S-01.02.*), at legacy's address (login.aspx, its Login control and login.aspx.cs). The form
// is a full-page post with no HTML validation (A21); public/form-checks.js runs legacy's browser-side checks. The
// action checks the input again through core, which holds every rule and the attempt limits (A33, A9).
import { data, redirect, useLocation } from "react-router";
import { checkFormInput } from "../../server/core/index.ts";
import { findAccountByEmail } from "../../server/core/db/accounts.ts";
export const f = findAccountByEmail;
import { messages } from "../../server/messages.ts";
import { returnAddressOf, safeReturnPath } from "../../server/return-path.ts";
import { requestValidation } from "../../server/validation/request-validation.ts";
import { ScriptLink } from "../components/script-link.tsx";
import { clientAddressContext, coreContext, publicBaseUrlContext, sessionContext } from "../context.ts";
import { useNonce } from "../root.tsx";
import { siteMap, type PageHandle } from "../site-map.ts";
import type { Route } from "./+types/login";

export const handle: PageHandle = { breadcrumb: "signIn" };

// Request validation first, before anything in the action, the Kerberos post included (A9, A17).
export const middleware: Route.MiddlewareFunction[] = [requestValidation("plain page")];

const KERBEROS_TEXT = "If you have a Kerberos ID, click here to login.";

export function loader({ request, context }: Route.LoaderArgs) {
  const returnAddress = returnAddressOf(new URL(request.url)) ?? "";
  return {
    // The staff sign-in line is hidden when the page asked for is an applicant page (login.aspx.cs:44-48).
    showKerberos: !returnAddress.toLowerCase().includes("/applicant/"),
    signedIn: context.get(sessionContext).user !== null,
  };
}

interface FormState {
  /** The user name as typed, put back after a refusal; the password never is (A21). */
  userName: string;
  remember: boolean;
  missing: ("userName" | "password")[];
  message: string | null;
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const session = context.get(sessionContext);
  // A signed-in visitor's Kerberos link: the form comes back unchanged, before any other check (S-09.01.01).
  if (session.user !== null && field(form, "kerberos") === "1") return null;

  const userName = field(form, "UserName");
  const remember = form.has("RememberMe");
  const checked = checkFormInput("sign-in", { userName, password: field(form, "Password") });
  if (!checked.ok) {
    // Request validation has refused markup-like input before the action (A17); core's own refusal of it is there
    // for later callers (A33), so here it would be a fault.
    if (checked.reason === "markup") throw new Error("markup-like input passed request validation");
    return { userName, remember, missing: checked.missing, message: null } satisfies FormState;
  }

  const result = await context.get(coreContext).attemptSignIn(checked.input, context.get(clientAddressContext));
  if (!result.ok) {
    const state: FormState = { userName, remember, missing: [], message: messages.signIn[result.reason] };
    return data(state, { status: result.reason === "limited" ? 429 : 200 });
  }
  await session.signIn({ accountId: result.accountId, name: result.typedName, remember });
  const returnAddress = returnAddressOf(new URL(request.url));
  return redirect(safeReturnPath(returnAddress, siteMap.signIn, context.get(publicBaseUrlContext)));
}

export default function Login({ loaderData, actionData }: Route.ComponentProps) {
  const nonce = useNonce();
  const { search } = useLocation();
  const state: FormState = actionData ?? { userName: "", remember: false, missing: [], message: null };
  const missing = new Set(state.missing);
  return (
    <main>
      <title>Log In</title>
      <p>You have requested a secure UC Davis Web page.</p>
      {loaderData.showKerberos && (
        <>
          <p>
            {loaderData.signedIn ? (
              <ScriptLink method="post" to={`${siteMap.signIn}${search}`} fields={{ kerberos: "1" }}>
                {KERBEROS_TEXT}
              </ScriptLink>
            ) : (
              <ScriptLink method="get" to={siteMap.staffSignIn}>
                {KERBEROS_TEXT}
              </ScriptLink>
            )}
          </p>
          <p>OR</p>
        </>
      )}
      <section>
        <p>Log In</p>
        <form method="post" noValidate>
          <p>
            <label htmlFor="UserName">User Name/Email:</label>{" "}
            <input
              id="UserName"
              name="UserName"
              type="text"
              defaultValue={state.userName}
              data-required="UserNameRequired"
            />{" "}
            <span
              id="UserNameRequired"
              className="req"
              title="User Name is required."
              data-shown={missing.has("userName") ? "" : undefined}
              suppressHydrationWarning
            >
              *
            </span>
          </p>
          <p>
            <label htmlFor="Password">Password:</label>{" "}
            <input id="Password" name="Password" type="password" data-required="PasswordRequired" />{" "}
            <span
              id="PasswordRequired"
              className="req"
              title="Password is required."
              data-shown={missing.has("password") ? "" : undefined}
              suppressHydrationWarning
            >
              *
            </span>
          </p>
          <p>
            <input id="RememberMe" name="RememberMe" type="checkbox" defaultChecked={state.remember} />{" "}
            <label htmlFor="RememberMe">Remember me next time.</label>
          </p>
          {state.message !== null && <p>{state.message}</p>}
          <p>
            <button type="submit">Log In</button>
          </p>
          <p>
            <a href={siteMap.createAccount}>New User?</a>
            <br />
            <a href={siteMap.forgotPassword}>Forgot Password?</a>
          </p>
        </form>
        <script src="/form-checks.js" nonce={nonce} suppressHydrationWarning />
      </section>
    </main>
  );
}
