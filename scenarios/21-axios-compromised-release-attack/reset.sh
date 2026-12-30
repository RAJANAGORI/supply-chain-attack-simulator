#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori
# Reset 21-axios-compromised-release-attack: stop lab listeners and clear captures so the next run is clean.
# --deep also removes node_modules / .venv for a from-scratch setup.
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
exec "${SCENARIO_DIR}/../_shared/reset-lab.sh" 3021 "$@"
