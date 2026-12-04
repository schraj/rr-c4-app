import type { DriverClass } from "./driver.ts";
import { LegacyDriver } from "./legacy.ts";
import { NewDriver } from "./new.ts";

/** The driver of each target in targets.json. */
export const drivers: Record<string, DriverClass> = { legacy: LegacyDriver, new: NewDriver };
