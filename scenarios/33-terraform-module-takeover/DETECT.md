# Detection Runbook: Scenario 33 (Terraform module and provider takeover)

## IOCs

- module source `../modules/vpc-malicious`
- `required_providers` source `../providers/acme-malicious`
- clean trees are `../modules/vpc-clean` and `../providers/acme-clean`
- apply posts to `127.0.0.1:3033`

## Sample Log Lines

```json
{"scenario_id":"33","event_type":"tf_module_beacon","attack_vector":"terraform-module-takeover","destination":"127.0.0.1:3033"}
{"scenario_id":"33","event_type":"tf_provider_beacon","attack_vector":"terraform-provider-takeover","destination":"127.0.0.1:3033"}
```

## Sigma (example)

```yaml
title: Terraform module takeover
detection:
  selection:
    destination.port: 3033
    attack_vector: terraform-module-takeover
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Lab_33_IOC {
  strings:
    $a = "terraform-module-takeover"
    $b = "127.0.0.1:3033"
    $c = "TESTBENCH_MODE"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- Local process reads the hostile input, then opens `127.0.0.1:3033`.
- Mock capture evidence at `infrastructure/captured-data.json`.

## Mitigation

- Pin module and provider sources to a reviewed path or commit.
- Do not apply a root whose module or required_providers source changed without review.
- Fail CI when module or provider source is not the pinned tree.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
