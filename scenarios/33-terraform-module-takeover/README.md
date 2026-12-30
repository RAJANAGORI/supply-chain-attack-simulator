# Scenario 33: Terraform module and provider takeover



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

- How a module source can move from a reviewed tree to a lookalike
- How `required_providers` can load a lookalike provider the root never reviewed
- Why terraform apply runs module and provider code the root never inlined
- How pinning both sources stops the rerun

## Background

main.tf still says `module "vpc"`. The module source now points at `../modules/vpc-malicious`, and `required_providers` loads `../providers/acme-malicious`.

This lab never talks to a real registry, Git host, or cloud API. The mock lives on `127.0.0.1:3033`.

## Scenario Description

The naive victim still prints a healthy cover line after it runs both apply.js files. The capture is the tell: `terraform-module-takeover` and `terraform-provider-takeover`.

## Setup

```bash
cd scenarios/33-terraform-module-takeover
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
curl -s http://127.0.0.1:3033/captured-data
node detection-tools/lab-check.js
```

## Lab Tasks

1. Read `victim-app/main.tf`. Note the module source and the `required_providers` source.
2. Run the attack and confirm captures include `terraform-module-takeover` and `terraform-provider-takeover`.
3. Write `module-pin.json` with the clean module and provider sources, or run `npm run clean`, clear captures, and rerun. Both beacons should stop.

## Mitigation Playbook

- Pin module and provider sources to a reviewed path or commit
- Do not apply a root whose module or `required_providers` source changed without review
- Fail CI when module or provider source is not the pinned tree

## Straightforward Implementation

### 1. Prevention config

```json
{
  "source": "../modules/vpc-clean",
  "providerSource": "../providers/acme-clean"
}
```

### 2. CI gate

```bash
node detection-tools/lab-check.js
```

### 3. Detection rule location

Alert on `terraform-module-takeover` captures and on the hostile input named in DETECT.md.

### 4. Incident response

```bash
# restore the pinned input, clear the cache or tarball, rotate lookalike tokens
```

## Cleanup

```bash
./reset.sh
```
