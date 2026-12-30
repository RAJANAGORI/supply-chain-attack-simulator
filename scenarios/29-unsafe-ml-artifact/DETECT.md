# Detection Runbook: Scenario 29 (Unsafe ML model artifact)

## IOCs

- Serving code that calls `pickle.loads` or `joblib.load` on a downloaded artifact.
- Model file named `model-unsafe.pkl` fetched from `127.0.0.1:3029`.
- Capture with `attack_vector` `unsafe-ml-artifact`.

## Sample Log Lines

```json
{"scenario_id":"29","event_type":"pickle_load_beacon","source":"model-unsafe.pkl","destination":"127.0.0.1:3029","attack_vector":"unsafe-ml-artifact"}
```

## Sigma (example)

```yaml
title: Unsafe ML Artifact Load
detection:
  selection:
    destination.port: 3029
    attack_vector: unsafe-ml-artifact
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Unsafe_Pickle_Model {
  strings:
    $a = "pickle.loads"
    $b = "model-unsafe.pkl"
    $c = "127.0.0.1:3029"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- A model loader opens a pickle file, then a collector sees lookalike tokens.
- Evidence lands in `infrastructure/captured-data.json`.

## Mitigation

- Do not call pickle.loads or joblib.load on artifacts from a model hub.
- Prefer json-weights or another non-executable format for lab and serving paths.
- Pin sha256 of the artifact you reviewed, and fail the load on mismatch.
- Keep dummy and real tokens out of the process that loads models.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
