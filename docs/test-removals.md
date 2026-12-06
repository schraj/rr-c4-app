# Tests removed on purpose

The `tests-ran` job (`ci/tests-ran.ts`) fails when a test that the base commit has is gone from the head: deleted, renamed, or moved to another file. A change that removes a test on purpose adds one line here for it, in the same pull request, with its reason. The pull request's reviewer reads the line. A line that was already here excuses nothing, so every removal is read once, when it is made.

Format: `` - `<file> :: <full title>` `` then the reason; the full title is the describe titles and the test's own, joined by ` › `.

## Removals
- `web/test/lint/eslint-rules.test.ts :: A9: the client is the socket's peer, read in one module › [A9] the X-Forwarded-For header is refused` renamed to "[A9] the X-Forwarded-For header is refused outside client-address.ts", because the fix of #480 lets `client-address.ts`, and only it, read that header behind a trusted proxy; the new test "[A9] client-address.ts may read X-Forwarded-For, and no other forwarding header, nor req.ip" holds what that module may read.
