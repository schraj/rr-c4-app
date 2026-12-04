import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// The only stylesheet of our own shows, hides and places things; it never styles (DR-12). Five rules, exactly.
test("[A35] behaviour.css is exactly its five rules", () => {
  const css = readFileSync(new URL("../../app/behaviour.css", import.meta.url), "utf8");
  expect(css).toBe(
    [
      ".req { visibility: hidden; }",
      ".req[data-shown] { visibility: visible; }",
      ".menu { position: relative; }",
      ".menu > ul { display: none; position: absolute; z-index: 1; background: var(--bg); }",
      ".menu:hover > ul { display: block; }",
      "",
    ].join("\n"),
  );
});
