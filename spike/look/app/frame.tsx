import { Link } from "react-router";
// The page frame: header (title, organisation, breadcrumb, welcome menu), main, footer.
export function Frame({ crumb, children }: { crumb: string; children: React.ReactNode }) {
  return (
    <>
      <header>
        <p>Recruitments</p>
        <p>UC Davis, College of Agricultural and Environmental Sciences</p>
        <nav>
          <ul>
            <li className="menu">
              <a href="/login.aspx" aria-haspopup="true">Welcome: View Login Options</a>
              <ul>
                <li><Link to="/login.aspx">Log In</Link></li>
                <li><Link to="/CreateAccount.aspx">Create an Account</Link></li>
                <li><Link to="/not-available">Staff Login</Link></li>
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
