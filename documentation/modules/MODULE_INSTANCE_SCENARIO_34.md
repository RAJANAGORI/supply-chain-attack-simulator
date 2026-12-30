# Module Instance: Scenario 34 - Rust build.rs takeover

## Learning Objectives

- Run the lab on localhost and read the capture.
- Name the trust failure this lab is about.
- Apply the defensive rerun and confirm the capture stays empty.

## Scenario Integration

This module maps to scenario `34-rust-build-script`. Students complete the [zero-to-hero guide](../scenario-guides/zero-to-hero/ZERO_TO_HERO_SCENARIO_34.md) and the quick reference, then answer the workbook questions below.

## Workbook

1. What did the victim trust that it should have checked?
2. Which file shows the malicious path?
3. What landed in the capture on `127.0.0.1:3034`?
4. Which control stopped the rerun?

## Instructor Notes

- Keep TESTBENCH_MODE and localhost in the first five minutes.
- The defensive action has to change a file the next run actually reads.
