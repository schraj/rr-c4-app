import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
const config = loadConfig();
const server = createApp({ config }).listen(config.port, config.host, () => {
  const a = server.address();
  console.log(`api listening ${typeof a === "object" && a ? `${a.address}:${a.port}` : a} pid ${process.pid}`);
});
