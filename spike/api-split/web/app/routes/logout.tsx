import { redirect } from "react-router";
import { clearTicket } from "../server/session-cookie";
// Sign-out is the web clearing its cookie: tickets are stateless, so there is no API call.
export async function action() {
  throw redirect("/", { headers: { "Set-Cookie": clearTicket() } });
}
export async function loader() {
  throw redirect("/");
}
