#!/usr/bin/env bash
# Saves a copy of everything the site reads from the database, while the database is on.
# Run from apps/web:  bash scripts/snapshot/save.sh "staging, 14 December 2026"
# Then check it with: bash scripts/snapshot/check.sh
set -euo pipefail
label="${1:-database}"
export NODE_USE_ENV_PROXY=1

echo "1/5 Saving the search tables"
node --env-file=.env.local scripts/snapshot/save-search-tables.mjs

echo "2/5 Building with every read recorded"
rm -rf .next snapshot/entries
KS_SNAPSHOT=record npx next build > snapshot/record-build.log 2>&1 || { tail -40 snapshot/record-build.log; exit 1; }

echo "3/5 Visiting every page with every read recorded"
KS_SNAPSHOT=record npx next start -p 3100 > snapshot/record-server.log 2>&1 &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT
for _ in $(seq 60); do curl -fs -o /dev/null http://localhost:3100/en && break; sleep 1; done
node scripts/snapshot/crawl.mjs http://localhost:3100 | tee snapshot/record-crawl.log
kill $server; trap - EXIT

echo "4/5 Joining the saved reads"
node scripts/snapshot/join.mjs "$label"
echo "5/5 Done. The database can be paused once check.sh passes."
