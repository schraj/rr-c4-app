// Legacy's request validation and request limit, in front of every page route (A17, A26). Each page route lists
// requestValidation in its `middleware`, after any guard of its own, as legacy's order is; static files, /health,
// /favicon.ico and unknown paths never reach it. Before any action runs:
//   - a body larger than legacy's limit is refused (A26). On legacy's common pages (ApplicationPage: the home and
//     creation pages), the framework error this raises is turned into the error page "Session Expiration"
//     (Old_App_Code/ApplicationPage.cs:48-69), so the visitor is sent there; on any other page it is an unexpected
//     error: logged, and the error page "Unknown Error" with status 500 (A11);
//   - a query value or form field holding markup-like text, by core's rule, gets the error page "Unknown Error" with
//     status 500. A thrown response is not passed to handleError, so the refusal is not logged (A11).
import { data, redirect, type MiddlewareFunction } from "react-router";
import { siteMap } from "../../app/site-map.ts";
import { isDangerousRequestValue } from "../core/index.ts";

/** Legacy's request limit, Web.config:140 maxRequestLength="11000", in KB of 1,024 bytes. */
export const BODY_LIMIT_BYTES = 11_000 * 1024;

/** A body over BODY_LIMIT_BYTES: what ASP.NET raises as "Maximum request length exceeded." */
export class BodyTooLargeError extends Error {
  constructor() {
    super(`request body over ${BODY_LIMIT_BYTES} bytes`);
    this.name = "BodyTooLargeError";
  }
}

/** Whether the page is one of legacy's common pages, which turn a framework error into "Session Expiration". */
export type PageKind = "common page" | "plain page";

const FORM_TYPES = /^(?:application\/x-www-form-urlencoded|multipart\/form-data)\b/i;

/**
 * The body, read from a copy of the request so that the action can still read it, or BodyTooLargeError. Express's body
 * parsers would hold the limit, but they consume the stream React Router reads, so the size is counted here.
 */
async function readBody(request: Request) {
  if (Number(request.headers.get("content-length")) > BODY_LIMIT_BYTES) throw new BodyTooLargeError();
  const reader = request.clone().body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const read = await reader?.read();
    if (read === undefined || read.done) break;
    size += read.value.byteLength;
    if (size > BODY_LIMIT_BYTES) {
      await reader?.cancel();
      throw new BodyTooLargeError();
    }
    chunks.push(read.value);
  }
  return Buffer.concat(chunks);
}

/** The form's fields, or none when the body is not a form, as legacy's Request.Form is empty then. */
async function formValues(request: Request): Promise<string[]> {
  const body = await readBody(request);
  const type = request.headers.get("content-type") ?? "";
  if (!FORM_TYPES.test(type)) return [];
  const form = await new Response(body, { headers: { "content-type": type } }).formData();
  return [...form.values()].filter((value) => typeof value === "string");
}

/** The middleware for a page route of this kind. */
export function requestValidation(page: PageKind): MiddlewareFunction<Response> {
  return async ({ request }, next) => {
    let fields: string[] = [];
    if (request.body !== null) {
      try {
        fields = await formValues(request);
      } catch (error) {
        if (!(error instanceof BodyTooLargeError)) throw error;
        // The rest of the body is read and dropped before the answer, as IIS reads it: a browser still sending it
        // would otherwise see the connection cut, not the answer.
        await request.body.pipeTo(new WritableStream()).catch(() => {});
        if (page === "common page") throw redirect(`${siteMap.error}?reason=session`);
        throw error;
      }
    }
    const query = [...new URL(request.url).searchParams.values()];
    if ([...query, ...fields].some(isDangerousRequestValue)) throw data(null, { status: 500 });
    return next();
  };
}
