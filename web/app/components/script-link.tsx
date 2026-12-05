// Legacy's postback links (asp:LinkButton) and its image buttons' cross-page posts (DR-08, A21). Their click is
// handled by public/script-links.js, a classic script with no inline handler (A10): a link goes to its address
// (method "get") or posts to it (method "post"); a button posts its form to its address instead of the form's own.
// Without script, a link does nothing, and a button posts its form as the form says.

export type ScriptLinkMethod = "get" | "post";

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
    <a href={method === "get" ? to : "#"} data-script-link={method} data-to={to} data-fields={fields ? JSON.stringify(fields) : undefined}>
      {children}
    </a>
  );
}
