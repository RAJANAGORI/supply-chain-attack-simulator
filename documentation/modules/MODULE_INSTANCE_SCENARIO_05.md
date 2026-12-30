# Module Instance: Scenario 05 (Untrusted PR on a privileged workflow)

Based on [MODULE_TEMPLATE.md](./MODULE_TEMPLATE.md).

Use this module to shift attention from app code to the CI trigger, where a fork PR can inherit secrets.

## 1) Module Card

- Module ID: `05`
- Title: `Untrusted PR on a privileged workflow`
- Level: `Advanced`
- Estimated Time: `90+ minutes`
- Primary Attack Surface: `pull_request_target plus head checkout`
- Prerequisites: GitHub Actions basics, lab 01

## 2) Learning Objectives

- Explain why `pull_request_target` is privileged for fork PRs.
- Reproduce a localhost pwn-request simulation.
- Detect head checkout, write tokens, and unprotected environments.
- Split untrusted checks from privileged jobs.

## 3) Threat Model Snapshot

- Asset at risk: CI tokens and environment deploy secrets
- Trust edge abused: fork PR code running under `pull_request_target`
- Attacker objective: harvest secrets and reuse the token
- Blast radius: every secret the privileged job can read

## 4) Lab Setup

```bash
cd scenarios/05-build-compromise
export TESTBENCH_MODE=enabled
./setup.sh
```

## 5) Attack Walkthrough

1. Read `pr-checks.yml` and the fork PR fixture.
2. Run `./run-ci.sh`.
3. Inspect captured-data and the mock GitHub audit log.

## 6) Detection Playbook

- Static checks: `pull_request_target`, head checkout, write permissions, comment interpolation.
- Behavioral checks: preinstall egress, bot review on the triggering PR.
- Evidence artifacts: `captured-data.json`, `github-api-audit.json`.

## 7) Mitigation Playbook

- Run untrusted checks on `pull_request` with `contents: read`.
- Never check out the PR head in a job that still has secrets.
- Require reviewers on environments that hold deploy secrets.

## 8) Validation Checklist (Success Criteria)

- [ ] Pwn request reproduced and explained with evidence.
- [ ] Capture and self-approval both observed.
- [ ] Permission drop or environment reviewer shown to stop the next run.

## 9) Production Policy Snippet

```yaml
# .github/workflows/pr-checks.yml
on:
  pull_request:
permissions:
  contents: read
```

## 10) Debrief Questions

- Which trigger should have run the untrusted tests?
- Which permission let the job approve its own PR?
- How does lab 25 differ from this failure?
