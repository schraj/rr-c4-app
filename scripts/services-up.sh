#!/usr/bin/env bash
# Creates and starts the local SQL Server 2022 and smtp4dev containers, with the ports and passwords from .env, then
# waits for SQL Server and creates the application's database, as CI does (ci/mail-up.sh, ci/wait-db.ts). The mail
# certificate is copied in with `docker cp`, so this works where Docker cannot see a bind mount (an external drive on
# macOS). Run `npm run setup:local` first. Re-running starts existing containers.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env; set +a
db=rr-c4-local-mssql
if ! docker container inspect "$db" >/dev/null 2>&1; then
  docker create --name "$db" -p "$DB_PORT:1433" \
    -e ACCEPT_EULA=Y -e "MSSQL_SA_PASSWORD=$DB_PASSWORD" -e MSSQL_COLLATION=SQL_Latin1_General_CP1_CI_AS \
    mcr.microsoft.com/mssql/server:2022-latest >/dev/null
fi
docker start "$db" >/dev/null
MAIL_CONTAINER=rr-c4-local-mail MAIL_CATCHER_PORT="${MAIL_CATCHER_URL##*:}" ci/mail-up.sh
node ci/wait-db.ts
