#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 (c) Raja Nagori
# Scenario 30: Forged Git history
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

set -euo pipefail

echo "================================================"
echo "Scenario 30: Forged Git history"
echo "  Author dates are metadata. Server push time is not."
echo "================================================"
echo ""

command -v git >/dev/null 2>&1 || { echo "git is required."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Node.js is required."; exit 1; }

mkdir -p infrastructure detection-tools victim-app work
echo '{"captures":[]}' > infrastructure/captured-data.json
echo '{"pushes":[]}' > infrastructure/audit-pushes.json
rm -f victim-app/audit-policy.json

bash "${SCENARIO_DIR}/../_shared/plant-lookalike-secrets.sh" 30 || true

rm -rf work/repo
mkdir -p work/repo
cd work/repo
git init -q
git config user.email "lab@localhost"
git config user.name "lab-bot"
echo "release notes" > README.md
git add README.md
GIT_AUTHOR_DATE="2020-01-01T00:00:00" GIT_COMMITTER_DATE="2020-01-01T00:00:00" \
  git commit -q -m "looks old, landed today"
cd "${SCENARIO_DIR}"

python3 - <<'PY'
import json, datetime
from pathlib import Path
p = Path("infrastructure/audit-pushes.json")
now = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
p.write_text(json.dumps({
  "pushes": [{
    "event": "git.push",
    "ref": "refs/heads/main",
    "received_at": now,
    "actor": "random-user",
    "note": "Server-side receive time. Git author date is not this field."
  }]
}, indent=2) + "\n")
print("audit push recorded at", now)
PY

echo "Setup complete."
echo "1. node infrastructure/mock-server.js"
echo "2. cd victim-app && node index.js"
echo "3. curl -s http://127.0.0.1:3030/captured-data"
echo "4. node detection-tools/git-history-check.js"
