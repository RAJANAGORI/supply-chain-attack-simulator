# Detection Runbook: Scenario 30 (Forged Git history)

## IOCs

- Commit author date in 2020 while the mock `git.push` `received_at` is today.
- Naive checker that treats `git log` dates as proof of review age.
- Capture with `attack_vector` `forged-git-history` on `127.0.0.1:3030`.

## Sample Log Lines

```json
{"scenario_id":"30","event_type":"forged_history_beacon","source":"work/repo","destination":"127.0.0.1:3030","attack_vector":"forged-git-history"}
```

## Sigma (example)

```yaml
title: Forged Git History Date Mismatch
detection:
  selection:
    destination.port: 3030
    attack_vector: forged-git-history
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Forged_Git_Author_Date {
  strings:
    $a = "GIT_AUTHOR_DATE"
    $b = "git.push"
    $c = "127.0.0.1:3030"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- A checker reads `git log` and ignores `/audit/pushes`.
- Evidence lands in `infrastructure/captured-data.json`.

## Mitigation

- Do not treat Git author or committer dates as server-side creation timestamps.
- Compare `git log` with mocked or real `git.push` audit events and CI run creation times.
- Require verified signatures and identity checks on protected branches.
- Fail review when author dates and server receive times disagree.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
