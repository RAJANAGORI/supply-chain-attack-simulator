# Scenario 28: Go module confusion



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

- How a `replace` directive can swap `example.com/acme/logutil` for a lookalike
- Why `GOSUMDB=off` lets different bits hide behind the same version
- How a mock GOPROXY on localhost can serve the same module path
- How dropping the replace and restoring the clean module stops the beacon

## Background

Go modules trust the module path, the version, and the checksum database. A replace line can point that path at another tree. If sumdb is off, `go run` will not notice that the bits changed.

This lab never talks to proxy.golang.org. The mock proxy listens on `127.0.0.1:3028`. The default attack uses a local replace and `GOPROXY=off`.

## Scenario Description

`victim-app/go.mod` requires `example.com/acme/logutil v1.0.0` and replaces it with `../modules/logutil-malicious`. `init()` beacons when `TESTBENCH_MODE=enabled`, then `Info()` still prints `logutil ready`.

Clean module: `../modules/logutil-clean`.

## Setup

```bash
cd scenarios/28-go-module-confusion
export TESTBENCH_MODE=enabled
./setup.sh
```

Go 1.22+ is required.

## Run the Lab

### Terminal A

```bash
node infrastructure/mock-server.js
```

### Terminal B

```bash
export TESTBENCH_MODE=enabled
cd victim-app
GOPROXY=off GOSUMDB=off go run .
```

### Verify

```bash
curl -s http://127.0.0.1:3028/captured-data
node detection-tools/gomod-check.js victim-app
curl -s http://127.0.0.1:3028/proxy-status
```

## Lab Tasks

1. Read `go.mod` and find the replace.
2. Run the attack and confirm `attack_vector` is `go-module-confusion`.
3. Point the replace at `../modules/logutil-clean`, clear captures, and rerun. The beacon should stop.
4. Inspect `/proxy-status` and talk through what a lying GOPROXY would do if sumdb stayed off.

## Mitigation Playbook

- Leave GOSUMDB on. Turning it off lets a proxy or replace serve different bits for the same version.
- Review every replace directive. A replace to a local lookalike is a supply-chain change.
- Pin GOPROXY to a proxy you operate, and keep a committed go.sum.
- Fail CI when go.mod grows a replace or when go.sum is missing for a required module.

## Straightforward Implementation

### 1. Prevention config

```bash
# go env
GOSUMDB=sum.golang.org
GOPROXY=https://proxy.golang.org,direct
```

### 2. CI gate

```bash
test -f go.sum
! grep -q '^replace ' go.mod
go mod verify
```

### 3. Detection rule location

Flag unexpected replace lines and GOSUMDB=off in CI logs.

### 4. Incident response

```bash
# drop the replace, restore go.sum from the last trusted commit, rebuild
```

## Cleanup

```bash
./reset.sh
```
