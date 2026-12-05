// Classes a thrown error once, before anything logs it, and logs it once (A11, docs/system-design.md section 4).
// React Router's handleError (app/entry.server.tsx) calls logError; nothing else logs an error.
import type { Logger } from "./logger.ts";

export interface RequestSummary {
  method: string;
  /** The request's own path; a query string, if present, is dropped here. */
  path: string;
}

/**
 * The path without its query string, with any segment holding "@" masked (no e-mail address is logged): written as
 * is, percent-encoded ("%40", which a segment that cannot be decoded as a whole still holds), or once decoded.
 */
function loggablePath(path: string): string {
  const withoutQuery = path.split("?", 1)[0] ?? "";
  return withoutQuery
    .split("/")
    .map((segment) => (/@|%40/i.test(segment) || decodeSafely(segment).includes("@") ? "[masked]" : segment))
    .join("/");
}

function decodeSafely(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

// A database message can echo the value that failed (error 2628 does), so it is replaced by its error number.
// tedious's errors keep Error's own name, so their class is read from the constructor.
const DATABASE_ERROR_CLASSES = new Set(["RequestError", "ConnectionError", "TransactionError"]);
function isDatabaseError(error: Error): error is Error & { number?: number; code?: string } {
  return DATABASE_ERROR_CLASSES.has(error.name) || DATABASE_ERROR_CLASSES.has(error.constructor.name);
}

function describe(error: unknown): { errorClass: string; message: string; stack: string | undefined } {
  if (!(error instanceof Error))
    return { errorClass: typeof error, message: "a value that is not an Error was thrown", stack: undefined };
  if (isDatabaseError(error)) {
    const errorClass = error.constructor.name;
    const message = `database error ${error.number ?? error.code ?? "unknown"}`;
    const frames = error.stack?.split("\n").slice(1).join("\n");
    return { errorClass, message, stack: frames ? `${errorClass}: ${message}\n${frames}` : undefined };
  }
  // An error raised for the request itself (a status of 400 to 599, such as the router's URIError for a path it
  // cannot decode) can quote the request in its message: only its class and status are kept.
  const status = httpStatusOf(error);
  if (status !== undefined) {
    const message = `request error ${status}`;
    const frames = error.stack?.split("\n").slice(1).join("\n");
    return { errorClass: error.name, message, stack: frames ? `${error.name}: ${message}\n${frames}` : undefined };
  }
  return {
    errorClass: error.name,
    message: maskAddresses(error.message),
    stack: error.stack && maskAddresses(error.stack),
  };
}

/** The error's own HTTP error status (400 to 599), if it carries one. */
export function httpStatusOf(error: unknown): number | undefined {
  const { status, statusCode } = (error ?? {}) as { status?: unknown; statusCode?: unknown };
  const given = typeof status === "number" ? status : statusCode;
  return typeof given === "number" && Number.isInteger(given) && given >= 400 && given <= 599 ? given : undefined;
}

// Anything shaped like an e-mail address left in another error's message or stack. A scoped package in a stack
// frame ("/@react-router/…") has nothing before its "@" and is kept.
const ADDRESS = /[^\s'"/()<>@]+@[^\s'"/()<>@]+/g;
function maskAddresses(text: string): string {
  return text.replace(ADDRESS, "[masked]");
}

export function logError(logger: Logger, error: unknown, request: RequestSummary): void {
  const { errorClass, message, stack } = describe(error);
  logger.error({ method: request.method, path: loggablePath(request.path), errorClass, stack }, message);
}
