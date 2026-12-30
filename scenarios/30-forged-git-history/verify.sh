#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
C2_URL="${C2_URL:-http://127.0.0.1:3030}"
curl -sf -X DELETE "${C2_URL}/captured-data" >/dev/null || true
cd "${ROOT}/victim-app"
TESTBENCH_MODE=enabled node index.js >/tmp/scas-30-verify.log 2>&1 || true
ok=0
DATA='{}'
for _ in $(seq 1 20); do
  DATA="$(curl -sf "${C2_URL}/captured-data" 2>/dev/null || echo '{}')"
  if echo "$DATA" | grep -q 'forged-git-history'; then
    ok=1
    break
  fi
  sleep 1
done
if [[ "$ok" -ne 1 ]]; then
  echo "Verification failed for 30-forged-git-history" >&2
  echo "$DATA" || true
  exit 1
fi
echo "Verification successful: 30-forged-git-history"
