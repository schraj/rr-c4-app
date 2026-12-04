#!/usr/bin/env bash
# Breaks one rule at a time, rebuilds, runs the test that should catch it, and restores with git.
# A break whose tests stay green is reported as BAD (the test does not bite).
set -u
cd "$(dirname "$0")"
here=$(pwd)
restore() { git -C "$here" checkout -- api/src web/server web/app; }
trap 'restore; (cd api && npm run -s build); (cd web && npm run -s build >/dev/null)' EXIT
fails=0
rebuild() { (cd api && npm run -s build) && (cd web && npm run -s build >/dev/null); }
bite() { # bite <label> <sed-file> <sed-expr> <test dir> <test filter>
  local label=$1 file=$2 expr=$3 dir=$4 filter=$5
  sed -i '' "$expr" "$file"
  if git -C "$here" diff --quiet -- "$file"; then echo "BAD  break did not apply: $label"; fails=$((fails+1)); return; fi
  rebuild
  out=$(cd "$dir" && npx vitest run -t "$filter" 2>&1); rc=$?
  failed=$(echo "$out" | grep -E "Tests " | head -1)
  if [ $rc -ne 0 ]; then echo "OK   red   $label  [$failed]"; else echo "BAD  green $label  [$failed]"; fails=$((fails+1)); fi
  restore
}
bite "web forwards the browser's X-Client-Address" web/server/app.ts \
  's|ctx.set(clientIpContext, req.socket.remoteAddress ?? "");|ctx.set(clientIpContext, req.get("x-client-address") ?? req.socket.remoteAddress ?? "");|' twohop "(b)"
bite "web honours X-Forwarded-For (trust proxy on, req.ip)" web/server/app.ts \
  's|ctx.set(clientIpContext, req.socket.remoteAddress ?? "");|ctx.set(clientIpContext, String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "").split(",")[0]);|' twohop "(b)"
bite "web does not send X-Client-Address (API keys by its peer, the web)" web/app/server/api.ts \
  's|"x-api-key": key(), "x-client-address": clientAddress }|"x-api-key": key() }|' twohop "(a)|(f)"
bite "API reads X-Forwarded-For before the asserted address" api/src/app.ts \
  's|const asserted = req.get("x-client-address");|const asserted = req.get("x-forwarded-for") ?? req.get("x-client-address");|' api "X-Forwarded-For is ignored"
bite "API skips the key check" api/src/app.ts \
  's|if (!key \|\| !timingSafeEqual(digest(key), keyDigest)) return|if (false) return|' twohop "(c)"
bite "API counts before the key check (limiter keyed even without key)" api/src/app.ts \
  's|if (!key \|\| !timingSafeEqual(digest(key), keyDigest)) return void res.status(401).json({ code: "unauthenticated" });|if (!key \|\| !timingSafeEqual(digest(key), keyDigest)) { stats.signIns++; return void res.status(401).json({ code: "unauthenticated" }); }|' api "without the key"
bite "API accepts an Origin header" api/src/app.ts \
  's|if (req.headers.origin !== undefined) return|if (false) return|' twohop "(e)"
bite "API listens on all interfaces by default" api/src/config.ts \
  's|host: env.API_HOST \|\| "127.0.0.1"|host: env.API_HOST \|\| "0.0.0.0"|' api "listens on 127.0.0.1"
bite "web clears the cookie when the API is unreachable" web/app/routes/home.tsx \
  's|if (s.kind === "signed-out") headers.append|if (true) headers.append|' twohop "cookie is kept"
bite "web renews without the API saying so (ignores renewed ticket)" web/app/routes/home.tsx \
  's|if (s.renewed) headers.append|if (false) headers.append|' twohop "renewed ticket"
bite "web calls the API on sign-out" web/app/routes/logout.tsx \
  's|export async function action() {|export async function action() { await fetch("http://127.0.0.1:3202/v1/health", { headers: { "x-api-key": process.env.API_CLIENT_KEY ?? "" } });|' twohop "sign-out is the web"
echo "tests that did not bite: $fails"
exit $fails
