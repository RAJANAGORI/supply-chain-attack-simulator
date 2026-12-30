#!/usr/bin/env bash
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
exec "${SCENARIO_DIR}/../_shared/reset-lab.sh" 3031 "$@"
