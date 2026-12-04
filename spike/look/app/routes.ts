import { type RouteConfig, route, index } from "@react-router/dev/routes";
export default [
  index("routes/home.tsx"),
  route("login.aspx", "routes/login.tsx"),
  route("CreateAccount.aspx", "routes/create.tsx"),
  route("not-available", "routes/not-available.tsx"),
  route("applicant-demo", "routes/applicant-demo.tsx"),
  route("error-demo", "routes/error-demo.tsx"),
  route("broken-link", "routes/broken-link.tsx"),
  // Target of the Express-level error handler in "routed" mode (server/app.ts).
  route("__express-error/:status", "routes/express-error.tsx"),
] satisfies RouteConfig;
