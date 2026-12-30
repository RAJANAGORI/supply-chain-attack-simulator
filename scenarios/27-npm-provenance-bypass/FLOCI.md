# Scenario 27 + Floci

Optional **S3 mirror** of mock-server exfil when `SCAS_FLOCI_ENABLED=1`.

```bash
export TESTBENCH_MODE=enabled SCAS_FLOCI_ENABLED=1
cd scenarios/27-npm-provenance-bypass
./infrastructure/floci/seed.sh
./infrastructure/floci/verify.sh
../../detection-tools/floci/s3-exfil-check.sh 27
```

Dual-write: mock server (primary) + `s3://scas-sc27-artifacts/exfil/`
