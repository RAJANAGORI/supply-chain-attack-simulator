#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
C2_URL="${C2_URL:-http://127.0.0.1:3033}"
curl -sf -X DELETE "${C2_URL}/captured-data" >/dev/null || true
cd "${ROOT}/victim-app"
TESTBENCH_MODE=enabled npm start >/tmp/scas-33-verify.log 2>&1 || true
ok=0
DATA='{}'
for _ in $(seq 1 20); do
  DATA="$(curl -sf "${C2_URL}/captured-data" 2>/dev/null || echo '{}')"
  if echo "$DATA" | grep -q 'terraform-module-takeover' && echo "$DATA" | grep -q 'terraform-provider-takeover'; then
    ok=1
    break
  fi
  sleep 1
done
if [[ "$ok" -ne 1 ]]; then
  echo "Verification failed for 33-terraform-module-takeover" >&2
  echo "$DATA" || true
  exit 1
fi
echo "Verification successful: 33-terraform-module-takeover"
