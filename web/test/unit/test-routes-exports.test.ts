// The test routes' module offers one thing: mountTestRoutes (A12). The setup handlers stay private to it; which
// modules may import it is the lint's rule (import-x/no-restricted-paths).
import { expect, test } from "vitest";
import * as testRoutes from "../../server/testing/routes.ts";

test("[A12] testing/routes.ts exports only mountTestRoutes", () => {
  expect(Object.keys(testRoutes)).toEqual(["mountTestRoutes"]);
  expect(typeof testRoutes.mountTestRoutes).toBe("function");
});
