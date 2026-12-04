import { createContext } from "react-router";
// Per-request values handed from Express (server.js) to entry.server, loaders and actions.
export const nonceContext = createContext<string>("");
// The TCP peer address of the visitor's connection (trust proxy off; X-Forwarded-For never read).
export const clientIpContext = createContext<string>("");
