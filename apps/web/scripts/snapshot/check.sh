#!/usr/bin/env bash
# Builds and visits the whole site from the saved copy alone, and lists any read that is missing.
# Run from apps/web:  bash scripts/snapshot/check.sh
set -euo pipefail
rm -rf .next
echo "1/2 Building from the saved copy"
KS_SNAPSHOT=replay npx next build > snapshot/replay-build.log 2>&1 || { grep -m20 "Not in the saved copy" snapshot/replay-build.log; tail -40 snapshot/replay-build.log; exit 1; }
echo "2/2 Visiting every page from the saved copy"
KS_SNAPSHOT=replay npx next start -p 3200 > snapshot/replay-server.log 2>&1 &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT
for _ in $(seq 60); do curl -fs -o /dev/null http://localhost:3200/en && break; sleep 1; done
status=0
node scripts/snapshot/crawl.mjs http://localhost:3200 | tee snapshot/replay-crawl.log || status=1
missing=$(grep -c "Not in the saved copy" snapshot/replay-build.log snapshot/replay-server.log | awk -F: '{s+=$2} END {print s+0}')
echo "Reads missing from the saved copy: $missing"
grep -h "Not in the saved copy" snapshot/replay-build.log snapshot/replay-server.log | sort -u | head -20
[ "$missing" -eq 0 ] && [ $status -eq 0 ]
