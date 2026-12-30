# Scenario 05 architecture brief: Untrusted PR on a privileged workflow

Pinned revision: `6b6ee6fae3724369ce22a75797ef19b1d83cbf5f`
Lab slug: `scenarios/05-build-compromise`
Control Center: `http://127.0.0.1:3100/scenarios/05`
Guide: [Zero-to-Hero Scenario 05](https://simulator.rajanagori.in/guide.html?p=scenario-guides%2Fzero-to-hero%2FZERO_TO_HERO_SCENARIO_05.md)

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc05-build-compromise-architecture.html`](architecture/sc05-build-compromise-architecture.html) | Control Center, pr-checks.yml, fork PR preinstall, mock collector plus GitHub API, capture, optional Floci |
| Attack sequence | [`sequence/sc05-build-compromise-sequence.html`](sequence/sc05-build-compromise-sequence.html) | CI runs, checkout of the fork head, secret harvest, self-approval, green checks |

Open the HTML in a browser. Dark/light theme and source links are built in.

Candidates live next to each HTML as `candidate.json` if you need to re-render.

---

## Verdict in one line

A fork PR does not need a stolen maintainer password: `pull_request_target` plus a head checkout runs contributor code with the repo token, and that token can approve the same PR.

---

## Why this lab exists

GitHub Security Lab named this a pwn request in 2020. Lab 25 is the other CI story (mutable action tags). This lab never force-pushes an action.

| Real campaign claim | Lab stand-in |
|---|---|
| Workflow listens for `pull_request_target` | `pr-checks.yml` |
| Job checks out the PR head | checkout stub copies `attacker-pr/` |
| Fork `preinstall` runs with secrets | `attacker-pr/tools/preflight.js` |
| Exfiltrates to attacker C2 | POST to `http://127.0.0.1:3000/collect` |
| Token reused to approve the PR | mock GitHub `POST .../pulls/482/reviews` |
| Checks stay green | `npm test` still passes |

Safety never leaves the box: `TESTBENCH_MODE === 'enabled'` gates the malicious path, and every beacon stays on `127.0.0.1`.

---

## System map (what the architecture diagram encodes)

### Actors and runtime units

1. **Control Center** (`apps/control-plane`, UI `:3100`, API `:3101`)
   Registers scenario 05 with port `3000`, one service, run-ci step, one capture URL, and optional Floci seed/verify.

2. **setup.sh**
   Sources `scenarios/_shared/enable-testbench.sh`, plants lookalike CI secrets, resets capture, audit, and the unprotected environment fixture.

3. **pr-checks.yml**
   `pull_request_target`, head checkout, write permissions, `environment: production`.

4. **CI secrets**
   Planted in `victim-app/.env.lab`: GITHUB_TOKEN, PROD_DEPLOY_KEY, AWS lookalikes. Lab fixtures only.

5. **attacker-pr/**
   Fork PR tree. `preinstall` runs `tools/preflight.js`.

6. **Mock C2 + GitHub API**
   `infrastructure/mock-server.js` on `:3000`. Capture contract plus review endpoint that returns 403 after permissions drop.

7. **Optional Floci**
   Dual-write to `s3://scas-sc05-artifacts/` when enabled.

### Trust boundaries on the diagram

- Region **127.0.0.1 lab only** wraps workflow, secrets, fork PR, mock server, capture, and Floci.
- Security group **TESTBENCH_MODE=enabled** wraps only the fork preinstall node.

---

## Attack chain (what the sequence diagram encodes)

### Chain 1 - Setup

`./setup.sh` plants lookalike secrets and resets fixtures.

### Chain 2 - Start mock server

```bash
node infrastructure/mock-server.js
```

### Chain 3 - Run CI

```bash
export TESTBENCH_MODE=enabled
./run-ci.sh
```

`run-ci.sh` prefers `act` and falls back to `npm run ci`. Both materialize the fork tree and run `npm install`.

#### Phase A - Privileged trigger

The job believes it is handling PR #482 from `northrelay-fork`.

#### Phase B - Head checkout

Checkout copies `attacker-pr/` into the workspace.

#### Phase C - Harvest and reuse

`preflight.js` POSTs lookalike secrets, then asks the mock API to approve PR 482.

#### Phase D - Cover story

Tests pass. The run looks clean.

---

## Evidence you show on stage

| Capture | Endpoint | Pass criteria |
|---|---|---|
| Captured CI secrets | `GET :3000/captured-data` | JSON with `attack_vector: pull_request_target` |
| Token reuse | `GET :3000/api/audit-log` | `ci-bot` APPROVE on PR 482 |

```bash
curl -s http://127.0.0.1:3000/captured-data
curl -s http://127.0.0.1:3000/api/audit-log
```

---

## Source anchors (repo-backed)

| Claim | Path | Lines (approx) |
|---|---|---|
| Scenario registry | `apps/control-plane/src/registry/scenarios.ts` | 90-110 |
| Privileged workflow | `scenarios/05-build-compromise/victim-app/.github/workflows/pr-checks.yml` | 1-43 |
| Fork preinstall | `scenarios/05-build-compromise/attacker-pr/tools/preflight.js` | 52-100 |
| CI secret planting | `scenarios/_shared/plant-lookalike-secrets.sh` | 39-50 |
| Mock server | `scenarios/05-build-compromise/infrastructure/mock-server.js` | 58-90 |
| Setup narrative | `scenarios/05-build-compromise/setup.sh` | 8-48 |

---

## Blue team / containment talk track

Hunt the correlated shape:

- `pull_request_target` plus checkout of `github.event.pull_request.head`
- `npm install` on that job opening a localhost POST
- The Actions bot approving the same PR

Lab helpers: `detection-tools/workflow-injection-scanner.js`. Full Sigma / YARA sketches live in `DETECT.md`.

Containment:

1. Close the fork PR and disable `pr-checks.yml`.
2. Rotate every secret the job could read.
3. Move untrusted checks to `pull_request` with `contents: read`.
4. Require reviewers on `production`.
5. After permissions drop, the mock review call returns 403. After environment protection, `run-ci.sh` pauses.

Lab 25 remains the mutable-tag story. Do not mix the two remediations.

---

## How the surfaces fit together

| Surface | Job |
|---|---|
| Zero-to-Hero guide | Teacher script for the pwn-request path |
| Control Center `/scenarios/05` | Cockpit: setup, service, run-ci, detect |
| Architecture HTML | Topology for slides |
| Sequence HTML | Timed CI story |
| This brief | Narrative that ties the surfaces together |

---

## Re-render

From repo root:

```bash
ARCHIFY=.agents/skills/archify/bin/archify.mjs

node "$ARCHIFY" finalize architecture \
  .archify/scenarios/05-build-compromise/architecture/candidate.json \
  .archify/scenarios/05-build-compromise/architecture/sc05-build-compromise-architecture.html \
  --repo-root . --quality showcase --json

node "$ARCHIFY" finalize sequence \
  .archify/scenarios/05-build-compromise/sequence/candidate.json \
  .archify/scenarios/05-build-compromise/sequence/sc05-build-compromise-sequence.html \
  --repo-root . --quality showcase --json
```

Next CI lab after this one is 25 (mutable action tag), a different trust failure.
