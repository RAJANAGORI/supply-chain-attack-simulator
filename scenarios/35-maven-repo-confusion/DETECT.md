# Detection Runbook: Scenario 35 (Maven and Gradle repository confusion)

## IOCs

- pom repository url `http://127.0.0.1:3035/maven`
- Gradle repository url `http://127.0.0.1:3035/gradle`
- artifact `com.acme:logger` resolved from those repos
- beacon to `127.0.0.1:3035`

## Sample Log Lines

```json
{"scenario_id":"35","event_type":"maven_repo_beacon","attack_vector":"maven-repo-confusion","destination":"127.0.0.1:3035"}
{"scenario_id":"35","event_type":"gradle_repo_beacon","attack_vector":"gradle-repo-confusion","destination":"127.0.0.1:3035"}
```

## Sigma (example)

```yaml
title: Maven repository confusion
detection:
  selection:
    destination.port: 3035
    attack_vector: maven-repo-confusion
  condition: selection
level: high
```

## YARA-like Text Rule (example)

```text
rule Lab_35_IOC {
  strings:
    $a = "maven-repo-confusion"
    $b = "127.0.0.1:3035"
    $c = "TESTBENCH_MODE"
  condition:
    all of them
}
```

## EDR/SIEM What To Expect

- Local process reads the hostile input, then opens `127.0.0.1:3035`.
- Mock capture evidence at `infrastructure/captured-data.json`.

## Mitigation

- Allow only the internal Maven or Gradle repository.
- Do not add public or unknown repository URLs in a pom or build.gradle.
- Fail CI when pom.xml or build.gradle grows a repository that is not pinned.

## Straightforward Implementation

The full step-by-step implementation flow lives in the [scenario README](README.md#straightforward-implementation) to keep this runbook focused on detection.
