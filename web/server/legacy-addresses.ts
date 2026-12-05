// Legacy's .aspx addresses lead to the same page without .aspx (DR-13, A36). A GET or HEAD of a path ending in
// .aspx, in any letter case, answers 301 with a relative Location: the path without .aspx, a final "Default"
// replaced by its folder, and the query unchanged. It is built from the path received, never from Host (A6).
// Any other method passes on and gets what an unknown path gets: the not-found page, or for OPTIONS React Router's
// 405 (A36).
import type { RequestHandler } from "express";

const ASPX = /\.aspx$/i;
const FINAL_DEFAULT = /(^|\/)default$/i;

/** The address without .aspx for a legacy path, or undefined when the path is not one, or would not stay on this site. */
function addressWithoutAspx(path: string): string | undefined {
  if (!ASPX.test(path)) return undefined;
  const target = path.replace(ASPX, "").replace(FINAL_DEFAULT, "$1") || "/";
  // A Location starting with // or /\ would leave the site; a backslash is never part of a legacy address.
  if (!target.startsWith("/") || /^\/[/\\]/.test(target) || target.includes("\\")) return undefined;
  return target;
}

export const legacyAddresses: RequestHandler = (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") return next();
  const target = addressWithoutAspx(req.path);
  if (target === undefined) return next();
  const query = req.originalUrl.indexOf("?");
  // No body: Express's res.redirect would add an HTML page without the theme (A34), which no browser shows.
  res
    .status(301)
    .location(query === -1 ? target : target + req.originalUrl.slice(query))
    .end();
};
