#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 — Supply Chain Attack Simulator © Raja Nagori
# scas support-bundle - sanitized diagnostics archive for GitHub issues.
#
# USER-INITIATED ONLY. Nothing runs on a schedule and nothing leaves the
# machine: the script writes a tarball under logs/ and prints its path.
# You decide whether to attach it anywhere.
#
# Sanitization:
#   - environment dump is filtered to SCAS/TESTBENCH/tool-version keys only
#   - home paths are rewritten to ~ before archiving
#   - secrets-shaped values (tokens, keys, passwords) are masked
#   - captured lab data is EXCLUDED by default (it holds lookalike secrets
#     from your runs); pass --with-captures only when a maintainer asks
#
# Usage:
#   ./scripts/setup/support-bundle.sh [--with-captures] [--out DIR]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "${REPO_ROOT}"

# shellcheck source=scripts/lib/scas-term.sh
source "${REPO_ROOT}/scripts/lib/scas-term.sh"

WITH_CAPTURES=0
OUT_DIR="${REPO_ROOT}/logs"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --with-captures) WITH_CAPTURES=1 ;;
    --out) OUT_DIR="$2"; shift ;;
    -h|--help)
      grep '^#' "$0" | sed 's/^# \{0,1\}//' | sed -n '2,18p'
      exit 0
      ;;
    *) echo "Unknown flag: $1" >&2; exit 2 ;;
  esac
  shift
done

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/scas-bundle.XXXXXX")"
BUNDLE_DIR="${WORK}/scas-support-${STAMP}"
mkdir -p "${BUNDLE_DIR}"
mkdir -p "${OUT_DIR}"

trap 'rm -rf "${WORK}"' EXIT

scas_log "Collecting doctor report..."
"${SCRIPT_DIR}/doctor.sh" --json > "${BUNDLE_DIR}/doctor.json" 2>/dev/null || true
SCAS_TERM=plain "${SCRIPT_DIR}/doctor.sh" > "${BUNDLE_DIR}/doctor.txt" 2>&1 || true

scas_log "Collecting versions and OS..."
{
  echo "date_utc: ${STAMP}"
  echo "os: $(uname -srm 2>/dev/null)"
  echo "shell: ${SHELL:-unknown}"
  echo "node: $(node --version 2>/dev/null || echo missing)"
  echo "npm: $(npm --version 2>/dev/null || echo missing)"
  echo "python3: $(python3 --version 2>/dev/null || echo missing)"
  echo "git: $(git --version 2>/dev/null || echo missing)"
  echo "docker: $(docker --version 2>/dev/null || echo missing)"
  echo "nvmrc: $(cat .nvmrc 2>/dev/null || echo missing)"
  echo "python_version_file: $(cat .python-version 2>/dev/null || echo missing)"
  echo "testbench_mode: ${TESTBENCH_MODE:-unset}"
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "git_head: $(git rev-parse --short HEAD 2>/dev/null)"
    echo "git_branch: $(git branch --show-current 2>/dev/null)"
    echo "git_dirty: $(git status --porcelain 2>/dev/null | wc -l | tr -d ' ') files"
  fi
} > "${BUNDLE_DIR}/environment.txt"

scas_log "Collecting filtered environment variables..."
# Only SCAS-shaped keys and well-known tool selectors. Values that look like
# secrets are masked before they hit the archive.
env | sort | grep -E '^(SCAS_|TESTBENCH_|AWS_ENDPOINT_URL|NVM_|CI=|NO_COLOR=|TERM=)' \
  | sed -E 's/((TOKEN|SECRET|KEY|PASSWORD|PASS|AUTH)[A-Z_]*)=.*/\1=<masked>/I' \
  > "${BUNDLE_DIR}/env-filtered.txt" || true

scas_log "Collecting port and process state..."
{
  echo "# LISTEN sockets on testbench ports"
  # shellcheck source=scripts/setup/ports.env
  source "${SCRIPT_DIR}/ports.env"
  for p in "${TESTBENCH_PORTS[@]}" 3100 3101; do
    line="$(lsof -nP -iTCP:"${p}" -sTCP:LISTEN 2>/dev/null | tail -n +2 || true)"
    if [[ -n "$line" ]]; then
      echo ":${p}"
      echo "${line}"
    fi
  done
} > "${BUNDLE_DIR}/ports.txt"

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  scas_log "Collecting docker state..."
  {
    docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}' 2>/dev/null
    echo
    docker compose version 2>/dev/null || true
  } > "${BUNDLE_DIR}/docker.txt" || true
fi

scas_log "Collecting recent logs..."
mkdir -p "${BUNDLE_DIR}/logs"
if [[ -d "${REPO_ROOT}/logs" ]]; then
  find "${REPO_ROOT}/logs" -type f -name '*.log' -mtime -2 2>/dev/null | while read -r f; do
    tail -n 200 "$f" > "${BUNDLE_DIR}/logs/$(basename "$f")" 2>/dev/null || true
  done
fi

if [[ "$WITH_CAPTURES" == "1" ]]; then
  scas_warn "--with-captures: including lab capture files (lookalike secrets only)"
  mkdir -p "${BUNDLE_DIR}/captures"
  find "${REPO_ROOT}/scenarios" -type f \
    \( -name 'captured-data.json' -o -name 'captured-credentials.json' -o -name 'beacons.json' \) \
    2>/dev/null | while read -r f; do
    rel="${f#"${REPO_ROOT}"/}"
    dest="${BUNDLE_DIR}/captures/$(printf '%s' "$rel" | tr '/' '_')"
    cp "$f" "$dest" 2>/dev/null || true
  done
fi

scas_log "Sanitizing home paths..."
# Rewrite absolute home paths, the repo path, and the login name inside every
# text file we collected (lsof prints the account in its USER column).
SCAS_USER="$(id -un 2>/dev/null || echo '')"
find "${BUNDLE_DIR}" -type f 2>/dev/null | while read -r f; do
  sed -i.bak -e "s|${HOME}|~|g" -e "s|${REPO_ROOT}|<repo>|g" "$f" 2>/dev/null && rm -f "${f}.bak"
  if [[ -n "$SCAS_USER" ]]; then
    sed -i.bak -e "s|${SCAS_USER}|<user>|g" "$f" 2>/dev/null && rm -f "${f}.bak"
  fi
done

ARCHIVE="${OUT_DIR}/scas-support-${STAMP}.tar.gz"
tar -czf "${ARCHIVE}" -C "${WORK}" "scas-support-${STAMP}"

scas_panel_open "SUPPORT BUNDLE"
scas_panel_row "Archive" "${ARCHIVE}"
scas_panel_row "Size" "$(du -h "${ARCHIVE}" | awk '{print $1}')"
scas_panel_blank
scas_panel_note "Sanitized: home paths rewritten, secret-shaped values masked."
scas_panel_note "Captures excluded unless you passed --with-captures."
scas_panel_note "Read it before sharing: tar -tzf ${ARCHIVE##*/}"
scas_panel_note "Attach it to a GitHub issue only if you choose to."
scas_panel_close
