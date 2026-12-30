# Scenario 29 architecture brief: Unsafe ML model artifact

Pinned revision: `6b6ee6fae3724369ce22a75797ef19b1d83cbf5f`
Lab slug: `scenarios/29-unsafe-ml-artifact`
Control Center: `http://127.0.0.1:3100/scenarios/29`

## Interactive diagrams (Archify)

| View | File | What it shows |
|---|---|---|
| Lab topology | [`architecture/sc29-unsafe-ml-artifact-architecture.html`](architecture/sc29-unsafe-ml-artifact-architecture.html) | Command Center, victim loader, pickle payload, mock :3029, capture file |
| Attack sequence | [`sequence/sc29-unsafe-ml-artifact-sequence.html`](sequence/sc29-unsafe-ml-artifact-sequence.html) | Download pickle, pickle.loads, beacon, dummy weights |
| Code-level workflow | [`workflow/sc29-unsafe-ml-artifact-workflow.html`](workflow/sc29-unsafe-ml-artifact-workflow.html) | load_model.py calls pickle.loads, which runs the lab beacon |

Diagrams were finalized with Archify **3.5.0**. Lab 29 files are uncommitted, so citations use committed HEAD stand-ins until the files land in git.

## Verdict in one line

`pickle.loads` on a downloaded model is code execution. Dummy weights still come back, so the loader looks fine while lookalike tokens leave the process.

## Safety

Beacon waits for `TESTBENCH_MODE === 'enabled'`. Mock binds `127.0.0.1:3029`. This lab stays on the AI/ML track and does not install a package from a public registry.

Campaign hook: `campaigns/operation-trust-drift.yaml` chapter 29.
