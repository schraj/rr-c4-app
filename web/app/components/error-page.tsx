// The error page (Error.aspx, S-01.07.01): what /Error shows for its reason and what every unexpected error shows
// ("Unknown Error"). It has no frame: one header with "Recruitments" as text, where legacy shows one image
// (Error.aspx:14), "ERROR" as text where legacy shows its image (Error.aspx:28), no menu, breadcrumb or footer (A34).
import { ERROR_HELP, ERROR_TYPE_PREFIX, HOME_LINK_TEXT } from "../error-page-text.ts";
import { siteMap } from "../site-map.ts";

export function ErrorPage({ type }: { type: string }) {
  return (
    <>
      <title>Recruitments Error Page</title>
      <header>
        <p>Recruitments</p>
      </header>
      <main>
        <p>ERROR</p>
        <p>{`${ERROR_TYPE_PREFIX} ${type}`}</p>
        <p>{ERROR_HELP}</p>
        <p>
          <a href={siteMap.home}>{HOME_LINK_TEXT}</a>
        </p>
      </main>
    </>
  );
}
