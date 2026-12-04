// The server build React Router's Vite plugin provides to the bundle (server/app.ts).
declare module "virtual:react-router/server-build" {
  const build: unknown;
  export = build;
}
