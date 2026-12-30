#!/usr/bin/env bash
# SCAS-FP-RN-8d4f2c9a1e7b3065 — Supply Chain Attack Simulator © Raja Nagori
# Shared per-lab reset. A lab's reset.sh calls this with its ports:
#
#   #!/usr/bin/env bash
#   SCENARIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
#   cd "${SCENARIO_DIR}"
#   exec "${SCENARIO_DIR}/../_shared/reset-lab.sh" 3000 "$@"
#
# Reset has to leave the next run clean:
#   - stops this lab's listeners on its ports (never the Command Center)
#   - clears capture files back to an empty {"captures":[]} log
#   - removes stray beacon / credential captures
#   - --deep also removes node_modules / .venv so the next setup reinstalls
#
# Safety rails:
#   - only kills processes whose working directory is inside this repo
#   - Docker-published ports are freed with `docker compose down` in the lab,
#     and only when the publishing container belongs to this lab
#   - anything else is reported and left running

set -uo pipefail

SCENARIO_DIR="$(pwd)"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEEP=0
PORTS=()

for arg in "$@"; do
  case "$arg" in
    --deep) DEEP=1 ;;
    -h|--help)
      grep '^#' "$0" | sed 's/^# \{0,1\}//' | sed -n '2,20p'
      exit 0
      ;;
    ''|*[!0-9]*) echo "Unknown argument: ${arg} (ports and --deep only)" >&2; exit 2 ;;
    *) PORTS+=("$arg") ;;
  esac
done

PROTECTED_PORTS="3100 3101"

is_protected() {
  case " ${PROTECTED_PORTS} " in
    *" $1 "*) return 0 ;;
    *) return 1 ;;
  esac
}

proc_cwd() {
  lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1
}

# stop_port PORT — one port, three ownership cases.
stop_port() {
  local p="$1"
  if is_protected "$p"; then
    echo "  :${p} is the Command Center - leaving it alone"
    return 0
  fi

  local pids pid comm cwd stopped=0
  pids="$(lsof -nP -iTCP:"${p}" -sTCP:LISTEN -t 2>/dev/null || true)"
  if [[ -z "$pids" ]]; then
    echo "  :${p} already free"
    return 0
  fi

  for pid in $pids; do
    comm="$(ps -p "$pid" -o comm= 2>/dev/null || echo '?')"
    case "$comm" in
      *docker*|*vpnkit*|*Docker*)
        # A Docker proxy owns the socket. Only compose-down when the
        # publishing container is this lab's; never kill the Docker backend.
        local slug container
        slug="$(basename "${SCENARIO_DIR}")"
        container="$(docker ps --filter "publish=${p}" --format '{{.Names}}' 2>/dev/null | head -n 1)"
        if [[ -n "$container" ]] && [[ "$container" == *"${slug%%-*}*" || "$container" == *"${slug}"* ]]; then
          if [[ -f "${SCENARIO_DIR}/docker-compose.yml" ]]; then
            (cd "${SCENARIO_DIR}" && docker compose down >/dev/null 2>&1) || true
            echo "  :${p} docker compose down (${container})"
            stopped=1
          fi
        else
          echo "  :${p} published by unrelated container '${container:-unknown}' - stop it yourself (docker stop ${container:-<name>})"
        fi
        ;;
      *)
        cwd="$(proc_cwd "$pid")"
        if [[ -n "$cwd" && "$cwd" == "${REPO_ROOT}"* ]]; then
          kill -9 "$pid" 2>/dev/null || true
          echo "  :${p} stopped ${comm} (pid ${pid}, cwd inside repo)"
          stopped=1
        else
          echo "  :${p} held by ${comm} (pid ${pid}) outside this repo - left running"
        fi
        ;;
    esac
  done
  return 0
}

echo "Resetting lab: ${SCENARIO_DIR}"

for p in ${PORTS[@]+"${PORTS[@]}"}; do
  stop_port "$p"
done

# Capture files: back to the empty shared contract, not deleted, so a running
# mock server keeps its expected file layout on the next capture.
find "${SCENARIO_DIR}" -type f \
  \( -name 'captured-data.json' -o -name 'captured-credentials.json' \) \
  -not -path '*/node_modules/*' 2>/dev/null | while read -r f; do
  printf '{"captures":[]}\n' > "$f"
  echo "  cleared ${f#"${SCENARIO_DIR}"/}"
done
find "${SCENARIO_DIR}" -type f -name 'beacons.json' \
  -not -path '*/node_modules/*' -delete 2>/dev/null || true

if [[ "$DEEP" == "1" ]]; then
  find "${SCENARIO_DIR}" -type d -name 'node_modules' -prune -exec rm -rf {} + 2>/dev/null || true
  rm -rf "${SCENARIO_DIR}/.venv" 2>/dev/null || true
  echo "  removed node_modules / .venv (next setup reinstalls)"
fi

echo "Reset complete. Re-run ./setup.sh for a clean pass."
