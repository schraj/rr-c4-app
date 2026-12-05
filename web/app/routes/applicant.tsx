// The applicant area (/Applicant/…, A22, DR-08): signed out, every path in it, in any letter case and whether or
// not the page exists, asks for sign-in with the path and query as the return address, as legacy's folder rule
// does (Applicant/Web.config). Signed in, the applicant pages are not built in this version.
import { data, redirect } from "react-router";
import { sessionContext } from "../context.ts";
import { siteMap } from "../site-map.ts";
import type { Route } from "./+types/applicant";

export function loader({ request, context }: Route.LoaderArgs) {
  if (context.get(sessionContext).user === null) {
    const { pathname, search } = new URL(request.url);
    throw redirect(`${siteMap.signIn}?ReturnUrl=${encodeURIComponent(`${pathname}${search}`)}`);
  }
  throw data(null, { status: 404 });
}

export default function Applicant() {
  return null;
}
