// The /v1 contract: zod schemas used both to validate requests at run time and
// to generate openapi.json (src/openapi.ts). One source of truth.
import { z } from "zod";

export const ErrorBody = z
  .object({ code: z.enum(["bad-request", "unauthenticated", "forbidden-origin", "invalid", "limited", "signed-out", "unavailable", "error"]) })
  .meta({ id: "Error" });

export const SignInRequest = z
  .object({
    name: z.string().min(1).max(4000),
    password: z.string().min(1),
    remember: z.boolean(),
  })
  .meta({ id: "SignInRequest" });

export const SignInResponse = z
  .object({
    ticket: z.string(),
    name: z.string(),
    // milliseconds since the epoch when the ticket lapses if never renewed; null = not remembered (browser-session cookie)
    expiresAt: z.number().int().nullable(),
  })
  .meta({ id: "SignInResponse" });

export const SessionResponse = z
  .object({
    name: z.string(),
    remember: z.boolean(),
    // a renewed ticket when the presented one is over 60 minutes old, otherwise null
    ticket: z.string().nullable(),
    expiresAt: z.number().int().nullable(),
  })
  .meta({ id: "SessionResponse" });

export const HealthResponse = z.object({ status: z.literal("healthy") }).meta({ id: "Health" });

export const ServiceHeaders = z.object({
  "x-api-key": z.string(),
  "x-client-address": z.string().optional(),
});
export const SessionHeaders = ServiceHeaders.extend({ "x-session-ticket": z.string() });
