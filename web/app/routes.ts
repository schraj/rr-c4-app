import { type RouteConfig, route } from "@react-router/dev/routes";

// Legacy's addresses without .aspx (DR-13); path matching ignores letter case, as React Router's does.
// The home page is a route of its own, not an index route, so that a post to "/" reaches its action (A21).
export default [
  route("/", "routes/home.tsx", { id: "home" }),
  route("login", "routes/login.tsx"),
  route("Login/CreateUser", "routes/create-user.tsx"),
  route("logout", "routes/logout.tsx"),
  route("Applicant/*", "routes/applicant.tsx"),
] satisfies RouteConfig;
