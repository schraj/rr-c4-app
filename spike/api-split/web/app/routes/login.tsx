import { data, Form, redirect } from "react-router";
import type { Route } from "./+types/login";
import { clientIpContext } from "../context";
import { signIn } from "../server/api";
import { setTicket } from "../server/session-cookie";

const FAILURE = "Your login attempt was not successful. Please try again.";
const LIMITED = "Too many attempts. Please try again later.";

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const userName = String(form.get("UserName") ?? "");
  const password = String(form.get("Password") ?? "");
  const remember = form.get("RememberMe") === "on";
  const values = { userName };
  if (!userName.trim() || !password.trim()) return data({ values, missing: true, error: null });
  const r = await signIn(context.get(clientIpContext), { name: userName, password, remember });
  if (r.kind === "signed-in") throw redirect("/", { headers: { "Set-Cookie": setTicket(r.ticket, r.expiresAt) } });
  if (r.kind === "limited") return data({ values, missing: false, error: LIMITED }, { status: 429 });
  return data({ values, missing: false, error: FAILURE });
}

export default function Login({ actionData }: Route.ComponentProps) {
  return (
    <main>
      <h1>Log In</h1>
      <Form method="post" noValidate>
        <label htmlFor="UserName">User Name:</label>
        <input id="UserName" name="UserName" type="text" defaultValue={actionData?.values.userName ?? ""} />
        {actionData?.missing && <span id="UserNameRequired" title="User Name is required.">*</span>}
        <label htmlFor="Password">Password:</label>
        <input id="Password" name="Password" type="password" />
        <input id="RememberMe" name="RememberMe" type="checkbox" />
        <label htmlFor="RememberMe">Remember me next time.</label>
        <button type="submit">Log In</button>
        {actionData?.error && <p id="FailureText">{actionData.error}</p>}
      </Form>
    </main>
  );
}
