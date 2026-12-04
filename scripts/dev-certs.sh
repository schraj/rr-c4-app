#!/usr/bin/env bash
# Makes a throwaway certificate authority and a certificate for localhost under .local/certs/ (ignored by git).
# The local mail relay offers STARTTLS with it, and the application trusts it through MAIL_TLS_CA_FILE.
set -euo pipefail
cd "$(dirname "$0")/.."
dir=.local/certs
mkdir -p "$dir"
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=rr-c4 local CA" \
  -keyout "$dir/ca.key" -out "$dir/ca.pem" 2>/dev/null
openssl req -newkey rsa:2048 -nodes -subj "/CN=localhost" -keyout "$dir/localhost.key" -out "$dir/localhost.csr" 2>/dev/null
printf 'subjectAltName=DNS:localhost,IP:127.0.0.1\n' > "$dir/localhost.ext"
openssl x509 -req -in "$dir/localhost.csr" -CA "$dir/ca.pem" -CAkey "$dir/ca.key" -CAcreateserial -days 365 \
  -extfile "$dir/localhost.ext" -out "$dir/localhost.crt" 2>/dev/null
rm -f "$dir/localhost.csr" "$dir/localhost.ext"
chmod 644 "$dir"/*.crt "$dir"/*.key "$dir"/*.pem
echo "wrote $dir/ca.pem and $dir/localhost.crt"
