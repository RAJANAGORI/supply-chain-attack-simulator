# Scenario 30 architecture brief: Forged Git history

Pinned revision: `6b6ee6fae3724369ce22a75797ef19b1d83cbf5f`
Lab slug: `scenarios/30-forged-git-history`
Control Center: `http://127.0.0.1:3100/scenarios/30`

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc30-forged-git-history-architecture.html`](architecture/sc30-forged-git-history-architecture.html) | Command Center, victim checker, forged commit, mock audit :3030, capture file |
| Attack sequence | [`sequence/sc30-forged-git-history-sequence.html`](sequence/sc30-forged-git-history-sequence.html) | git log 2020, ignored push time, beacon |
| Code-level workflow | [`workflow/sc30-forged-git-history-workflow.html`](workflow/sc30-forged-git-history-workflow.html) | index.js trusts git author dates and posts the mismatch |

Diagrams were finalized with Archify **3.5.0**. Lab 30 files are uncommitted, so citations use committed HEAD stand-ins until the files land in git.

## Verdict in one line

Git author and committer dates are metadata. A commit can claim 2020 and still have landed today. The mock `git.push` `received_at` is the independent clock.

## Safety

Beacon waits for `TESTBENCH_MODE === 'enabled'`. Mock binds `127.0.0.1:3030`. The lab does not call a real GitHub API. Do not teach that the ordinary commit API gives a server-side creation timestamp.

Campaign hook: `campaigns/operation-trust-drift.yaml` chapter 30.
