# Design (trace fixture)

## 13. What is deferred or not built

- password reset (F-01.05).

## 15. Numbered statements

| No. | Statement | Holds | Check that fails if broken |
|---|---|---|---|
| A1 **[C]** | Hashes verify. | QR-01 | unit `[A1] hashes verify`; unit `[A1] [QR-01] …` (a loop); parity `[S-01.01.01] …` |
| A2 | A rule nobody tests. | — | unit `[A2] a title nobody wrote` |
| A3 **[C]** | Held by a repository check. | — | check `known-check`; check `absent-check` |
| A4–A5 | Not used. | — | — |
| A6 | A rule no test can hold. | — | none. It is audited at stage 9.3 by reading the start scripts. |
