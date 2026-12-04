// The web's only way to the API (A30): the client typed from api/openapi.json.
import createClient from "openapi-fetch";
import type { paths } from "./api-schema";

const baseUrl = () => process.env.API_URL ?? "http://127.0.0.1:3201";
const key = () => process.env.API_CLIENT_KEY ?? "";
// Must exceed the API's own worst case (about 6 s with the database hanging, A25).
export const API_TIMEOUT_MS = Number(process.env.API_TIMEOUT_MS ?? 7000);

let client: ReturnType<typeof createClient<paths>> | undefined;
const api = () => (client ??= createClient<paths>({ baseUrl: baseUrl() }));

export type Unavailable = { kind: "unavailable" };
const unavailable: Unavailable = { kind: "unavailable" };

export async function signIn(clientAddress: string, body: { name: string; password: string; remember: boolean }) {
  try {
    const { data, error, response } = await api().POST("/v1/sessions", {
      params: { header: { "x-api-key": key(), "x-client-address": clientAddress } },
      body,
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (data) return { kind: "signed-in" as const, ...data };
    if (response.status === 429) return { kind: "limited" as const };
    if (error?.code === "invalid") return { kind: "invalid" as const };
    return unavailable;
  } catch {
    return unavailable;
  }
}

export async function currentSession(clientAddress: string, ticket: string) {
  try {
    const { data, response } = await api().GET("/v1/session", {
      params: { header: { "x-api-key": key(), "x-client-address": clientAddress, "x-session-ticket": ticket } },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (data) return { kind: "signed-in" as const, name: data.name, renewed: data.ticket, expiresAt: data.expiresAt };
    if (response.status === 401) return { kind: "signed-out" as const };
    return unavailable;
  } catch {
    return unavailable;
  }
}

export async function health(timeoutMs = 5000) {
  try {
    const { data } = await api().GET("/v1/health", {
      params: { header: { "x-api-key": key() } },
      signal: AbortSignal.timeout(timeoutMs),
    });
    return data?.status === "healthy";
  } catch {
    return false;
  }
}
