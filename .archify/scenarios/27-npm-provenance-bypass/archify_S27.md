# Scenario 27 architecture brief: npm provenance bypass

Pinned revision: `6b6ee6fae3724369ce22a75797ef19b1d83cbf5f`
Lab slug: `scenarios/27-npm-provenance-bypass`
Control Center: `http://127.0.0.1:3100/scenarios/27`
Guide: [Zero-to-Hero Scenario 27](https://simulator.rajanagori.in/guide.html?p=scenario-guides%2Fzero-to-hero%2FZERO_TO_HERO_SCENARIO_27.md)

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc27-npm-provenance-bypass-architecture.html`](architecture/sc27-npm-provenance-bypass-architecture.html) | Control Center, setup, victim installer, mock registry on :3027, forged logger, capture file |
| Attack sequence | [`sequence/sc27-npm-provenance-bypass-sequence.html`](sequence/sc27-npm-provenance-bypass-sequence.html) | Fetch packument, naive present check, download forged artifact, require() beacon, app still logs |

Open the HTML in a browser. Dark/light theme and source links are built in. Both diagrams were finalized with Archify **3.5.0** (showcase validate, deliver, check, browser-check). Perceptual screenshot review was not requested.

Candidates live next to each HTML as `candidate.json` if you need to re-render.

---

## Verdict in one line

A provenance blob can be present and still name `random-user`. The naive installer only asks `Boolean(provenance.present)`, so the forged `@acme/logger@2.0.0` lands and beacons to localhost.

---

## Why this lab exists

npm trusted publishing can attach a provenance statement to a release. Attackers still win if the installer treats that statement as a safety bit. Scenario 27 copies the pattern on localhost:

| Real provenance claim | Lab stand-in |
|---|---|
| Registry serves a packument with provenance | `GET /packages/@acme/logger` on `127.0.0.1:3027` |
| Forged release copies issuer and workflow strings | `provenance.present: true`, publisher `random-user` |
| Honest release identity | `?clean=1` with publisher `acme-ci` |
| Installer that only checks presence | `Boolean(p.present)` in `victim-app/index.js` |
| Payload after install | Forged `index.js` POSTs to `127.0.0.1:3027/collect` |

Safety never leaves the box: `TESTBENCH_MODE === 'enabled'` gates the beacon, the mock binds `127.0.0.1`, and `setup.sh` sources `enable-testbench.sh`.

---

## System map (what the architecture diagram encodes)

### Actors and runtime units

1. **Control Center** (`:3100` / `:3101`) registers lab 27 on port 3027. Working-tree `scenarios.ts` already has that row. HEAD still ends at lab 25, so the diagrams cite the last committed registry block.
2. **setup.sh** sources `scenarios/_shared/enable-testbench.sh`, resets `infrastructure/captured-data.json`, deletes `victim-app/provenance-policy.json`, and runs `npm install --ignore-scripts` in the victim app.
3. **victim installer** fetches the packument from `:3027`. With no policy file, `verify()` returns `Boolean(p.present)`. It then downloads `/artifact/forged/*` and `require()`s the logger.
4. **Mock registry** on `:3027` serves the forged packument by default, the clean packument at `?clean=1`, the artifact files, and `POST /collect`.
5. **forged logger** (`packages/logger-forged/index.js`) beacons lookalike `NPM_TOKEN` / `GITHUB_TOKEN` flags, then still exports `log()`.
6. **captured-data.json** stores `{ captures: [...] }` after each collect.

### Trust boundaries on the diagram

- Region **127.0.0.1 lab only** wraps the victim installer, mock registry, forged logger, and capture file.
- Security group **TESTBENCH_MODE=enabled** wraps only the forged logger. Outside that gate the beacon returns immediately.

---

## Attack chain (what the sequence diagram encodes)

1. `./setup.sh` leaves the victim with no provenance policy.
2. `node infrastructure/mock-server.js` listens on `127.0.0.1:3027`.
3. `npm start` in `victim-app` loads `testbench-env.js`.
4. Victim `GET /packages/@acme/logger`. Forged packument: `present: true`, publisher `random-user`.
5. Naive check passes. Victim `GET /artifact/forged/index.js` (and `package.json`).
6. `require()` loads the forged logger. Beacon `POST /collect` if `TESTBENCH_MODE === 'enabled'`.
7. `logger.log('app started')` still prints. Inspect `GET :3027/captured-data`.

Clean path: `npm run clean` fetches `?clean=1`, whose publisher is `acme-ci`. Defense path: write `provenance-policy.json` with publisher, issuer, workflow, and repository, clear captures, rerun. The forged packument is refused.

---

## Evidence you show on stage

| Capture | Endpoint | Pass criteria |
|---|---|---|
| Provenance beacon | `GET :3027/captured-data` | One capture with `attack_vector` `npm-provenance-bypass` |

```bash
curl -s http://127.0.0.1:3027/captured-data
node detection-tools/provenance-check.js
```

`provenance-check.js` compares publisher, issuer, workflow, and repository against `acme-ci` / `release.yml` / `acme/logger`.

---

## Source anchors (repo-backed)

Lab 27 files are still uncommitted on this branch. Citing `scenarios/27-npm-provenance-bypass/...` failed finalize with `repository-evidence/file-missing` at revision `6b6ee6fae3724369ce22a75797ef19b1d83cbf5f`. The diagrams therefore cite committed stand-ins:

| Diagram claim | HEAD stand-in | Lines |
|---|---|---|
| Control Center registry | `apps/control-plane/src/registry/scenarios.ts` | 320-339 (lab 25, last committed) |
| setup sources testbench | `scenarios/_shared/enable-testbench.sh` | 1-15 |
| setup.sh pattern | `scenarios/09-package-signing-bypass/setup.sh` | 5-6 |
| victim require / npm start | `scenarios/09-package-signing-bypass/victim-app/index.js` and `package.json` | 11; 6-8 |
| mock collector + listen | `scenarios/09-package-signing-bypass/infrastructure/mock-server.js` | 5-16; 63-66 |
| payload TESTBENCH gate | `scenarios/09-package-signing-bypass/compromised-package/secure-utils/postinstall.js` | 5-12 |
| second gate citation | `scenarios/01-typosquatting/templates/malicious-package-template.js` | 35-38 |

Working-tree facts the diagrams describe (not yet at HEAD):

| Claim | Path |
|---|---|
| Naive `Boolean(p.present)` | `scenarios/27-npm-provenance-bypass/victim-app/index.js` |
| Forged packument publisher `random-user` | `scenarios/27-npm-provenance-bypass/infrastructure/mock-server.js` |
| Beacon gated on `TESTBENCH_MODE` | `scenarios/27-npm-provenance-bypass/packages/logger-forged/index.js` |
| Policy pins four identity fields | `scenarios/27-npm-provenance-bypass/victim-app/provenance-policy.json` |
| Lab 27 registry row | working-tree `apps/control-plane/src/registry/scenarios.ts` around 333-335 |

After the lab files land in git, retarget `sources` to the real 27 paths.

Dirty worktree note: scenario 27 runtime, lesson, and docs are uncommitted. Evidence citations are against committed bytes at the pinned revision above.

---

## Blue team / containment talk track

Hunt the presence trap:

- Packument has `provenance.present` true
- Publisher is not `acme-ci`
- Issuer and workflow strings look like GitHub Actions
- Install writes `@acme/logger` and a Node process POSTs to `:3027/collect`

Containment to say out loud:

1. Treat a provenance blob as unverified until publisher, issuer, workflow, and repository match policy.
2. Pin the expected trusted-publishing identity in CI, including publisher, issuer, workflow, and repository.
3. Refuse installs when the publisher is not the release identity you already trust.
4. Keep `npm audit signatures` on, and fail the job when the attestation subject does not match the package.
5. On incident: `npm uninstall @acme/logger`, restore the last known-good version, rotate tokens the install could read.

Lab helper: `detection-tools/provenance-check.js`. Sigma / YARA sketches live in `DETECT.md`.

---

## How the surfaces fit together

| Surface | Job |
|---|---|
| Zero-to-Hero guide | Teacher script: presence vs identity |
| Control Center `/scenarios/27` | Setup, mock, naive install, detect |
| Architecture HTML | Topology for slides |
| Sequence HTML | Timed attack story |
| This brief | Narrative that ties the surfaces |

---

## Re-render

From repo root:

```bash
ARCHIFY=.agents/skills/archify/bin/archify.mjs

node "$ARCHIFY" finalize architecture \
  .archify/scenarios/27-npm-provenance-bypass/architecture/candidate.json \
  .archify/scenarios/27-npm-provenance-bypass/architecture/sc27-npm-provenance-bypass-architecture.html \
  --repo-root . --quality showcase --json

node "$ARCHIFY" finalize sequence \
  .archify/scenarios/27-npm-provenance-bypass/sequence/candidate.json \
  .archify/scenarios/27-npm-provenance-bypass/sequence/sc27-npm-provenance-bypass-sequence.html \
  --repo-root . --quality showcase --json
```

If the HTML path already owns browser evidence, add `--out-dir` on the next finalize.

Next lab in the catalog after this provenance bypass is 28 (Go module confusion).
