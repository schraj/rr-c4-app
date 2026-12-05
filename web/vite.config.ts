import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

// The footer's version (app/version.ts): legacy's "2.<year>.<month>.<day>" of the build, without leading zeros. Legacy
// takes the date of its build from the linker; here the build writes it, in UTC, once for both bundles.
const built = new Date();
const BUILD_VERSION = `2.${built.getUTCFullYear()}.${built.getUTCMonth() + 1}.${built.getUTCDate()}`;

// The server bundle's entry is server/app.ts, so the load-context keys in app/context.ts are one module
// instance on both sides of the request handler (spike SPK-01). Vite 8 reads the SSR input only here.
export default defineConfig({
  define: { __BUILD_VERSION__: JSON.stringify(BUILD_VERSION) },
  environments: { ssr: { build: { rolldownOptions: { input: "./server/app.ts" } } } },
  plugins: [reactRouter()],
});
