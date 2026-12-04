// Types for eslint.config.js, which the lint fixture tests import (web/test/lint/eslint-rules.test.ts).
import type { Linter } from "eslint";

export declare const SESSION_COOKIE_NAME: string;
export declare function makeConfig(root: string): Linter.Config[];
declare const config: Linter.Config[];
export default config;
