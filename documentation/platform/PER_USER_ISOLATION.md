# Per-user isolation notes

These are design notes. The hosted build stays gated on the commercial check in the business plan. Nothing here opens a network path or changes `TESTBENCH_MODE`.

I wrote this after classroom already ran on one control plane. A workshop laptop can host a room. A hosted Team product cannot, not until each learner gets a private lab process, a private capture file, and a private progress record.

## What exists today

Classroom state lives in `~/.scas/classroom.json` through `apps/control-plane/src/learning/learning-platform.ts`. One code, one roster, one inject clock. Progress is `~/.scas/progress.json`. Run events land under the control-plane runs path.

That is fine for a single instructor machine. It is not isolation. Two students on the same host share:

- mock ports from `scripts/setup/ports.env`
- `infrastructure/captured-data.json` inside each scenario folder
- the control plane on `:3101` and Command Center on `:3100`

If student A starts lab 01, student B's capture view is A's file. Reset from one seat wipes the other seat.

## What isolation has to mean

A hosted user session needs four private things:

1. Process tree. `setup.sh`, the mock collector, and the victim run belong to that user only.
2. Disk. Captures, planted lookalike secrets, and policy files such as `git-match-policy.json` cannot sit in the shared scenario folder.
3. Ports. Two people cannot both bind `:3000`. Each session needs a mapped port range, still on `127.0.0.1` inside that sandbox.
4. Identity. Progress, run JSONL, and classroom scores key off the session, not the host home directory.

Safety stays the same inside the sandbox. `setup.sh` still sources `scenarios/_shared/enable-testbench.sh`. Payloads still wait for `TESTBENCH_MODE === 'enabled'`. Collectors still bind loopback. Isolation is not a reason to point a lab at a real registry.

## What I would not build yet

- A public multi-tenant control plane. The current `:3101` process has no auth boundary worth putting on the internet.
- Shared scenario working trees with per-user filenames. That still leaks through `npm start` cwd and mock logs.
- Covert telemetry to prove isolation. Support stays user-initiated.

Paid sprints can keep using a private VM or lab host per customer. That is operational isolation, not product isolation. It matches the business plan: sell the sprint first, build hosted Team only after the commercial gate.

## Sketch for the later build

When the gate passes, the control plane should mint a session id, copy or overlay the scenario into a session workdir, allocate ports from a per-session map, and start mocks with `HOST=127.0.0.1` plus that map. The UI talks to the session, not to the repo checkout.

Until then, document the limit. Classroom is a shared room on one host. Do not advertise it as per-user isolation.

## Checks that still apply

```bash
node scripts/docs/check-markdown-watermarks.js
```

Related: [COMMAND_CENTER.md](../getting-started/COMMAND_CENTER.md), [DASHBOARD.md](./DASHBOARD.md), [SUPPORT_MATRIX.md](../getting-started/SUPPORT_MATRIX.md).
