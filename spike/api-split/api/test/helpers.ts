import { createApp } from "../src/app.js";
export const KEY = "k".repeat(40);
export const SECRET = "s".repeat(40);
export const config = { clientKey: KEY, ticketSecret: SECRET, testRoutes: true, host: "127.0.0.1", port: 0 };
export const makeApp = (now?: () => number) => createApp({ config, now });
