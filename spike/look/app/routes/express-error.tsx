import { data } from "react-router";
import type { Route } from "./+types/express-error";
// Renders an Express-level error through the root ErrorBoundary, so it gets the same stylesheets.
export function loader({ params }: Route.LoaderArgs): never {
  const status = Number(params.status) || 500;
  throw data(null, { status });
}
export default function ExpressError() { return null; }
