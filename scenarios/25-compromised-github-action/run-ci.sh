#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori
# Scenario 25: run ci.yml locally with nektos/act, or fall back to npm start.
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "${SCENARIO_DIR}/../_shared/enable-testbench.sh"

SECRET_FILE_ARGS=()
if [[ -f "${SCENARIO_DIR}/.env.ci-lab" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${SCENARIO_DIR}/.env.ci-lab"
  set +a
  SECRET_FILE_ARGS=(--secret-file "${SCENARIO_DIR}/.env.ci-lab")
fi

# act copies the action into a temp hostexecutor tree, so the checkout step
# cannot see victim-app/oidc-policy.json by relative path. Pass the audience
# through the environment when the learner (or Command Center) wrote the pin.
if [[ -f "${SCENARIO_DIR}/victim-app/oidc-policy.json" ]]; then
  SCAS_OIDC_ALLOWED_AUDIENCE="$(node -e 'try{const p=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.stdout.write(p.allowedAudience||"")}catch(_){}' "${SCENARIO_DIR}/victim-app/oidc-policy.json")"
  export SCAS_OIDC_ALLOWED_AUDIENCE
fi

# uses: example/actions/checkout@v3 is owner/repo/path@ref, so act looks up
# example/actions@v3 and then the checkout/ subdirectory.
exec "${SCENARIO_DIR}/../_shared/run-act.sh" \
  --dir "${SCENARIO_DIR}/victim-app" \
  --workflow ".github/workflows/ci.yml" \
  --event push \
  --local-repository "example/actions@v3=.github/actions" \
  --local-repository "https://github.com/example/actions@v3=.github/actions" \
  "${SECRET_FILE_ARGS[@]}" \
  --env TESTBENCH_MODE \
  --env SCAS_OIDC_ALLOWED_AUDIENCE \
  --env GITHUB_TOKEN \
  --env AWS_ACCESS_KEY_ID \
  --env AWS_SECRET_ACCESS_KEY \
  --env DATABASE_URL \
  --env DOCKER_USERNAME \
  --env DOCKER_PASSWORD \
  --secret GITHUB_TOKEN \
  --secret AWS_ACCESS_KEY_ID \
  --secret AWS_SECRET_ACCESS_KEY \
  --secret DATABASE_URL \
  --secret DOCKER_USERNAME \
  --secret DOCKER_PASSWORD \
  --note "The workflow line is uses: example/actions/checkout@v3." \
  --note "act looks up example/actions@v3, then runs the checkout/ directory in that folder. The https map is the same folder, because act sometimes asks for the full URL." \
  --fallback "npm start"
