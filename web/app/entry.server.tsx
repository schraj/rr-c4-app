import { PassThrough } from "node:stream";
import { createReadableStreamFromReadable } from "@react-router/node";
import { renderToPipeableStream } from "react-dom/server";
import {
  ServerRouter,
  isRouteErrorResponse,
  type EntryContext,
  type HandleErrorFunction,
  type RouterContextProvider,
} from "react-router";
import { logError } from "../server/errors.ts";
import { handedOffContext, loggerContext, nonceContext } from "./context.ts";
import { HandedOff } from "./root.tsx";

export const streamTimeout = 5_000;

// Every page is rendered completely before it is sent, so a status set while rendering still applies.
export default function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  loadContext: RouterContextProvider,
) {
  const nonce = loadContext.get(nonceContext);
  return new Promise<Response>((resolve, reject) => {
    const { pipe, abort } = renderToPipeableStream(
      <HandedOff value={loadContext.get(handedOffContext)}>
        <ServerRouter context={routerContext} url={request.url} nonce={nonce} />
      </HandedOff>,
      {
        nonce,
        onAllReady() {
          const body = new PassThrough();
          responseHeaders.set("Content-Type", "text/html; charset=utf-8");
          pipe(body);
          resolve(
            new Response(createReadableStreamFromReadable(body), {
              headers: responseHeaders,
              status: responseStatusCode,
            }),
          );
        },
        onShellError: reject,
        onError() {
          responseStatusCode = 500;
        },
      },
    );
    setTimeout(abort, streamTimeout + 1000).unref();
  });
}

// Called by React Router for an error thrown in a middleware, a loader, an action or while rendering, and for a path
// that matches no route. A response (a 404, a request-validation refusal) is not an error to log, as legacy's log
// filters them; nor is anything that goes wrong while drawing an error Express raised, which server/express-errors.ts
// has logged already (A11).
export const handleError: HandleErrorFunction = (error, { request, context }) => {
  if (request.signal.aborted || isRouteErrorResponse(error) || context.get(handedOffContext)) return;
  logError(context.get(loggerContext), error, { method: request.method, path: new URL(request.url).pathname });
};
