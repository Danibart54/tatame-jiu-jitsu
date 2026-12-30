#!/usr/bin/env bash
# Backup do PostgreSQL do Tatame em Docker. Executar no host do servidor.
set -euo pipefail
umask 077
: "${PG_CONTAINER:?Defina PG_CONTAINER}" "${BACKUP_DIR:?Defina BACKUP_DIR}"
[[ "$BACKUP_DIR" = /* && "$PG_CONTAINER" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]*$ ]]
mkdir -p "$BACKUP_DIR"
store=$(realpath "$BACKUP_DIR")
repo=$(realpath "$(dirname "$0")/../../..")
[[ ! -e "$repo/.git" || "$store/" != "$repo/"* ]] || { echo "Use um diretório fora do repositório" >&2; exit 1; }
exec 9>"$store/.lock"
flock -n 9
pg(){ docker exec -i "$PG_CONTAINER" "$@"; }
tmp=$(mktemp "$store/.partial-XXXXXXXX")
trial="tatame_verify_$(date +%s)_$$"
created=0
cleanup(){
 rm -f "$tmp"
 if ((created)); then pg dropdb -U postgres "$trial"; fi
}
trap cleanup EXIT
pg pg_dump -U postgres -Fc --no-owner --schema public tatame >"$tmp"
pg createdb -U postgres "$trial"
created=1
pg pg_restore --clean --if-exists --no-owner --no-privileges --exit-on-error -U postgres -d "$trial" <"$tmp"
pg psql -X -v ON_ERROR_STOP=1 -U postgres -d "$trial" <<'SQL'
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM "Technique") OR NOT EXISTS (SELECT FROM "Question")
 OR NOT EXISTS (SELECT FROM "Video") OR NOT EXISTS (SELECT FROM "Catalog" c JOIN "Release" r ON r.checksum=c.checksum)
 OR EXISTS (SELECT FROM "Technique" t WHERE NOT EXISTS (SELECT FROM "TechniqueVideo" v WHERE v."techniqueId"=t.id))
 THEN RAISE EXCEPTION 'Catálogo incompleto'; END IF;
END $$;
SELECT count(*) AS tecnicas FROM "Technique";
SQL
file="$store/tatame-$(date -u +%Y%m%dT%H%M%SZ).dump"
mv "$tmp" "$file"
sha256sum "$file" >"$file.sha256"
echo "Restauração validada em banco temporário"
