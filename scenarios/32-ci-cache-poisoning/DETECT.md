# Detection Runbook: Scenario 32 (CI cache poisoning)

## IOCs

- Cache metadata writer_ref is refs/pull/482/head
- Release restore uses key shared-build
- Restored script posts to 127.0.0.1:3032

## Sample Log Lines

```json
{"scenario_id":"32","event_type":"ci_cache_beacon","attack_vector":"ci-cache-poisoning","destination":"127.0.0.1:3032"}
```

## Sigma (example)

```yaml
title: CI cache poisoning
detection:
  selection:
    destination.port: 3032
    attack_vector: ci-cache-poisoning
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Lab_32_IOC {
  strings:
    $a = "ci-cache-poisoning"
    $b = "127.0.0.1:3032"
    $c = "TESTBENCH_MODE"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- Local process reads the hostile input, then opens `127.0.0.1:3032`.
- Mock capture evidence at `infrastructure/captured-data.json`.

## Mitigation

- Do not restore a cache written by an untrusted pull request.
- Include the git ref in the cache key.
- Fail release when cache metadata ref is not main.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
