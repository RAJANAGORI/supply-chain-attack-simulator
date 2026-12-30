# Scenario 31 architecture brief: XZ-style fixture smuggling

Pinned revision: `3949af992e0aba23609f374598257593b04762f7`
Lab slug: `scenarios/31-xz-fixture-smuggling`
Control Center: `http://127.0.0.1:3100/scenarios/31`

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc31-xz-fixture-smuggling-architecture.html`](architecture/sc31-xz-fixture-smuggling-architecture.html) | Command Center, victim runner, payload, mock :3031, capture file |
| Attack sequence | [`sequence/sc31-xz-fixture-smuggling-sequence.html`](sequence/sc31-xz-fixture-smuggling-sequence.html) | Git tree is clean; the release tarball adds tests/fixtures/payload.js |
| Code-level workflow | [`workflow/sc31-xz-fixture-smuggling-workflow.html`](workflow/sc31-xz-fixture-smuggling-workflow.html) | Function calls on the naive path |

Diagrams were finalized with Archify **3.5.0**. Lab 31 files are uncommitted, so architecture and sequence citations use committed HEAD stand-ins until the files land in git.

## Verdict in one line

Git tree is clean; the release tarball adds tests/fixtures/payload.js.

## Safety

Beacon waits for `TESTBENCH_MODE === 'enabled'`. Mock binds `127.0.0.1:3031`. The lab does not call a real registry, Git host, or cloud API.

Campaign hook: `campaigns/operation-hostile-build.yaml` chapter 31.
