import { Form } from "react-router";
import type { Route } from "./+types/login";
import { nonceContext } from "../context";
import { Frame } from "../frame";
export function loader({ context }: Route.LoaderArgs) { return { nonce: context.get(nonceContext) }; }
export async function action({ request }: Route.ActionArgs) {
  const f = await request.formData();
  const blank = (k: string) => String(f.get(k) ?? "").trim() === "";
  return { missing: { user: blank("UserName"), password: blank("Password") } };
}
export default function Login({ loaderData, actionData }: Route.ComponentProps) {
  const m = actionData?.missing ?? { user: false, password: false };
  return (
    <Frame crumb="Log In">
      <Form method="post" reloadDocument noValidate>
        <fieldset>
          <legend>Log In</legend>
          <label htmlFor="UserName">User Name/Email:</label>
          <input id="UserName" name="UserName" type="text" data-required="UserNameRequired" />
          <span id="UserNameRequired" className="req" title="User Name is required." data-shown={m.user ? "" : undefined}>*</span>
          <label htmlFor="Password">Password:</label>
          <input id="Password" name="Password" type="password" data-required="PasswordRequired" />
          <span id="PasswordRequired" className="req" title="Password is required." data-shown={m.password ? "" : undefined}>*</span>
          <div>
            <input id="RememberMe" name="RememberMe" type="checkbox" />
            <label htmlFor="RememberMe">Remember me next time.</label>
          </div>
          <button type="submit">Log In</button>
        </fieldset>
      </Form>
      <script src="/form-checks.js" nonce={loaderData.nonce} suppressHydrationWarning />
    </Frame>
  );
}
