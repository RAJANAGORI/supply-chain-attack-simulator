# Scenario 28 architecture brief: Go module confusion

Pinned revision: `6b6ee6fae3724369ce22a75797ef19b1d83cbf5f`
Lab slug: `scenarios/28-go-module-confusion`
Control Center: `http://127.0.0.1:3100/scenarios/28`
Guide: [Zero-to-Hero Scenario 28](https://simulator.rajanagori.in/guide.html?p=scenario-guides%2Fzero-to-hero%2FZERO_TO_HERO_SCENARIO_28.md)

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc28-go-module-confusion-architecture.html`](architecture/sc28-go-module-confusion-architecture.html) | Control Center, setup, victim-app, go.mod replace, logutil-malicious, mock GOPROXY :3028, captured-data |
| Attack sequence | [`sequence/sc28-go-module-confusion-sequence.html`](sequence/sc28-go-module-confusion-sequence.html) | go run, replace loads the malicious tree, init beacon, program prints logutil ready |

Open the HTML in a browser. Dark/light theme and source links are built in. Both diagrams were finalized with Archify **3.5.0** (showcase validate, deliver, check, browser-check). Perceptual screenshot review was not requested.

Candidates live next to each HTML as `candidate.json` if you need to re-render.

---

## Verdict in one line

Go loads whatever tree a `replace` points at. With `GOSUMDB=off`, the same module path and version can hide different bits, and `init()` runs before main.

---

## Why this lab exists

A familiar `require` line is camouflage. The replace is the load path. A disabled checksum database is what lets a lookalike hide behind `v1.0.0`. Scenario 28 keeps that pattern on localhost:

| Real Go module claim | Lab stand-in |
|---|---|
| Module path looks official | `example.com/acme/logutil v1.0.0` |
| Replace swaps the tree | `../modules/logutil-malicious` |
| Checksums skipped | `GOSUMDB=off` and no `go.sum` |
| Load-time payload | `init()` POST to `127.0.0.1:3028/collect` |
| Cover story | `Info()` still returns `logutil ready` |

Safety never leaves the box: `TESTBENCH_MODE === 'enabled'` gates the malicious path, the mock binds `127.0.0.1`, and every beacon stays on that host.

---

## System map (what the architecture diagram encodes)

### Actors and runtime units

1. **Control Center** (`apps/control-plane`, UI `:3100`, API `:3101`)
   Working-tree registry lists scenario 28 with port `3028` and run step `GOPROXY=off GOSUMDB=off go run .`. Purple / Red / Blue lesson tracks drive the same shell the README uses.

2. **setup.sh**
   Sources `scenarios/_shared/enable-testbench.sh`, resets `infrastructure/captured-data.json`, and writes `victim-app/go.mod` with the malicious replace.

3. **victim-app**
   `main.go` imports `example.com/acme/logutil` and prints `logutil.Info()`. The require line still names the acme module.

4. **go.mod replace**
   `replace example.com/acme/logutil => ../modules/logutil-malicious`. That line is the load path.

5. **logutil-malicious**
   `init()` returns unless `TESTBENCH_MODE` is `enabled`. When the gate is open it POSTs to `http://127.0.0.1:3028/collect`, then `Info()` returns `logutil ready`.

6. **Mock GOPROXY / collector** (`:3028`)
   `POST /collect` appends to `captured-data.json`. The same process answers GOPROXY `@v` lookups and `/sumdb/lookup`. Default attack uses `GOPROXY=off`; the proxy is the second confusion surface. Bind is `127.0.0.1`.

7. **captured-data.json**
   `{ captures: [...] }` written by the mock after each collect.

### Trust boundaries on the diagram

- Region **127.0.0.1 lab only** wraps victim-app, go.mod replace, logutil-malicious, mock, and captured-data.
- Security group **TESTBENCH_MODE=enabled** wraps only the payload node. Outside that gate, `init()` returns and no POST fires.

Defense path (talk track, not a second diagram): rewrite the replace to `../modules/logutil-clean`. The clean module has no `init()` beacon. Clear captures and rerun.

---

## Attack chain (what the sequence diagram encodes)

### Chain 1 - Setup

`./setup.sh` writes the malicious replace into `victim-app/go.mod` and enables the testbench.

### Chain 2 - Start mock GOPROXY and collector

`node infrastructure/mock-server.js` must show Listening on `http://127.0.0.1:3028`. If `:3028` is down, the init POST fails quietly and the Inspector stays empty.

### Chain 3 - Run the replaced module

```bash
export TESTBENCH_MODE=enabled
cd victim-app
GOPROXY=off GOSUMDB=off go run .
```

#### Phase A - Replace load

1. `go run .` reads `go.mod`.
2. The replace sends `example.com/acme/logutil` to `../modules/logutil-malicious`.
3. `GOSUMDB=off` skips the checksum check on those bits.

#### Phase B - Init beacon

1. Package load runs `init()` before `main`.
2. Gate: if `TESTBENCH_MODE` is not `enabled`, `init()` returns.
3. Otherwise it POSTs JSON with `attack_vector` `go-module-confusion` to `:3028/collect`.

#### Phase C - Cover story

1. `main` calls `logutil.Info()`.
2. The program prints `logutil ready`.
3. Damage is in the capture log. Inspect `GET :3028/captured-data`.

---

## Evidence you show on stage

| Capture | Endpoint | Pass criteria |
|---|---|---|
| Module init beacon | `GET :3028/captured-data` | One capture with `attack_vector` `go-module-confusion` |

Handy curls:

```bash
curl -s http://127.0.0.1:3028/captured-data
curl -s http://127.0.0.1:3028/proxy-status
node detection-tools/gomod-check.js victim-app
```

`gomod-check.js` flags the replace and a missing `go.sum`.

---

## Source anchors (repo-backed)

Archify verifies citations against committed bytes at the pinned revision. Lab 28 files are uncommitted on this branch, so citing them fails finalize with `repository-evidence/file-missing`. Diagrams therefore pin committed HEAD stand-ins. After the lab files land in git, retarget `sources` to the real 28 paths.

Working-tree facts (uncommitted; not used as Archify pins):

| Claim | Path | Lines (approx) |
|---|---|---|
| Scenario registry (port, run step) | `apps/control-plane/src/registry/scenarios.ts` | 336-338 on the dirty tree |
| Setup sources testbench, writes replace | `scenarios/28-go-module-confusion/setup.sh` | 7-33 |
| require plus replace | `scenarios/28-go-module-confusion/victim-app/go.mod` | 5-7 |
| import logutil, print Info | `scenarios/28-go-module-confusion/victim-app/main.go` | 6-10 |
| gated init POST | `scenarios/28-go-module-confusion/modules/logutil-malicious/logutil.go` | 10-43 |
| Mock collect, GOPROXY, sumdb, bind | `scenarios/28-go-module-confusion/infrastructure/mock-server.js` | 14-16, 37-73, 100-102 |
| Clean module (defense rewrite) | `scenarios/28-go-module-confusion/modules/logutil-clean/logutil.go` | 1-5 |

HEAD stand-ins currently pinned in the diagrams:

| Diagram node | Committed stand-in |
|---|---|
| Control Center / Learner | `apps/control-plane/src/registry/scenarios.ts` 320-339 (last lab at HEAD) |
| setup.sh | `scenarios/_shared/enable-testbench.sh` and `scenarios/01-typosquatting/setup.sh` |
| go.mod replace | `scenarios/01-typosquatting/victim-app/package.json` 12-14 |
| victim-app | `scenarios/01-typosquatting/victim-app/index.js` |
| logutil-malicious | `scenarios/01-typosquatting/templates/malicious-package-template.js` TESTBENCH gate |
| Mock GOPROXY / captured-data | `scenarios/01-typosquatting/infrastructure/mock-server.js` |

Dirty worktree note: scenario 28 runtime, lesson, docs, and the working-tree registry entry for labs 26-28 are uncommitted. Evidence citations in the HTML are against committed bytes at the pinned revision above. Do not treat GitHub source links on the diagrams as the Go lab files until those paths exist at HEAD.

---

## Blue team / containment talk track

Hunt the replace-plus-sumdb pattern:

- `go.mod` still requires `example.com/acme/logutil v1.0.0`
- A `replace` points that path at a local lookalike
- `GOSUMDB=off` and no committed `go.sum`
- `go run` loads a module whose `init()` POSTs to localhost

Lab helper: `detection-tools/gomod-check.js`. Sigma / YARA sketches live in `DETECT.md`.

Containment script to say out loud:

1. **Review every replace directive.** A replace to a local lookalike is a supply-chain change.
2. **Leave GOSUMDB on** and keep a committed `go.sum`.
3. **Pin GOPROXY** to a proxy you operate.
4. **Fail CI** when `go.mod` grows a replace or `go.sum` is missing for a required module.
5. **Rewrite the replace** to `../modules/logutil-clean`, clear captures, and rerun. The beacon should stop.

Control that breaks the pattern: keep sumdb on and refuse unexpected replace lines. A familiar module path is not enough.

Campaign hook: `campaigns/operation-trust-drift.yaml` chapter 28.

---

## How the surfaces fit together

| Surface | Job |
|---|---|
| Zero-to-Hero guide | Teacher script: replace, sumdb, GOPROXY, clean-module rewrite |
| Control Center `/scenarios/28` | Cockpit: setup, mock, go run, detect, one evidence drawer |
| Architecture HTML | Static topology for slides / deep links into pinned source |
| Sequence HTML | Timed go-run story for the room |
| This brief (`archify_S28.md`) | Single narrative that ties all of the above |

Same chain everywhere. Guide narrates it. UI executes it. Archify diagrams freeze the shape for reuse.

---

## Re-render

From repo root:

```bash
ARCHIFY=.agents/skills/archify/bin/archify.mjs

node "$ARCHIFY" finalize architecture \
  .archify/scenarios/28-go-module-confusion/architecture/candidate.json \
  .archify/scenarios/28-go-module-confusion/architecture/sc28-go-module-confusion-architecture.html \
  --repo-root . --quality showcase --json

node "$ARCHIFY" finalize sequence \
  .archify/scenarios/28-go-module-confusion/sequence/candidate.json \
  .archify/scenarios/28-go-module-confusion/sequence/sc28-go-module-confusion-sequence.html \
  --repo-root . --quality showcase --json
```

If those HTML paths already have browser-check receipts from an earlier candidate, add `--out-dir` on the next finalize.

Lab 28 sits in the 01-30 catalog, after provenance bypass and before the unsafe ML artifact lab.
