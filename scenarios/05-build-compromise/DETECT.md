# Detection Runbook: Scenario 05 (Untrusted PR on a privileged workflow)

## IOCs

- Workflow trigger is `pull_request_target` and a step checks out `github.event.pull_request.head.sha`.
- The check job grants `contents: write` or `pull-requests: write`.
- `environment: production` has no required reviewers, and the job env includes deploy secrets.
- `npm install` (not `--ignore-scripts`) runs on the PR tree.
- A `preinstall` or other lifecycle script reads `process.env` and opens an HTTP connection.
- Mock GitHub audit log shows `ci-bot` approving the same PR that triggered the job.
- `comment-bot.yml` interpolates `github.event.comment.body` into a `run:` step.

## Sample Log Lines

```json
{
  "scenario_id": "05",
  "event_type": "ci_secret_exfil",
  "source": "attacker-pr/tools/preflight.js",
  "attack_vector": "pull_request_target",
  "destination": "127.0.0.1:3000",
  "timestamp_utc": "2026-09-25T12:20:00Z",
  "pr": {
    "number": 482,
    "fork": "northrelay-fork/victim-build-repo"
  },
  "ci_env": {
    "GITHUB_TOKEN": "[REDACTED-lab]",
    "PROD_DEPLOY_KEY": "[REDACTED-lab]",
    "AWS_ACCESS_KEY_ID": "AKIA..."
  }
}
```

Mock GitHub audit:

```json
{
  "action": "review",
  "pr_number": 482,
  "event": "APPROVE",
  "actor": "ci-bot",
  "token_prefix": "ghp_0000"
}
```

## Sigma (example)

```yaml
title: Privileged PR workflow secret harvest and self-approval
logsource:
  category: process_creation
  product: linux
detection:
  selection_secret:
    process.command_line|contains:
      - 'GITHUB_TOKEN'
      - 'PROD_DEPLOY_KEY'
      - 'AWS_SECRET_ACCESS_KEY'
  selection_egress:
    process.command_line|contains:
      - 'http.request'
      - 'https.request'
      - 'fetch('
  condition: selection_secret and selection_egress
level: high
```

Hunt GitHub audit events for `pull_request_target` workflow runs whose checkout SHA belongs to a fork, then look for a review on that same PR from the Actions bot.

## YARA-like Text Rule (example)

```text
rule Privileged_PR_Workflow_IOC {
  strings:
    $a = "TESTBENCH_MODE"
    $b = "127.0.0.1:3000"
    $c = "pull_request_target"
    $d = "github.event.pull_request.head"
  condition:
    ($a and $b) or ($c and $d)
}
```

## EDR/SIEM What To Expect

- A PR workflow process tree: checkout, then `npm install`, then a Node preinstall that reads env and opens a socket to the collector.
- A second request from that same job to the mock GitHub reviews endpoint.
- Capture output with redacted CI secrets and PR #482 metadata.
- After permissions are restricted, the review call returns 403.
- After environment protection, the job never starts and no new capture appears.

## Floci (optional cloud track)

When `SCAS_FLOCI_ENABLED=1` is set, the stolen secrets JSON is also mirrored to `s3://scas-sc05-artifacts/exfil/`.

Seed the cloud evidence:

```bash
./infrastructure/floci/seed.sh
```

Verify:

```bash
./infrastructure/floci/verify.sh
../../detection-tools/floci/s3-exfil-check.sh 05
```

## Mitigation

- Use `pull_request` for jobs that build untrusted code. Keep `pull_request_target` for label/comment jobs that never check out the PR head.
- Never check out `github.event.pull_request.head` in a workflow that still has secrets or a write token.
- Set `permissions: contents: read` on PR check jobs. Grant write only on a later job that runs trusted base-branch code.
- Require reviewers on environments that hold deploy secrets. A fork PR should pause, not inherit `PROD_DEPLOY_KEY`.
- Put `${{ github.event.comment.body }}` and PR titles into an intermediate `env:` value. Do not interpolate them into `run:`.
- Run `npm ci --ignore-scripts` on untrusted trees until the change is reviewed.
- Rotate every secret the privileged job could read after a suspected pwn request. Revoke the `GITHUB_TOKEN` that job used.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
