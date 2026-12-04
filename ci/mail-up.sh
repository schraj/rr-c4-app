#!/usr/bin/env bash
# Starts smtp4dev for the e2e-new job, offering STARTTLS with the certificate from scripts/dev-certs.sh and
# requiring authentication. It is not a service container: those start before checkout, when the certificate
# does not exist yet (docs/system-design.md, section 8). Needs MAIL_PORT, MAIL_USER and MAIL_PASSWORD.
set -euo pipefail
scripts/dev-certs.sh
docker create --name ci-mail -p "${MAIL_PORT}:25" -p 5000:80 \
  -e 'ServerOptions__Urls=http://*:80' \
  -e ServerOptions__TlsMode=StartTls \
  -e ServerOptions__TlsCertificate=/certs/localhost.crt \
  -e ServerOptions__TlsCertificatePrivateKey=/certs/localhost.key \
  -e ServerOptions__AuthenticationRequired=true \
  -e ServerOptions__SmtpAllowAnyCredentials=false \
  -e "ServerOptions__Users__0__Username=${MAIL_USER}" \
  -e "ServerOptions__Users__0__Password=${MAIL_PASSWORD}" \
  rnwood/smtp4dev:v3 >/dev/null
docker cp .local/certs/. ci-mail:/certs
docker start ci-mail >/dev/null
for _ in $(seq 1 60); do
  if curl -fsS http://localhost:5000/api/messages >/dev/null 2>&1; then echo "mail catcher answers"; exit 0; fi
  sleep 1
done
echo "the mail catcher did not answer in 60 s" >&2
docker logs ci-mail >&2
exit 1
