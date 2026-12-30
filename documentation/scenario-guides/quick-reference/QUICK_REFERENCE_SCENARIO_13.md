# Quick Reference - Scenario 13: Package Metadata Manipulation

Use this as your runbook for Scenario 13 when you are teaching live or practicing quickly.













## Table of Contents

<div class="doc-toc">

- [Start mock server](#start-mock-server)
- [In victim](#in-victim)
- [Replace local package](#replace-local-package)
- [Run detection](#run-detection)
- [Expected outcome](#expected-outcome)

</div>

---
## Start mock server

`node scenarios/13-package-metadata-manipulation/infrastructure/mock-server.js`

## In victim

`cd scenarios/13-package-metadata-manipulation/victim-app && npm install`

## Replace local package

`cp -r ../compromised-packages/clean-utils node_modules/clean-utils`

## Run detection

`node ../detection-tools/metadata-validator.js node_modules/clean-utils`

## Expected outcome

Expected: metadata-validator flags repository/author/integrity mismatches; mock server records any postinstall callbacks.

