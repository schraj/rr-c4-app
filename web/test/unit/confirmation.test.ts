// "Confirm Password" (S-01.01.03, A28): compared with the password as typed, and not at all when it is blank.
import { expect, test } from "vitest";
import { confirmationDiffers, isBlankConfirmation } from "../../server/confirmation.ts";

test("[A28] the confirmation is compared before trimming", () => {
  // Compared exactly, as typed: white space around either side, or another letter case, differs.
  expect(confirmationDiffers("Abcdefg!", "Abcdefg!")).toBe(false);
  expect(confirmationDiffers("Abcdefg!", "Abcdefg! ")).toBe(true);
  expect(confirmationDiffers(" Abcdefg!", "Abcdefg!")).toBe(true);
  expect(confirmationDiffers("Abcdefg!\t", "Abcdefg!")).toBe(true);
  expect(confirmationDiffers("Abcdefg!", "abcdefg!")).toBe(true);
  // The same padding on both sides is the same text.
  expect(confirmationDiffers("  Abcdefg!  ", "  Abcdefg!  ")).toBe(false);
  // A blank confirmation, by .NET's white-space set, is not compared.
  for (const blank of ["", "   ", "\t\n", " 　", "\u0085"]) {
    expect(isBlankConfirmation(blank), JSON.stringify(blank)).toBe(true);
    expect(confirmationDiffers("Abcdefg!", blank), JSON.stringify(blank)).toBe(false);
  }
  // U+FEFF is not white space to .NET, so a confirmation of it alone is compared.
  expect(isBlankConfirmation("﻿")).toBe(false);
  expect(confirmationDiffers("Abcdefg!", "﻿")).toBe(true);
});
