# Scenario 35 architecture brief: Maven repository confusion

Pinned revision: `3949af992e0aba23609f374598257593b04762f7`
Lab slug: `scenarios/35-maven-repo-confusion`
Control Center: `http://127.0.0.1:3100/scenarios/35`

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc35-maven-repo-confusion-architecture.html`](architecture/sc35-maven-repo-confusion-architecture.html) | Command Center, victim runner, payload, mock :3035, capture file |
| Attack sequence | [`sequence/sc35-maven-repo-confusion-sequence.html`](sequence/sc35-maven-repo-confusion-sequence.html) | pom.xml repository URL resolves logger from localhost |
| Code-level workflow | [`workflow/sc35-maven-repo-confusion-workflow.html`](workflow/sc35-maven-repo-confusion-workflow.html) | Function calls on the naive path |

Diagrams were finalized with Archify **3.5.0**. Lab 35 files are uncommitted, so architecture and sequence citations use committed HEAD stand-ins until the files land in git.

## Verdict in one line

pom.xml repository URL resolves logger from localhost.

## Safety

Beacon waits for `TESTBENCH_MODE === 'enabled'`. Mock binds `127.0.0.1:3035`. The lab does not call a real registry, Git host, or cloud API.

Campaign hook: `campaigns/operation-hostile-build.yaml` chapter 35.
