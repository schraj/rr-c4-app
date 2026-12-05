# Repository-check fixtures

One folder per check. `web/test/lint/repository-checks.test.ts` copies a case into a new git repository and
runs the check there: `refused` (and each named breaking case) must fail it, `allowed` or `good` must pass.
For `simpledotcss-unmodified` each breaking case is laid over `good`. For `migrations-append-only` the test
commits `base`, then changes, renames or deletes its migration on a branch (or adds `new`, which passes).
These files are fixtures, not code: the single-process check allows this folder for that reason.

`design-change-log` has no folder here: its cases are commit histories, so `web/test/lint/design-change-log.test.ts`
builds each one in a new git repository, commit by commit.

`spec-lint/` holds the fixtures of the spec lint (`e2e/lint/spec-lint.ts`, A24): `good/` is a passing tree, and
each other folder is one file laid over it that breaks one rule; `web/test/lint/spec-lint.test.ts` runs them
(see `e2e/lint/README.md`).

`trace/` is not a check's: it is a small repository (a design, quality requirements, stories, test files and bite
results) on which `web/test/lint/trace.test.ts` runs the trace generator, `scripts/trace.ts`.
