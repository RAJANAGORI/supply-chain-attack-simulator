---
name: scas-hygiene
description: >-
  Keep SCAS labs and Command Center code on the hygiene path: localhost-only
  collectors, TESTBENCH gates, shared lesson types, split control-plane routes,
  npm lockfile, trimmed Archify packs, and dead-code cleanup. Use when the user
  asks to sanitize, refactor, clean unused code, fix drift, or run a hygiene
  pass, and whenever a change touches collectors, setup.sh, api routes, lesson
  types, package manager files, or .archify receipts.
---

# SCAS hygiene

Use this when the tree needs a cleanup pass, or when a change could undo one.
Safety stays first. Do not collapse the 36 lab folders into one runtime.

Harness:

```bash
node scripts/docs/check-hygiene.js
```

Smoke CI runs that script. If it fails, fix the named file. Do not weaken the check.

## What stays true

- `setup.sh` sources `scenarios/_shared/enable-testbench.sh`
- Payloads run malicious paths only when `TESTBENCH_MODE === 'enabled'`
- Collectors bind `process.env.SCAS_MOCK_BIND || '127.0.0.1'` and `listen(..., BIND)`
- Docker Compose sets `SCAS_MOCK_BIND=0.0.0.0` so published ports still work
- Exfil, publish, and mock C2 stay on `127.0.0.1` / `localhost`
- Cover traffic in lab 01 hits the local mock (`http://127.0.0.1:3000/posts/1`), not a public API

Canonical collector: `scenarios/01-typosquatting/infrastructure/mock-server.js`.
New labs copy `scenarios/_shared/mock-server-template.js`. Lab 06 uses
`credential-harvester.js` and `mock-cdn.js`. Lab 22 uses `mock_server.py`.

Shared-pattern edits: change 01 (or the documented exception), grep `scenarios/`,
apply the same diff. Do not open all 36 folders.

## Cleanup pass

Copy this and tick it off:

```
- [ ] Run node scripts/docs/check-hygiene.js
- [ ] Collectors: BIND, provenance, ES forward hook, setup.sh does not rewrite the mock
- [ ] No public cover URLs or real registries in lab source
- [ ] Dead code from the last edit is gone (unused helpers, duplicate types, leftover receipts)
- [ ] Control plane routes/api.ts is still a composer
- [ ] Dashboard imports lesson types from apps/control-plane/src/registry/lesson-types.ts
- [ ] Root install is npm ci + package-lock.json
- [ ] .archify keeps HTML, candidate.json, briefs, INDEX.md
- [ ] Matching existing checks for the files you touched
```

Dead code means unused after the current change: a helper nobody calls, a second
copy of `LessonDefinition`, Archify `review-*` / `*.finalize.json` receipts,
jsonplaceholder left in a diagram spec. Leave lab folders, DETECT runbooks, and
safety gates alone.

## Control plane and dashboard

`apps/control-plane/src/routes/api.ts` registers domain routers and re-exports
reversal types. Handlers live in:

| File | Owns |
|------|------|
| `platform-routes.ts` | health, platform, logs, processes, teardown |
| `scenario-routes.ts` | lab lifecycle, captures, Archify, defense |
| `learning-routes.ts` | progress, classroom, quiz, decisions, assistant |
| `campaign-routes.ts` | campaigns |
| `ctf-routes.ts` | rule challenges |
| `run-routes.ts` | run spine |
| `reversal.ts` | purple reversal |
| `runtime.ts` | ports, scripts, freeLabPorts |

Health and `/platform/status` read ports with `readLabPorts()` from `ports.env`.

Dashboard `apps/dashboard/src/lib/api.ts` re-exports lesson types. Keep
dashboard-only shapes (`LessonSummary`, `ScenarioSummary`, API payloads) local.

## Package manager and Archify

Root workspace uses `package-lock.json` and `npm ci`. Lab 18 may call
`npx pnpm@9.15.9`. Do not put a pnpm `packageManager` pin back on the root.

Archify pack files that belong in git: architecture/sequence/workflow HTML,
`candidate.json`, `archify_SNN.md`, `.archify/INDEX.md`. Receipts stay gitignored.

## After the pass

Run the checks that match the diff:

```bash
node scripts/docs/check-hygiene.js
node scripts/docs/check-es-forward-hooks.js
npm run typecheck -w @scas/control-plane
npm test -w @scas/control-plane
```

If you touched diagrams: `node scripts/diagrams/check-diagram-assets.js`.
If you touched Markdown: `node scripts/docs/check-markdown-watermarks.js`.
If you added or removed a lab: `node scripts/docs/check-info-consistency.js`.

Do not edit `docs/` when `documentation/` is the source. Do not commit unless asked.
