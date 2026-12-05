// "Not available in this version" (DR-08, A22): what every link to a feature this version does not build answers,
// inside the frame, with status 404 and a title of its own, so that nobody takes it for the feature itself. A POST
// answers as a GET does, since the home buttons post to their destinations (section 6). The page is returned, not
// thrown, so that it is drawn inside the frame rather than by the error boundary.
import { data } from "react-router";
import { requestValidation } from "../../server/validation/request-validation.ts";
import { NOT_AVAILABLE_TITLE, type PageHandle } from "../site-map.ts";
import type { Route } from "./+types/not-available";

export const handle: PageHandle = { breadcrumb: "notAvailable" };

// Its GET and the post the home buttons send (A17).
export const middleware: Route.MiddlewareFunction[] = [requestValidation("plain page")];

/** The answer of every unbuilt destination: the page below, with status 404. */
export function notAvailable() {
  return data(null, { status: 404 });
}

export const loader = notAvailable;
export const action = notAvailable;

export default function NotAvailable() {
  return (
    <main>
      <title>{NOT_AVAILABLE_TITLE}</title>
      <p>{NOT_AVAILABLE_TITLE}</p>
    </main>
  );
}
