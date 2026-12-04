import { startTransition, StrictMode, useEffect } from "react";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";

// Spike instrumentation: sets window.__hydrated once React has committed the
// hydrated tree, so tests can tell whether a click came before or after hydration.
function HydrationFlag() {
  useEffect(() => { (window as unknown as { __hydrated: boolean }).__hydrated = true; }, []);
  return null;
}

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
      <HydrationFlag />
    </StrictMode>,
    {
      // Make hydration mismatches and recoverable errors visible to the test fixture.
      onRecoverableError(error) { console.error(`recoverable: ${String(error)}`); },
      onUncaughtError(error) { console.error(`uncaught: ${String(error)}`); },
      onCaughtError(error) { console.error(`caught: ${String(error)}`); },
    },
  );
});
