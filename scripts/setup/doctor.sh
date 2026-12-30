#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 — Supply Chain Attack Simulator © Raja Nagori
# scas doctor - local diagnostics for the testbench.
#
# Checks runtimes, required commands, Docker, port availability, disk and
# filesystem permissions, and the health of any services already running.
# Read-only: doctor never starts, stops, or kills anything.
#
# Usage:
#   ./scripts/setup/doctor.sh            human report (phosphor console)
#   ./scripts/setup/doctor.sh --json     machine-readable report on stdout
#   ./scas doctor                        same thing via the repo dispatcher
#
# Exit code: 0 when no required check fails, 1 otherwise. Warnings never
# fail the run; they mark optional tooling or occupied lab ports.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "${REPO_ROOT}"

# shellcheck source=scripts/lib/scas-term.sh
source "${REPO_ROOT}/scripts/lib/scas-term.sh"
# shellcheck source=scripts/setup/ports.env
source "${SCRIPT_DIR}/ports.env"

JSON_OUT=0
for arg in "$@"; do
  case "$arg" in
    --json) JSON_OUT=1 ;;
    -h|--help)
      grep '^#' "$0" | sed 's/^# \{0,1\}//' | sed -n '2,20p'
      exit 0
      ;;
  esac
done

PASS_COUNT=0
WARN_COUNT=0
FAIL_COUNT=0
JSON_ROWS=""

# result STATUS AREA NAME DETAIL
result() {
  local status="$1" area="$2" name="$3" detail="$4"
  case "$status" in
    ok)   PASS_COUNT=$((PASS_COUNT + 1)) ;;
    warn) WARN_COUNT=$((WARN_COUNT + 1)) ;;
    fail) FAIL_COUNT=$((FAIL_COUNT + 1)) ;;
  esac
  if [[ "$JSON_OUT" == "1" ]]; then
    local esc_detail
    esc_detail="$(printf '%s' "$detail" | sed 's/\\/\\\\/g; s/"/\\"/g')"
    JSON_ROWS="${JSON_ROWS}{\"status\":\"${status}\",\"area\":\"${area}\",\"check\":\"${name}\",\"detail\":\"${esc_detail}\"},"
    return 0
  fi
  local tag
  case "$status" in
    ok)   tag="${SCAS_BOLD}${SCAS_GREEN}[OK]${SCAS_R}" ;;
    warn) tag="${SCAS_BOLD}${SCAS_AMBER}[--]${SCAS_R}" ;;
    fail) tag="${SCAS_BOLD}${SCAS_RED}[XX]${SCAS_R}" ;;
  esac
  printf '  %b %-28s %s%s%s\n' "$tag" "$name" "${SCAS_DIM}${SCAS_GRAY}" "$detail" "${SCAS_R}"
}

section() {
  [[ "$JSON_OUT" == "1" ]] && return 0
  printf '\n  %s%s%s%s\n' "${SCAS_BOLD}${SCAS_CYAN}" "$1" "${SCAS_R}" ""
}

version_major() { printf '%s' "$1" | cut -d. -f1; }
version_minor() { printf '%s' "$1" | cut -d. -f2; }

port_listener() {
  # Prints "pid command" for the LISTEN socket on $1, empty when free.
  local p="$1" pid
  pid="$(lsof -nP -iTCP:"${p}" -sTCP:LISTEN -t 2>/dev/null | head -n 1 || true)"
  if [[ -n "$pid" ]]; then
    printf '%s %s' "$pid" "$(ps -p "$pid" -o comm= 2>/dev/null || echo '?')"
  fi
}

http_probe() {
  # http_probe URL TIMEOUT -> http status code or 000
  # curl prints 000 via -w even on connect failure, so no fallback print.
  local code
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time "${2:-2}" "$1" 2>/dev/null)"
  printf '%s' "${code:-000}"
}

