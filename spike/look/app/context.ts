import { createContext } from "react-router";
// Per-request values handed from Express (server.js) to entry.server and actions.
export const nonceContext = createContext<string>("");
export const clientIpContext = createContext<string>("");
