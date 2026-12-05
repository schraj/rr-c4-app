import { type RouteConfig, route } from "@react-router/dev/routes";
import { notBuilt, siteMap } from "./site-map.ts";

// Legacy's addresses without .aspx (DR-13); path matching ignores letter case, as React Router's does.
// The home page is a route of its own, not an index route, so that a post to "/" reaches its action (A21).
// Each destination the site map lists as not built is a route of its own to the "not available" page, so that any
// other unknown path stays not found (A22, DR-08).
export default [
  route(siteMap.home, "routes/home.tsx", { id: "home" }),
  route(siteMap.signIn, "routes/login.tsx"),
  route(siteMap.createAccount, "routes/create-user.tsx"),
  route(siteMap.signOut, "routes/logout.tsx"),
  route(siteMap.error, "routes/error.tsx"),
  // Reached only by server/express-errors.ts's hand-off; a direct request is answered as an unknown path (A35).
  route("__express-error/:status", "routes/express-error.tsx"),
  route("Applicant/*", "routes/applicant.tsx"),
  route(siteMap.committeeReview, "routes/home.tsx", { id: "bite-review" }),
  ...notBuilt.filter((p) => p !== siteMap.committeeReview).map((path) => route(path, "routes/not-available.tsx", { id: `not-available${path}` })),
] satisfies RouteConfig;
