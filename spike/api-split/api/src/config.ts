export type Config = { clientKey: string; ticketSecret: string; testRoutes: boolean; host: string; port: number };
const EXAMPLE = "change-me-change-me-change-me-change-me";
export function loadConfig(env = process.env): Config {
  const clientKey = env.API_CLIENT_KEY ?? "";
  const ticketSecret = env.TICKET_SECRET ?? "";
  if (clientKey.length < 32 || clientKey === EXAMPLE) throw new Error("API_CLIENT_KEY must be set (32+ characters, not the example value)");
  if (ticketSecret.length < 32 || ticketSecret === EXAMPLE) throw new Error("TICKET_SECRET must be set (32+ characters, not the example value)");
  return {
    clientKey,
    ticketSecret,
    testRoutes: env.TEST_ROUTES_ENABLED === "true",
    host: env.API_HOST || "127.0.0.1",
    port: Number(env.API_PORT ?? 3201),
  };
}
