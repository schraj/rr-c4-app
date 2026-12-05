// Raising an error where Express would, for the tests of A35 and A11: a middleware of the test's own is put into the
// production server's router stack just before React Router's page handler, so the error travels the production
// chain to the one Express error handler. Production code has no hook for this.
import type { Express, RequestHandler } from "express";

interface Layer {
  route?: { path: string };
}

/** Inserts `middleware` just before the page handler (the route "/{*splat}") of a server createServer built. */
export function insertBeforePages(app: Express, middleware: RequestHandler): void {
  app.use(middleware);
  const stack = (app.router as unknown as { stack: Layer[] }).stack;
  const inserted = stack.pop();
  const pages = stack.findIndex((layer) => layer.route?.path === "/{*splat}");
  if (inserted === undefined || pages < 0) throw new Error("setup: React Router's page handler is not in the stack");
  stack.splice(pages, 0, inserted);
}

/** A middleware that raises `error` for the requests `when` selects, and lets the others pass. */
export function raising(error: () => unknown, when: (path: string) => boolean = () => true): RequestHandler {
  return (req, _res, next) => (when(req.path) ? next(error()) : next());
}
