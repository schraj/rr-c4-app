# Tests removed on purpose

The `tests-ran` job (`ci/tests-ran.ts`) fails when a test that the base commit has is gone from the head: deleted, renamed, or moved to another file. A change that removes a test on purpose adds one line here for it, in the same pull request, with its reason. The pull request's reviewer reads the line. A line that was already here excuses nothing, so every removal is read once, when it is made.

Format: `` - `<file> :: <full title>` `` then the reason; the full title is the describe titles and the test's own, joined by ` › `.

## Removals
