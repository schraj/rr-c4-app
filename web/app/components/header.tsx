// The frame's header (MasterPage.master:99-152, 153-219): the two lines legacy shows as images, as text (DR-12),
// and the "Welcome" item, whose menu opens on hover (behaviour.css). A visitor and a signed-in applicant see
// legacy's two menus; the applicant's name is shown as text, never as markup (A4).
import { siteMap } from "../site-map.ts";
import { ScriptLink } from "./script-link.tsx";

export function Header({ signedInName }: { signedInName: string | null }) {
  return (
    <header>
      <p>Recruitments</p>
      <p>UC Davis, College of Agricultural and Environmental Sciences</p>
      <nav>
        <ul>
          <li className="menu">
            <a href="#nogo" aria-haspopup="true">
              {`Welcome: ${signedInName ?? "View Login Options"}`}
            </a>
            {signedInName === null ? <VisitorMenu /> : <ApplicantMenu />}
          </li>
        </ul>
      </nav>
    </header>
  );
}

function VisitorMenu() {
  return (
    <ul>
      <li>
        <ScriptLink method="get" to={siteMap.signIn}>
          Sign In (Existing Users)
        </ScriptLink>
      </li>
      <li>
        <ScriptLink method="get" to={siteMap.createAccount}>
          Create Account (New Applicants)
        </ScriptLink>
      </li>
      <li>
        <a href={siteMap.inProgressApplications}>In Progress Applications</a>
      </li>
      <li>
        <a href={siteMap.viewPositions}>View Positions</a>
      </li>
      <li>
        <a href={siteMap.adminFunctions}>Admin Functions</a>
      </li>
    </ul>
  );
}

function ApplicantMenu() {
  return (
    <ul>
      <li>
        <ScriptLink method="post" to={siteMap.signOut}>
          Logout
        </ScriptLink>
      </li>
      <li>
        <a href={siteMap.viewPositions}>View Positions</a>
      </li>
      <li>
        <a href={siteMap.inProgressApplications}>In Progress Applications</a>
      </li>
      <li>
        <a href={siteMap.adminFunctions}>Administrative Index</a>
      </li>
    </ul>
  );
}
