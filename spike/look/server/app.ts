import express from "express";
import { createRequestHandler } from "@react-router/express";
import { RouterContextProvider } from "react-router";
import { nonceContext } from "../app/context";

export const rrHandler = createRequestHandler({
  // @ts-expect-error virtual module provided by the React Router Vite plugin
  build: () => import("virtual:react-router/server-build"),
  getLoadContext(_req, res) {
    const ctx = new RouterContextProvider();
    ctx.set(nonceContext, res.locals.nonce as string);
    return ctx;
  },
});
export const app = express.Router();
app.all("/{*splat}", rrHandler);
