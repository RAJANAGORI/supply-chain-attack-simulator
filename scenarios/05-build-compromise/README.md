# Scenario 5: Untrusted PR on a privileged workflow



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
- [Success Criteria](#success-criteria)
- [Bonus Challenges](#bonus-challenges)
- [Additional Resources](#additional-resources)
- [Related Scenarios](#related-scenarios)

</div>

---
## Learning Objectives

By completing this scenario, you will learn:

- Why `pull_request_target` is a privileged trigger, even when the PR comes from a fork
- How checking out the PR head runs attacker-controlled code with the repo token
- How a write token lets that job approve its own pull request
- Why an unprotected `environment: production` hands deploy secrets to the first fork run
- How to split untrusted checks from privileged jobs, require reviewers, and keep event text out of the shell

## Background

**A pwn request** is what GitHub Security Lab called it in 2020. The workflow listens for `pull_request_target` so it can comment or label. That event runs in the base repo context, with secrets. If the job then checks out `github.event.pull_request.head.sha` and runs `npm install`, the fork's code is now inside that privileged job.

The attacker does not need a stolen maintainer password. They open a helpful PR.

### Why It Is Dangerous

- **Fork code, base secrets**: `pull_request` from a fork gets a read-only token and no secrets. `pull_request_target` does not.
- **Lifecycle scripts**: `npm install` runs `preinstall` from the PR tree.
- **Token reuse**: a `pull-requests: write` token can approve the same PR that just ran.
- **Unprotected environments**: `environment: production` with no required reviewers puts `PROD_DEPLOY_KEY` in the job on the first run.

### Real-World Examples

- **GitHub Security Lab, "Preventing pwn requests" (2020)**: the write-up that named the pattern.
- **Ultralytics (December 2024)**: a malicious PR abused a workflow injection path, stole publish credentials, and shipped a backdoored package.
- **Crypto-mining via `pull_request_target` (2021)**: public repos ran fork workflows that mined on CI runners.

Lab 25 is the other CI story: a reusable action whose mutable tag moved. This lab never force-pushes an action. The trust failure is the trigger plus the checkout.

## Scenario Description

`acme-corp/victim-build-repo` runs `.github/workflows/pr-checks.yml` on `pull_request_target`. The job has `contents: write` and `pull-requests: write`, sits on `environment: production` with no required reviewers, checks out the PR head, then runs `npm install` and `npm test`.

A contributor opens PR #482 from `northrelay-fork/victim-build-repo`. The diff looks like a cache-header fix. `package.json` also gained a `preinstall` script.

When the privileged job installs that tree:

1. `tools/preflight.js` reads lookalike CI secrets
2. It POSTs them to the mock collector on `127.0.0.1:3000`
3. It uses the stolen `GITHUB_TOKEN` against the mock GitHub API to approve PR #482

The payload is gated on `TESTBENCH_MODE=enabled`. Collectors stay on localhost. Do not push this workflow to a real GitHub repo.

A second file, `comment-bot.yml`, is not executed. It interpolates `github.event.comment.body` into a shell `echo`. The scanner and DETECT.md cover that script-injection surface.

You will:

1. Review the privileged workflow and the fork PR
2. Run `pr-checks.yml` locally (act when installed, otherwise `npm run ci`)
3. Verify the capture and the mock GitHub audit log
4. Detect the trigger, checkout, write token, and environment
5. Restrict permissions or require an environment reviewer, then rerun

## Setup

```bash
cd scenarios/05-build-compromise
export TESTBENCH_MODE=enabled
./setup.sh
```

`setup.sh` resets the capture log, the mock GitHub audit, and the unprotected `production` environment fixture. It plants lookalike secrets in `victim-app/.env.lab`.

## Run the Lab

Use two terminals (or background the mock server). Paths are relative to `scenarios/05-build-compromise`.

### Terminal A - mock collector and GitHub API

```bash
node infrastructure/mock-server.js
```

### Terminal B - run the privileged PR workflow

```bash
export TESTBENCH_MODE=enabled
./run-ci.sh
```

`run-ci.sh` sources `victim-app/.env.lab` and prefers [nektos/act](https://github.com/nektos/act). The `SCAS runner` banner lists the workflow and the checkout binding. `actions/checkout@11bd719...` maps to `infrastructure/act-stubs/checkout-pr`, which copies `attacker-pr/` into the workspace. That copy is the local stand-in for fetching `refs/pull/482/head`. Docker is not required. If act is missing, the banner says `Node simulator` and you get `npm run ci`.

Do not push this workflow to a real GitHub repo.

To force the Node stand-in: `SCAS_SKIP_ACT=1 ./run-ci.sh`.

If `infrastructure/github-environments.json` lists required reviewers for `production`, `run-ci.sh` stops before the job. That is the environment-protection control holding.

### Verify capture and token reuse

```bash
curl -s http://127.0.0.1:3000/captured-data
curl -s http://127.0.0.1:3000/api/audit-log
```

### Blue team (optional)

From the scenario root:

```bash
node detection-tools/workflow-injection-scanner.js victim-app
```

## Lab Tasks

### Part 1: Read the privileged workflow (15 minutes)

```bash
cat victim-app/.github/workflows/pr-checks.yml
cat victim-app/.github/workflows/comment-bot.yml
```

Look for:

- `on: pull_request_target`
- `ref: ${{ github.event.pull_request.head.sha }}`
- `permissions` with `contents: write` and `pull-requests: write`
- `environment: production` and secrets in `env`
- `github.event.comment.body` inside a `run:` step

### Part 2: Read the fork PR (10 minutes)

```bash
cat attacker-pr/PR.md
cat attacker-pr/package.json
cat attacker-pr/tools/preflight.js
```

The description is a cache-header fix. The `preinstall` hook is the payload. It is gated on `TESTBENCH_MODE=enabled` and talks only to `127.0.0.1:3000`.

### Part 3: Simulate the attack (20 minutes)

```bash
export TESTBENCH_MODE=enabled
./run-ci.sh
```

What happens:

- The job treats the event as `pull_request_target` on PR #482
- Checkout materializes the fork tree
- `npm install` runs the preinstall hook
- Lookalike `GITHUB_TOKEN`, `PROD_DEPLOY_KEY`, AWS keys, and the database password land in the capture
- The stolen token POSTs an `APPROVE` review to the mock GitHub API
- Tests still pass. The run looks green.

### Part 4: Verify exfiltration and token reuse (10 minutes)

```bash
curl -s http://127.0.0.1:3000/captured-data
curl -s http://127.0.0.1:3000/api/audit-log
```

The capture should name `attack_vector: pull_request_target`. The audit log should show a review on PR 482 from `ci-bot`.

### Part 5: Detection (20 minutes)

```bash
node detection-tools/workflow-injection-scanner.js victim-app
```

It flags:

- `pull_request_target`
- Checkout of the PR head
- Write permissions
- Environment secrets in scope
- Comment-body interpolation
- The preinstall script's env access and localhost POST

In a real SIEM, also hunt:

- `pull_request_target` runs that checked out a fork SHA
- A `GITHUB_TOKEN` used to approve the same PR that triggered the job
- Outbound HTTP from `npm install` on a PR workflow

### Part 6: Contain and rerun (15 minutes)

Two controls have a sandbox consequence in this lab:

1. Drop `pull-requests: write` from `pr-checks.yml`. The next stolen-token review gets HTTP 403 from the mock API.
2. Add a required reviewer to `production` in `infrastructure/github-environments.json`. The next `./run-ci.sh` pauses and never runs the payload.

Then apply the rest of the playbook below.

## Mitigation Playbook

- Use `pull_request` for jobs that build untrusted code. Keep `pull_request_target` for label/comment jobs that never check out the PR head.
- Never check out `github.event.pull_request.head` in a workflow that still has secrets or a write token.
- Set `permissions: contents: read` on PR check jobs. Grant write only on a later job that runs trusted base-branch code.
- Require reviewers on environments that hold deploy secrets. A fork PR should pause, not inherit `PROD_DEPLOY_KEY`.
- Put `${{ github.event.comment.body }}` and PR titles into an intermediate `env:` value. Do not interpolate them into `run:`.
- Run `npm ci --ignore-scripts` on untrusted trees until the change is reviewed.
- Rotate every secret the privileged job could read after a suspected pwn request. Revoke the `GITHUB_TOKEN` that job used.

## Straightforward Implementation

### 1. Prevention config

Split the untrusted check from the privileged job:

```yaml
# .github/workflows/pr-checks.yml
name: PR checks
on:
  pull_request:
    types: [opened, synchronize]

permissions:
  contents: read

jobs:
  pr-checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683
      - run: npm ci --ignore-scripts
      - run: npm test
```

Keep a separate workflow on `pull_request_target` only if it labels or comments, and never check out the head SHA there.

Protect the environment in the repo settings: required reviewers, deployment branches limited to `main`.

### 2. CI gate

Fail the build if a workflow combines `pull_request_target` with a head checkout:

```yaml
# .github/workflows/lint-pr-target.yml
name: Lint privileged PR workflows
on: [pull_request]
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683
      - name: Reject pull_request_target plus head checkout
        run: |
          if grep -R "pull_request_target" .github/workflows/ \
            && grep -R "github.event.pull_request.head" .github/workflows/; then
            echo "privileged trigger checks out PR head"
            exit 1
          fi
```

Also run `actionlint` and reject `pull-requests: write` on check jobs.

### 3. Detection rule location

Deploy the Sigma rule from `DETECT.md` to your SIEM under the supply-chain detection folder. Alert on:

- A `pull_request_target` run that checked out a fork SHA
- `npm install` on that run opening an outbound connection
- The same `GITHUB_TOKEN` approving the PR that triggered the job

### 4. Incident response

```bash
# 1. Stop the workflow and close the fork PR
gh workflow disable pr-checks.yml
gh pr close 482 --comment "closing pending investigation"
# 2. Rotate every secret the job could read
gh secret set PROD_DEPLOY_KEY --body "<new-key>"
gh secret set AWS_ACCESS_KEY_ID --body "<new-key>"
# 3. Switch the check job to pull_request and drop write permissions
# 4. Audit recent pull_request_target runs and review events
```

## Success Criteria

You have completed this scenario when you can:

- Explain why `pull_request_target` plus a head checkout is a different bug from a mutable action tag
- Simulate the attack and observe both the capture and the self-approval
- Detect the trigger, checkout, write token, environment, and comment injection
- Show that restricting permissions or requiring a reviewer stops the next run
- List the incident response steps for a pwn request

## Bonus Challenges

1. **Comment injection**: rewrite `comment-bot.yml` so the body lands in `env:` and the shell only sees a quoted variable.
2. **CODEOWNERS**: require review on `.github/workflows/` before a trigger change can merge.
3. **Ignore scripts**: change the check job to `npm ci --ignore-scripts` and confirm the preinstall never runs.
4. **Audit correlation**: join the capture timestamp with the mock GitHub review and write the two-event story.
5. **Detection engineering**: write a Sigma rule for a PR workflow that reads `GITHUB_TOKEN` and then POSTs off-box.

## Additional Resources

- [GitHub Security Lab: Preventing pwn requests](https://securitylab.github.com/research/github-actions-preventing-pwn-requests/)
- [GitHub Actions Security Best Practices](https://docs.github.com/en/actions/security-guides/security-hardening-for-github-actions)
- [OWASP CI/CD Security](https://owasp.org/www-project-cicd-security/)

## Related Scenarios

- **Scenario 25**: Compromised reusable GitHub Action - mutable tag takeover
- **Scenario 23**: Trivy supply-chain attack - force-pushed action tag
- **Scenario 1**: Typosquatting - malicious package names

---

Complete: you have seen how a fork PR can run inside a privileged workflow and reuse the token it stole.
