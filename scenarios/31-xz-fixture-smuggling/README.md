# Scenario 31: XZ-style fixture smuggling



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

- How a release tarball can carry a test fixture the Git tree never showed
- Why reviewing only the repository misses hostile build inputs
- How requiring the tarball to match Git stops the rerun

## Background

The Git tree looks clean. The release tarball adds tests/fixtures/payload.js, and make runs it.

This lab never talks to a real registry, Git host, or cloud API. The mock lives on `127.0.0.1:3031`.

## Scenario Description

The Git tree looks clean. The release tarball adds tests/fixtures/payload.js, and make runs it. The naive victim still prints a healthy cover line. The capture is the tell.

## Setup

```bash
cd scenarios/31-xz-fixture-smuggling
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
curl -s http://127.0.0.1:3031/captured-data
node detection-tools/lab-check.js
```

## Lab Tasks

1. Read the hostile input the victim trusts.
2. Run the attack and confirm `attack_vector` is `xz-fixture-smuggling`.
3. Write `git-match-policy.json` or run `npm run clean`, clear captures, and rerun. The beacon should stop.

## Mitigation Playbook

- Do not build a release tarball that Git never produced
- Diff extracted files against the tagged tree
- Fail CI when tests/fixtures grows a file Git does not have

## Straightforward Implementation

### 1. Prevention config

```json
{
  "requireGitMatch": true
}
```

### 2. CI gate

```bash
node detection-tools/lab-check.js
```

### 3. Detection rule location

Alert on `xz-fixture-smuggling` captures and on the hostile input named in DETECT.md.

### 4. Incident response

```bash
# restore the pinned input, clear the cache or tarball, rotate lookalike tokens
```

## Cleanup

```bash
./reset.sh
```
