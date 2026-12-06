// Signing out (S-01.03.01): the "Logout" menu link posts here. This browser's sign-in cookie is cleared, never
// renewed, and the visitor goes to the home page on this site, not to the configured log-out page (Web.config:62).
import { data, redirect } from "react-router";
import { requestValidation } from "../../server/validation/request-validation.ts";
import { sessionContext } from "../context.ts";
import { siteMap } from "../site-map.ts";
import type { Route } from "./+types/logout";

export const middleware: Route.MiddlewareFunction[] = [requestValidation("plain page")];

// Only a post signs out; any other request is an unknown page.
export function loader() {
  throw data(null, { status: 404 });
}

export async function action({ request, context }: Route.ActionArgs) {
  // React Router calls the action for every method but GET and HEAD; only a post signs out.
  if (request.method !== "POST") throw data(null, { status: 404 });
  await context.get(sessionContext).signOut();
  return redirect(siteMap.home);
}

export default function Logout() {
  return null;
}
