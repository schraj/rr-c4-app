import express from "express";
import { createRequestHandler } from "@react-router/express";
import { RouterContextProvider } from "react-router";
import { nonceContext, clientIpContext } from "../app/context";
import { resetAll } from "../app/limiter";

export const app = express.Router();
app.post("/__reset", (_req, res) => { resetAll(); res.sendStatus(204); });
app.all(
  "/{*splat}",
  createRequestHandler({
    // @ts-expect-error virtual module provided by the React Router Vite plugin
    build: () => import("virtual:react-router/server-build"),
    getLoadContext(req, res) {
      const ctx = new RouterContextProvider();
      ctx.set(nonceContext, res.locals.nonce as string);
      ctx.set(clientIpContext, req.ip ?? "");
      return ctx;
    },
  }),
);
