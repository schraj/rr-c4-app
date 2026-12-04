#!/usr/bin/env bash
# Shows the contract drift checks biting. Changes tracked files and restores them with git at the end.
# Run from spike/api-split with a clean tree. Prints one line per step: expected and actual exit status.
set -u
cd "$(dirname "$0")"
here=$(pwd)
restore() { git -C "$here" checkout -- api/src/app.ts api/src/schemas.ts api/openapi.json web/app/server/api-schema.d.ts web/app/server/api.ts; }
trap restore EXIT
fails=0
step() { # step <expect: pass|fail> <label> <command...>
  local expect=$1 label=$2; shift 2
  out=$("$@" 2>&1); rc=$?
  got=$([ $rc -eq 0 ] && echo pass || echo fail)
  [ "$got" = "$expect" ] || fails=$((fails+1))
  printf '%-4s expected=%-4s got=%-4s %s\n' "$([ "$got" = "$expect" ] && echo OK || echo BAD)" "$expect" "$got" "$label"
  [ $rc -ne 0 ] && echo "$out" | grep -E "error TS|is not the contract|is stale" | sed 's/^/        /' | head -4
}
api_check()   { (cd api && npm run -s contract:check); }
api_write()   { (cd api && npm run -s contract:write); }
client_check(){ (cd contract && npm run -s check); }
client_gen()  { (cd contract && npm run -s gen); }
web_tsc()     { (cd web && npm run -s typecheck); }

echo "== 0. baseline"
step pass "api: openapi.json == regenerated" api_check
step pass "contract: client types == regenerated" client_check
step pass "web: tsc" web_tsc

echo "== 1. response field renamed in the API (SessionResponse.name -> displayName)"
python3 - <<'PY'
p="api/src/schemas.ts"; s=open(p).read()
s=s.replace('  .object({\n    name: z.string(),\n    remember: z.boolean(),','  .object({\n    displayName: z.string(),\n    remember: z.boolean(),')
open(p,"w").write(s)
PY
step fail "api: build with the schema renamed but the handler not (reply() is typed by the schema)" bash -c "cd api && npm run -s build"
sed -i '' 's/reply(res, 200, SessionResponse, { name: t.name/reply(res, 200, SessionResponse, { displayName: t.name/' api/src/app.ts
step fail "api: openapi.json == regenerated (not regenerated)" api_check
step pass "web: tsc still passes on the stale client (why the check is needed)" web_tsc
api_write >/dev/null
step pass "api: openapi.json == regenerated (after contract:write)" api_check
step fail "contract: client types == regenerated (client not regenerated)" client_check
client_gen >/dev/null
step fail "web: tsc after regenerating the client" web_tsc
restore

echo "== 2. request field renamed in the API (SignInRequest.remember -> persist)"
python3 - <<'PY'
p="api/src/schemas.ts"; s=open(p).read()
s=s.replace('    password: z.string().min(1),\n    remember: z.boolean(),','    password: z.string().min(1),\n    persist: z.boolean(),')
open(p,"w").write(s)
p="api/src/app.ts"; s=open(p).read()
s=s.replace("const { name, password, remember } = parsed.data;","const { name, password, persist: remember } = parsed.data;")
open(p,"w").write(s)
PY
step pass "api: contract:write (the API itself compiles with the renamed field)" api_write
step pass "contract: gen" client_gen
step fail "web: tsc after regenerating (body still sends remember)" web_tsc
restore

echo "== 3. web calls a path the contract does not have"
sed -i '' 's|api().GET("/v1/session", {|api().GET("/v1/sessionz", {|' web/app/server/api.ts
step fail "web: tsc with a call to /v1/sessionz" web_tsc
restore

echo "== 4. web omits the required key header"
python3 - <<'PY'
p="web/app/server/api.ts"; s=open(p).read()
s=s.replace('params: { header: { "x-api-key": key() } },','params: { header: {} },')
open(p,"w").write(s)
PY
step fail "web: tsc with health() missing x-api-key" web_tsc
restore

echo "== 5. an API handler returns a body that disagrees with its response schema"
sed -i '' 's/reply(res, 200, SessionResponse, { name: t.name/reply(res, 200, SessionResponse, { nam: t.name/' api/src/app.ts
step fail "api: build (tsc) with the handler returning nam instead of name" bash -c "cd api && npm run -s build"
restore
(cd api && npm run -s build)

echo "== after restore"
step pass "api: openapi.json == regenerated" api_check
step pass "contract: client types == regenerated" client_check
step pass "web: tsc" web_tsc
echo "unexpected results: $fails"
exit $fails
