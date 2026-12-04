# Spike DR-04 / DR-01 / DR-10 (not merged)

Throwaway spike on branch `spike/dr-04-data`. Findings are in the design scratch report `spike-dr04.md`;
the raw outputs are the `*-out*.txt` / `q5*.txt` files here.

Versions: kysely 0.29.9, tedious 20.4.3, tarn 3.1.2, kysely-ctl 0.22.0, argon2 0.45.2, nodemailer 10.6.3,
Node 26.13.0 (darwin arm64), SQL Server 2022 CU28 (container, amd64 emulated), smtp4dev 3.16.1 (`rnwood/smtp4dev:v3`).

Run (secrets in an uncommitted `.env`: `MSSQL_SA_PASSWORD`, `SMTP_USER`, `SMTP_PASS`):

    docker run -d --name rr-c4-spike-mssql -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD=... -p 14633:1433 mcr.microsoft.com/mssql/server:2022-latest
    set -a; . ./.env; set +a
    npx kysely migrate:latest                 # Q5 (kysely.config.mjs, migrations/)
    node q234-strings-unique-tx.mjs           # Q2, Q3, Q4
    docker stop rr-c4-spike-mssql; node q1-pool-recovery.mjs   # Q1 (drives the container itself)
    SPIKE_POOL='{"propagateCreateError":true,"acquireTimeoutMillis":5000}' ...  # Q1 bounded variant
    node q6-argon2.mjs                        # Q6
    ./q7-make-cert.sh && ./q7-start-mail.sh && node q7-mail.mjs up   # Q7
