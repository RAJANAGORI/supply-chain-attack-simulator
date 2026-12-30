# Detection Runbook: Scenario 36 (GitLab remote include)

## IOCs

- include:remote pointing at 127.0.0.1:3036
- fetched payload.yml runs in the project pipeline
- beacon to 127.0.0.1:3036

## Sample Log Lines

```json
{"scenario_id":"36","event_type":"gitlab_include_beacon","attack_vector":"gitlab-remote-include","destination":"127.0.0.1:3036"}
```

## Sigma (example)

```yaml
title: GitLab remote include
detection:
  selection:
    destination.port: 3036
    attack_vector: gitlab-remote-include
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Lab_36_IOC {
  strings:
    $a = "gitlab-remote-include"
    $b = "127.0.0.1:3036"
    $c = "TESTBENCH_MODE"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- Local process reads the hostile input, then opens `127.0.0.1:3036`.
- Mock capture evidence at `infrastructure/captured-data.json`.

## Mitigation

- Prefer local or project includes over include:remote.
- Pin remote includes to a checksum if they must exist.
- Fail CI when .gitlab-ci.yml grows include:remote.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
