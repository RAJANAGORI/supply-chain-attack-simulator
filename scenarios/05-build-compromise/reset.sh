#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 © Raja Nagori
# Reset 05-build-compromise: stop lab listeners and clear captures so the next run is clean.
# --deep also removes node_modules / .venv for a from-scratch setup.
SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCENARIO_DIR}"
"${SCENARIO_DIR}/../_shared/reset-lab.sh" 3000 "$@"
echo '{"calls":[]}' > infrastructure/github-api-audit.json
cat > infrastructure/github-environments.json <<'EOF'
{
  "environments": {
    "production": {
      "required_reviewers": [],
      "secrets": ["PROD_DEPLOY_KEY"],
      "note": "No protection rules. Any workflow run that reaches this job gets PROD_DEPLOY_KEY."
    }
  }
}
EOF
if [[ -f infrastructure/pr-checks.vulnerable.yml ]]; then
  cp infrastructure/pr-checks.vulnerable.yml victim-app/.github/workflows/pr-checks.yml
  echo "  restored vulnerable pr-checks.yml"
fi
echo "  cleared mock GitHub audit and restored unprotected production environment"
