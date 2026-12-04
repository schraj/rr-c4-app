import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { ErrorBody, HealthResponse, ServiceHeaders, SessionHeaders, SessionResponse, SignInRequest, SignInResponse } from "./schemas.js";

const json = <T>(schema: T) => ({ "application/json": { schema } });
const err = (description: string) => ({ description, content: json(ErrorBody) });

export function buildDocument() {
  const r = new OpenAPIRegistry();
  r.registerPath({
    method: "post",
    path: "/v1/sessions",
    operationId: "signIn",
    request: { headers: ServiceHeaders, body: { content: json(SignInRequest), required: true } },
    responses: {
      201: { description: "signed in", content: json(SignInResponse) },
      400: err("malformed request"),
      401: err("wrong name or password (invalid), or missing/wrong key (unauthenticated)"),
      403: err("request carried an Origin header"),
      429: err("attempt limit reached"),
      503: err("a dependency is unavailable"),
    },
  });
  r.registerPath({
    method: "get",
    path: "/v1/session",
    operationId: "currentSession",
    request: { headers: SessionHeaders },
    responses: {
      200: { description: "the ticket is valid", content: json(SessionResponse) },
      401: err("ticket invalid or expired (signed-out), or missing/wrong key"),
      403: err("request carried an Origin header"),
    },
  });
  r.registerPath({
    method: "get",
    path: "/v1/health",
    operationId: "health",
    request: { headers: ServiceHeaders },
    responses: { 200: { description: "healthy", content: json(HealthResponse) }, 503: err("unhealthy") },
  });
  return new OpenApiGeneratorV31(r.definitions).generateDocument({
    openapi: "3.1.0",
    info: { title: "rr-c4 spike API", version: "1" },
  });
}
