# Scenario 35: Maven and Gradle repository confusion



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

- How a pom or Gradle repository URL can pull a lookalike artifact
- Why Maven and Gradle repository order is a trust decision
- How pinning the repository stops both reruns

## Background

`pom.xml` adds a repository at `http://127.0.0.1:3035/maven`. `build.gradle` adds `http://127.0.0.1:3035/gradle`. Both serve `com.acme:logger`.

This lab never talks to a real registry, Git host, or cloud API. The mock lives on `127.0.0.1:3035`.

## Scenario Description

The naive victim still prints a healthy cover line. `npm start` records `maven-repo-confusion`. `npm run gradle` records `gradle-repo-confusion`.

## Setup

```bash
cd scenarios/35-maven-repo-confusion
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
npm run gradle
```

### Verify

```bash
curl -s http://127.0.0.1:3035/captured-data
node detection-tools/lab-check.js
```

## Lab Tasks

1. Read `victim-app/pom.xml` and `victim-app/build.gradle`.
2. Run `npm start` and confirm `attack_vector` is `maven-repo-confusion`.
3. Clear captures, run `npm run gradle`, and confirm `attack_vector` is `gradle-repo-confusion`.
4. Write `repo-policy.json` or run `npm run clean`, clear captures, and rerun both paths. The beacons should stop.

## Mitigation Playbook

- Allow only the internal Maven or Gradle repository
- Do not add public or unknown repository URLs in a pom or build.gradle
- Fail CI when pom.xml or build.gradle grows a repository that is not pinned

## Straightforward Implementation

### 1. Prevention config

```json
{
  "allowedRepository": "file://local-m2"
}
```

### 2. CI gate

```bash
node detection-tools/lab-check.js
```

### 3. Detection rule location

Alert on `maven-repo-confusion` captures and on the hostile input named in DETECT.md.

### 4. Incident response

```bash
# restore the pinned input, clear the cache or tarball, rotate lookalike tokens
```

## Cleanup

```bash
./reset.sh
```
