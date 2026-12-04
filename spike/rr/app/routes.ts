import { type RouteConfig, route, index } from "@react-router/dev/routes";
export default [
  index("routes/home.tsx"),
  route("login.aspx", "routes/login.tsx", { id: "login-enhanced" }),
  route("login-doc.aspx", "routes/login.tsx", { id: "login-doc" }),
] satisfies RouteConfig;
