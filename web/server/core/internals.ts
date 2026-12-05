// What openCore keeps out of the handle (A33): reached only through this map, by open.ts and testing.ts.
import type { Dependencies } from "./accounts/dependencies.ts";
import type { Core } from "./types.ts";

export const internals = new WeakMap<Core, Dependencies>();

export function internalsOf(core: Core): Dependencies {
  const found = internals.get(core);
  if (!found) throw new Error("not a handle made by openCore");
  return found;
}
