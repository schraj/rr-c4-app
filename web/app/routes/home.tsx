// The home page (Default.aspx, S-01.04.03): legacy's three image buttons as text buttons with the same names
// (D-25). Without script each posts the home page to itself, which shows it again, as legacy's do (A21); with
// script, public/script-links.js posts to the button's destination (DR-08).
import { requestValidation } from "../../server/validation/request-validation.ts";
import { siteMap, type PageHandle } from "../site-map.ts";
import type { Route } from "./+types/home";

export const handle: PageHandle = { breadcrumb: "home" };

// Legacy's home page is one of its common pages (ApplicationPage), A17 and A26.
export const middleware: Route.MiddlewareFunction[] = [requestValidation("common page")];

// A post to "/" shows the home page again (Default.aspx.cs has an empty Page_Load).
export function action() {
  return null;
}

export default function Home() {
  return (
    <main>
      <title>Recruitments</title>
      <form method="post" action={siteMap.home}>
        <p>
          <button
            type="submit"
            data-script-link="post"
            data-to={siteMap.viewPositions}
            aria-labelledby="view-positions"
            aria-describedby="view-positions-description"
          >
            <span id="view-positions">View Positions</span>
            <br />
            <span id="view-positions-description">View all available positions here.</span>
          </button>
        </p>
        <p>
          <button type="submit" data-script-link="post" data-to={siteMap.adminFunctions}>
            Admin Functions
          </button>
        </p>
        <p>
          <button type="submit" data-script-link="post" data-to={siteMap.committeeReview}>
            Committee Review
          </button>
        </p>
      </form>
      <p>
        <a href={siteMap.createAccount}>New User?</a>
      </p>
    </main>
  );
}
