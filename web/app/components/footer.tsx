// The footer (MasterPage.master:236-249, MasterPage.master.cs:73-136): the version, the "Questions or Comments?"
// mail link to the configured contact address with legacy's subject, and the Developed-By line. The version is the
// build date, written by the build (vite.config.ts); the address comes from CONTACT_EMAIL, never from a request (A6).
import { VERSION } from "../version.ts";

export function Footer({ contactEmail }: { contactEmail: string }) {
  const subject = `[Recruitment] ${VERSION} <your question or comment>`;
  return (
    <footer>
      <img src="/favicon.ico?rr-c4-bite" alt="" />
      <p>
        CAESDO Recruitments Version: {VERSION} |{" "}
        <a href={`mailto:${contactEmail}?subject=${encodeURIComponent(subject)}`}>Questions or Comments?</a>
        <br />
        Developed By The College Of Agricultural And Environmental Science Dean&apos;s Office
      </p>
    </footer>
  );
}
