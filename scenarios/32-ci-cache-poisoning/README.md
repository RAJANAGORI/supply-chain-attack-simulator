# Scenario 32: CI cache poisoning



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

- How an untrusted PR can write a cache the privileged release later restores
- Why a cache key that ignores the ref is a trust boundary bug
- How scoping restore to main stops the rerun

## Background

The PR job writes cache key shared-build. The release job restores that key and runs whatever landed there.

This lab never talks to a real registry, Git host, or cloud API. The mock lives on `127.0.0.1:3032`.

## Scenario Description

The PR job writes cache key shared-build. The release job restores that key and runs whatever landed there. The naive victim still prints a healthy cover line. The capture is the tell.

## Setup

```bash
cd scenarios/32-ci-cache-poisoning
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
curl -s http://127.0.0.1:3032/captured-data
node detection-tools/lab-check.js
```

## Lab Tasks

1. Read the hostile input the victim trusts.
2. Run the attack and confirm `attack_vector` is `ci-cache-poisoning`.
3. Write `cache-policy.json` or run `npm run clean`, clear captures, and rerun. The beacon should stop.

## Mitigation Playbook

- Do not restore a cache written by an untrusted pull request
- Include the git ref in the cache key
- Fail release when cache metadata ref is not main

## Straightforward Implementation

### 1. Prevention config

```json
{
  "trustedRef": "refs/heads/main"
}
```

### 2. CI gate

```bash
node detection-tools/lab-check.js
```

### 3. Detection rule location

Alert on `ci-cache-poisoning` captures and on the hostile input named in DETECT.md.

### 4. Incident response

```bash
# restore the pinned input, clear the cache or tarball, rotate lookalike tokens
```

## Cleanup

```bash
./reset.sh
```
