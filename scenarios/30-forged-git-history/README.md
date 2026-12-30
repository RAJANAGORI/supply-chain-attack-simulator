# Scenario 30: Forged Git history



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

- Why Git author and committer dates are metadata, not server receive times
- How a mocked `git.push` audit event disagrees with `git log`
- Which independent evidence to use: server push time, CI run creation, signatures
- How to refuse a history whose dates do not match the audit trail

## Background

Anyone who can write a commit can set `GIT_AUTHOR_DATE` and `GIT_COMMITTER_DATE`. Those fields are not a server-side creation timestamp. This lab never talks to a real GitHub API. The mock audit service lives on `127.0.0.1:3030`.

## Scenario Description

Setup creates a local repo whose commit claims 2020. The mock records a `git.push` with today's receive time. The naive checker trusts the old author date and treats the history as reviewed.

Clean path: `npm run clean` requires the server push event and refuses when the dates disagree.

## Setup

```bash
cd scenarios/30-forged-git-history
export TESTBENCH_MODE=enabled
./setup.sh
```

## Run the Lab

### Terminal A

```bash
node infrastructure/mock-server.js
```

### Terminal B

```bash
export TESTBENCH_MODE=enabled
cd victim-app
npm start
```

### Verify

```bash
curl -s http://127.0.0.1:3030/captured-data
node detection-tools/git-history-check.js
```

## Lab Tasks

1. Run `git log -1 --format=fuller` in `work/repo` and note the 2020 dates.
2. `curl -s http://127.0.0.1:3030/audit/pushes` and note `received_at`.
3. Run the naive checker and confirm the capture.
4. Write `victim-app/audit-policy.json` with `{"requireServerPush":true,"maxSkewHours":24}`, clear captures, and rerun. The checker should refuse.

## Mitigation Playbook

- Do not treat Git author or committer dates as server-side creation timestamps.
- Compare `git log` with mocked or real `git.push` audit events and CI run creation times.
- Require verified signatures and identity checks on protected branches.
- Fail review when author dates and server receive times disagree.

## Straightforward Implementation

### 1. Prevention config

```json
{
  "requireServerPush": true,
  "maxSkewHours": 24
}
```

### 2. CI gate

```bash
node detection-tools/git-history-check.js
# fail when author date and server push time disagree
```

### 3. Detection rule location

Alert on protected-branch pushes whose Git dates are far from the audit receive time.

### 4. Incident response

```bash
# freeze the branch, compare audit logs and CI run times, rotate lookalike tokens
```

## Cleanup

```bash
./reset.sh
```

Campaign hook: `campaigns/operation-trust-drift.yaml` chapter 30.
