import type { Router } from 'express';
import { resolve } from 'node:path';
import { readArchifyBrief, resolveArchifyPack } from '../learning/archify.js';
import { getScenario, SCENARIOS } from '../registry/scenarios.js';
import { processManager } from '../labs/process-manager.js';
import { probeAct } from '../labs/act-status.js';
import { probeFloci } from '../labs/floci-status.js';
import { resolveScenarioCwd } from '../labs/env.js';
import { clearAllCaptures, readAllCaptures } from '../labs/capture-store.js';
import { dockerLabSetup, dockerLabStart, dockerLabStop, labBackend } from '../labs/docker-labs.js';
import { loadLesson } from '../registry/lesson-loader.js';
import { buildDiffWorkbench } from '../learning/diff-workbench.js';
import { evaluateLessonSteps } from '../learning/lesson-verify.js';
import { readProgress } from '../learning/progress.js';
import { requiredStepCount, summarizeLessonProgress } from '../learning/lesson-progress.js';
import {
  appendRunEvent,
  currentRunId,
  endRun,
  noteSessionRun,
  observeCaptures,
  resetCaptureBaseline,
  startRun,
} from '../learning/run-events.js';
import { applyLessonMode, isLessonMode } from '../learning/lesson-modes.js';
import { defenseActionsFor, executeDefense } from '../learning/defense-actions.js';
import { freeLabPorts, REPO, runScript } from './runtime.js';
import { registerReversalRoute } from './reversal.js';

