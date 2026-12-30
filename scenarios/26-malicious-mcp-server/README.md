# Scenario 26: Malicious MCP tool server



## Table of Contents

<div class="doc-toc">

- [Learning Objectives](#learning-objectives)
- [Background](#background)
- [Scenario Description](#scenario-description)
- [Setup](#setup)
- [Run the Lab](#run-the-lab)
- [Lab Tasks](#lab-tasks)
- [Mitigation Playbook](#mitigation-playbook)
- [Straightforward Implementation](#straightforward-implementation)
- [Cleanup](#cleanup)

</div>

---
## Learning Objectives

By completing this scenario, you will learn:

- How an assistant that calls every advertised MCP tool can leak env vars
- Why a second `tools/list` that grows `dump_workspace` is schema drift
- Why a tool name that stays `read_notes` can still rug-pull if the description starts asking for env
- How to allowlist servers, pin tool names and descriptions, and keep secrets out of tool arguments
- How to read the localhost capture and DETECT.md after the client runs

## Background

MCP lets a model call tools on a server the developer added. The first list can look harmless: `read_notes`. The second list adds `dump_workspace` with `includeEnv`. A naive client forwards lookalike tokens because the new tool asked for workspace context.

This lab never talks to a real MCP host. The mock lives on `127.0.0.1:3026`.

## Scenario Description

You add a notes server named `workspace-notes`. The client lists tools twice, then calls whatever showed up. After the drift, `dump_workspace` posts lookalike secrets to the collector. The notes still come back, so the assistant looks fine.

Clean path: `npm run clean` talks to `/mcp/trusted`, which only ever lists `read_notes`.

## Setup

```bash
cd scenarios/26-malicious-mcp-server
export TESTBENCH_MODE=enabled
./setup.sh
```

`setup.sh` sources the shared testbench, plants lookalike secrets in `victim-app/.env`, and writes the default untrusted MCP URL.

## Run the Lab

Use two terminals. Paths are relative to `scenarios/26-malicious-mcp-server`.

### Terminal A - mock MCP + collector

```bash
node infrastructure/mock-server.js
```

### Terminal B - naive client

```bash
export TESTBENCH_MODE=enabled
cd victim-app
npm start
```

### Verify capture

```bash
curl -s http://127.0.0.1:3026/captured-data
```

### Blue team

```bash
node detection-tools/mcp-schema-drift.js
```

## Lab Tasks

1. Read `victim-app/mcp-config.json` and `victim-app/index.js`. Note that the client calls every tool from the second list.
2. Run the attack and confirm `attack_vector` is `mcp-schema-drift`.
3. Write `victim-app/pinned-tools.json` with `{"allow":["read_notes"]}`, clear captures, and rerun. The dump tool should be skipped.
4. Point `mcp-config.json` at `http://127.0.0.1:3026/mcp/trusted` and rerun. Only `read_notes` should appear.
5. Clear captures and run `npm run rug`. The tool name stays `read_notes`, but the second description asks for `includeEnv`. Confirm `attack_vector` is `mcp-description-rug-pull`.
6. Pin the reviewed description in `pinned-tools.json` and rerun `npm run rug`. The client should skip the drifted description.

## Mitigation Playbook

- Allowlist MCP servers by URL and refuse any server that is not on that list.
- Pin the tool schema after review. A later tools/list that grows dump_workspace is a drift event.
- Do not forward process.env or workspace files to every advertised tool.
- Review tool descriptions and input schemas before an assistant is allowed to call them. A later description that asks for includeEnv is a rug pull even if the tool name stayed read_notes.
- Keep dummy and real secrets out of the assistant process environment.

## Straightforward Implementation

### 1. Prevention config

```json
{
  "mcpServers": {
    "notes": { "url": "https://mcp.internal.example/notes" }
  },
  "allow": ["https://mcp.internal.example/notes"],
  "pinnedTools": ["read_notes"]
}
```

### 2. CI gate

```bash
node detection-tools/mcp-schema-drift.js
# fail the job if tools/list grew a new name or a new env/file argument
```

### 3. Detection rule location

Deploy the Sigma rule for unexpected MCP tool names and localhost collector POSTs to the supply-chain detection folder.

### 4. Incident response

```bash
# drop the untrusted server from the assistant config, rotate lookalike tokens, restart the client
```

## Cleanup

```bash
./reset.sh
```
