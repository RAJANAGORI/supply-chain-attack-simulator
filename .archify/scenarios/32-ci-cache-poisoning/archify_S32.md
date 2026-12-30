# Scenario 32 architecture brief: CI cache poisoning

Pinned revision: `3949af992e0aba23609f374598257593b04762f7`
Lab slug: `scenarios/32-ci-cache-poisoning`
Control Center: `http://127.0.0.1:3100/scenarios/32`

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc32-ci-cache-poisoning-architecture.html`](architecture/sc32-ci-cache-poisoning-architecture.html) | Command Center, victim runner, payload, mock :3032, capture file |
| Attack sequence | [`sequence/sc32-ci-cache-poisoning-sequence.html`](sequence/sc32-ci-cache-poisoning-sequence.html) | PR job writes shared-build; release restores that key |
| Code-level workflow | [`workflow/sc32-ci-cache-poisoning-workflow.html`](workflow/sc32-ci-cache-poisoning-workflow.html) | Function calls on the naive path |

Diagrams were finalized with Archify **3.5.0**. Lab 32 files are uncommitted, so architecture and sequence citations use committed HEAD stand-ins until the files land in git.

## Verdict in one line

PR job writes shared-build; release restores that key.

## Safety

Beacon waits for `TESTBENCH_MODE === 'enabled'`. Mock binds `127.0.0.1:3032`. The lab does not call a real registry, Git host, or cloud API.

Campaign hook: `campaigns/operation-hostile-build.yaml` chapter 32.
