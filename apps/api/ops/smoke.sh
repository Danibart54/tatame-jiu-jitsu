#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?}" "${IMAGE:?}"
name=$(docker run -d --network host -e HOST=127.0.0.1 -e PORT=18363 -e DATABASE_URL "$IMAGE")
trap 'docker rm -f "$name" >/dev/null' EXIT
base=http://127.0.0.1:18363
curl -fsS --retry-connrefused --retry 10 --retry-delay 1 "$base/api/v1/catalog" | node -e '
const data=JSON.parse(require("fs").readFileSync(0))
// O número vem do que está publicado, e não do manifesto: ele conta só as perguntas escritas, sem as da curadoria.
const published=require("./dist/import").source()
for(const k of ["techniques","videos","questions"])if(data[k]!==published[k].length) throw Error(k+": "+data[k]+" no servidor, "+published[k].length+" publicadas")
'
for route in progress admin/status; do
 test "$(curl -s -o /dev/null -w '%{http_code}' "$base/api/v1/$route")" = 401
done
test "$(curl -s -o /dev/null -w '%{http_code}' "$base/docs")" = 404
docker exec "$name" node -e 'require("./dist/import").source();import("../../tools/videos/apis.mjs")'
