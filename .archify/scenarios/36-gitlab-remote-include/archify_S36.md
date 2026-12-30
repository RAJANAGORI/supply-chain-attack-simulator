# Scenario 36 architecture brief: GitLab remote include

Pinned revision: `3949af992e0aba23609f374598257593b04762f7`
Lab slug: `scenarios/36-gitlab-remote-include`
Control Center: `http://127.0.0.1:3100/scenarios/36`

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc36-gitlab-remote-include-architecture.html`](architecture/sc36-gitlab-remote-include-architecture.html) | Command Center, victim runner, payload, mock :3036, capture file |
| Attack sequence | [`sequence/sc36-gitlab-remote-include-sequence.html`](sequence/sc36-gitlab-remote-include-sequence.html) | include:remote fetches payload.yml from localhost |
| Code-level workflow | [`workflow/sc36-gitlab-remote-include-workflow.html`](workflow/sc36-gitlab-remote-include-workflow.html) | Function calls on the naive path |

Diagrams were finalized with Archify **3.5.0**. Lab 36 files are uncommitted, so architecture and sequence citations use committed HEAD stand-ins until the files land in git.

## Verdict in one line

include:remote fetches payload.yml from localhost.

## Safety

Beacon waits for `TESTBENCH_MODE === 'enabled'`. Mock binds `127.0.0.1:3036`. The lab does not call a real registry, Git host, or cloud API.

Campaign hook: `campaigns/operation-hostile-build.yaml` chapter 36.
