import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  useRouteLoaderData,
} from "react-router";
import simpleCss from "simpledotcss/simple.css?url";
import type { Route } from "./+types/root";
import behaviourCss from "./behaviour.css?url";
import { Header } from "./components/header.tsx";
import { nonceContext, sessionContext } from "./context.ts";
import { ERROR_HELP, ERROR_TYPE_PREFIX, HOME_LINK_TEXT, HOME_PATH, UNKNOWN_ERROR } from "./error-page-text.ts";
import { shownName } from "./header-name.ts";

// The two stylesheets of every page (DR-12): Simple.css's default theme, and the five behaviour rules.
export const links: Route.LinksFunction = () => [
  { rel: "stylesheet", href: simpleCss },
  { rel: "stylesheet", href: behaviourCss },
];

// A sign-in more than 60 minutes old is renewed on any request React Router handles (pages, actions, data). The
// middleware runs only after React Router's cross-site check, so a refused post renews nothing (A8).
export const middleware: Route.MiddlewareFunction[] = [
  async ({ context }, next) => {
    await context.get(sessionContext).renewIfDue();
    return next();
  },
];

// Every page reads who is signed in from the session cookie alone, never from the database (D-20, A25).
export function loader({ context }: Route.LoaderArgs) {
  const user = context.get(sessionContext).user;
  return { nonce: context.get(nonceContext), signedInName: user === null ? null : shownName(user.name) };
}

/** The CSP nonce of this response, for the classic scripts a page adds (A10). */
export function useNonce(): string {
  return useRouteLoaderData<typeof loader>("root")?.nonce ?? "";
}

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

// The frame: the header and its menu, then the page. Legacy's postback links work through script-links.js.
export default function App({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <Header signedInName={loaderData.signedInName} />
      <Outlet />
      <script src="/script-links.js" nonce={loaderData.nonce} suppressHydrationWarning />
    </>
  );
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
