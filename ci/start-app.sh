#!/usr/bin/env bash
# Starts the built application for the e2e-new job, with the test routes switched on, and waits until it answers.
# Its process id goes to app.pid and its log to reports/app.log. Needs the DB_* and MAIL_* variables of the job.
set -euo pipefail
SESSION_SECRET="$(openssl rand -hex 32)"; export SESSION_SECRET
export TEST_ROUTES_ENABLED=true
export MAIL_TLS_CA_FILE="$PWD/.local/certs/ca.pem"
export CONTACT_EMAIL=recruitments@example.com
export PUBLIC_BASE_URL=http://localhost:3000
export PORT=3000
mkdir -p reports
# Started in the background from web/, in this shell, so that $! is the server's own process id and app.pid lands in
# the repository's root. nohup is not used: it refuses to run where it cannot detach from a terminal.
cd web
node server/index.ts > ../reports/app.log 2>&1 &
echo $! > ../app.pid
cd ..
for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null http://localhost:3000/login.aspx; then echo "the application answers (pid $(cat app.pid))"; exit 0; fi
  sleep 1
done
echo "the application did not answer in 60 s" >&2
cat reports/app.log >&2
exit 1
