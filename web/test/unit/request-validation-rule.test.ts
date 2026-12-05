// Legacy's request-validation rule (A17): ASP.NET's CrossSiteScriptingValidation.IsDangerousString, which refuses
// "<" followed by an ASCII letter, "!", "/" or "?", and "&#", anywhere in a value.
import { expect, test } from "vitest";
import { isDangerousRequestValue } from "../../server/core/index.ts";

test("[A17] request-validation rule matches ASP.NET's dangerous-string rule", () => {
  const refused = ["<b>x", "<a", "<Z", "x<z", "a<!x", "a</x", "a<?x", "&#", "a&#65;", "&#x41;", "ok\n<script>"];
  const accepted = [
    "",
    "plain text",
    "a<1",
    "a< b",
    "a>b",
    "a&b",
    "a&amp;b",
    "a<",
    "<",
    "&",
    "#&",
    "a<é",
    "a<Ж",
    "a<<1",
    "<>",
    "a<_",
    "a<@",
    "a& #",
  ];
  for (const value of refused) expect(isDangerousRequestValue(value), JSON.stringify(value)).toBe(true);
  for (const value of accepted) expect(isDangerousRequestValue(value), JSON.stringify(value)).toBe(false);
});
