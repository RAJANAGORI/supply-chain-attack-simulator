# SCAS

Local supply-chain attack labs. 36 of them, folders `scenarios/01-` through `scenarios/36-`. Education only. Isolated host. Docs hub is `documentation/index.md`.

This file is the portable brief for any coding agent or tool that looks for `AGENTS.md`. Cursor also loads `.cursor/rules/*.mdc`. If those disagree with this file, keep the safety rules below and follow the more specific path notes.

## Safety

Do not weaken these.

- `setup.sh` sources `scenarios/_shared/enable-testbench.sh`.
- Payloads run malicious paths only when `TESTBENCH_MODE === 'enabled'`.
- Exfil, publish, and mock C2 stay on `127.0.0.1` / `localhost`.
- Decisions, PR triage, campaigns, and classroom change teaching path and scores. They do not open the network.
- Never point a lab at a real registry, real GitHub repo, or remote collector. Never tell a learner to run a payload workflow on a live repository.

## Two drivers, same labs

| Driver | How | When |
|--------|-----|------|
| CLI | `scenarios/NN-slug/setup.sh` + that lab's README | CI, scripts, raw debugging |
| Command Center | UI `:3100`, control plane `:3101` | Learning, teaching, demos (`./run.sh`) |

Learner path: `documentation/getting-started/COMMAND_CENTER.md`. Maintainer UI note: `documentation/platform/DASHBOARD.md`.

```bash
./START_HERE.sh          # installer menu (labs / workshop / docker)
./run.sh                 # Command Center stack
source .scas.env         # after install, if the shell needs lab env
```

## Layout

```
scenarios/NN-slug/          labs
scenarios/_shared/          testbench, mock-server template, act runner
apps/control-plane/         lab registry, lessons, CTF, classroom
apps/dashboard/             Command Center UI
campaigns/*.yaml            multi-lab storylines
detection-tools/            scanners, ES forward, runbooks
documentation/              canonical Markdown
docs/                       GitHub Pages mirror; do not edit both
scripts/                    setup, docs sync, diagram checks
.cursor/skills/             long authoring workflows (plain SKILL.md)
.archify/scenarios/         per-lab architecture + sequence HTML
```

Control plane after the immersive merge: `apps/control-plane/src/{labs,learning,ctf,registry,routes}/`.

## Copy from one lab, then grep

Read the canonical file. Grep `scenarios/` and `documentation/scenario-guides/`. Apply the same diff. Do not open all 36 folders.

| Need | Path |
|------|------|
| Mock server | `scenarios/01-typosquatting/infrastructure/mock-server.js` |
| New mock server | `scenarios/_shared/mock-server-template.js` |
| Setup | `scenarios/01-typosquatting/setup.sh` |
| Payload template | `scenarios/01-typosquatting/templates/malicious-package-template.js` |
| DETECT runbook | `scenarios/01-typosquatting/DETECT.md` |
| Guided lesson | `scenarios/01-typosquatting/lesson.yaml` |
| Scenario registry | `apps/control-plane/src/registry/scenarios.ts` |
| Lesson schema | `apps/control-plane/src/registry/lesson-types.ts` |
| Campaigns | `campaigns/*.yaml` |
| ES forward hook | `detection-tools/es/forward-capture.js` |
| Scripts / doc sync | `documentation/platform/TOOLING.md` |
| Ports | `scripts/setup/ports.env` |

Exceptions: **06** uses `credential-harvester.js` and `mock-cdn.js`. **21** and **22** are npm/PyPI sims. **22** uses `mock_server.py`.

Shared mock-server contract (Node majority):

- `POST /collect` appends exfil JSON to a `{ captures: [...] }` file
- `GET|DELETE /captured-data`
- After each capture: `require('../../../detection-tools/es/forward-capture').forwardCaptureIfEnabled(__dirname, captureEntry).catch(() => {})`

## Docs

Canonical Markdown lives in `documentation/`. `docs/` is the Pages mirror. Edit `documentation/` or the scenario folder.

Each lab ships `README.md`, `DETECT.md`, and `lesson.yaml`. Mitigation copy is owned by `scripts/lib/mitigation-playbooks.js`. After mitigation edits, follow the lifecycle in `documentation/platform/TOOLING.md`.

Markdown and `.mdc` rules: ASCII `-` and straight quotes only. No em dash, en dash, curly quotes, or zero-width marks. CI runs `node scripts/docs/check-markdown-watermarks.js`.

`lesson.yaml` is teaching metadata. Shell commands stay in `apps/control-plane/src/registry/scenarios.ts`. README stays the CLI path.

## Longer workflows

Open the matching skill. The files are ordinary Markdown, so any agent can read them.

| Task | Skill |
|------|-------|
| README / DETECT / mitigation / new-lab docs | `.cursor/skills/scas-scenario-docs/SKILL.md` |
| `lesson.yaml`, campaigns, classroom, CTF | `.cursor/skills/scas-immersive-lessons/SKILL.md` |
| Archify pack under `.archify/scenarios/NN-slug/` | `.cursor/skills/scas-archify-scenario-pack/SKILL.md` |
| Hygiene, sanitization, unused-code cleanup | `.cursor/skills/scas-hygiene/SKILL.md` |

Path-scoped Cursor rules, same content in shorter form:

- `.cursor/rules/scas-core.mdc` (always-on map)
- `.cursor/rules/scas-scenarios.mdc`
- `.cursor/rules/scas-docs.mdc`
- `.cursor/rules/scas-diagrams.mdc`
- `.cursor/rules/scas-detection-tools.mdc`

## Checks

Run the ones that match the change. Smoke CI enforces the starred ones.

```bash
node scripts/docs/check-info-consistency.js      # * after add/remove a lab
node scripts/docs/check-lesson-yaml.js           # * after lesson.yaml edits
node scripts/docs/check-markdown-watermarks.js   # * after Markdown / .mdc edits
node scripts/docs/check-hygiene.js               # * collectors, routes, types, npm, Archify receipts
node scripts/diagrams/check-diagram-assets.js    # * after diagram asset edits
```

Diagram drawing rules live in `scripts/lib/diagram-specs.js`. Hand-authored pairs sit under `documentation/assets/diagrams/`. Observability End-to-end flow iframes the Archify architecture HTML. Phase 1-5 iframes the Archify sequence HTML. Leave the viewer toolbar on. Do not add `?embed=1`.

## Exploration

`grep` / glob before broad reads. Read narrow slices (signatures, call sites). Stop once the pattern is clear.

Do not edit `docs/` when `documentation/` is the source. Do not commit unless asked. Do not add Cursor co-author trailers.
