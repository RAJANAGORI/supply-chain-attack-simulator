#!/usr/bin/env bash
# Run one Atomic-style SCAS pilot test. Localhost labs only.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ID="${1:-}"

if [[ -z "${ID}" ]]; then
  echo "usage: bash detection-tools/atomic/run-atomic.sh 01|05|07|21" >&2
  exit 1
fi

if [[ "${TESTBENCH_MODE:-}" != "enabled" ]]; then
  echo "TESTBENCH_MODE=enabled is required" >&2
  exit 1
fi

case "${ID}" in
  01|05|07|21) ;;
  *)
    echo "pilot only covers labs 01, 05, 07, and 21" >&2
    exit 1
    ;;
esac

FILE="${ROOT}/detection-tools/atomic/T1195.002-scas-${ID}.yaml"
if [[ ! -f "${FILE}" ]]; then
  echo "missing ${FILE}" >&2
  exit 1
fi

# Pull the executor block and refuse anything that is not a local lab command.
CMD="$(python3 - "${FILE}" <<'PY'
import sys
from pathlib import Path
text = Path(sys.argv[1]).read_text()
if "command: |" not in text:
    raise SystemExit("no executor command")
block = text.split("command: |", 1)[1]
lines = []
for line in block.splitlines():
    if line.startswith("        "):
        lines.append(line[8:])
    elif line.strip() == "":
        lines.append("")
    else:
        break
print("\n".join(lines).strip())
PY
)"

if echo "${CMD}" | grep -E 'https?://' | grep -Ev 'https?://(127\.0\.0\.1|localhost)' >/dev/null; then
  echo "refusing non-localhost URL in atomic command" >&2
  exit 1
fi

PORT="$(echo "${CMD}" | python3 -c 'import sys,re; m=re.search(r"127\.0\.0\.1:(\d+)/captured-data", sys.stdin.read());
print(m.group(1) if m else "")')"
if [[ -z "${PORT}" ]]; then
  echo "atomic command is missing a localhost captured-data URL" >&2
  exit 1
fi

if lsof -nP -iTCP:"${PORT}" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "port ${PORT} is already in use; labs 01, 05, and 07 share 3000" >&2
  exit 1
fi

cd "${ROOT}"
OUT="$(bash -lc "${CMD}")"
printf '%s\n' "${OUT}"

if ! printf '%s\n' "${OUT}" | python3 -c '
import json,sys
text=sys.stdin.read()
dec=json.JSONDecoder()
last=None
i=0
while True:
    j=text.find("{", i)
    if j < 0:
        break
    try:
        obj, end=dec.raw_decode(text[j:])
        if isinstance(obj, dict) and ("captures" in obj or "beacons" in obj):
            last=obj
        i=j+max(end, 1)
    except json.JSONDecodeError:
        i=j+1
if last is None:
    raise SystemExit("no JSON object in atomic output")
caps=last.get("captures")
beacons=last.get("beacons")
n=0
if isinstance(caps, list):
    n=max(n, len(caps))
if isinstance(beacons, list):
    n=max(n, len(beacons))
if n < 1:
    raise SystemExit("atomic run produced no captures")
'; then
  echo "atomic run did not leave a non-empty localhost capture" >&2
  exit 1
fi