# ---------------------------------------------------------------- runtimes
check_runtimes() {
  section "Runtimes (.nvmrc / .python-version)"

  local want_node want_py
  want_node="$(cat "${REPO_ROOT}/.nvmrc" 2>/dev/null || echo '')"
  want_py="$(cat "${REPO_ROOT}/.python-version" 2>/dev/null || echo '')"

  if command -v node >/dev/null 2>&1; then
    local got_node
    got_node="$(node --version 2>/dev/null | sed 's/^v//')"
    if [[ -n "$want_node" ]] && [[ "$(version_major "$got_node")" == "$(version_major "$want_node")" ]]; then
      result ok runtime "node" "v${got_node} (pinned ${want_node})"
    elif [[ -n "$want_node" ]]; then
      result warn runtime "node" "v${got_node} installed, .nvmrc pins ${want_node}; run: nvm use"
    else
      result ok runtime "node" "v${got_node}"
    fi
  else
    result fail runtime "node" "not on PATH; install Node ${want_node:-20}.x (nvm install)"
  fi

  if command -v npm >/dev/null 2>&1; then
    result ok runtime "npm" "v$(npm --version 2>/dev/null)"
  else
    result fail runtime "npm" "not on PATH"
  fi

  if command -v python3 >/dev/null 2>&1; then
    local got_py
    got_py="$(python3 --version 2>/dev/null | awk '{print $2}')"
    if [[ -n "$want_py" ]] && [[ "$(version_major "$got_py").$(version_minor "$got_py")" == "$(version_major "$want_py").$(version_minor "$want_py")" ]]; then
      result ok runtime "python3" "${got_py} (pinned ${want_py})"
    elif [[ -n "$want_py" ]]; then
      result warn runtime "python3" "${got_py} installed, .python-version pins ${want_py}"
    else
      result ok runtime "python3" "${got_py}"
    fi
  else
    result fail runtime "python3" "not on PATH; lab 22 needs Python ${want_py:-3.11}.x"
  fi

  if command -v git >/dev/null 2>&1; then
    result ok runtime "git" "$(git --version 2>/dev/null | awk '{print $3}')"
  else
    result fail runtime "git" "not on PATH"
  fi
}

# ---------------------------------------------------------------- commands
check_commands() {
  section "Commands"

  local cmd
  for cmd in curl lsof; do
    if command -v "$cmd" >/dev/null 2>&1; then
      result ok command "$cmd" "$(command -v "$cmd")"
    else
      result fail command "$cmd" "missing; port checks and capture probes need it"
    fi
  done

  for cmd in jq pnpm act; do
    if command -v "$cmd" >/dev/null 2>&1; then
      result ok command "$cmd (optional)" "$(command -v "$cmd")"
    else
      case "$cmd" in
        act)  result warn command "act (optional)" "missing; labs 05 and 25 run local GitHub Actions with it (scripts/setup/ensure-act.sh)" ;;
        pnpm) result warn command "pnpm (optional)" "missing; root workspace packageManager is pnpm (corepack enable)" ;;
        *)    result warn command "$cmd (optional)" "missing" ;;
      esac
    fi
  done
}

# ---------------------------------------------------------------- docker
check_docker() {
  section "Docker (optional; labs and platform services)"

  if ! command -v docker >/dev/null 2>&1; then
    result warn docker "docker CLI" "not on PATH; host path still works, Docker labs do not (scripts/setup/ensure-docker.sh)"
    return 0
  fi
  result ok docker "docker CLI" "$(docker --version 2>/dev/null | sed 's/Docker version //' | cut -d, -f1)"

  if docker info >/dev/null 2>&1; then
    result ok docker "daemon" "responsive"
  else
    result fail docker "daemon" "docker CLI present but the daemon is not answering; start Docker Desktop / the docker service"
  fi

  if docker compose version >/dev/null 2>&1; then
    result ok docker "compose" "$(docker compose version 2>/dev/null | awk '{print $NF}' | head -n1)"
  else
    result warn docker "compose" "compose plugin missing; docker/install.sh and lab compose files need it"
  fi
}

