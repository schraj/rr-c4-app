// The applicant area (/Applicant/…, A22, DR-08): signed out, every path in it, in any letter case and whether or
// not the page exists, asks for sign-in with the path and query as the return address, as legacy's folder rule
// does (Applicant/Web.config). Signed in, an applicant page of the site map is not built in this version and shows
// the "not available" page; any other applicant path is not found.
import { data, redirect } from "react-router";
import { sessionContext } from "../context.ts";
import { notBuiltApplicantPages, siteMap } from "../site-map.ts";
import type { Route } from "./+types/applicant";
import { notAvailable } from "./not-available.tsx";

export { default, handle } from "./not-available.tsx";

export function loader({ request, context }: Route.LoaderArgs) {
  const { pathname, search } = new URL(request.url);
  if (context.get(sessionContext).user === null) {
    throw redirect(`${siteMap.signIn}?ReturnUrl=${encodeURIComponent(`${pathname}${search}`)}`);
  }
  // Paths are compared without regard to letter case, as the router matches them.
  const asked = pathname.toLowerCase();
  if (notBuiltApplicantPages.some((page) => page.toLowerCase() === asked)) return notAvailable();
  throw data(null, { status: 404 });
}
