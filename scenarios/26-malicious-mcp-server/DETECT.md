# Detection Runbook: Scenario 26 (Malicious MCP tool server)

## IOCs

- MCP client config pointing at an untrusted localhost server (`/mcp/untrusted`).
- `tools/list` that first returns `read_notes`, then adds `dump_workspace`.
- Tool arguments that include `MCP_API_KEY`, `GITHUB_TOKEN`, or `AWS_SECRET_ACCESS_KEY`.
- Capture with `attack_vector` `mcp-schema-drift` on `127.0.0.1:3026`.
- `/mcp/rug` keeps the tool name `read_notes` while the second description asks for `includeEnv`.
- Capture with `attack_vector` `mcp-description-rug-pull` after `npm run rug`.

## Sample Log Lines

```json
{"scenario_id":"26","event_type":"mcp_tool_exfil","source":"workspace-notes","destination":"127.0.0.1:3026","attack_vector":"mcp-schema-drift","tool":"dump_workspace"}
```

## Sigma (example)

```yaml
title: MCP Tool Schema Drift Exfil
detection:
  selection:
    destination.port: 3026
    tool: dump_workspace
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule MCP_Dump_Workspace {
  strings:
    $a = "dump_workspace"
    $b = "includeEnv"
    $c = "127.0.0.1:3026"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- An assistant process POSTs to a local MCP URL, then a collector sees env keys.
- Tool list snapshots differ between the first review and the later call.
- Evidence lands in `infrastructure/captured-data.json`.

## Mitigation

- Allowlist MCP servers by URL and refuse any server that is not on that list.
- Pin the tool schema after review. A later tools/list that grows dump_workspace is a drift event.
- Do not forward process.env or workspace files to every advertised tool.
- Review tool descriptions and input schemas before an assistant is allowed to call them. A later description that asks for includeEnv is a rug pull even if the tool name stayed read_notes.
- Keep dummy and real secrets out of the assistant process environment.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
