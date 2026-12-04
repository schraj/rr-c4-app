import { useState } from "react";
import { createRoot } from "react-dom/client";
function Login() {
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <main>
      <h1>Log In</h1>
      <form noValidate onSubmit={async (e) => {
        e.preventDefault();
        if (!userName) { setMissing(true); return; }
        setMissing(false);
        const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userName, password }) });
        if (r.ok) location.assign("/"); else setError((await r.json()).error);
      }}>
        <label htmlFor="UserName">User Name:</label>
        <input id="UserName" name="UserName" type="text" value={userName} onChange={(e) => setUserName(e.target.value)} />
        {missing && <span id="UserNameRequired" title="User Name is required.">*</span>}
        <label htmlFor="Password">Password:</label>
        <input id="Password" name="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit">Log In</button>
        {error && <p id="FailureText">{error}</p>}
      </form>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Login />);
document.documentElement.dataset.hydrated = "1";
