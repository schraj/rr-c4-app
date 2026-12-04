import { Form } from "react-router";
import type { Route } from "./+types/create-early";
import { nonceContext } from "../context";

export const links: Route.LinksFunction = () => [{ rel: "stylesheet", href: "/form-checks.css" }];
export function loader({ context }: Route.LoaderArgs) { return { script: process.env.SPIKE_CHECKS_SCRIPT === "delegated" ? "/form-checks-delegated.js" : "/form-checks.js", nonce: context.get(nonceContext) }; }

const blank = (s: string) => s.trim() === "";
export async function action({ request }: Route.ActionArgs) {
  const f = await request.formData();
  const v = (k: string) => String(f.get(k) ?? "");
  const missing = {
    email: blank(v("Email")), password: blank(v("Password")), confirm: blank(v("ConfirmPassword")),
    compare: v("ConfirmPassword") !== "" && v("ConfirmPassword") !== v("Password"),
  };
  return { email: v("Email"), missing, created: !Object.values(missing).some(Boolean) };
}

export default function CreateEarly({ loaderData, actionData }: Route.ComponentProps) {
  const m = (actionData?.missing ?? {}) as Record<string, boolean>;
  const shown = (k: string) => (m[k] ? "" : undefined);
  if (actionData?.created) return <main><p id="created">Account created.</p></main>;
  return (
    <main>
      <h1>Create Account</h1>
      <Form method="post" reloadDocument noValidate>
        <label htmlFor="Email">E-mail:</label>
        <input id="Email" name="Email" type="text" data-required="EmailRequired" defaultValue={actionData?.email ?? ""} />
        <span id="EmailRequired" className="req" data-shown={shown("email")}>*</span>
        <label htmlFor="Password">Password:</label>
        <input id="Password" name="Password" type="password" data-required="PasswordRequired" />
        <span id="PasswordRequired" className="req" data-shown={shown("password")}>*</span>
        <label htmlFor="ConfirmPassword">Confirm Password:</label>
        <input id="ConfirmPassword" name="ConfirmPassword" type="password" data-required="ConfirmPasswordRequired"
          data-match="Password" data-match-marker="PasswordCompare" />
        <span id="ConfirmPasswordRequired" className="req" data-shown={shown("confirm")}>*</span>
        <span id="PasswordCompare" className="req" data-shown={shown("compare")}>The Password and Confirmation Password must match.</span>
        <button type="submit">Create User</button>
      </Form>
      <script src={loaderData.script} nonce={loaderData.nonce} suppressHydrationWarning />
    </main>
  );
}
