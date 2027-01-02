# Support matrix

What "supported" means here: a maintainer has run the path end to end on a clean machine - setup, attack, capture, reset - and `./scas doctor` passes on it. Anything not listed as tested might still work; it just is not part of the release check, so file an issue instead of assuming you broke something.

## Platforms

| Platform | Status | Notes |
|----------|--------|-------|
| macOS (Apple Silicon) | Tested | Primary development host |
| macOS (Intel) | Tested | Same paths; Docker Desktop required for container labs |
| Linux (Ubuntu 22.04 / 24.04) | Tested | `docker` group membership or `sudo` for container labs |
| Windows 11 via WSL2 | Tested | Treat WSL2 as the Linux path; Docker Desktop with WSL2 backend |
| Native Windows (PowerShell) | Not tested | Tracked as issue #84. Do not plan a workshop on it |

## Runtimes

| Tool | Pinned | Check |
|------|--------|-------|
| Node.js | 20.x (`.nvmrc` = 20.19.0) | `nvm use` from the repo root |
| npm | Bundled with Node 20 | Ships with the pinned Node |
| Python | 3.11.x (`.python-version` = 3.11.9) | Lab 22 is the Python-heavy one |
| pnpm | Invoked as `npx pnpm@9.15.9` | Lab 18 only. The `apps/` workspace installs with npm |
| Docker + compose plugin | Current stable | Optional; 23 of 36 labs have compose files |
| nektos/act | Current stable | Optional; local Actions runner for labs 05 and 25 |

Other Node majors usually run the labs, but the registry simulation in labs 02 and 11 and the workspace install in `apps/` are only verified on 20.x.

## Lab coverage

| Path | Coverage |
|------|----------|
| CLI (`setup.sh` per lab) | All 36 labs |
| Command Center (`:3100` / `:3101`) | All 36 labs |
| Docker compose per lab | 23 labs; 24-30 are host-only today |
| Elasticsearch / Kibana observability | Optional add-on for all labs |
| Floci cloud track | Optional add-on; deepest on the labs listed in `guides/FLOCI_INTEGRATION.md` |

## Flagship reliability bar

Labs 01, 05, 06, 21, and 25 are the teaching spine. The release check for these five is boring on purpose: clean machine, `./scripts/setup/setup.sh`, lab `setup.sh`, attack fires, capture lands, `./reset.sh` leaves the next run clean. Each flagship lab ships a `reset.sh` for that loop.

## Diagnostics

```bash
./scas doctor           # read-only environment check; warnings never fail
./scas doctor --json    # same report for CI or issue attachments
./scas support-bundle   # sanitized tarball under logs/ - you run it, you share it
```

The bundle rewrites home paths and login names, masks secret-shaped values, and excludes lab captures unless you pass `--with-captures`. Read it before attaching it to an issue.

## Out of support

- Pointing any lab at a real registry, real GitHub repository, or remote collector
- Running payload workflows outside `TESTBENCH_MODE=enabled`
- Exposing the control plane to an untrusted network
- Covert telemetry of any kind (there is none; do not add any)

**Related:** [SETUP.md](./SETUP.md) · [DOCKER_LABS.md](./DOCKER_LABS.md) · [OPERATIONS.md](../platform/OPERATIONS.md) · [↑ Getting started](./index.md)
