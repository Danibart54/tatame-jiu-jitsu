#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?}" "${IMAGE:?}"
name=$(docker run -d --network host -e HOST=127.0.0.1 -e PORT=18363 -e DATABASE_URL "$IMAGE")
trap 'docker rm -f "$name" >/dev/null' EXIT
base=http://127.0.0.1:18363
curl -fsS --retry-connrefused --retry 10 --retry-delay 1 "$base/api/v1/catalog" | node -e '
const data=JSON.parse(require("fs").readFileSync(0))
for(const [k,v] of Object.entries(require("./ops/catalog.json")))if(["techniques","videos","questions"].includes(k)&&data[k]!==v.count) throw Error(k)
'
for route in progress admin/status; do
 test "$(curl -s -o /dev/null -w '%{http_code}' "$base/api/v1/$route")" = 401
done
test "$(curl -s -o /dev/null -w '%{http_code}' "$base/docs")" = 404
docker exec "$name" node -e 'require("./dist/import").source();import("../../tools/videos/apis.mjs")'
