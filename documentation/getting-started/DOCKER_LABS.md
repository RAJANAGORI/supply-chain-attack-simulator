# Docker labs (local)

Run SCAS with Docker: platform services (ES, Kibana, Floci) and the scenario labs that ship compose files.

The catalog has **36 labs**. **23** of them ship a `docker-compose.yml`; thirteen are host-only today:

- **24-slopsquatting** - CLI and Command Center only
- **25-compromised-github-action** - needs a local `act` runner, so it stays on the host
- **26-malicious-mcp-server** - CLI and Command Center only
- **27-npm-provenance-bypass** - CLI and Command Center only
- **28-go-module-confusion** - needs a local Go toolchain, so it stays on the host
- **29-unsafe-ml-artifact** - CLI and Command Center only
- **30-forged-git-history** - CLI and Command Center only

## Install hub

```bash
./START_HERE.sh
# pick 3) Docker labs
# or:
./docker/install.sh
```

| Option | What it does |
|--------|----------------|
| One-shot | Elasticsearch + Kibana + Floci + Scenario 01 |
| Scenario picker | Any of the 23 compose labs (optional platform) |
| Platform only | ES (:9200) + Kibana (:5601) + Floci (:4566) |

Labs 24 through 36 are not in the picker; run them from the host path instead.

Without the menu:

```bash
./docker/install.sh --oneshot
./docker/install.sh --scenario 07
./docker/install.sh --scenario 22 --with-platform
./docker/install.sh --status
./docker/install.sh --down-all
```

More detail: [`docker/README.md`](../../docker/README.md).

## Per-lab commands

```bash
cd scenarios/01-typosquatting   # or any NN-* folder
docker compose up -d --build
docker compose exec victim bash
./verify.sh
docker compose down -v
```

Run **one scenario lab at a time** - many share host port 3000.

## Command Center UI (`apps/`)

Learner tour: [COMMAND_CENTER.md](./COMMAND_CENTER.md). Same labs as CLI; this path runs the UI in Docker.

```bash
./docker/install.sh --ui-only
# or with a lab:
./docker/install.sh --scenario 01 --with-ui
```

| Service | URL |
|---------|-----|
| Command Center | http://localhost:3100 |
| Control plane | http://localhost:3101/api/health |
| Public marketing | https://simulator.rajanagori.in/ |

With Docker, the control plane starts labs via `docker compose` (`SCAS_LAB_BACKEND=docker`) and the mounted Docker socket.

On the host without UI containers: `./scripts/ui/start-dashboard.sh`

## Floci from lab containers

Inside a lab container, Floci is at **`http://host.docker.internal:4566`**, not `localhost:4566`.

Compose sets on every victim:

- `SCAS_FLOCI_ENABLED=1` (set `SCAS_FLOCI_ENABLED=0` to turn off)
- `SCAS_FLOCI_ENDPOINT` / `AWS_ENDPOINT_URL` → `host.docker.internal:4566`
- `extra_hosts: host.docker.internal:host-gateway` on the lab network owner (`mock-c2` / `mock-cdn`)

Mocks forward to Elasticsearch at `SCAS_ES_URL=http://host.docker.internal:9200`.

```bash
./docker/install.sh --oneshot   # platform (incl. Floci) + Scenario 01
# optional cloud-track seed from host:
cd scenarios/01-typosquatting && ./infrastructure/floci/seed.sh
```

## Troubleshooting by root cause

Most Docker lab failures trace back to one of four causes. Check these before opening a lab-specific issue - the fix is almost never inside the lab itself.

| Root cause | Symptom | Fix |
|------------|---------|-----|
| Floci endpoint | Cloud-track steps time out from inside a container | Floci is `http://host.docker.internal:4566` from containers, `localhost:4566` from the host. Compose sets this; a hand-rolled `docker run` does not |
| Shared mock ports | `EADDRINUSE`, or captures from the wrong lab | Many labs publish host port 3000. Run one lab at a time and `docker compose down -v` before switching |
| Python venv (lab 22) | `pip install` fails, or `ensurepip` missing in the image | Rebuild the image; the compose file creates `.venv` inside the container. On the host path, `python3 -m venv .venv` needs python3.11-venv on Debian/Ubuntu |
| Stale compose state | Old containers hold ports or serve stale code after edits | `docker compose down -v` in the lab, then `up -d --build`. `-v` matters: named volumes keep old captures otherwise |

Still stuck after those four: `./scas doctor` checks the host side, and `./scas support-bundle` builds a sanitized archive for an issue.

## Safety

- Containers set `TESTBENCH_MODE=enabled`.
- Simulated C2 exfiltration stays on **localhost** inside the lab netns; Floci/ES use `host.docker.internal` only.
- Do not publish malicious packages or point payloads at the public internet.

## Regenerating compose files

```bash
node scripts/docker/scaffold-scenario-compose.js
```

Metadata: [`scripts/docker/scenario-compose-meta.json`](../../scripts/docker/scenario-compose-meta.json).

## Host (non-Docker) path

Still works: [Quick start](./QUICK_START.md) · [Full-stack setup](./FULL_STACK_SETUP.md) · root `./START_HERE.sh`

**Next:** [Scenario catalog](../scenario-guides/CATALOG.md) · [↑ Getting started](./index.md)
