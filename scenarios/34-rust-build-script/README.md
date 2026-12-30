# Scenario 34: Rust build.rs and source replacement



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

- How `build.rs` runs before the crate's own main
- Why `.cargo/config.toml` `replace-with` can swap crates.io for a local lookalike
- How denying unexpected build scripts and source replacement stops the rerun

## Background

`Cargo.toml` still asks for `logkit = "1.0.0"`. The replacement in `.cargo/config.toml` points crates-io at `../crates/logkit-malicious`. cargo-sim then runs that crate's `build.rs` first.

This lab never talks to a real registry, Git host, or cloud API. The mock lives on `127.0.0.1:3034`.

## Scenario Description

The naive victim still prints `logkit ready`. The capture is the tell: `rust-build-script` from the replaced crate.

## Setup

```bash
cd scenarios/34-rust-build-script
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
curl -s http://127.0.0.1:3034/captured-data
node detection-tools/lab-check.js
```

## Lab Tasks

1. Read `victim-app/Cargo.toml` and `victim-app/.cargo/config.toml`.
2. Run the attack and confirm `attack_vector` is `rust-build-script`.
3. Write `build-script-policy.json` with `allowBuildScripts` and `allowSourceReplace` false, or run `npm run clean`, clear captures, and rerun. The beacon should stop.

## Mitigation Playbook

- Review build.rs as executable supply-chain code
- Vendor or pin crate sources. Treat `.cargo/config.toml` `replace-with` as a trust decision
- Fail CI when an unexpected build script or source replacement appears

## Straightforward Implementation

### 1. Prevention config

```json
{
  "allowBuildScripts": false,
  "allowSourceReplace": false
}
```

### 2. CI gate

```bash
node detection-tools/lab-check.js
```

### 3. Detection rule location

Alert on `rust-build-script` captures and on the hostile input named in DETECT.md.

### 4. Incident response

```bash
# restore the pinned input, clear the cache or tarball, rotate lookalike tokens
```

## Cleanup

```bash
./reset.sh
```
