import { Link } from "react-router";
// Legacy's visitor menu (five items) and a signed-in applicant menu.
const MENUS = {
  visitor: {
    trigger: "Welcome: View Login Options",
    items: [
      ["/login.aspx", "Sign In (Existing Users)"],
      ["/CreateAccount.aspx", "Create Account (New Applicants)"],
      ["/not-available?forgot", "Forgot Password"],
      ["/not-available?admin", "Admin Functions"],
      ["/not-available?questions", "Questions or Comments?"],
    ],
  },
  applicant: {
    trigger: "Welcome: rr-c4-overlay Applicant",
    items: [
      ["/not-available?applications", "My Applications"],
      ["/not-available?questions", "Questions or Comments?"],
      ["/?logout", "Logout"],
    ],
  },
} as const;
// The page frame: header (title, organisation, breadcrumb, welcome menu), main, footer.
export function Frame({ crumb, menu = "visitor", children }: { crumb: string; menu?: keyof typeof MENUS; children: React.ReactNode }) {
  const m = MENUS[menu];
  return (
    <>
      <header>
        <p>Recruitments</p>
        <p>UC Davis, College of Agricultural and Environmental Sciences</p>
        <nav>
          <ul>
            <li className="menu">
              <a href="/login.aspx" aria-haspopup="true">{m.trigger}</a>
              <ul>
                {m.items.map(([to, name]) => <li key={name}><Link to={to}>{name}</Link></li>)}
              </ul>
            </li>
          </ul>
        </nav>
        <div id="breadcrumb">{crumb === "Home" ? "Home" : <><Link to="/">Home</Link> &gt; {crumb}</>}</div>
      </header>
      <main>{children}</main>
      <footer><p>Copyright The Regents of the University of California, Davis campus. All rights reserved.</p></footer>
    </>
  );
}
