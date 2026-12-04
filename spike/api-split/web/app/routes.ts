import { type RouteConfig, route, index } from "@react-router/dev/routes";
export default [
  index("routes/home.tsx"),
  route("login.aspx", "routes/login.tsx"),
  route("logout.aspx", "routes/logout.tsx"),
] satisfies RouteConfig;
