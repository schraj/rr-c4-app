// The addresses the frame and the pages link to (DR-08, A22), at legacy's paths without .aspx (DR-13). The pages
// of the slice are built; the others are features this version does not build, and lead to the not-found page
// until the "not available" page answers them.
export const siteMap = {
  /** The home page (legacy's /Default.aspx). */
  home: "/",
  /** The sign-in page (legacy's /login.aspx). */
  signIn: "/login",
  /** Signing out: a post only (S-01.03.01). */
  signOut: "/logout",
  /** Account creation (legacy's /Login/CreateUser.aspx). */
  createAccount: "/Login/CreateUser",
  /** Password reset, "Forgot Password?" (legacy's /Login/ResetPassword.aspx); not built. */
  forgotPassword: "/Login/ResetPassword",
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
