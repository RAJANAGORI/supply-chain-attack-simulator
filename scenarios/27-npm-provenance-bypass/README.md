# Scenario 27: npm provenance bypass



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

- Why a provenance field is an assertion, not proof
- Which identity bits to check: publisher, issuer, workflow, repository
- How a forged `@acme/logger@2.0.0` can still look attested
- How a policy file refuses the install on rerun

## Background

npm trusted publishing can attach a provenance statement to a release. Attackers still win if the installer only checks that the statement exists. In this lab the forged packument says `provenance.present: true` and copies the GitHub Actions issuer string. The publisher is `random-user`, not `acme-ci`.

The mock registry stays on `127.0.0.1:3027`. Nothing is published to the real npm registry.

## Scenario Description

The victim app fetches `@acme/logger`. The naive check sees provenance and installs. The forged `index.js` beacons lookalike tokens to the collector, then still logs like a logger.

Clean path: `npm run clean` fetches `?clean=1`, whose publisher is `acme-ci`.

## Setup

```bash
cd scenarios/27-npm-provenance-bypass
export TESTBENCH_MODE=enabled
./setup.sh
```

## Run the Lab

### Terminal A

```bash
node infrastructure/mock-server.js
```

### Terminal B

```bash
export TESTBENCH_MODE=enabled
cd victim-app
npm start
```

### Verify

```bash
curl -s http://127.0.0.1:3027/captured-data
node detection-tools/provenance-check.js
```

## Lab Tasks

1. Fetch the packument and compare `publisher` to `acme-ci`.
2. Run the naive install and confirm the capture.
3. Write `victim-app/provenance-policy.json` with the expected publisher, issuer, workflow, and repository. Clear captures and rerun. The install should refuse.

## Mitigation Playbook

- Treat a provenance blob as unverified until publisher, issuer, workflow, and repository match policy.
- Pin the expected trusted-publishing identity in CI instead of checking that a field exists.
- Refuse installs when the publisher is not the release identity you already trust.
- Keep npm audit signatures on, and fail the job when the attestation subject does not match the package.

## Straightforward Implementation

### 1. Prevention config

```json
{
  "publisher": "acme-ci",
  "issuer": "https://token.actions.githubusercontent.com",
  "workflow": "release.yml",
  "repository": "acme/logger"
}
```

### 2. CI gate

```bash
npm audit signatures
node detection-tools/provenance-check.js
```

### 3. Detection rule location

Alert when a packument carries provenance whose publisher is not the expected release identity.

### 4. Incident response

```bash
npm uninstall @acme/logger
# restore the last known-good version and rotate tokens the install could read
```

## Cleanup

```bash
./reset.sh
```
