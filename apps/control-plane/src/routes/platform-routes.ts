import type { Router } from 'express';
import { resolve } from 'node:path';
import type { PlatformStatus } from '../registry/types.js';
import { processManager } from '../labs/process-manager.js';
import { platformHost, probePlatformStack } from '../labs/platform-probe.js';
import { readLabPorts } from '../labs/env.js';
import { resetProgress } from '../learning/progress.js';
import { resetClassroomLearnerProgress } from '../learning/learning-platform.js';
import { resetCaptureBaseline } from '../learning/run-events.js';
import { getProvenance } from '../labs/provenance.js';
import { checkPort, freeLabPorts, REPO, runScript } from './runtime.js';

export function registerPlatformRoutes(router: Router): void {
  router.get('/health', async (_req, res) => {
    // Lab ports only — ES/Kibana/Floci are the optional stack, not conflicts.
    const ports = readLabPorts(REPO);
    const conflicts: number[] = [];
    for (const port of ports) {
      if (await checkPort(port)) conflicts.push(port);
    }
    res.json({ ok: true, port: Number(process.env.CONTROL_PLANE_PORT ?? 3101), portConflicts: conflicts });
  });

  router.get('/provenance', (_req, res) => {
    res.json(getProvenance());
  });
  router.get('/platform/status', async (_req, res) => {
    // Lab/scenario ports only — do not flag ES/Kibana/Floci as "conflicts" when the stack owns them
    const labPorts = readLabPorts(REPO);
    const [portHits, stack] = await Promise.all([
      Promise.all(labPorts.map(async (port) => ((await checkPort(port)) ? port : null))),
      // Same loopback signals as STACK RADAR in run-everything.sh (no capture-host rewrite)
      probePlatformStack(platformHost()),
    ]);
    const status: PlatformStatus = {
      controlPlane: { ok: true, port: Number(process.env.CONTROL_PLANE_PORT ?? 3101) },
      elasticsearch: stack.elasticsearch,
      kibana: stack.kibana,
      floci: stack.floci,
      portConflicts: portHits.filter((p): p is number => p !== null),
    };
    res.json(status);
  });

  async function startPlatformScript(
    res: import('express').Response,
    label: string,
    scriptRel: string,
    args: string[] = [],
  ) {
    const scriptPath = resolve(REPO, scriptRel);
    const record = processManager.startDetached({
      label,
      command: 'bash',
      args: [scriptPath, ...args],
      cwd: REPO,
      scenarioId: 'platform',
      serviceId: label,
    });
    res.json({
      started: true,
      async: true,
      sessionId: record.id,
      label: record.label,
      message: `${label} started in the background. Watch the Labs terminal dock for logs.`,
    });
  }

  router.post('/platform/elasticsearch/:action', async (req, res) => {
    if (req.params.action === 'up') {
      return startPlatformScript(res, 'Elasticsearch up', 'scripts/observability/elasticsearch-up.sh');
    }
    if (req.params.action === 'down') {
      return startPlatformScript(res, 'Elasticsearch down', 'scripts/observability/elasticsearch-down.sh');
    }
    return res.status(400).json({ error: 'Unknown action' });
  });

  router.post('/platform/floci/:action', async (req, res) => {
    const map: Record<string, { label: string; script: string; args?: string[] }> = {
      // --auto: published native image when CPU has ARM LSE; else JVM build (Pi 4 / Cortex-A72)
      setup: { label: 'Floci setup', script: 'scripts/floci/floci-setup.sh', args: ['--auto'] },
      up: { label: 'Floci up', script: 'scripts/floci/floci-up.sh' },
      down: { label: 'Floci down', script: 'scripts/floci/floci-down.sh' },
      status: { label: 'Floci status', script: 'scripts/floci/floci-status.sh' },
    };
    const entry = map[req.params.action];
    if (!entry) return res.status(400).json({ error: 'Unknown action' });
    // status is quick — keep sync for a small JSON reply
    if (req.params.action === 'status') {
      const result = await runScript(resolve(REPO, entry.script), entry.args ?? []);
      return res.json(result);
    }
    return startPlatformScript(res, entry.label, entry.script, entry.args ?? []);
  });

  /** Free a lab port (default :3000). Awaits kill so the next Start services can bind. */
  router.post('/platform/ports/free', async (req, res) => {
    const raw = req.body?.port ?? 3000;
    const port = typeof raw === 'number' ? raw : Number(String(raw).replace(/^:/, ''));
    if (!Number.isFinite(port) || port <= 0) {
      return res.status(400).json({ error: 'port must be a positive number' });
    }

    const [result] = await freeLabPorts([port]);
    if (result?.stillBusy) {
      return res.status(409).json({
        ok: false,
        port,
        output: result.output,
        message: `Port :${port} is still busy. Try Reset lab or: ./scripts/setup/kill-port.sh ${port}`,
      });
    }

    return res.json({
      ok: true,
      started: false,
      async: false,
      port,
      output: result?.output ?? '',
      message: `Port :${port} is free. Labs 01-05 and 07-12 share :3000 — Start services when ready.`,
    });
  });

  router.post('/platform/teardown', (_req, res) => {
    // Stop tracked lab children first so teardown does not need to kill our own PIDs.
    for (const proc of processManager.list()) {
      if (proc.status !== 'running') continue;
      if (proc.scenarioId && proc.scenarioId !== 'platform') {
        processManager.stopSession(proc.id);
      }
    }

    // Zero learner state immediately (ports/files cleaned by teardown.sh async).
    const progress = resetProgress();
    const classroom = resetClassroomLearnerProgress();
    resetCaptureBaseline();

    const scriptPath = resolve(REPO, 'scripts/setup/teardown.sh');
    const record = processManager.startDetached({
      label: 'Lab teardown',
      command: 'bash',
      args: [scriptPath],
      cwd: REPO,
      scenarioId: 'platform',
      serviceId: 'Lab teardown',
    });
    const onEnd = (ended: { id: string }) => {
      if (ended.id !== record.id) return;
      processManager.off('process-end', onEnd);
      // Fresh terminal after reset — drop teardown + lab history.
      processManager.clearLogs('Environment reset. Labs, progress, and terminal are clear — start a lab when ready.');
    };
    processManager.on('process-end', onEnd);
    return res.json({
      started: true,
      async: true,
      sessionId: record.id,
      label: record.label,
      progress,
      classroom,
      message:
        'Reset started: progress wiped, classroom learner stats cleared, lab ports/captures/node_modules will be cleaned. Terminal clears when teardown finishes.',
    });
  });

  router.delete('/logs', (_req, res) => {
    const result = processManager.clearLogs();
    res.json({ ok: true, ...result });
  });

  router.post('/logs/clear', (_req, res) => {
    const result = processManager.clearLogs();
    res.json({ ok: true, ...result });
  });

  router.get('/logs', (req, res) => {
    const sessionId = req.query.session as string | undefined;
    if (sessionId) {
      return res.json(processManager.getLogs(sessionId));
    }
    res.json(processManager.getAllLogs());
  });

  router.get('/processes', (_req, res) => {
    res.json(processManager.list());
  });
}
