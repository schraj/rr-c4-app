import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  useMatches,
  useRouteLoaderData,
} from "react-router";
import simpleCss from "simpledotcss/simple.css?url";
import type { Route } from "./+types/root";
import behaviourCss from "./behaviour.css?url";
import { Breadcrumb } from "./components/breadcrumb.tsx";
import { Footer } from "./components/footer.tsx";
import { Header } from "./components/header.tsx";
import { createContext, useContext } from "react";
import { ErrorPage } from "./components/error-page.tsx";
import { contactEmailContext, nonceContext, sessionContext } from "./context.ts";
import { UNKNOWN_ERROR } from "./error-page-text.ts";
import { shownName } from "./header-name.ts";
import type { PageHandle } from "./site-map.ts";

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

// Every page reads who is signed in from the session cookie alone, never from the database (D-20, A25); the frame
// reads nothing else but configuration.
export async function loader({ context }: Route.LoaderArgs) {
  const user = context.get(sessionContext).user;
  if (user !== null) { const { coreContext } = await import("./context.ts"); if (!(await context.get(coreContext).checkDatabase())) throw new Error("database down"); }
  return {
    nonce: context.get(nonceContext),
    signedInName: user === null ? null : shownName(user.name),
    contactEmail: context.get(contactEmailContext),
  };
}

/** The CSP nonce of this response, for the classic scripts a page adds (A10). */
export function useNonce(): string {
  return useRouteLoaderData<typeof loader>("root")?.nonce ?? "";
}

/**
 * Whether the page is an error Express raised (A35). entry.server.tsx provides it from the load context; such a page
 * has no script, since hydrating it would draw the not-found page in its place (spike SPK-05).
 */
export const HandedOff = createContext(false);

export function Layout({ children }: { children: React.ReactNode }) {
  const handedOff = useContext(HandedOff);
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
        {!handedOff && (
          <>
            <ScrollRestoration />
            <Scripts />
          </>
        )}
      </body>
    </html>
  );
}

// The frame (MasterPage.master, DR-08): the header and its menu, the breadcrumb of the page's route (its handle),
// the page, and the footer. Legacy's postback links work through script-links.js. A route whose handle says so (the
// error page) is drawn without it.
export default function App({ loaderData }: Route.ComponentProps) {
  const handle = useMatches()
    .map((match) => match.handle as PageHandle | undefined)
    .findLast((found) => found !== undefined);
  if (handle !== undefined && "frame" in handle) return <Outlet />;
  const page = handle?.breadcrumb;
  return (
    <>
      <Header signedInName={loaderData.signedInName} />
      {page !== undefined && <Breadcrumb page={page} />}
      <Outlet />
      <Footer contactEmail={loaderData.contactEmail} />
      <script src="/script-links.js" nonce={loaderData.nonce} suppressHydrationWarning />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  // The not-found page has no frame, as legacy's own not-found answer is the framework's page, outside its master
  // page (Web.config:90).
  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <main>
        <title>Page not found</title>
        <p>The page you asked for does not exist.</p>
      </main>
    );
  }
  // An unexpected error, and a request refused by request validation, show only the error page, with no detail
  // (A11, A17, S-01.07.01).
  return <ErrorPage type={UNKNOWN_ERROR} />;
}
