import { type RouteConfig, route, index } from "@react-router/dev/routes";
export default [
  index("routes/home.tsx"),
  route("login.aspx", "routes/login.tsx", { id: "login-enhanced" }),
  route("login-doc.aspx", "routes/login.tsx", { id: "login-doc" }),
  route("login-early.aspx", "routes/login-early.tsx"),
  route("create-early.aspx", "routes/create-early.tsx"),
] satisfies RouteConfig;
