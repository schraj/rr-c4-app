#!/bin/sh
# Q7: self-signed certificate for smtp4dev STARTTLS (generated, not committed).
set -e
cd "$(dirname "$0")"
mkdir -p certs
openssl req -x509 -newkey rsa:2048 -nodes -days 30 \
  -keyout certs/smtp.key -out certs/smtp.crt \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" 2>/dev/null
chmod 644 certs/smtp.key certs/smtp.crt
echo "wrote certs/smtp.crt and certs/smtp.key"
