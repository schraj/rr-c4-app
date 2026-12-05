// The name in the header (A4, B-16 kept): character references are shown decoded, and nothing in the name is
// ever applied as markup.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Header } from "../../app/components/header.tsx";
import { shownName } from "../../app/header-name.ts";

test("[A4] header name decodes entities and renders no markup", () => {
  expect(shownName("a&lt;i&gt;b@example.com")).toBe("a<i>b@example.com");
  expect(shownName("a&amp;b &#65;&#x42; &copy")).toBe("a&b AB ©");
  expect(shownName("  Case Kept  ")).toBe("  Case Kept  ");

  const typed = "x&lt;i&gt;y<b>z</b>&lt;script&gt;alert(1)&lt;/script&gt;  ";
  const html = renderToStaticMarkup(createElement(Header, { signedInName: shownName(typed) }));
  // Shown as text: every "<" escaped, no element made from the name, the spaces kept.
  expect(html).toContain("Welcome: x&lt;i&gt;y&lt;b&gt;z&lt;/b&gt;&lt;script&gt;alert(1)&lt;/script&gt;  </a>");
  expect(html).not.toMatch(/<(i|b|script)>/);
});
