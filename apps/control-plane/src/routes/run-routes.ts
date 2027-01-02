import type { Router } from 'express';
import { getScenario } from '../registry/scenarios.js';
import { listRuns, readRunEvents } from '../learning/run-events.js';
import { runCorrelation, runReportMarkdown, runScore, runTimeline } from '../learning/run-views.js';
import { seedRun, SEED_VARIANTS } from '../learning/run-seed.js';

export function registerRunRoutes(router: Router): void {

  /* ---------------------------------------------------------- run spine *
   * One evidence stream for the attacker console, defender console,       *
   * correlator, and reports. JSONL records under ~/.scas/runs/.           *
   * --------------------------------------------------------------------- */

  router.get('/runs', (req, res) => {
    const scenarioId = typeof req.query.scenarioId === 'string' ? req.query.scenarioId : undefined;
    res.json({ runs: listRuns(scenarioId) });
  });

  router.get('/runs/:runId', (req, res) => {
    const events = readRunEvents(req.params.runId);
    if (events.length === 0) return res.status(404).json({ error: 'Run not found' });
    res.json({ run_id: req.params.runId, events });
  });

  router.get('/runs/:runId/timeline', (req, res) => {
    const timeline = runTimeline(req.params.runId);
    if (timeline.length === 0) return res.status(404).json({ error: 'Run not found' });
    res.json({ run_id: req.params.runId, timeline });
  });

  router.get('/runs/:runId/correlation', (req, res) => {
    const events = readRunEvents(req.params.runId);
    if (events.length === 0) return res.status(404).json({ error: 'Run not found' });
    res.json({ run_id: req.params.runId, alerts: runCorrelation(req.params.runId) });
  });

  router.get('/runs/:runId/score', (req, res) => {
    const score = runScore(req.params.runId);
    if (!score) return res.status(404).json({ error: 'Run not found' });
    res.json(score);
  });

  router.get('/runs/:runId/report', (req, res) => {
    const events = readRunEvents(req.params.runId);
    if (events.length === 0) return res.status(404).json({ error: 'Run not found' });
    if (req.query.format === 'markdown' || req.headers.accept?.includes('text/markdown')) {
      res.type('text/markdown').send(runReportMarkdown(req.params.runId));
      return;
    }
    res.json({
      run_id: req.params.runId,
      score: runScore(req.params.runId),
      timeline: runTimeline(req.params.runId),
      alerts: runCorrelation(req.params.runId),
    });
  });

  /** Deterministic evidence seed - a replayable run with no live infra. */
  router.post('/scenarios/:id/runs/seed', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const variant = typeof req.body?.variant === 'string' ? req.body.variant : undefined;
    try {
      const { runId, events } = seedRun(scenario.id, variant);
      res.json({ run_id: runId, events: events.length, variants: (SEED_VARIANTS[scenario.id] ?? []).map((v) => v.id) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Seed failed' });
    }
  });
}
