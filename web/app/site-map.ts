// The one site map (DR-08, A22): every address the frame and the pages link to, at legacy's paths without .aspx
// (DR-13), the breadcrumb's titles, and which destinations this version does not build. The breadcrumb, the
// routes (routes.ts) and the applicant area (routes/applicant.tsx) all read it.
export const siteMap = {
  /** The home page (legacy's /Default.aspx). */
  home: "/",
  /** The sign-in page (legacy's /login.aspx). */
  signIn: "/login",
  /** Signing out: a post only (S-01.03.01). */
  signOut: "/logout",
  /** The error page (legacy's /Error.aspx), with its reason in the query (S-01.07.01). */
  error: "/Error",
  /** Account creation (legacy's /Login/CreateUser.aspx). */
  createAccount: "/Login/CreateUser",
  /** Password reset, "Forgot Password?" (legacy's /Login/ResetPassword.aspx); not built. */
  forgotPassword: "/Login/ResetPassword.aspx",
  /** The applicant's applications in progress (legacy's /Applicant/ViewApplicationsInProgress.aspx); not built. */
  inProgressApplications: "/Applicant/ViewApplicationsInProgress",
  /** The public position list (legacy's /viewPositions.aspx); not built. */
  viewPositions: "/viewPositions",
  /** The staff area (legacy's /Authorized/AdminIndex.aspx); not built. */
  adminFunctions: "/Authorized/AdminIndex",
  /** Committee review (legacy's /Review/Index.aspx); not built. */
  committeeReview: "/Review/Index",
  /** The staff sign-in through the campus sign-on, where legacy's Kerberos link sends a visitor; not built. */
  staffSignIn: "/cas/login",
} as const;

/**
 * The destinations outside the applicant area that this version does not build. Each answers the "Not available
 * in this version" page, for a GET and a POST (the home buttons post there), signed out or in (A22).
 */
export const notBuilt = [
  siteMap.forgotPassword,
  siteMap.viewPositions,
  siteMap.adminFunctions,
  siteMap.committeeReview,
  siteMap.staffSignIn,
] as const;

/**
 * The applicant pages of the site map, all not built: signed in, each answers the "Not available in this version"
 * page; any other applicant path is not found (A22).
 */
export const notBuiltApplicantPages = [siteMap.inProgressApplications] as const;

/** The title of the page every unbuilt destination answers with; its own, never the destination's (DR-08). */
export const NOT_AVAILABLE_TITLE = "Not available in this version";

/**
 * The breadcrumb's pages (legacy's Web.sitemap and its SiteMapPath, MasterPage.master:112): each page's title and
 * the page above it. The "not available" page sits under Home with its own title.
 */
export const breadcrumbPages = {
  home: { title: "Home", parent: null },
  signIn: { title: "Login", parent: "home" },
  createAccount: { title: "Create User", parent: "home" },
  notAvailable: { title: NOT_AVAILABLE_TITLE, parent: "home" },
} as const satisfies Record<string, { title: string; parent: string | null }>;

export type BreadcrumbPage = keyof typeof breadcrumbPages;

/**
 * What a route module exports as its `handle`: its place in the breadcrumb, or, for the error page, that it is drawn
 * without the frame.
 */
export type PageHandle = { breadcrumb: BreadcrumbPage } | { frame: "none" };

/** The trail from Home to this page, each with its title and, but for the page itself, its address. */
export function breadcrumbTrail(page: BreadcrumbPage): { title: string; to: string | null }[] {
  const trail: { title: string; to: string | null }[] = [];
  let at: BreadcrumbPage | null = page;
  while (at !== null) {
    const entry: { title: string; parent: BreadcrumbPage | null } = breadcrumbPages[at];
    trail.unshift({ title: entry.title, to: at === page ? null : addressOf(at) });
    at = entry.parent;
  }
  return trail;
}

function addressOf(page: BreadcrumbPage): string | null {
  return page === "notAvailable" ? null : siteMap[page];
}
