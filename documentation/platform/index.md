# Platform & operations

Technical reference for how SCAS is built, how to run labs, and how to detect attacks.

Learner UI entry is [Command Center](../getting-started/COMMAND_CENTER.md). The `DASHBOARD.md` page below is the maintainer note for `apps/dashboard` and the control plane.

| Document | Description |
|----------|-------------|
| [DASHBOARD.md](./DASHBOARD.md) | Maintainer notes - Command Center + control plane, `lesson.yaml`, LAN, teardown |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Repo layout, mock-server contract, safety gates, and data flow |
| [OPERATIONS.md](./OPERATIONS.md) | Scripts, ports, teardown, and standard lab workflow |
| [DETECTION_AND_OBSERVABILITY.md](./DETECTION_AND_OBSERVABILITY.md) | DETECT.md runbooks, scanners, Elasticsearch + Kibana integration |
| [DETECTION_RULE_ANSWERS.md](./DETECTION_RULE_ANSWERS.md) | Paste-ready Sigma and Semgrep answers for the Write the detection card, one lab at a time |
| [BEST_PRACTICES.md](./BEST_PRACTICES.md) | Defensive patterns, prevention, and secure dependency practices |
| [TOOLING.md](./TOOLING.md) | Full `scripts/` catalog + documentation build & maintenance lifecycle (maintainers) |
| [FAQ.md](./FAQ.md) | Troubleshooting and common questions |
| [QUICK_REFERENCE.md](./QUICK_REFERENCE.md) | One-page command and navigation hub |
| [PER_USER_ISOLATION.md](./PER_USER_ISOLATION.md) | Design notes for per-user isolation. Hosted build stays gated |

**Related:** [Full-stack setup](../getting-started/FULL_STACK_SETUP.md) · [Getting started](../getting-started/index.md) · [Scenario catalog](../scenario-guides/CATALOG.md) · [Integration guides](../guides/index.md) · [Observability stack](../../observability/README.md) · [↑ Documentation index](../index.md)
