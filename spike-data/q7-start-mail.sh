#!/bin/sh
# Q7: start smtp4dev v3 offering STARTTLS with our self-signed cert and requiring auth after TLS.
# The cert is copied in with `docker cp` (bind mounts from this external drive are not shared with Docker Desktop).
set -e
cd "$(dirname "$0")"
: "${SMTP_USER:?}" "${SMTP_PASS:?}"
docker create --name rr-c4-spike-mail -p 5425:25 -p 5480:80 \
  -e ServerOptions__Urls='http://*:80' \
  -e ServerOptions__TlsMode=StartTls \
  -e ServerOptions__TlsCertificate=/certs/smtp.crt \
  -e ServerOptions__TlsCertificatePrivateKey=/certs/smtp.key \
  -e ServerOptions__SecureConnectionRequired=true \
  -e ServerOptions__AuthenticationRequired=true \
  -e ServerOptions__SmtpAllowAnyCredentials=false \
  -e ServerOptions__SmtpEnabledAuthTypesWhenNotSecureConnection= \
  -e ServerOptions__Users__0__Username="$SMTP_USER" \
  -e ServerOptions__Users__0__Password="$SMTP_PASS" \
  rnwood/smtp4dev:v3 >/dev/null
docker cp certs/. rr-c4-spike-mail:/certs
docker start rr-c4-spike-mail >/dev/null
echo started
