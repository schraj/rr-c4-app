import { data, Form, Link } from "react-router";
import type { Route } from "./+types/home";
import { clientIpContext } from "../context";
import { currentSession } from "../server/api";
import { clearTicket, readTicket, setTicket } from "../server/session-cookie";

export function headers({ loaderHeaders }: Route.HeadersArgs) {
  return loaderHeaders;
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const ticket = readTicket(request);
  if (!ticket) return data({ name: null as string | null, apiMs: null as number | null });
  const t0 = performance.now();
  const s = await currentSession(context.get(clientIpContext), ticket);
  const apiMs = performance.now() - t0;
  const headers = new Headers({ "Server-Timing": `api;dur=${apiMs.toFixed(2)}` });
  if (s.kind === "signed-in") {
    if (s.renewed) headers.append("Set-Cookie", setTicket(s.renewed, s.expiresAt));
    return data({ name: s.name, apiMs }, { headers });
  }
  // A rejected ticket clears the cookie; an unreachable API does not (an outage must not sign everyone out).
  if (s.kind === "signed-out") headers.append("Set-Cookie", clearTicket());
  return data({ name: null, apiMs }, { headers });
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <main>
      <h1 id="home">Home</h1>
      {loaderData.name ? (
        <>
          <p id="signed-in-as">{loaderData.name}</p>
          <Form method="post" action="/logout.aspx"><button type="submit">Logout</button></Form>
        </>
      ) : (
        <Link id="sign-in-link" to="/login.aspx">Login</Link>
      )}
    </main>
  );
}
