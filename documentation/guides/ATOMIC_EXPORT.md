# Atomic-style export pilot

Issue #21 asked for Atomic Red Team style exports after flagship setup and reset were reliable. This pilot covers labs 01, 05, 07, and 21. The YAML lives under `detection-tools/atomic/`.

These files are lab runners, not a public exploit pack. Each test sources the shared testbench, starts the existing mock, and runs the same command the scenario README already documents. Collectors stay on `127.0.0.1`. Nothing here talks to a real registry or GitHub repo.

## How to run one test

From the repo root, with the lab already set up:

```bash
export TESTBENCH_MODE=enabled
bash detection-tools/atomic/run-atomic.sh 01
```

`run-atomic.sh` reads the matching YAML, checks `TESTBENCH_MODE`, and refuses any executor that is not a localhost lab command already in tree. Labs 01, 05, and 07 share collector port 3000, so that port has to be free. If something else is already listening, the runner stops instead of curling a stranger.

## What the YAML carries

Each file has:

- `attack_technique` mapped from the lab lesson `attck` list
- `display_name` taken from the scenario title
- one `atomic_tests` entry for the naive path
- `executor.command` that stays inside `scenarios/NN-slug/`

I did not export the other 32 labs. The pilot is enough to see whether Atomic YAML helps a workshop without turning DETECT.md into a second command dialect.

## Cleanup

Use the scenario `reset.sh`. The Atomic runner does not invent a second teardown path.

Related: [CATALOG.md](../scenario-guides/CATALOG.md), [TOOLING.md](../platform/TOOLING.md).
