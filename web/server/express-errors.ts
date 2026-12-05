// The only Express error handler (A35, docs/system-design.md section 4): an error Express raises in a middleware
// before React Router is logged once, with the request's own path, then handed to React Router's root as a GET of
// /__express-error/:status, so that it gets the error page with the two stylesheets and helmet's headers rather
// than Express's default page, which sets a CSP of its own. The hand-off cannot loop or fall through: if it fails,
// the answer is a fixed plain text.
import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import { ERROR_HELP, ERROR_TYPE_PREFIX, HOME_LINK_TEXT, HOME_PATH, UNKNOWN_ERROR } from "../app/error-page-text.ts";
import { logError } from "./errors.ts";
import type { Logger } from "./logger.ts";

const HANDED_OFF = "handedOff";

/** Whether this response belongs to an error already handed to React Router; server/app.ts puts it in the load context. */
export function isHandedOff(res: Response): boolean {
  return res.locals[HANDED_OFF] === true;
}

/** The last resort: the error page's sentences as plain text (section 6). */
export const PLAIN_ERROR = `${ERROR_TYPE_PREFIX} ${UNKNOWN_ERROR}\n${ERROR_HELP}\n${HOME_LINK_TEXT}: ${HOME_PATH}\n`;

function answerPlainError(res: Response): void {
  // Part of another answer has gone out already: the transfer is cut, never completed (A11).
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.status(500).type("text/plain").send(PLAIN_ERROR);
}

/** The status the error page answers with: the error's own, when it is an HTTP error status, otherwise 500. */
function statusOf(error: unknown): number {
  const { status, statusCode } = (error ?? {}) as { status?: unknown; statusCode?: unknown };
  const given = typeof status === "number" ? status : statusCode;
  return typeof given === "number" && Number.isInteger(given) && given >= 400 && given <= 599 ? given : 500;
}

/** The handler, given the logger and React Router's request handler (server/app.ts). */
export function expressErrorHandler({ logger, pages }: { logger: Logger; pages: RequestHandler }): ErrorRequestHandler {
  // Express knows an error handler by its four parameters; `next` is never called, so nothing falls through.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the fourth parameter marks an error handler
  return (error, req, res, _next) => {
    // (1) A request already handed off is never handed off again.
    if (isHandedOff(res)) {
      answerPlainError(res);
      return;
    }
    // (2) Logged once, with the request's own method and path (A11).
    logError(logger, error, { method: req.method, path: req.originalUrl });
    // (3) Headers already sent: the client must see an interrupted transfer.
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.status(500).type("text/plain").send(`${PLAIN_ERROR}${error instanceof Error ? `${error.message}\n${error.stack}` : ""}`);
    return;
    // (4) The hand-off, always as a GET; a failure inside it gets the plain text, never `next`.
    res.locals[HANDED_OFF] = true;
    req.method = "GET";
    req.url = req.originalUrl = `/__express-error/${statusOf(error)}`;
    let fellBack = false;
    const fallBack = () => {
      if (fellBack) return;
      fellBack = true;
      answerPlainError(res);
    };
    Promise.resolve(pages(req, res, fallBack)).catch(fallBack);
  };
}
