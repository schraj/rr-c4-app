import { type RouteConfig, route } from "@react-router/dev/routes";

// Legacy's addresses without .aspx (DR-13); path matching ignores letter case, as React Router's does.
export default [route("login", "routes/login.tsx")] satisfies RouteConfig;
