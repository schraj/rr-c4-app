// The name the header shows for a signed-in applicant (A4): exactly as typed at sign-in, with HTML character
// references decoded as a browser decodes them in text, because legacy writes the name into the page unencoded
// (B-16, kept). The result is rendered as text, so markup in it is shown, never applied.
import { decodeHTML } from "entities";

export function shownName(typedName: string): string {
  return decodeHTML(typedName).toLowerCase();
}
