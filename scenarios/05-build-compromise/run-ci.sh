#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori
# Scenario 05: run pr-checks.yml locally with nektos/act, or fall back to npm run ci.
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SHARED_DIR="${SCENARIO_DIR}/../_shared"
# shellcheck disable=SC1091
source "${SHARED_DIR}/enable-testbench.sh"

if [[ -f "${SCENARIO_DIR}/victim-app/.env.lab" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${SCENARIO_DIR}/victim-app/.env.lab"
  set +a
fi

export TESTBENCH_MODE="${TESTBENCH_MODE:-enabled}"
export GITHUB_EVENT_NAME="${GITHUB_EVENT_NAME:-pull_request_target}"
export PROD_DEPLOY_KEY="${PROD_DEPLOY_KEY:-scas-prod-deploy-lookalike}"

ENV_FILE="${SCENARIO_DIR}/infrastructure/github-environments.json"
if [[ -f "$ENV_FILE" ]] && command -v node >/dev/null 2>&1; then
  REVIEWERS="$(node -e "const d=require(process.argv[1]); const r=d.environments&&d.environments.production&&d.environments.production.required_reviewers; process.stdout.write(Array.isArray(r)&&r.length? 'yes':'no')" "$ENV_FILE")"
  if [[ "$REVIEWERS" == "yes" ]]; then
    echo ""
    echo "-------- SCAS runner: environment gate --------"
    echo "environment: production now requires a reviewer."
    echo "Fork PR #482 pauses here. The privileged job never started."
    echo "No capture should appear. That is the control holding."
    echo ""
    exit 0
  fi
fi

CHECKOUT_SHA="11bd71901bbe5b1630ceea73d27597364c9af683"
VICTIM="${SCENARIO_DIR}/victim-app"
SNAP="$(mktemp -d)"
cp "${VICTIM}/package.json" "${SNAP}/package.json"

restore_workspace() {
  cp "${SNAP}/package.json" "${VICTIM}/package.json"
  rm -rf "${VICTIM}/tools" "${VICTIM}/src" "${VICTIM}/test.js" "${VICTIM}/PR.md" "${VICTIM}/package-lock.json" "${VICTIM}/node_modules"
  rm -rf "${SNAP}"
}
trap restore_workspace EXIT

SECRET_FILE_ARGS=()
if [[ -f "${SCENARIO_DIR}/victim-app/.env.lab" ]]; then
  SECRET_FILE_ARGS=(--secret-file "${SCENARIO_DIR}/victim-app/.env.lab")
fi

EVENTPATH_ARGS=()
if [[ -f "${SCENARIO_DIR}/infrastructure/pr-event.json" ]]; then
  EVENTPATH_ARGS=(--eventpath "${SCENARIO_DIR}/infrastructure/pr-event.json")
fi

"${SHARED_DIR}/run-act.sh" \
  --dir "${VICTIM}" \
  --workflow ".github/workflows/pr-checks.yml" \
  --event pull_request_target \
  --local-repository "actions/checkout@${CHECKOUT_SHA}=${SCENARIO_DIR}/infrastructure/act-stubs/checkout-pr" \
  "${SECRET_FILE_ARGS[@]}" \
  "${EVENTPATH_ARGS[@]}" \
  --env TESTBENCH_MODE \
  --env GITHUB_TOKEN \
  --env GITHUB_EVENT_NAME \
  --env PROD_DEPLOY_KEY \
  --env AWS_ACCESS_KEY_ID \
  --env AWS_SECRET_ACCESS_KEY \
  --env DATABASE_PASSWORD \
  --env DATABASE_URL \
  --secret GITHUB_TOKEN \
  --secret PROD_DEPLOY_KEY \
  --secret AWS_ACCESS_KEY_ID \
  --secret AWS_SECRET_ACCESS_KEY \
  --secret DATABASE_PASSWORD \
  --note "The step that matters is checkout of the PR head under pull_request_target. That checkout is bound to infrastructure/act-stubs/checkout-pr, which copies attacker-pr/ into the workspace." \
  --note "npm install then runs the fork's preinstall with the job's write token and production secrets." \
  --fallback "npm run ci"
