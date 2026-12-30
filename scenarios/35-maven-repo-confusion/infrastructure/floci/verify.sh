#!/usr/bin/env bash
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
# shellcheck source=../../../../scripts/floci/floci-bridge.sh
source "${REPO_ROOT}/scripts/floci/floci-bridge.sh"

scas_floci_require
BUCKET="$(scas_floci_bucket_for_scenario 35)"

echo "=== Floci evidence - scenario 35 (Maven repository confusion) ==="
scas_floci_s3_ls "$BUCKET" "exfil/" || true
echo "  ../../detection-tools/floci/s3-exfil-check.sh 35"
