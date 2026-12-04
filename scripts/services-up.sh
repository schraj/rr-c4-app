#!/usr/bin/env bash
# Creates and starts the local SQL Server 2022 and smtp4dev containers, with the ports and passwords from .env.
# The mail certificate is copied in with `docker cp`, so this works where Docker cannot see a bind mount
# (an external drive on macOS). Run `npm run setup:local` first. Re-running starts existing containers.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; source .env; set +a
db=rr-c4-local-mssql
mail=rr-c4-local-mail
if ! docker container inspect "$db" >/dev/null 2>&1; then
  docker create --name "$db" -p "$DB_PORT:1433" \
    -e ACCEPT_EULA=Y -e "MSSQL_SA_PASSWORD=$DB_PASSWORD" -e MSSQL_COLLATION=SQL_Latin1_General_CP1_CI_AS \
    mcr.microsoft.com/mssql/server:2022-latest >/dev/null
fi
if ! docker container inspect "$mail" >/dev/null 2>&1; then
  catcher_port="${MAIL_CATCHER_URL##*:}"
  docker create --name "$mail" -p "$MAIL_PORT:25" -p "$catcher_port:80" \
    -e 'ServerOptions__Urls=http://*:80' \
    -e ServerOptions__TlsMode=StartTls \
    -e ServerOptions__TlsCertificate=/certs/localhost.crt \
    -e ServerOptions__TlsCertificatePrivateKey=/certs/localhost.key \
    -e ServerOptions__AuthenticationRequired=true \
    -e ServerOptions__SmtpAllowAnyCredentials=false \
    -e "ServerOptions__Users__0__Username=$MAIL_USER" \
    -e "ServerOptions__Users__0__Password=$MAIL_PASSWORD" \
    rnwood/smtp4dev:v3 >/dev/null
  docker cp .local/certs/. "$mail:/certs"
fi
docker start "$db" "$mail" >/dev/null
printf 'waiting for SQL Server'
for _ in $(seq 1 60); do
  if docker exec "$db" /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$DB_PASSWORD" -Q "SELECT 1" >/dev/null 2>&1; then
    docker exec "$db" /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$DB_PASSWORD" -b \
      -Q "IF DB_ID('$DB_NAME') IS NULL CREATE DATABASE [$DB_NAME]" >/dev/null
    echo " ready"
    exit 0
  fi
  printf '.'; sleep 2
done
echo " SQL Server did not answer in 120 s" >&2
exit 1
