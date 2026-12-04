import express from "express";
import { createRequestHandler } from "@react-router/express";
import { RouterContextProvider } from "react-router";
import { nonceContext, clientIpContext } from "../app/context";
import { health } from "../app/server/api";

export const app = express.Router();
app.get("/health", async (_req, res) => {
  const t0 = performance.now();
  const ok = await health(5000);
  res.status(ok ? 200 : 503).json(ok ? { status: "healthy" } : { status: "unhealthy", failing: ["api"], ms: Math.round(performance.now() - t0) });
});
app.all(
  "/{*splat}",
  createRequestHandler({
    build: () => import("virtual:react-router/server-build"),
    getLoadContext(req, res) {
      const ctx = new RouterContextProvider();
      ctx.set(nonceContext, res.locals.nonce as string);
      ctx.set(clientIpContext, req.socket.remoteAddress ?? "");
      return ctx;
    },
  }),
);
