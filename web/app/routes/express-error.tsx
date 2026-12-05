// Where server/express-errors.ts hands an error Express raised (A35): marked as handed off, the request throws its
// status, which the root's error boundary draws (the error page, or the not-found page for 404), with no script.
// Any other request, by any method or spelling, is answered as an unknown path: the not-found page (404).
import { data } from "react-router";
import { handedOffContext } from "../context.ts";
import type { Route } from "./+types/express-error";

function refuse({ params, context }: Route.LoaderArgs | Route.ActionArgs): never {
  throw data(null, { status: context.get(handedOffContext) ? Number(params.status) : 404 });
}

export const loader = refuse;
export const action = refuse;

export default function ExpressError() {
  return null;
}
