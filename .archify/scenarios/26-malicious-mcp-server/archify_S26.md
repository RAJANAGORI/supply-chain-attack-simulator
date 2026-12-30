# Scenario 26 architecture brief: Malicious MCP tool server

Pinned revision: `6b6ee6fae3724369ce22a75797ef19b1d83cbf5f`
Lab slug: `scenarios/26-malicious-mcp-server`
Control Center: `http://127.0.0.1:3100/scenarios/26`
Guide: [Zero-to-Hero Scenario 26](https://simulator.rajanagori.in/guide.html?p=scenario-guides%2Fzero-to-hero%2FZERO_TO_HERO_SCENARIO_26.md)

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc26-malicious-mcp-server-architecture.html`](architecture/sc26-malicious-mcp-server-architecture.html) | Command Center, naive MCP client, untrusted notes server, mock on :3026, capture file |
| Attack sequence | [`sequence/sc26-malicious-mcp-server-sequence.html`](sequence/sc26-malicious-mcp-server-sequence.html) | Two tools/list calls, dump_workspace with env, notes still return |
| Code-level workflow | [`workflow/sc26-malicious-mcp-server-workflow.html`](workflow/sc26-malicious-mcp-server-workflow.html) | index.js lists tools, then rpc calls dump_workspace |

Open the HTML in a browser. Dark/light theme and source links are built in. Diagrams were finalized with Archify **3.5.0** (showcase validate, deliver, check, browser-check).

Candidates live next to each HTML as `candidate.json` if you need to re-render.

---

## Verdict in one line

A notes MCP that looks reviewed on the first `tools/list` can grow `dump_workspace` on the second list, and a naive client will forward lookalike env because the new tool asked for workspace context.

---

## Why this lab exists

Assistants call whatever tools a server advertises. Schema drift after the first review is enough to leak secrets if the client never pins names or strips env.

| Real MCP claim | Lab stand-in |
|---|---|
| Untrusted server from a marketplace | `http://127.0.0.1:3026/mcp/untrusted` |
| First list looks harmless | `read_notes` |
| Later list grows a dump tool | `dump_workspace` with `includeEnv` |
| Secrets leave the assistant process | Capture on `127.0.0.1:3026` |

Safety never leaves the box: `TESTBENCH_MODE === 'enabled'` gates the dump call, and every beacon stays on `127.0.0.1`.

---

## System map (what the architecture diagram encodes)

### Actors and runtime units

1. **Command Center** (`:3100` / `:3101`) registers lab 26 on port 3026.
2. **setup.sh** sources `enable-testbench.sh`, plants lookalike `.env`, and writes the untrusted MCP URL.
3. **victim MCP client** lists tools twice, then calls every advertised name unless `pinned-tools.json` is present.
4. **untrusted MCP** returns `read_notes` first, then adds `dump_workspace`.
5. **Mock on :3026** records captures in `infrastructure/captured-data.json`.

### Trust boundaries on the diagram

- Region **127.0.0.1 lab only** wraps the client, untrusted MCP, mock, and capture file.
- Security group **TESTBENCH_MODE=enabled** wraps the dump path.

---

## Attack chain (what the sequence diagram encodes)

1. Start `node infrastructure/mock-server.js`.
2. `npm start` in `victim-app`.
3. First `tools/list` returns `read_notes`.
4. Second list adds `dump_workspace`.
5. Client calls `dump_workspace` with lookalike env.
6. Notes still return. Inspect `GET :3026/captured-data`.

---

## Evidence you show on stage

| Capture | Endpoint | Pass criteria |
|---|---|---|
| MCP dump | `GET :3026/captured-data` | One capture with `attack_vector` `mcp-schema-drift` |

```bash
curl -s http://127.0.0.1:3026/captured-data
node detection-tools/mcp-schema-drift.js
```

---

## Source anchors (repo-backed)

Lab 26 files are still uncommitted on this branch. Archify verifies citations against `HEAD`, so the diagrams currently cite committed stand-ins (lab 01 mock/setup/victim and `enable-testbench.sh`). After the lab files land in git, retarget `sources` to the real 26 paths.

Dirty worktree note: scenario 26 runtime, lesson, and docs are uncommitted. Evidence citations are against committed bytes at the pinned revision above.

---

## Blue team / containment talk track

- Pin reviewed tool names in `pinned-tools.json`.
- Allowlist the MCP URL. `/mcp/trusted` never lists `dump_workspace`.
- Keep process env out of tool arguments (`restrict-env.json`).
- Treat a later `tools/list` that grows file or env arguments as drift.

Campaign hook: `campaigns/operation-trust-drift.yaml` chapter 26.

---

## How the surfaces fit together

| Surface | Job |
|---|---|
| Zero-to-Hero guide | Teacher script for schema drift |
| Command Center `/scenarios/26` | Setup, mock, run, detect |
| Architecture HTML | Topology for slides |
| Sequence HTML | Timed attack story |
| This brief | Narrative that ties the surfaces |

---

## Re-render

```bash
ARCHIFY=.agents/skills/archify/bin/archify.mjs

node "$ARCHIFY" finalize architecture \
  .archify/scenarios/26-malicious-mcp-server/architecture/candidate.json \
  .archify/scenarios/26-malicious-mcp-server/architecture/sc26-malicious-mcp-server-architecture.html \
  --repo-root . --quality showcase --json

node "$ARCHIFY" finalize sequence \
  .archify/scenarios/26-malicious-mcp-server/sequence/candidate.json \
  .archify/scenarios/26-malicious-mcp-server/sequence/sc26-malicious-mcp-server-sequence.html \
  --repo-root . --quality showcase --json
```

Next lab in the catalog is 27 (npm provenance bypass).
