// The error page (Error.aspx, S-01.07.01) at legacy's address: the type follows the reason in the query, as
// legacy's table gives it, "Unknown Error" otherwise. It is open to anyone and answers 200, without the frame.
import { requestValidation } from "../../server/validation/request-validation.ts";
import { ErrorPage } from "../components/error-page.tsx";
import { errorTypeOf, reasonOf } from "../error-page-text.ts";
import type { PageHandle } from "../site-map.ts";
import type { Route } from "./+types/error";

export const handle: PageHandle = { breadcrumb: "home" };

export const middleware: Route.MiddlewareFunction[] = [requestValidation("plain page")];

export function loader({ request }: Route.LoaderArgs) {
  return { type: errorTypeOf(reasonOf(new URL(request.url))) };
}

export default function ErrorRoute({ loaderData }: Route.ComponentProps) {
  return <ErrorPage type={loaderData.type} />;
}
