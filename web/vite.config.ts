import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

// The server bundle's entry is server/app.ts, so the load-context keys in app/context.ts are one module
// instance on both sides of the request handler (spike SPK-01). Vite 8 reads the SSR input only here.
export default defineConfig({
  environments: { ssr: { build: { rolldownOptions: { input: "./server/app.ts" } } } },
  plugins: [reactRouter()],
});