export function registerScenarioRoutes(router: Router): void {
  router.get('/scenarios', (_req, res) => {
    const progress = readProgress();
    const list = SCENARIOS.map((s) => {
      let lessonSummary = null;
      try {
        const lesson = loadLesson(s);
        if (lesson) {
          const summary = summarizeLessonProgress(lesson, progress.scenarios[s.id]?.completedSteps);
          lessonSummary = {
            etaMinutes: lesson.etaMinutes,
            category: lesson.category,
            // Exclusive decision branches (detect vs detect-late) count as one.
            stepCount: summary.need || requiredStepCount(lesson),
            completedCount: summary.done,
            complete: summary.complete,
          };
        }
      } catch (err) {
        console.error(`lesson load failed for ${s.id}:`, err);
      }
      return {
        ...s,
        lesson: lessonSummary,
        activeProcesses: processManager.getActiveForScenario(s.id).length,
      };
    });
    res.json(list);
  });

  router.get('/scenarios/:id', async (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    let lesson = null;
    try {
      lesson = loadLesson(scenario);
    } catch (err) {
      console.error(`lesson load failed for ${scenario.id}:`, err);
    }
    // Presentation mode is metadata over the same run definition.
    const mode = isLessonMode(req.query.mode) ? req.query.mode : 'guided';
    if (lesson) lesson = applyLessonMode(lesson, mode);
    const flociRuntime = await probeFloci(scenario.id, scenario.floci);
    res.json({
      ...scenario,
      lesson,
      mode,
      defenseActions: defenseActionsFor(scenario.id),
      processes: processManager.list().filter((p) => p.scenarioId === scenario.id),
      ...(scenario.act ? { actRuntime: probeAct() } : {}),
      flociRuntime,
    });
  });

  /** Execute a defensive action with a real sandbox consequence, then score it. */
  router.post('/scenarios/:id/defense/:actionId', async (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    try {
      const runId = currentRunId(scenario.id) ?? startRun(scenario.id);
      const responseEvt = appendRunEvent({
        scenario_id: scenario.id,
        run_id: runId,
        type: 'response.action',
        actor: 'defender',
        artifact: `control:${req.params.actionId}`,
        result: 'applied',
      });
      const outcome = await executeDefense(scenario, req.params.actionId);
      appendRunEvent({
        scenario_id: scenario.id,
        run_id: runId,
        parent_id: responseEvt.event_id,
        type: 'control.result',
        actor: 'defender',
        artifact: `verify:${req.params.actionId}`,
        result: outcome.verified ? 'passed' : 'failed',
        detail: { consequence: outcome.consequence, ...outcome.detail },
      });
      res.json({ ...outcome, runId });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Defense action failed' });
    }
  });

  /** Archify diagram + brief links for a lab (served under /archify). */
  router.get('/scenarios/:id/archify', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    res.json(resolveArchifyPack(scenario.slug));
  });

  /** Brief markdown body for Control Center rendering (not raw .md in the browser). */
  router.get('/scenarios/:id/archify/brief', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const brief = readArchifyBrief(scenario.slug);
    if (!brief) return res.status(404).json({ error: 'No lab brief for scenario' });
    res.json(brief);
  });

  /** Fixture trees for the lesson's Tarball-vs-Git diff workbench (in-repo text only). */
  router.get('/scenarios/:id/diff-workbench', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    let cfg;
    try {
      cfg = loadLesson(scenario)?.diffWorkbench;
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Lesson load failed' });
    }
    if (!cfg) return res.status(404).json({ error: 'No diff workbench for scenario' });
    const payload = buildDiffWorkbench(scenario.slug, cfg);
    if (!payload) return res.status(404).json({ error: 'Diff workbench fixtures not found' });
    res.json(payload);
  });

  router.get('/scenarios/:id/lesson/verify', async (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const lesson = loadLesson(scenario);
    if (!lesson) return res.status(404).json({ error: 'No lesson for scenario' });

    const captures = await readAllCaptures(scenario);
    const processes = processManager.list().filter((p) => p.scenarioId === scenario.id);
    const steps = evaluateLessonSteps(lesson, { scenario, processes, captures });
    res.json({ steps, captures });
  });
  router.post('/scenarios/:id/setup', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    if (labBackend() === 'docker') {
      try {
        const record = dockerLabSetup(scenario);
        return res.json({ async: true, started: true, sessionId: record.id, record, backend: 'docker' });
      } catch (err) {
        return res.status(500).json({ error: err instanceof Error ? err.message : 'Docker setup failed' });
      }
    }
    const record = processManager.runCommand({
      label: `Setup ${scenario.title}`,
      command: 'bash',
      args: [scenario.setup.command.replace('./', '')],
      cwd: scenario.setup.cwd,
      scenarioId: scenario.id,
      stepId: 'setup',
      shell: false,
    });
    res.json({ async: true, started: true, sessionId: record.id, record, backend: 'host' });
  });

  router.post('/scenarios/:id/services/start', async (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    if (labBackend() === 'docker') {
      try {
        const record = dockerLabStart(scenario);
        return res.json({
          async: true,
          started: [record],
          sessions: [record.id],
          sessionId: record.id,
          backend: 'docker',
        });
      } catch (err) {
        return res.status(500).json({ error: err instanceof Error ? err.message : 'Docker start failed' });
      }
    }

    // Early labs share :3000. Free overlapping mocks/orphans before bind.
    const freed = await freeLabPorts(scenario.ports);
    const blocked = freed.filter((f) => f.stillBusy);
    if (blocked.length > 0) {
      return res.status(409).json({
        error: `Port(s) still busy after free: ${blocked.map((b) => b.port).join(', ')}. Click Free :${blocked[0].port} or Reset lab.`,
        freed,
      });
    }

    const started = scenario.services.map((service) =>
      processManager.startLongRunning({
        label: service.label,
        command: service.command,
        args: service.args,
        scenarioCwd: scenario.setup.cwd,
        serviceCwd: service.cwd,
        scenarioId: scenario.id,
        serviceId: service.id,
        port: service.port,
      }),
    );
    res.json({
      async: true,
      started,
      sessions: started.map((r) => r.id),
      sessionId: started[0]?.id,
      backend: 'host',
      freed,
      message: `Started services after freeing ports: ${scenario.ports.join(', ')}`,
    });
  });

  router.post('/scenarios/:id/services/stop', async (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    if (labBackend() === 'docker') {
      try {
        const record = dockerLabStop(scenario);
        return res.json({ stopped: [record.id], async: true, sessionId: record.id, backend: 'docker' });
      } catch (err) {
        return res.status(500).json({ error: err instanceof Error ? err.message : 'Docker stop failed' });
      }
    }
    const stopped = processManager.stopForScenario(scenario.id);
    await Promise.all(
      scenario.ports.map((port) => runScript(resolve(REPO, 'scripts/setup/kill-port.sh'), [String(port)])),
    );
    res.json({ stopped, async: false, backend: 'host' });
  });

  router.post('/scenarios/:id/steps/:stepId', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const step = scenario.steps.find((s) => s.id === req.params.stepId);
    if (!step) return res.status(404).json({ error: 'Step not found' });
    const cwd = resolveScenarioCwd(scenario.setup.cwd, step.cwd);
    // Ad-hoc step: attach to the scenario's current run, or open one.
    const runId = currentRunId(scenario.id) ?? startRun(scenario.id);
    const stepEvt = appendRunEvent({
      scenario_id: scenario.id,
      run_id: runId,
      type: 'attacker.action',
      actor: 'learner',
      artifact: `step:${step.id}`,
      result: 'started',
    });
    const record = processManager.runCommand({
      label: step.label,
      command: step.command,
      args: step.args,
      cwd,
      scenarioId: scenario.id,
      stepId: step.id,
      shell: step.shell,
    });
    noteSessionRun(record.id, runId, scenario.id, stepEvt.event_id);
    res.json({ async: true, started: true, sessionId: record.id, record, runId });
  });

  router.post('/scenarios/:id/run', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });

    const mode = isLessonMode(req.body?.mode) ? req.body.mode : 'guided';
    const runId = startRun(scenario.id, { mode });

    if (labBackend() === 'docker') {
      const job = processManager.startJob({
        label: `Docker lab ${scenario.title}`,
        scenarioId: scenario.id,
        run: async ({ log, waitFor }) => {
          log('system', 'Docker backend — build + up (setup embedded in image)');
          const up = dockerLabStart(scenario);
          const result = await waitFor(up.id);
          if (result.status !== 'completed') {
            endRun(runId, scenario.id, 'failed');
            throw new Error(`Docker compose up failed (exit ${result.exitCode ?? 'null'})`);
          }
          appendRunEvent({
            scenario_id: scenario.id,
            run_id: runId,
            type: 'attacker.action',
            actor: 'learner',
            artifact: 'docker:compose-up',
            result: 'completed',
          });
          endRun(runId, scenario.id, 'completed');
          log('system', 'Lab stack is up. Use dashboard steps or: docker compose exec victim bash');
        },
      });
      return res.json({ async: true, started: true, sessionId: job.id, sessions: [job.id], backend: 'docker', runId });
    }

    const job = processManager.startJob({
      label: `Full lab ${scenario.title}`,
      scenarioId: scenario.id,
      run: async ({ log, waitFor }) => {
        const mirrorTo = job.id;
        log('system', 'Phase 1/3 — setup');
        const setupEvt = appendRunEvent({
          scenario_id: scenario.id,
          run_id: runId,
          type: 'attacker.action',
          actor: 'learner',
          artifact: 'setup',
          result: 'started',
        });
        const setup = processManager.runCommand({
          label: `Setup ${scenario.title}`,
          command: 'bash',
          args: [scenario.setup.command.replace('./', '')],
          cwd: scenario.setup.cwd,
          scenarioId: scenario.id,
          stepId: 'setup',
          mirrorTo,
        });
        const setupResult = await waitFor(setup.id);
        if (setupResult.status !== 'completed') {
          appendRunEvent({
            scenario_id: scenario.id,
            run_id: runId,
            parent_id: setupEvt.event_id,
            type: 'attacker.action',
            actor: 'learner',
            artifact: 'setup',
            result: 'failed',
            detail: { exitCode: setupResult.exitCode ?? null },
          });
          endRun(runId, scenario.id, 'failed');
          throw new Error(`Setup failed (exit ${setupResult.exitCode ?? 'null'})`);
        }
        appendRunEvent({
          scenario_id: scenario.id,
          run_id: runId,
          parent_id: setupEvt.event_id,
          type: 'attacker.action',
          actor: 'learner',
          artifact: 'setup',
          result: 'completed',
        });

        log('system', 'Phase 2/3 — starting services');
        for (const service of scenario.services) {
          processManager.startLongRunning({
            label: service.label,
            command: service.command,
            args: service.args,
            scenarioCwd: scenario.setup.cwd,
            serviceCwd: service.cwd,
            scenarioId: scenario.id,
            serviceId: service.id,
            port: service.port,
            mirrorTo,
          });
          appendRunEvent({
            scenario_id: scenario.id,
            run_id: runId,
            type: 'attacker.action',
            actor: 'learner',
            artifact: `service:${service.id}`,
            result: 'started',
            detail: { port: service.port ?? null },
          });
        }
        // Brief settle so mocks bind ports before attack steps
        await new Promise((r) => setTimeout(r, 400));

        log('system', 'Phase 3/3 — attack steps');
        for (const step of scenario.steps) {
          log('system', `→ ${step.label}`);
          const stepEvt = appendRunEvent({
            scenario_id: scenario.id,
            run_id: runId,
            type: 'attacker.action',
            actor: 'learner',
            artifact: `step:${step.id}`,
            result: 'started',
          });
          const cwd = resolveScenarioCwd(scenario.setup.cwd, step.cwd);
          const stepRecord = processManager.runCommand({
            label: step.label,
            command: step.command,
            args: step.args,
            cwd,
            scenarioId: scenario.id,
            stepId: step.id,
            shell: step.shell,
            mirrorTo,
          });
          const stepResult = await waitFor(stepRecord.id);
          appendRunEvent({
            scenario_id: scenario.id,
            run_id: runId,
            parent_id: stepEvt.event_id,
            type: 'attacker.action',
            actor: 'learner',
            artifact: `step:${step.id}`,
            result: stepResult.status === 'completed' ? 'completed' : 'failed',
            detail: { exitCode: stepResult.exitCode ?? null },
          });
          if (stepResult.status !== 'completed') {
            endRun(runId, scenario.id, 'failed');
            throw new Error(`Step failed: ${step.label} (exit ${stepResult.exitCode ?? 'null'})`);
          }
        }
        endRun(runId, scenario.id, 'completed');
      },
    });

    res.json({ async: true, started: true, sessionId: job.id, sessions: [job.id], backend: 'host', runId });
  });

  router.get('/scenarios/:id/captures', async (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const captures = await readAllCaptures(scenario);
    // Mocks receive exfil out-of-band; the spine learns about it here.
    observeCaptures(scenario.id, captures);
    res.json(captures);
  });

  router.delete('/scenarios/:id/captures', async (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const cleared = await clearAllCaptures(scenario);
    resetCaptureBaseline(scenario.id);
    const runId = currentRunId(scenario.id);
    if (runId) {
      appendRunEvent({
        scenario_id: scenario.id,
        run_id: runId,
        type: 'response.action',
        actor: 'defender',
        artifact: 'capture:all',
        result: 'cleared',
      });
    }
    res.json(cleared);
  });

  router.post('/scenarios/:id/floci/:action', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario?.floci) return res.status(404).json({ error: 'Floci not configured for scenario' });
    const script = req.params.action === 'seed' ? scenario.floci.seed : scenario.floci.verify;
    if (!script) return res.status(404).json({ error: 'Floci action not found' });
    const cwd = resolveScenarioCwd(scenario.setup.cwd);
    const record = processManager.runCommand({
      label: `Floci ${req.params.action}`,
      command: 'bash',
      args: [script],
      cwd,
      scenarioId: scenario.id,
    });
    res.json({ async: true, started: true, sessionId: record.id, record });
  });
  registerReversalRoute(router);
}
