#!/usr/bin/env bash
# Starts smtp4dev, offering STARTTLS with the certificate from scripts/dev-certs.sh and requiring authentication:
# for the e2e-new job, and locally through scripts/services-up.sh. In CI it is not a service container: those
# start before checkout, when the certificate does not exist yet (docs/system-design.md, section 8).
# Needs MAIL_PORT, MAIL_USER and MAIL_PASSWORD. MAIL_CONTAINER (default ci-mail) and MAIL_CATCHER_PORT (default 5000)
# name the container and the port of its web page and API. An existing container is started as it is.
set -euo pipefail
cd "$(dirname "$0")/.."
container="${MAIL_CONTAINER:-ci-mail}"
catcher_port="${MAIL_CATCHER_PORT:-5000}"
if ! docker container inspect "$container" >/dev/null 2>&1; then
  [ -f .local/certs/localhost.crt ] || scripts/dev-certs.sh
  docker create --name "$container" -p "${MAIL_PORT}:25" -p "${catcher_port}:80" \
    -e 'ServerOptions__Urls=http://*:80' \
    -e ServerOptions__TlsMode=StartTls \
    -e ServerOptions__TlsCertificate=/certs/localhost.crt \
    -e ServerOptions__TlsCertificatePrivateKey=/certs/localhost.key \
    -e ServerOptions__AuthenticationRequired=true \
    -e ServerOptions__SmtpAllowAnyCredentials=false \
    -e "ServerOptions__Users__0__Username=${MAIL_USER}" \
    -e "ServerOptions__Users__0__Password=${MAIL_PASSWORD}" \
    rnwood/smtp4dev:v3 >/dev/null
  docker cp .local/certs/. "$container:/certs"
fi
docker start "$container" >/dev/null
for _ in $(seq 1 60); do
  if curl -fsS "http://localhost:${catcher_port}/api/messages" >/dev/null 2>&1; then echo "mail catcher answers"; exit 0; fi
  sleep 1
done
echo "the mail catcher did not answer in 60 s" >&2
docker logs "$container" >&2
exit 1
