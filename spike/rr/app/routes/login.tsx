import { useState } from "react";
import { Form, redirect, data, useLocation } from "react-router";
import type { Route } from "./+types/login";
import { clientIpContext } from "../context";
import { registerAttempt } from "../limiter";

export async function action({ request, context }: Route.ActionArgs) {
  const ip = context.get(clientIpContext);
  const lim = registerAttempt(ip);
  const form = await request.formData();
  const userName = String(form.get("UserName") ?? "");
  const password = String(form.get("Password") ?? "");
  const values = { userName, password };
  if (!lim.allowed) {
    return data({ values, missing: false, error: "Too many attempts.", attempt: lim.count }, { status: 429 });
  }
  if (!userName || !password) {
    return data({ values, missing: true, error: null, attempt: lim.count }, { status: 200 });
  }
  if (userName === "good@example.com" && password === "Passw0rd!") {
    throw redirect("/");
  }
  return data({ values, missing: false, error: "Your login attempt was not successful. Please try again.", attempt: lim.count }, { status: 200 });
}

export default function Login({ actionData }: Route.ComponentProps) {
  const { pathname } = useLocation();
  const reloadDocument = pathname === "/login-doc.aspx";
  const [clientMissing, setClientMissing] = useState(false);
  const missing = clientMissing || !!actionData?.missing;
  return (
    <main>
      <h1>Log In</h1>
      <Form
        method="post"
        reloadDocument={reloadDocument}
        noValidate
        onSubmit={(e) => {
          const fd = new FormData(e.currentTarget);
          if (!String(fd.get("UserName") ?? "")) { e.preventDefault(); setClientMissing(true); }
        }}
      >
        <label htmlFor="UserName">User Name:</label>
        <input id="UserName" name="UserName" type="text" defaultValue={actionData?.values.userName ?? ""} />
        {missing && <span id="UserNameRequired" title="User Name is required.">*</span>}
        <label htmlFor="Password">Password:</label>
        <input id="Password" name="Password" type="password" defaultValue={actionData?.values.password ?? ""} />
        <button type="submit">Log In</button>
        {actionData?.error && <p id="FailureText">{actionData.error}</p>}
        {actionData?.attempt != null && <p id="attempt">attempt {actionData.attempt}</p>}
      </Form>
    </main>
  );
}
