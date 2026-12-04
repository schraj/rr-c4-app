import http from "node:http";
import express from "express";
import { createRequestHandler } from "@react-router/express";
import { RouterContextProvider } from "react-router";
import { before, after } from "./server/frame.js";
const port = Number(process.env.PORT ?? 5311);
const server = express();
const httpServer = http.createServer(server);
before(server);
const vite = await (await import("vite")).createServer({ server: { middlewareMode: true, hmr: { server: httpServer } } });
server.use(vite.middlewares);
server.use("/assets", (_req, _res, next) => next(Object.assign(new Error("not found"), { status: 404 })));
const rrHandler = createRequestHandler({
  build: () => vite.ssrLoadModule("virtual:react-router/server-build"),
  async getLoadContext(_req, res) {
    const { nonceContext } = await vite.ssrLoadModule("./app/context.ts");
    const ctx = new RouterContextProvider();
    ctx.set(nonceContext, res.locals.nonce);
    return ctx;
  },
});
server.all("/{*splat}", rrHandler);
after(server, rrHandler);
httpServer.listen(port, "127.0.0.1", () => console.log(`look dev listening on ${port} pid ${process.pid}`));
