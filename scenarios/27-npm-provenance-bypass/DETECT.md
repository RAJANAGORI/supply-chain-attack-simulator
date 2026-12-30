# Detection Runbook: Scenario 27 (npm provenance bypass)

## IOCs

- Packument for `@acme/logger@2.0.0` with `provenance.present` true and `publisher` `random-user`.
- Install of a logger that POSTs to `127.0.0.1:3027/collect`.
- Capture `attack_vector` `npm-provenance-bypass`.

## Sample Log Lines

```json
{"scenario_id":"27","event_type":"provenance_install_beacon","source":"@acme/logger","destination":"127.0.0.1:3027","attack_vector":"npm-provenance-bypass"}
```

## Sigma (example)

```yaml
title: Forged npm Provenance Install Beacon
detection:
  selection:
    destination.port: 3027
    source: "@acme/logger"
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Forged_Provenance_Logger {
  strings:
    $a = "npm-provenance-bypass"
    $b = "127.0.0.1"
    $c = "3027"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- A Node process fetches a local packument, writes `node_modules/@acme/logger`, then beacons.
- Provenance JSON is present, but publisher identity does not match the release policy.

## Mitigation

- Treat a provenance blob as unverified until publisher, issuer, workflow, and repository match policy.
- Pin the expected trusted-publishing identity in CI instead of checking that a field exists.
- Refuse installs when the publisher is not the release identity you already trust.
- Keep npm audit signatures on, and fail the job when the attestation subject does not match the package.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
