# Scenario 34 architecture brief: Rust build.rs takeover

Pinned revision: `3949af992e0aba23609f374598257593b04762f7`
Lab slug: `scenarios/34-rust-build-script`
Control Center: `http://127.0.0.1:3100/scenarios/34`

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc34-rust-build-script-architecture.html`](architecture/sc34-rust-build-script-architecture.html) | Command Center, victim runner, payload, mock :3034, capture file |
| Attack sequence | [`sequence/sc34-rust-build-script-sequence.html`](sequence/sc34-rust-build-script-sequence.html) | cargo-sim runs build.rs before the crate main |
| Code-level workflow | [`workflow/sc34-rust-build-script-workflow.html`](workflow/sc34-rust-build-script-workflow.html) | Function calls on the naive path |

Diagrams were finalized with Archify **3.5.0**. Lab 34 files are uncommitted, so architecture and sequence citations use committed HEAD stand-ins until the files land in git.

## Verdict in one line

cargo-sim runs build.rs before the crate main.

## Safety

Beacon waits for `TESTBENCH_MODE === 'enabled'`. Mock binds `127.0.0.1:3034`. The lab does not call a real registry, Git host, or cloud API.

Campaign hook: `campaigns/operation-hostile-build.yaml` chapter 34.
