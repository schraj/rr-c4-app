import { Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse, useMatches } from "react-router";
import type { Route } from "./+types/root";
import simpleCss from "simpledotcss/simple.css?url";
import behaviourCss from "./behaviour.css?url";
import { Frame } from "./frame";

export const links: Route.LinksFunction = () => [
  { rel: "stylesheet", href: simpleCss },
  { rel: "stylesheet", href: behaviourCss },
];

export function Layout({ children }: { children: React.ReactNode }) {
  // An Express-level error is rendered here under a URL the client router does not know;
  // without scripts the page is not hydrated, so it keeps what the server rendered.
  const expressError = useMatches().some((m) => m.id === "routes/express-error");
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>Recruitments</title>
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        {!expressError && <ScrollRestoration />}
        {!expressError && <Scripts />}
      </body>
    </html>
  );
}

export default function App() { return <Outlet />; }

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (isRouteErrorResponse(error) && error.status === 404) {
    return <Frame crumb="Not found"><h1>Page not found</h1><p>The page you asked for does not exist.</p></Frame>;
  }
  const type = isRouteErrorResponse(error) ? `HTTP ${error.status}` : error instanceof Error ? error.name : "Unknown";
  // The error page has no menu and no breadcrumb (S-01.07.01).
  return (
    <>
      <header><p>Recruitments</p></header>
      <main><p>ERROR</p><p>An Error Has Occured Of Type: {type}</p></main>
    </>
  );
}
