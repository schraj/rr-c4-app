import { type RouteConfig, route } from "@react-router/dev/routes";

// Legacy's addresses (DR-06); path matching ignores letter case, as React Router's does.
export default [route("login.aspx", "routes/login.tsx")] satisfies RouteConfig;
