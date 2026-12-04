import { Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse } from "react-router";
import simpleCss from "simpledotcss/simple.css?url";
import type { Route } from "./+types/root";
import behaviourCss from "./behaviour.css?url";
import { ERROR_HELP, ERROR_TYPE_PREFIX, HOME_LINK_TEXT, HOME_PATH, UNKNOWN_ERROR } from "./error-page-text.ts";

// The two stylesheets of every page (DR-12): Simple.css's default theme, and the five behaviour rules.
export const links: Route.LinksFunction = () => [
  { rel: "stylesheet", href: simpleCss },
  { rel: "stylesheet", href: behaviourCss },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <main>
        <title>Page not found</title>
        <p>The page you asked for does not exist.</p>
      </main>
    );
  }
  // An unexpected error shows only the error page, with no detail (A11, S-01.07.01).
  return (
    <>
      <title>Recruitments Error Page</title>
      <header>
        <p>Recruitments</p>
      </header>
      <main>
        <p>ERROR</p>
        <p>
          {ERROR_TYPE_PREFIX} {UNKNOWN_ERROR}
        </p>
        <p>{ERROR_HELP}</p>
        <p>
          <a href={HOME_PATH}>{HOME_LINK_TEXT}</a>
        </p>
      </main>
    </>
  );
}
