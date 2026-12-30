# Detection Runbook: Scenario 31 (XZ-style fixture smuggling)

## IOCs

- Release tarball contains tests/fixtures/payload.js
- Git tree at the same version does not
- make executes the extra fixture

## Sample Log Lines

```json
{"scenario_id":"31","event_type":"fixture_smuggle_beacon","attack_vector":"xz-fixture-smuggling","destination":"127.0.0.1:3031"}
```

## Sigma (example)

```yaml
title: XZ-style fixture smuggling
detection:
  selection:
    destination.port: 3031
    attack_vector: xz-fixture-smuggling
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Lab_31_IOC {
  strings:
    $a = "xz-fixture-smuggling"
    $b = "127.0.0.1:3031"
    $c = "TESTBENCH_MODE"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- Local process reads the hostile input, then opens `127.0.0.1:3031`.
- Mock capture evidence at `infrastructure/captured-data.json`.

## Mitigation

- Do not build a release tarball that Git never produced.
- Diff extracted files against the tagged tree.
- Fail CI when tests/fixtures grows a file Git does not have.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
