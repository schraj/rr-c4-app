// The resolver rule every browser of the suite and the controls is launched with: every host but the
// application's resolves to nothing (A24). The common fixture adds the per-request block (fixtures.ts).
export function hostBlockArgs(baseURL: string): string[] {
  return [`--host-resolver-rules=MAP example.com 127.0.0.1:9 , EXCLUDE ${new URL(baseURL).hostname}`];
}
