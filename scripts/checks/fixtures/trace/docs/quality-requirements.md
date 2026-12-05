# Quality requirements (trace fixture)

| # | Requirement | How it was observed in legacy | Test that will hold it |
|---|---|---|---|
| QR-01 | Hashes are slow. | Code. | unit: `[A1] [QR-01] case 1`; unit: `[A1] [QR-01] case 3` |
| QR-02 | **floor** Something nobody tagged. | Floor item. | integration: `[QR-02] a test that does not exist` |
| QR-03 | **floor** Password reset is limited. | Not built. | none in this run: reported as **not built**. |
