import { Form, data, redirect } from "react-router";
import type { Route } from "./+types/login-early";
import { clientIpContext, nonceContext } from "../context";
import { registerAttempt } from "../limiter";

export const links: Route.LinksFunction = () => [{ rel: "stylesheet", href: "/form-checks.css" }];

export function loader({ context }: Route.LoaderArgs) {
  // Bite-check switches (spike only): drop the checks script, or force a hydration mismatch.
  return { script: process.env.SPIKE_CHECKS_SCRIPT === "delegated" ? "/form-checks-delegated.js" : "/form-checks.js", nonce: context.get(nonceContext), noChecks: process.env.SPIKE_NO_FORM_CHECKS === "1", breakHydration: process.env.SPIKE_BREAK_HYDRATION === "1" };
}

const blank = (s: string) => s.trim() === "";

// Server repeats the checks; it never sends a password back.
export async function action({ request, context }: Route.ActionArgs) {
  const lim = registerAttempt(context.get(clientIpContext));
  const form = await request.formData();
  const userName = String(form.get("UserName") ?? "");
  const password = String(form.get("Password") ?? "");
  if (!lim.allowed) return data({ userName, missing: {}, error: "Too many attempts." }, { status: 429 });
  const missing = { user: blank(userName), password: blank(password) };
  if (missing.user || missing.password) return { userName, missing, error: null };
  if (userName === "good@example.com" && password === "Passw0rd!") throw redirect("/");
  return { userName, missing, error: "Your login attempt was not successful. Please try again." };
}

export default function LoginEarly({ loaderData, actionData }: Route.ComponentProps) {
  const missing = (actionData?.missing ?? {}) as { user?: boolean; password?: boolean };
  return (
    <main>
      <h1>Log In</h1>
      <Form method="post" reloadDocument noValidate>
        <label htmlFor="UserName">User Name:</label>
        <input id="UserName" name="UserName" type="text" data-required="UserNameRequired" defaultValue={actionData?.userName ?? ""} />
        <span id="UserNameRequired" className="req" title="User Name is required." data-shown={missing.user ? "" : undefined}>*</span>
        <label htmlFor="Password">Password:</label>
        <input id="Password" name="Password" type="password" data-required="PasswordRequired" />
        <span id="PasswordRequired" className="req" title="Password is required." data-shown={missing.password ? "" : undefined}>*</span>
        <button type="submit">Log In</button>
        {actionData?.error && <p id="FailureText">{actionData.error}</p>}
      </Form>
      {!loaderData.noChecks && <script src={loaderData.script} nonce={loaderData.nonce} suppressHydrationWarning />}
      {loaderData.breakHydration && <p id="mismatch">{typeof document === "undefined" ? "server" : "client"}</p>}
    </main>
  );
}
