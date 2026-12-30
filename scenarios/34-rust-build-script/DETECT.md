# Detection Runbook: Scenario 34 (Rust build.rs and source replacement)

## IOCs

- `.cargo/config.toml` replaces crates-io with `../crates/logkit-malicious`
- `build.rs` present on the replaced crate
- cargo-sim runs build.rs before main
- beacon to `127.0.0.1:3034`

## Sample Log Lines

```json
{"scenario_id":"34","event_type":"rust_build_beacon","attack_vector":"rust-build-script","destination":"127.0.0.1:3034"}
```

## Sigma (example)

```yaml
title: Rust build.rs takeover
detection:
  selection:
    destination.port: 3034
    attack_vector: rust-build-script
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Lab_34_IOC {
  strings:
    $a = "rust-build-script"
    $b = "127.0.0.1:3034"
    $c = "TESTBENCH_MODE"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- Local process reads the hostile input, then opens `127.0.0.1:3034`.
- Mock capture evidence at `infrastructure/captured-data.json`.

## Mitigation

- Review build.rs as executable supply-chain code.
- Vendor or pin crate sources. Treat `.cargo/config.toml` replace-with as a trust decision.
- Fail CI when an unexpected build script or source replacement appears.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
