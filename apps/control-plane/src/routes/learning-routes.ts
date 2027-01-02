import type { Router } from 'express';
import { getScenario } from '../registry/scenarios.js';
import { loadLesson } from '../registry/lesson-loader.js';
import { mergeScenarioProgress, readProgress, resetProgress, writeProgress } from '../learning/progress.js';
import type { ProgressState, ScenarioProgressEntry } from '../registry/lesson-types.js';
import {
  askLabAssistant,
  buildBriefing,
  buildSkillMatrix,
  createClassroom,
  fetchEsTimeline,
  joinClassroom,
  readClassroom,
  reportClassroomProgress,
  setClassroomFrozen,
  tickClassroomClock,
  readClassroomInjects,
  skillMatrixMarkdown,
} from '../learning/learning-platform.js';
import { buildAssessment } from '../learning/assessment.js';
import { prTriageDecisionId, scorePrTriage } from '../learning/pr-triage.js';

export function registerLearningRoutes(router: Router): void {
  router.get('/progress', (_req, res) => {
    res.json(readProgress());
  });

  router.delete('/progress', (_req, res) => {
    res.json(resetProgress());
  });

  router.put('/progress', (req, res) => {
    const body = req.body as Partial<ProgressState> & {
      scenarioId?: string;
      entry?: Partial<ScenarioProgressEntry> & { lastStepId?: string };
    };

    if (body.scenarioId && body.entry) {
      return res.json(mergeScenarioProgress(body.scenarioId, body.entry));
    }

    if (body.scenarios) {
      return res.json(
        writeProgress({
          lastScenarioId: body.lastScenarioId,
          lastStepId: body.lastStepId,
          scenarios: body.scenarios,
          updatedAt: new Date().toISOString(),
        }),
      );
    }

    return res.status(400).json({ error: 'Expected scenarioId+entry or full scenarios map' });
  });

  router.get('/skills', (_req, res) => {
    res.json(buildSkillMatrix());
  });

  router.get('/skills/export', (req, res) => {
    const format = String(req.query.format ?? 'json');
    if (format === 'md' || format === 'markdown') {
      res.type('text/markdown').send(skillMatrixMarkdown());
      return;
    }
    res.json(buildSkillMatrix());
  });

  router.get('/briefing', (req, res) => {
    const scenarioId = typeof req.query.scenario === 'string' ? req.query.scenario : undefined;
    res.json(buildBriefing(scenarioId));
  });
  router.get('/assessment', (_req, res) => {
    res.json(buildAssessment());
  });

  // Record a quiz or drill outcome against a scenario's progress entry.
  router.post('/scenarios/:id/assessment', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const body = req.body as {
      quiz?: { score: number; total: number };
      drill?: { picked: number; correct: boolean };
    };
    const entry: Partial<ScenarioProgressEntry> = {};
    if (body.quiz && Number.isFinite(body.quiz.score) && Number.isFinite(body.quiz.total)) {
      entry.quiz = {
        score: Math.max(0, Math.floor(body.quiz.score)),
        total: Math.max(1, Math.floor(body.quiz.total)),
        passedAt: new Date().toISOString(),
      };
    }
    if (body.drill && Number.isFinite(body.drill.picked)) {
      entry.drill = {
        picked: Math.floor(body.drill.picked),
        correct: Boolean(body.drill.correct),
        answeredAt: new Date().toISOString(),
      };
    }
    if (!entry.quiz && !entry.drill) {
      return res.status(400).json({ error: 'Expected quiz or drill result' });
    }
    res.json(mergeScenarioProgress(scenario.id, entry));
  });

  /** Record a learner's decision result against a scenario's progress entry. */
  router.post('/scenarios/:id/decisions', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const body = req.body as {
      decisionId?: string;
      choiceId?: string;
    };
    if (!body.decisionId || !body.choiceId) {
      return res.status(400).json({ error: 'decisionId and choiceId required' });
    }

    const lesson = loadLesson(scenario);
    if (!lesson || !lesson.decisions) {
      return res.status(400).json({ error: 'No decisions defined for this scenario' });
    }

    const decision = lesson.decisions.find((d) => d.id === body.decisionId);
    if (!decision) {
      return res.status(400).json({ error: 'Decision not found in lesson' });
    }

    const choice = decision.choices.find((c) => c.id === body.choiceId);
    if (!choice) {
      return res.status(400).json({ error: 'Choice not found in decision' });
    }

    const entry: Partial<ScenarioProgressEntry> = {
      decisions: [
        {
          decisionId: decision.id,
          choiceId: choice.id,
          scoreDelta: choice.effects?.score ?? 0,
          flags: choice.effects?.flag
            ? Array.isArray(choice.effects.flag)
              ? [...(choice.effects.flag as string[])]
              : [choice.effects.flag as string]
            : [],
          answeredAt: new Date().toISOString(),
        },
      ],
    };

    res.json(mergeScenarioProgress(scenario.id, entry));
  });

  /**
   * PR Triage Inbox: approve or block one synthetic dependency PR from
   * lesson.yaml `prTriage.prs`. Persists as a DecisionResult so assessment
   * can sum the score. No real GitHub API.
   */
  router.post('/scenarios/:id/pr-triage', (req, res) => {
    const scenario = getScenario(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    const body = req.body as { prId?: string; action?: string };
    if (!body.prId || (body.action !== 'approve' && body.action !== 'block')) {
      return res.status(400).json({ error: 'prId and action (approve|block) required' });
    }

    const lesson = loadLesson(scenario);
    if (!lesson?.prTriage?.prs?.length) {
      return res.status(400).json({ error: 'No prTriage defined for this scenario' });
    }

    const pr = lesson.prTriage.prs.find((p) => p.id === body.prId);
    if (!pr) {
      return res.status(400).json({ error: 'PR not found in lesson prTriage list' });
    }

    const graded = scorePrTriage(pr.safe, body.action);
    const entry: Partial<ScenarioProgressEntry> = {
      decisions: [
        {
          decisionId: prTriageDecisionId(pr.id),
          choiceId: graded.choiceId,
          scoreDelta: graded.scoreDelta,
          flags: graded.correct ? ['pr_triage_correct'] : ['pr_triage_incorrect'],
          answeredAt: new Date().toISOString(),
        },
      ],
      flags: graded.correct ? ['pr_triage_correct'] : ['pr_triage_incorrect'],
    };

    res.json({
      progress: mergeScenarioProgress(scenario.id, entry),
      result: {
        prId: pr.id,
        action: graded.choiceId,
        correct: graded.correct,
        scoreDelta: graded.scoreDelta,
      },
    });
  });
  router.get('/observe/timeline', async (req, res) => {
    const limit = Number(req.query.limit ?? 50);
    res.json(await fetchEsTimeline(Number.isFinite(limit) ? limit : 50));
  });

  router.get('/classroom', (_req, res) => {
    res.json(readClassroom());
  });

  router.post('/classroom', (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title : 'SCAS classroom';
    res.json(createClassroom(title));
  });

  router.post('/classroom/freeze', (req, res) => {
    try {
      const frozen = Boolean(req.body?.frozen ?? true);
      res.json(setClassroomFrozen(frozen));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Freeze failed' });
    }
  });

  router.post('/classroom/join', (req, res) => {
    try {
      const code = String(req.body?.code ?? '');
      const name = String(req.body?.name ?? 'Learner');
      res.json(joinClassroom(code, name, req.body?.role));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Join failed' });
    }
  });

  /** Shared tabletop clock plus the injects released so far. Learners poll this. */
  router.get('/classroom/clock', (_req, res) => {
    res.json(readClassroomInjects());
  });

  /** Instructor tick: release the next campaign inject, or just move the clock. `reset: true` rewinds to T+0. */
  router.post('/classroom/clock', (req, res) => {
    try {
      const minutes = req.body?.minutes === undefined ? undefined : Number(req.body.minutes);
      tickClassroomClock({
        campaignId: typeof req.body?.campaignId === 'string' ? req.body.campaignId : undefined,
        minutes,
        reset: Boolean(req.body?.reset),
      });
      res.json(readClassroomInjects());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Clock tick failed' });
    }
  });

  router.post('/classroom/progress', (req, res) => {
    try {
      const studentId = String(req.body?.studentId ?? '');
      if (!studentId) return res.status(400).json({ error: 'studentId required' });
      res.json(
        reportClassroomProgress(studentId, {
          lastScenarioId: req.body?.lastScenarioId,
          lastStepId: req.body?.lastStepId,
          completedSteps: req.body?.completedSteps,
          points: req.body?.points,
        }),
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Progress update failed' });
    }
  });

  router.post('/assistant', async (req, res) => {
    try {
      const result = await askLabAssistant({
        question: String(req.body?.question ?? ''),
        scenarioId: typeof req.body?.scenarioId === 'string' ? req.body.scenarioId : undefined,
        stepId: typeof req.body?.stepId === 'string' ? req.body.stepId : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Assistant failed' });
    }
  });
}
