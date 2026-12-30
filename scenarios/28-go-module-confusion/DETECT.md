# Detection Runbook: Scenario 28 (Go module confusion)

## IOCs

- `replace example.com/acme/logutil => ../modules/logutil-malicious` in `go.mod`.
- `GOSUMDB=off` on the build.
- Missing `go.sum`.
- `init()` beacon to `127.0.0.1:3028` with `attack_vector` `go-module-confusion`.

## Sample Log Lines

```json
{"scenario_id":"28","event_type":"module_init_beacon","source":"example.com/acme/logutil","destination":"127.0.0.1:3028","attack_vector":"go-module-confusion"}
```

## Sigma (example)

```yaml
title: Go Module Init Beacon After Replace
detection:
  selection:
    destination.port: 3028
    source: "example.com/acme/logutil"
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Go_Replace_Lookalike {
  strings:
    $a = "replace example.com/acme/logutil"
    $b = "logutil-malicious"
    $c = "GOSUMDB=off"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- `go run` loads a replaced module whose init POSTs to localhost.
- CI logs show GOSUMDB=off and a replace line.

## Mitigation

- Leave GOSUMDB on. Turning it off lets a proxy or replace serve different bits for the same version.
- Review every replace directive. A replace to a local lookalike is a supply-chain change.
- Pin GOPROXY to a proxy you operate, and keep a committed go.sum.
- Fail CI when go.mod grows a replace or when go.sum is missing for a required module.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
