# Lint fixtures

`tree/` mirrors the application's layout with one-line modules, so the boundary rules of `eslint.config.js`
(`makeConfig`) can be run against imports between real files: `import-x/no-restricted-paths` compares resolved
paths, so the files an import points at must exist. `eslint-rules.test.ts` lints one snippet per rule at a path
in this tree and checks that the rule refuses it, or lets an allowed case through. ESLint ignores this folder
when it lints the repository.

The repository checks' fixtures are in `scripts/checks/fixtures/` (see its README).
