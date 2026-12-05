// Legacy's postback links (asp:LinkButton) and its image buttons' cross-page posts (DR-08, A21). Their click is
// handled by public/script-links.js, a classic script with no inline handler (A10): a link goes to its address
// (method "get") or posts to it (method "post"); a button posts its form to its address instead of the form's own.
// Without script, a link does nothing, and a button posts its form as the form says.

export type ScriptLinkMethod = "get" | "post";

// The link's own address does nothing when followed, as legacy's `javascript:__doPostBack(…)` does without script:
// no page, and no "#" added to the address. React writes any javascript: address out as one that throws, its own
// safeguard; a browser without script runs neither. With script, script-links.js cancels the click before the
// browser would follow it, and the CSP, with no 'unsafe-inline', would refuse it in any case.
const NO_NAVIGATION = "javascript:void(0)";

export function ScriptLink({
  to,
  method,
  fields,
  children,
}: {
  to: string;
  method: ScriptLinkMethod;
  /** Fields a post carries. */
  fields?: Record<string, string>;
  children: React.ReactNode;
}) {
  return (
    <a
      href={NO_NAVIGATION}
      data-script-link={method}
      data-to={to}
      data-fields={fields ? JSON.stringify(fields) : undefined}
    >
      {children}
    </a>
  );
}
