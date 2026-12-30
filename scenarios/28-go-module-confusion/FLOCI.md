# Scenario 28 + Floci

Optional **S3 mirror** of mock-server exfil when `SCAS_FLOCI_ENABLED=1`.

```bash
export TESTBENCH_MODE=enabled SCAS_FLOCI_ENABLED=1
cd scenarios/28-go-module-confusion
./infrastructure/floci/seed.sh
./infrastructure/floci/verify.sh
../../detection-tools/floci/s3-exfil-check.sh 28
```

Dual-write: mock server (primary) + `s3://scas-sc28-artifacts/exfil/`
