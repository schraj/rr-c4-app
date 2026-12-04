import type { Route } from "./+types/broken-link";
import { Frame } from "../frame";
// Negative control: links a stylesheet that does not exist; the request check must fail here.
export const links: Route.LinksFunction = () => [{ rel: "stylesheet", href: "/assets/does-not-exist.css" }];
export default function BrokenLink() { return <Frame crumb="Broken"><p>This page links a missing stylesheet.</p></Frame>; }
