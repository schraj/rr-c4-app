import express from "express";
import { before, after } from "./server/frame.js";
const server = express();
before(server);
// A miss under /assets is an Express-level 404 (fallthrough: false): React Router never sees it.
server.use("/assets", express.static("build/client/assets", { immutable: true, maxAge: "1y", fallthrough: false }));
server.use(express.static("build/client", { maxAge: "1h" }));
const { app, rrHandler } = await import("./build/server/index.js");
server.use(app);
after(server, rrHandler);
const port = Number(process.env.PORT ?? 5310);
server.listen(port, "127.0.0.1", () => console.log(`look listening on ${port} pid ${process.pid}`));
