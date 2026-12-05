// The breadcrumb (legacy's SiteMapPath, MasterPage.master:112): the trail from Home to the page, from the one site
// map, joined by " > "; every page above this one is a link, the page itself is text. Its links are relative (A6).
import { Fragment } from "react";
import { breadcrumbTrail, type BreadcrumbPage } from "../site-map.ts";

export function Breadcrumb({ page }: { page: BreadcrumbPage }) {
  const trail = breadcrumbTrail(page);
  return (
    <nav aria-label="Breadcrumb">
      <p>
        {trail.map(({ title, to }, index) => (
          <Fragment key={title}>
            {index > 0 && " > "}
            {to === null ? <span aria-current="page">{title}</span> : <a href={to}>{title}</a>}
          </Fragment>
        ))}
      </p>
    </nav>
  );
}