# ---------------------------------------------------------------- ports
check_ports() {
  section "Ports (scripts/setup/ports.env)"

  local p info busy=0
  for p in "${TESTBENCH_PORTS[@]}"; do
    info="$(port_listener "$p")"
    if [[ -z "$info" ]]; then
      result ok port ":${p}" "free"
    else
      busy=$((busy + 1))
      result warn port ":${p}" "LISTEN ${info} - fine mid-lab; stale after one (./scripts/setup/kill-port.sh ${p})"
    fi
  done

  for p in 3100 3101; do
    info="$(port_listener "$p")"
    if [[ -n "$info" ]]; then
      result ok port ":${p} (Command Center)" "LISTEN ${info}"
    else
      result ok port ":${p} (Command Center)" "free; start with ./run.sh when you want the UI"
    fi
  done

  if [[ "$busy" -gt 6 && "$JSON_OUT" != "1" ]]; then
    scas_dim "  many lab ports are busy; ./scripts/setup/teardown.sh frees them in one go"
  fi
}

# ---------------------------------------------------------------- disk/fs
check_disk() {
  section "Disk and permissions"

  local avail_mb
  avail_mb="$(df -m "${REPO_ROOT}" 2>/dev/null | awk 'NR==2 {print $4}')"
  if [[ -n "$avail_mb" ]]; then
    if [[ "$avail_mb" -lt 500 ]]; then
      result fail disk "free space" "${avail_mb} MB free on the repo volume; Docker images and node_modules need more"
    elif [[ "$avail_mb" -lt 2048 ]]; then
      result warn disk "free space" "${avail_mb} MB free; tight for Docker images (2 GB+ recommended)"
    else
      result ok disk "free space" "${avail_mb} MB free on the repo volume"
    fi
  fi

  if [[ -w "${REPO_ROOT}" ]]; then
    result ok fs "repo writable" "${REPO_ROOT}"
  else
    result fail fs "repo writable" "${REPO_ROOT} is not writable by $(id -un 2>/dev/null || echo 'this user')"
  fi

  if [[ -d "${REPO_ROOT}/logs" ]]; then
    if [[ -w "${REPO_ROOT}/logs" ]]; then
      result ok fs "logs/ writable" "present and writable"
    else
      result fail fs "logs/ writable" "exists but is not writable"
    fi
  else
    result warn fs "logs/" "missing; run ./scripts/setup/setup.sh to create it"
  fi

  local scas_home="${HOME:-/tmp}/.scas"
  if [[ -d "$scas_home" ]]; then
    if [[ -w "$scas_home" ]]; then
      result ok fs "~/.scas writable" "progress and run records live here"
    else
      result fail fs "~/.scas writable" "exists but is not writable; progress cannot persist"
    fi
  else
    if mkdir -p "$scas_home" 2>/dev/null; then
      result ok fs "~/.scas" "created; progress and run records live here"
    else
      result fail fs "~/.scas" "cannot create ${scas_home}"
    fi
  fi

  if [[ "${TESTBENCH_MODE:-}" == "enabled" ]]; then
    result ok env "TESTBENCH_MODE" "enabled in this shell"
  elif grep -q '^export TESTBENCH_MODE=enabled$' "${REPO_ROOT}/.testbench.env" 2>/dev/null; then
    result warn env "TESTBENCH_MODE" "armed in .testbench.env but not exported here; run: source .testbench.env"
  else
    result warn env "TESTBENCH_MODE" "not set; payloads stay inert until ./scripts/setup/setup.sh runs"
  fi
}

