# Scenario 36: GitLab remote include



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

- How include:remote can pull CI YAML the repo never reviewed
- Why a remote include runs with the project's CI identity
- How refusing remote includes stops the rerun

## Background

.gitlab-ci.yml includes http://127.0.0.1:3036/ci/payload.yml. The job still looks like the project pipeline.

This lab never talks to a real registry, Git host, or cloud API. The mock lives on `127.0.0.1:3036`.

## Scenario Description

.gitlab-ci.yml includes http://127.0.0.1:3036/ci/payload.yml. The job still looks like the project pipeline. The naive victim still prints a healthy cover line. The capture is the tell.

## Setup

```bash
cd scenarios/36-gitlab-remote-include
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
curl -s http://127.0.0.1:3036/captured-data
node detection-tools/lab-check.js
```

## Lab Tasks

1. Read the hostile input the victim trusts.
2. Run the attack and confirm `attack_vector` is `gitlab-remote-include`.
3. Write `include-policy.json` or run `npm run clean`, clear captures, and rerun. The beacon should stop.

## Mitigation Playbook

- Prefer local or project includes over include:remote
- Pin remote includes to a checksum if they must exist
- Fail CI when .gitlab-ci.yml grows include:remote

## Straightforward Implementation

### 1. Prevention config

```json
{
  "allowRemote": false
}
```

### 2. CI gate

```bash
node detection-tools/lab-check.js
```

### 3. Detection rule location

Alert on `gitlab-remote-include` captures and on the hostile input named in DETECT.md.

### 4. Incident response

```bash
# restore the pinned input, clear the cache or tarball, rotate lookalike tokens
```

## Cleanup

```bash
./reset.sh
```
