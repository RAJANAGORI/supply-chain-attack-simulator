#!/usr/bin/env bash
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
# shellcheck source=../../../../scripts/floci/floci-bridge.sh
source "${REPO_ROOT}/scripts/floci/floci-bridge.sh"

BUCKET="$(scas_floci_seed_scenario 35)"
scas_floci_s3_put_string "$BUCKET" "baseline/README.md" <<< "Maven repository confusion baseline"

echo "Floci seeded for scenario 35"
echo "   S3: s3://${BUCKET}"
