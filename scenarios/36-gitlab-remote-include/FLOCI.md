# Scenario 36 + Floci

Optional **S3 mirror** of mock-server exfil when `SCAS_FLOCI_ENABLED=1`.

```bash
export TESTBENCH_MODE=enabled SCAS_FLOCI_ENABLED=1
cd scenarios/36-gitlab-remote-include
./infrastructure/floci/seed.sh
./infrastructure/floci/verify.sh
```

Dual-write: mock server (primary) + `s3://scas-sc36-artifacts/exfil/`
