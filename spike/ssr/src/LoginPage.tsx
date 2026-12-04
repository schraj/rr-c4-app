import { useState, useEffect } from "react";
export type LoginProps = { userName: string; password: string; missing: boolean; error: string | null };
export function LoginPage(p: LoginProps) {
  const [clientMissing, setClientMissing] = useState(false);
  useEffect(() => { document.documentElement.dataset.hydrated = "1"; }, []);
  const missing = clientMissing || p.missing;
  return (
    <main>
      <h1>Log In</h1>
      <form method="post" action="/login.aspx" noValidate
        onSubmit={(e) => {
          const fd = new FormData(e.currentTarget);
          if (!String(fd.get("UserName") ?? "")) { e.preventDefault(); setClientMissing(true); }
        }}>
        <label htmlFor="UserName">User Name:</label>
        <input id="UserName" name="UserName" type="text" defaultValue={p.userName} />
        {missing && <span id="UserNameRequired" title="User Name is required.">*</span>}
        <label htmlFor="Password">Password:</label>
        <input id="Password" name="Password" type="password" defaultValue={p.password} />
        <button type="submit">Log In</button>
        {p.error && <p id="FailureText">{p.error}</p>}
      </form>
    </main>
  );
}
