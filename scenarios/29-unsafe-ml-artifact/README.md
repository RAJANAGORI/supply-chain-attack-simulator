# Scenario 29: Unsafe ML model artifact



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

- Why `pickle.loads` on a downloaded model is code execution, not a parse
- How a hash and a safer format change the load path
- How to keep the AI/ML track separate from package-install labs
- How to read the localhost capture after the naive loader runs

## Background

Model hubs still ship pickle and joblib artifacts. Loading those files can run attacker code before any tensor math happens. This lab never talks to a real model hub. The mock lives on `127.0.0.1:3029`.

## Scenario Description

The victim downloads `model-unsafe.pkl` and calls `pickle.loads`. The lab payload beacons lookalike tokens, then returns dummy weights so the loader looks fine.

Clean path: `python3 load_model.py --clean` reads `model-clean.json` and checks sha256.

## Setup

```bash
cd scenarios/29-unsafe-ml-artifact
export TESTBENCH_MODE=enabled
./setup.sh
```

`setup.sh` sources the shared testbench, plants lookalike secrets, and writes the pickle plus the clean JSON artifact.

## Run the Lab

Use two terminals. Paths are relative to `scenarios/29-unsafe-ml-artifact`.

### Terminal A - mock model host + collector

```bash
node infrastructure/mock-server.js
```

### Terminal B - naive loader

```bash
export TESTBENCH_MODE=enabled
cd victim-app
python3 load_model.py
```

### Verify capture

```bash
curl -s http://127.0.0.1:3029/captured-data
```

### Blue team

```bash
node detection-tools/model-artifact-check.js
```

## Lab Tasks

1. Read `victim-app/load_model.py`. Note the `pickle.loads` call.
2. Run the attack and confirm `attack_vector` is `unsafe-ml-artifact`.
3. Write `victim-app/hash-policy.json` that allows only `json-weights` and pins the clean sha256. Clear captures and rerun. The pickle path should be skipped.
4. Run `python3 load_model.py --clean` and confirm the capture stays empty.

## Mitigation Playbook

- Do not call pickle.loads or joblib.load on artifacts from a model hub.
- Prefer json-weights or another non-executable format for lab and serving paths.
- Pin sha256 of the artifact you reviewed, and fail the load on mismatch.
- Keep dummy and real tokens out of the process that loads models.

## Straightforward Implementation

### 1. Prevention config

```json
{
  "allowFormats": ["json-weights"],
  "sha256": "PIN_THE_REVIEWED_DIGEST"
}
```

### 2. CI gate

```bash
node detection-tools/model-artifact-check.js
# fail the job if a serving path still loads pickle
```

### 3. Detection rule location

Deploy the Sigma rule for pickle loads and localhost collector POSTs to the AI/ML detection folder.

### 4. Incident response

```bash
# stop the loader, drop the pickle artifact, rotate lookalike tokens, reload from the hashed json
```

## Cleanup

```bash
./reset.sh
```

Campaign hook: `campaigns/operation-trust-drift.yaml` chapter 29.
