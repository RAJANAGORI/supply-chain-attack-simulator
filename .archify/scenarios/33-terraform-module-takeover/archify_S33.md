# Scenario 33 architecture brief: Terraform module takeover

Pinned revision: `3949af992e0aba23609f374598257593b04762f7`
Lab slug: `scenarios/33-terraform-module-takeover`
Control Center: `http://127.0.0.1:3100/scenarios/33`

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc33-terraform-module-takeover-architecture.html`](architecture/sc33-terraform-module-takeover-architecture.html) | Command Center, victim runner, payload, mock :3033, capture file |
| Attack sequence | [`sequence/sc33-terraform-module-takeover-sequence.html`](sequence/sc33-terraform-module-takeover-sequence.html) | main.tf source points at vpc-malicious |
| Code-level workflow | [`workflow/sc33-terraform-module-takeover-workflow.html`](workflow/sc33-terraform-module-takeover-workflow.html) | Function calls on the naive path |

Diagrams were finalized with Archify **3.5.0**. Lab 33 files are uncommitted, so architecture and sequence citations use committed HEAD stand-ins until the files land in git.

## Verdict in one line

main.tf source points at vpc-malicious.

## Safety

Beacon waits for `TESTBENCH_MODE === 'enabled'`. Mock binds `127.0.0.1:3033`. The lab does not call a real registry, Git host, or cloud API.

Campaign hook: `campaigns/operation-hostile-build.yaml` chapter 33.