# ---------------------------------------------------------------- services
check_services() {
  section "Live services (probed, never started)"

  local code

  code="$(http_probe http://127.0.0.1:3101/api/health)"
  if [[ "$code" == "200" ]]; then
    result ok service "control plane :3101" "healthy"
  elif [[ "$code" != "000" ]]; then
    result warn service "control plane :3101" "answered HTTP ${code}, expected 200"
  else
    result ok service "control plane :3101" "not running; ./run.sh starts it"
  fi

  code="$(http_probe http://127.0.0.1:3100/)"
  if [[ "$code" == "200" || "$code" == "307" || "$code" == "302" ]]; then
    result ok service "dashboard :3100" "serving"
  elif [[ "$code" != "000" ]]; then
    result warn service "dashboard :3100" "answered HTTP ${code}"
  else
    result ok service "dashboard :3100" "not running; ./run.sh starts it"
  fi

  code="$(http_probe http://127.0.0.1:9200/_cluster/health)"
  if [[ "$code" == "200" ]]; then
    result ok service "elasticsearch :9200" "cluster health answered (optional observability)"
  elif [[ "$code" != "000" ]]; then
    result warn service "elasticsearch :9200" "answered HTTP ${code}; still starting?"
  else
    result ok service "elasticsearch :9200" "not running (optional; scripts/observability/elasticsearch-up.sh)"
  fi

  code="$(http_probe http://127.0.0.1:5601/api/status 4)"
  if [[ "$code" == "200" ]]; then
    result ok service "kibana :5601" "status green (optional observability)"
  elif [[ "$code" != "000" ]]; then
    result warn service "kibana :5601" "answered HTTP ${code}; Kibana takes a minute to come up"
  else
    result ok service "kibana :5601" "not running (optional)"
  fi

  code="$(http_probe http://127.0.0.1:4566/_floci/health)"
  if [[ "$code" == "200" ]]; then
    result ok service "floci :4566" "healthy (optional cloud track)"
  elif [[ "$code" != "000" ]]; then
    result warn service "floci :4566" "answered HTTP ${code}; check: docker logs scas-floci --tail 50"
  else
    result ok service "floci :4566" "not running (optional; scripts/floci/floci-up.sh)"
  fi

  # Lab mock servers: any testbench port with a listener should answer the
  # shared capture contract. A listener that 404s every probe is suspect.
  local p info
  for p in "${TESTBENCH_PORTS[@]}"; do
    info="$(port_listener "$p")"
    [[ -z "$info" ]] && continue
    case "$p" in 9200|5601) continue ;; esac
    code="$(http_probe "http://127.0.0.1:${p}/captured-data")"
    if [[ "$code" == "200" ]]; then
      result ok service "lab mock :${p}" "capture endpoint answering (${info})"
    else
      result warn service "lab mock :${p}" "LISTEN (${info}) but /captured-data gave HTTP ${code}; registry or custom lab server?"
    fi
  done
}

# ---------------------------------------------------------------- summary
main() {
  if [[ "$JSON_OUT" != "1" ]]; then
    scas_banner "doctor - read-only environment check"
  fi

  check_runtimes
  check_commands
  check_docker
  check_ports
  check_disk
  check_services

  if [[ "$JSON_OUT" == "1" ]]; then
    printf '{"pass":%d,"warn":%d,"fail":%d,"checks":[%s]}\n' \
      "$PASS_COUNT" "$WARN_COUNT" "$FAIL_COUNT" "${JSON_ROWS%,}"
  else
    printf '\n'
    scas_hr '─'
    printf '  %s%s%d passed%s · %s%d warnings%s · %s%d failed%s\n' \
      "${SCAS_BOLD}${SCAS_GREEN}" "" "$PASS_COUNT" "${SCAS_R}" \
      "${SCAS_AMBER}" "$WARN_COUNT" "${SCAS_R}" \
      "${SCAS_RED}" "$FAIL_COUNT" "${SCAS_R}"
    if [[ "$FAIL_COUNT" -gt 0 ]]; then
      scas_fail "Fix the [XX] rows above, then re-run: ./scas doctor"
      scas_dim "  Still stuck? ./scas support-bundle builds a sanitized archive for an issue."
    elif [[ "$WARN_COUNT" -gt 0 ]]; then
      scas_ok "Core checks pass. Warnings mark optional tooling or busy lab ports."
    else
      scas_ok "Environment is clean. Pick a lab: cd scenarios/01-typosquatting && ./setup.sh"
    fi
    printf '\n'
  fi

  [[ "$FAIL_COUNT" -eq 0 ]]
}

main
