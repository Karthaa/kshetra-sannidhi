#!/bin/bash
# Builds a throwaway database from the real migrations and runs the access checks on it.
# Nothing here touches staging or production: it needs only a local PostgreSQL 16.
#
#   sudo pg_ctlcluster 16 main start        (once)
#   bash db/dryrun/build.sh                 (as root; it runs psql as the postgres user)
#
# PostGIS is usually not installed locally, so the one generated position column in
# 0001_foundation.sql is left out, and 0003 (views and search, which need PostGIS) is skipped.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$(dirname "$HERE")")"
DB=ksdry
run() { runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 "$@"; }

run -d postgres -c "drop database if exists $DB" > /dev/null 2>&1
run -d postgres -c "drop role if exists anon" -c "drop role if exists authenticated" > /dev/null 2>&1
run -d postgres -c "create database $DB"

run -d $DB < "$HERE/stub.sql" > /dev/null
python3 - "$REPO/db/migrations/0001_foundation.sql" <<'PY' | run -d $DB > /dev/null 2>&1
import re, sys
s = open(sys.argv[1], encoding="utf-8").read()
s = s.replace("create extension if not exists postgis with schema extensions;", "")
s = re.sub(r"  geog       extensions\.geography\(Point, 4326\) generated always as\n.*?stored,\n", "", s, flags=re.S)
s = s.replace("create index site_locations_geog_idx on public.site_locations using gist (geog);", "")
sys.stdout.write(s)
PY
for m in 0002_security 0004_reference_data 0005_contributions 0006_editor_desk 0007_external_resources 0008_panchangam 0009_data_foundation; do
  run -d $DB < "$REPO/db/migrations/$m.sql" > /dev/null 2>&1
done
echo "schema built from migrations 0001, 0002, 0004, 0005, 0006, 0007, 0008 and 0009"
# db/dryrun/rehearse_import.sh wants the empty schema only, without the access checks' test rows.
[ -n "$KS_DRY_SCHEMA_ONLY" ] && exit 0

# The checks print what happened. Refusals are expected and are part of the result.
runuser -u postgres -- psql -X -q -d $DB < "$HERE/check_0006_0007.sql" 2>&1 | grep -v -E '^[tf]$'
runuser -u postgres -- psql -X -q -d $DB < "$HERE/check_0008.sql" 2>&1 | grep -v -E '^[tf]$'
runuser -u postgres -- psql -X -q -d $DB < "$HERE/check_0009.sql" 2>&1 | grep -v -E '^[tf]$'
