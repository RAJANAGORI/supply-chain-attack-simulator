# Pull Request Checklist

## Summary

- Describe what changed and why.

## Testing

- [ ] I ran `node scripts/docs/check-info-consistency.js` (required if scenarios or public counts changed).
- [ ] I ran `node scripts/docs/check-lesson-yaml.js` (required if `lesson.yaml` changed).
- [ ] I ran `node scripts/diagrams/check-diagram-assets.js` (required if diagrams under `documentation/assets/diagrams/` or their Markdown embeds changed).
- [ ] I ran `./scripts/smoke/smoke-all-scenarios.sh` locally (or documented why not).
- [ ] I validated the affected scenario(s) end-to-end.

## Safety checklist (required for scenario changes)

- [ ] All malicious behavior is gated (for example `TESTBENCH_MODE=enabled`).
- [ ] Exfiltration endpoints are localhost-only (`127.0.0.1`/`localhost`).
- [ ] No real credentials, malware, or public attack infrastructure were added.
- [ ] I smoked the touched lab and a human reviewed the safety gates.

## Documentation

- [ ] I updated scenario documentation and relevant files under `documentation/`.
- [ ] I added learner-facing instructions if behavior or setup changed.

## Licensing (contributions)

- [ ] Each commit includes `Signed-off-by` (for example `git commit -s`), per [CONTRIBUTING.md](../CONTRIBUTING.md) and the [Developer Certificate of Origin](https://developercertificate.org/).

## Notes for reviewers

- Call out any trade-offs, follow-ups, or known limitations.
