import { defineConfig } from "@playwright/test";
const launchOptions = { args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"] };
export default defineConfig({
  testDir: ".",
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "results.json" }]],
  use: { browserName: "chromium", launchOptions },
  projects: [
    { name: "rr-enhanced", use: { baseURL: "http://127.0.0.1:3101" }, metadata: { path: "/login.aspx" } },
    { name: "rr-reloadDocument", use: { baseURL: "http://127.0.0.1:3101" }, metadata: { path: "/login-doc.aspx" } },
    { name: "plain-ssr", use: { baseURL: "http://127.0.0.1:3102" }, metadata: { path: "/login.aspx" } },
    { name: "spa", use: { baseURL: "http://127.0.0.1:3103" }, metadata: { path: "/login.aspx" } },
  ],
});
