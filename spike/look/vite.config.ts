import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";
// Server bundle entry is server/app.ts (custom Express server pattern), so the
// context keys used by getLoadContext and by the app are one module instance.
export default defineConfig({
  environments: { ssr: { build: { rolldownOptions: { input: "./server/app.ts" } } } },
  plugins: [reactRouter()],
});
