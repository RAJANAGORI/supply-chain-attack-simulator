import type { Router } from 'express';
import { SubmitRejected, getChallenge, listChallenges, setDeadline, submitRule } from '../ctf/index.js';

export function registerCtfRoutes(router: Router): void {
  // Rule challenge (Phase 5 MVP): Sigma / Semgrep text scored offline against bundled fixtures.
  router.get('/ctf', (_req, res) => {
    res.json(listChallenges());
  });

  router.get('/ctf/:id', (req, res) => {
    const learnerId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    const challenge = getChallenge(req.params.id, learnerId);
    if (!challenge) return res.status(404).json({ error: 'No rule challenge for this scenario' });
    res.json(challenge);
  });

  router.post('/ctf/:id/submit', (req, res) => {
    try {
      res.json(
        submitRule(req.params.id, {
          format: req.body?.format,
          rule: req.body?.rule,
          learnerId: req.body?.studentId,
        }),
      );
    } catch (err) {
      if (err instanceof SubmitRejected) {
        return res.status(err.status).json({ error: err.message, locked: err.reason });
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Submit failed' });
    }
  });

  // Timed mode: body { minutes: 15 } starts a timer, { deadline: ISO } sets one, {} clears it.
  router.post('/ctf/:id/deadline', (req, res) => {
    if (!getChallenge(req.params.id)) return res.status(404).json({ error: 'No rule challenge for this scenario' });
    try {
      const deadline = setDeadline(req.params.id, {
        minutes: typeof req.body?.minutes === 'number' ? req.body.minutes : undefined,
        deadline: req.body?.deadline,
      });
      res.json({ scenarioId: req.params.id, deadline });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Deadline update failed' });
    }
  });
}
