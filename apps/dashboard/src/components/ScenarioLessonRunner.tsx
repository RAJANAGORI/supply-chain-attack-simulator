'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActRunnerCard } from '@/components/ActRunnerCard';
import { FlociRunnerCard } from '@/components/FlociRunnerCard';
import { Alert, Btn, Card, StatusPill } from '@/components/ui';
import { useLabSession } from '@/components/LabSessionContext';
import { LabAssistant } from '@/components/LabAssistant';
import { BreachPanel } from '@/components/BreachPanel';
import { CaptureTimeline } from '@/components/CaptureTimeline';
import { DrillCard } from '@/components/DrillCard';
import { RuleChallengeCard } from '@/components/RuleChallengeCard';
import { QuizGate } from '@/components/QuizGate';
import { PurpleReversal } from '@/components/PurpleReversal';
import { DiffWorkbench } from '@/components/DiffWorkbench';
import {
  cp,
  waitForSession,
  type ActionResult,
  type LessonAudience,
  type LessonDefinition,
  type LessonDecision,
  type ScenarioDetail,
} from '@/lib/api';
import { DecisionCard } from '@/components/DecisionCard';
import { PRInbox } from '@/components/PRInbox';

const STUDENT_KEY = 'scas-classroom-student';

type RoleMode = 'purple' | 'red' | 'blue';
type Beat = 'look' | 'run' | 'catch';

function roleAllows(audience: LessonAudience, mode: RoleMode): boolean {
  if (mode === 'purple') return true;
  if (mode === 'red') return audience === 'attack' || audience === 'both';
  return audience === 'detect' || audience === 'both';
}

function hasCaptureData(captures: Record<string, unknown>): boolean {
  return Object.values(captures).some((v) => {
    if (!v || typeof v !== 'object') return false;
    if (Array.isArray(v) && v.length > 0) return true;
    const obj = v as {
      captures?: unknown[];
      events?: unknown[];
      beacons?: unknown[];
      publishes?: unknown[];
      prs?: unknown[];
      credentials?: unknown[];
      unreachable?: boolean;
    };
    // Disk/HTTP empty shells with unreachable:true are not real evidence.
    if (obj.unreachable && !(obj.captures?.length || obj.events?.length || obj.beacons?.length)) {
      return false;
    }
    if (Array.isArray(obj.captures) && obj.captures.length > 0) return true;
    if (Array.isArray(obj.events) && obj.events.length > 0) return true;
    if (Array.isArray(obj.beacons) && obj.beacons.length > 0) return true;
    if (Array.isArray(obj.publishes) && obj.publishes.length > 0) return true;
    if (Array.isArray(obj.prs) && obj.prs.length > 0) return true;
    if (Array.isArray(obj.credentials) && obj.credentials.length > 0) return true;
    return false;
  });
}

/** Find the first decision that appears after a given step id. */
function findDecisionAfter(steps: LessonDefinition['steps'], decisions: LessonDefinition['decisions'], afterStepId: string): LessonDecision | undefined {
  if (!decisions) return undefined;
  const found = decisions.find((d) => d.afterStep === afterStepId);
  return found;
}

/** Mutually exclusive goto targets (detect vs detect-late). */
function exclusiveGotoGroups(
  decisions: LessonDefinition['decisions'],
  stepIds: Set<string>,
): string[][] {
  const groups: string[][] = [];
  const seen = new Set<string>();
  for (const decision of decisions ?? []) {
    const targets = [
      ...new Set(
        (decision.choices ?? [])
          .map((c) => c.effects?.goto)
          .filter((g): g is string => typeof g === 'string' && stepIds.has(g)),
      ),
    ];
    if (targets.length < 2) continue;
    const key = [...targets].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    groups.push(targets);
  }
  return groups;
}

async function syncClassroom(scenarioId: string, stepId: string, completedSteps: number) {
  try {
    const studentId = localStorage.getItem(STUDENT_KEY);
    if (!studentId) return;
    // Best-effort: include the learner's current assessment points for the leaderboard.
    let points: number | undefined;
    try {
      points = (await cp.getAssessment()).totalPoints;
    } catch {
      points = undefined;
    }
    await cp.reportClassroomProgress({
      studentId,
      lastScenarioId: scenarioId,
      lastStepId: stepId,
      completedSteps,
      points,
    });
  } catch {
    /* classroom sync is optional */
  }
}

export function ScenarioLessonRunner({
  scenarioId,
  scenario,
  lesson,
  onReload,
}: {
  scenarioId: string;
  scenario: ScenarioDetail;
  lesson: LessonDefinition;
  onReload: () => Promise<void>;
}) {
  const { setSessionId, setFollowAll } = useLabSession();
  const [role, setRole] = useState<RoleMode>('purple');
  const [beat, setBeat] = useState<Beat>('look');
  const [referenceOpen, setReferenceOpen] = useState(false);
  const [machineOpen, setMachineOpen] = useState(false);
  const [showEvidence, setShowEvidence] = useState(false);
  const [activeStepId, setActiveStepId] = useState(lesson.steps[0]?.id ?? '');
  const [verified, setVerified] = useState<Record<string, boolean>>({});
  const [captures, setCaptures] = useState<Record<string, unknown>>({});
  const [hintOpen, setHintOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [inspectorNote, setInspectorNote] = useState('');
  const [decisionScore, setDecisionScore] = useState(0);
  /** Decision ids the learner has already answered (hydrated from progress). */
  const [answeredDecisions, setAnsweredDecisions] = useState<Set<string>>(new Set());
  /** decisionId -> chosen goto step (exclusive branches). */
  const [branchGotos, setBranchGotos] = useState<Record<string, string>>({});
  /** Decision whose feedback is still on screen; cleared when the active step changes. */
  const [justAnsweredId, setJustAnsweredId] = useState<string | null>(null);
  /** Step ids already merged into progress from live verify (avoid rewriting every poll). */
  const syncedVerifiedRef = useRef<Set<string>>(new Set());
  /** Completed step ids from progress - drives quiz unlock / Done, not live verify alone. */
  const [progressSteps, setProgressSteps] = useState<string[]>([]);

  const roleSteps = useMemo(
    () => lesson.steps.filter((s) => roleAllows(s.audience, role)),
    [lesson.steps, role],
  );

  const exclusiveGroups = useMemo(
    () => exclusiveGotoGroups(lesson.decisions, new Set(roleSteps.map((s) => s.id))),
    [lesson.decisions, roleSteps],
  );
  const exclusiveIds = useMemo(() => new Set(exclusiveGroups.flat()), [exclusiveGroups]);

  // Hide unchosen exclusive branches so detect-late is not locked behind detect (lab 05).
  const visibleSteps = useMemo(() => {
    const chosen = new Set(Object.values(branchGotos));
    return roleSteps.filter((s) => !exclusiveIds.has(s.id) || chosen.has(s.id));
  }, [roleSteps, exclusiveIds, branchGotos]);

  const persistProgress = useCallback(
    async (patch: { completedSteps?: string[]; hintsOpened?: string[]; currentStepId?: string }) => {
      try {
        const next = await cp.putProgress({
          scenarioId,
          entry: {
            ...patch,
            lastStepId: patch.currentStepId,
          },
        });
        const entry = next.scenarios[scenarioId];
        if (entry?.completedSteps) setProgressSteps(entry.completedSteps);
        if (patch.currentStepId) {
          void syncClassroom(
            scenarioId,
            patch.currentStepId,
            entry?.completedSteps?.length ?? patch.completedSteps?.length ?? 0,
          );
        }
      } catch {
        /* progress is best-effort */
      }
    },
    [scenarioId],
  );

  const refreshVerify = useCallback(async () => {
    try {
      const res = await cp.verifyLesson(scenarioId);
      setVerified(res.steps);
      setCaptures(res.captures);
      // Persist only steps the poller can honestly claim. Capture-count detect
      // steps stay false in progress until the learner hits Check inspector -
      // otherwise Done unlocks the moment exfil lands.
      const fresh = Object.entries(res.steps)
        .filter(([id, ok]) => {
          if (!ok || syncedVerifiedRef.current.has(id)) return false;
          const step = lesson.steps.find((s) => s.id === id);
          if (!step) return false;
          if (step.registry === null && step.verify?.type === 'capture-count') return false;
          return true;
        })
        .map(([id]) => id);
      if (fresh.length > 0) {
        fresh.forEach((id) => syncedVerifiedRef.current.add(id));
        await persistProgress({ completedSteps: fresh });
      }
    } catch {
      try {
        setCaptures(await cp.getCaptures(scenarioId));
      } catch {
        setCaptures({});
      }
    }
  }, [scenarioId, persistProgress, lesson.steps]);

  useEffect(() => {
    void refreshVerify();
    const t = setInterval(() => void refreshVerify(), 3000);
    return () => clearInterval(t);
  }, [refreshVerify]);

  useEffect(() => {
    void cp
      .getProgress()
      .then((prog) => {
        const entry = prog.scenarios[scenarioId];
        const completed = entry?.completedSteps ?? [];
        for (const id of completed) {
          syncedVerifiedRef.current.add(id);
        }
        setProgressSteps(completed);
        const gotos: Record<string, string> = {};
        if (entry?.decisions?.length) {
          setAnsweredDecisions(new Set(entry.decisions.map((d) => d.decisionId)));
          for (const d of entry.decisions) {
            const def = lesson.decisions?.find((x) => x.id === d.decisionId);
            const choice = def?.choices?.find((c) => c.id === d.choiceId);
            const goto = choice?.effects?.goto;
            if (goto) gotos[d.decisionId] = goto;
          }
          setBranchGotos(gotos);
        }
        // Prefer the first unfinished path step; exclusive branches not yet chosen stay hidden.
        // Do not blindly trust currentStepId when it points at an early step of a finished lab.
        const chosen = new Set(Object.values(gotos));
        const exclusive = new Set(
          exclusiveGotoGroups(lesson.decisions, new Set(lesson.steps.map((s) => s.id))).flat(),
        );
        const ordered = lesson.steps
          .filter((s) => !exclusive.has(s.id) || chosen.has(s.id))
          .map((s) => s.id);
        const done = new Set(completed);
        const firstOpen = ordered.find((id) => !done.has(id));
        const resume =
          firstOpen ??
          ordered.filter((id) => done.has(id)).at(-1) ??
          entry?.currentStepId ??
          prog.lastStepId;
        if (resume && lesson.steps.some((s) => s.id === resume)) {
          setActiveStepId(resume);
        }
      })
      .catch(() => undefined);
  }, [scenarioId, lesson.steps, lesson.decisions]);

  useEffect(() => {
    if (!visibleSteps.some((s) => s.id === activeStepId)) {
      setActiveStepId(visibleSteps[0]?.id ?? '');
    }
  }, [visibleSteps, activeStepId]);

  useEffect(() => {
    setHintOpen(false);
    setInspectorNote('');
    setJustAnsweredId(null);
  }, [activeStepId, role]);

  const scrollToInspector = () => {
    setBeat('catch');
    requestAnimationFrame(() => {
      document.getElementById('live-inspector')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  useEffect(() => {
    if (!activeStepId) return;
    void persistProgress({ currentStepId: activeStepId });
  }, [activeStepId, persistProgress]);

  const activeIndex = visibleSteps.findIndex((s) => s.id === activeStepId);
  const activeStep = activeIndex >= 0 ? visibleSteps[activeIndex] : undefined;

  const stepClaimed = useCallback(
    (stepId: string) => progressSteps.includes(stepId) || !!verified[stepId],
    [progressSteps, verified],
  );

  const stepUnlocked = useCallback(
    (index: number) => {
      if (index <= 0) return true;
      // Progress beats a temporarily-down mock server: a finished step stays unlocked
      // even when live verify flips false after services stop.
      for (let i = 0; i < index; i++) {
        if (!stepClaimed(visibleSteps[i].id)) return false;
      }
      return true;
    },
    [stepClaimed, visibleSteps],
  );

  /** Stay on this step when a branching decision still needs an answer. */
  const advanceAfterStep = useCallback(
    (stepId: string, opts?: { noteOnAdvance?: string; noteOnDecision?: string }) => {
      const decision = findDecisionAfter(visibleSteps, lesson.decisions, stepId);
      if (decision && !answeredDecisions.has(decision.id)) {
        setInspectorNote(
          opts?.noteOnDecision ??
            'Step verified. Make the call below before you continue.',
        );
        return;
      }
      // Prefer the decision's chosen goto over the next list index (exclusive branches).
      const branchTarget = decision ? branchGotos[decision.id] : undefined;
      if (branchTarget && visibleSteps.some((s) => s.id === branchTarget)) {
        setActiveStepId(branchTarget);
        if (opts?.noteOnAdvance) setInspectorNote(opts.noteOnAdvance);
        return;
      }
      const idx = visibleSteps.findIndex((s) => s.id === stepId);
      const next = idx >= 0 ? visibleSteps[idx + 1] : undefined;
      if (next) {
        setActiveStepId(next.id);
        if (opts?.noteOnAdvance) setInspectorNote(opts.noteOnAdvance);
      } else if (opts?.noteOnAdvance) {
        setInspectorNote(opts.noteOnAdvance);
      }
    },
    [visibleSteps, lesson.decisions, answeredDecisions, branchGotos],
  );

  const runLessonStep = async () => {
    if (!activeStep) return;
    if (!stepUnlocked(activeIndex)) {
      setError('Finish the previous step first.');
      return;
    }

    const registry = activeStep.registry;
    if (registry === null) {
      setBusy(activeStep.id);
      setError('');
      setInspectorNote('');
      try {
        const check = await cp.verifyLesson(scenarioId);
        setVerified(check.steps);
        setCaptures(check.captures);
        scrollToInspector();

        const ok = !!(check.steps[activeStep.id] || hasCaptureData(check.captures));
        if (ok) {
          syncedVerifiedRef.current.add(activeStep.id);
          await persistProgress({ completedSteps: [activeStep.id], currentStepId: activeStep.id });
          setBeat('catch');
          advanceAfterStep(activeStep.id, {
            noteOnAdvance:
              visibleSteps[activeIndex + 1]
                ? 'Capture looks good. Moved you to the next step.'
                : 'Inspector is up to date. Catch has the beacon. Write the detection from there.',
          });
        } else {
          setError('No capture data yet. Run the attack steps first, then come back.');
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Verify failed');
      } finally {
        setBusy('');
      }
      return;
    }

    setBusy(activeStep.id);
    setError('');
    setFollowAll(true);
    try {
      let fn: () => Promise<ActionResult | unknown>;
      let wait = true;
      if (registry === 'setup') {
        fn = () => cp.setup(scenarioId);
      } else if (registry === 'services') {
        fn = () => cp.startServices(scenarioId);
        wait = false;
      } else {
        fn = () => cp.runStep(scenarioId, registry);
      }

      const res = (await fn()) as ActionResult;
      const sid = res.sessionId ?? res.sessions?.[0] ?? res.record?.id;
      if (sid) setSessionId(sid, { followAll: true });

      if (sid && wait) {
        const finished = await waitForSession(sid);
        if (finished?.status === 'failed') {
          setError(
            `${activeStep.title} failed${finished.exitCode != null ? ` (exit ${finished.exitCode})` : ''}`,
          );
        }
      } else if (!wait) {
        // Give services a moment to bind before verify polls
        await new Promise((r) => setTimeout(r, 600));
      }

      await onReload();
      await refreshVerify();

      const check = await cp.verifyLesson(scenarioId);
      setVerified(check.steps);
      setCaptures(check.captures);

      if (check.steps[activeStep.id]) {
        syncedVerifiedRef.current.add(activeStep.id);
        await persistProgress({ completedSteps: [activeStep.id], currentStepId: activeStep.id });
        advanceAfterStep(activeStep.id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusy('');
    }
  };

  const openHint = () => {
    setHintOpen((v) => !v);
    if (activeStep?.hint) {
      void persistProgress({ hintsOpened: [activeStep.id], currentStepId: activeStep.id });
    }
  };

  // Progress against the full path (spine + one exclusive branch), not the
  // filtered storyboard list - otherwise quiz unlocks after run-ci on lab 05.
  const doneCount = useMemo(() => {
    const done = new Set(
      roleSteps.map((s) => s.id).filter((id) => progressSteps.includes(id) || !!verified[id]),
    );
    let n = 0;
    for (const s of roleSteps) {
      if (exclusiveIds.has(s.id)) continue;
      if (done.has(s.id)) n += 1;
    }
    for (const group of exclusiveGroups) {
      const visible = group.filter((id) => roleSteps.some((s) => s.id === id));
      if (visible.length === 0) continue;
      if (visible.some((id) => done.has(id))) n += 1;
    }
    return n;
  }, [roleSteps, exclusiveIds, exclusiveGroups, progressSteps, verified]);

  const needCount = useMemo(() => {
    let n = roleSteps.filter((s) => !exclusiveIds.has(s.id)).length;
    for (const group of exclusiveGroups) {
      if (group.some((id) => roleSteps.some((s) => s.id === id))) n += 1;
    }
    return n;
  }, [roleSteps, exclusiveIds, exclusiveGroups]);

  /** Quiz / path-complete: progress steps only, with exclusive decision branches counting as one. */
  const pathComplete = useMemo(() => {
    const done = new Set(progressSteps);
    for (const s of roleSteps) {
      if (exclusiveIds.has(s.id)) continue;
      if (!done.has(s.id)) return false;
    }
    for (const group of exclusiveGroups) {
      const visible = group.filter((id) => roleSteps.some((s) => s.id === id));
      if (visible.length === 0) continue;
      if (!visible.some((id) => done.has(id))) return false;
    }
    return roleSteps.length > 0;
  }, [progressSteps, roleSteps, exclusiveIds, exclusiveGroups]);
  const captureReady = hasCaptureData(captures);
  // Prefer shared :3000 when this lab uses it; otherwise the primary mock/C2 port.
  const freePortTarget = useMemo(() => {
    if (scenario.ports.includes(3000)) return 3000;
    const servicePort = scenario.services.map((s) => s.port).find((p): p is number => typeof p === 'number');
    return servicePort ?? scenario.ports[0] ?? null;
  }, [scenario.ports, scenario.services]);

  const reversalReady = Boolean(
    lesson.reversal && (captureReady || stepClaimed('run') || stepClaimed('run-ci') || pathComplete),
  );
  const servicesRunning = scenario.services.some((svc) =>
    scenario.processes?.some((p) => p.serviceId === svc.id && p.status === 'running'),
  );
  const diffNow =
    !!lesson.diffWorkbench &&
    (!lesson.diffWorkbench.afterStep ||
      stepClaimed(lesson.diffWorkbench.afterStep) ||
      activeStep?.id === lesson.diffWorkbench.afterStep);
  const roleNote =
    role === 'red'
      ? 'Operate the lab. The rule editor stays on Blue.'
      : role === 'blue'
        ? 'Start from the capture. You do not have to reinstall.'
        : 'Full path. On Catch, the guard is the job once a beacon exists.';

  return (
    <div className="space-y-4">
      {error && <Alert variant="error">{error}</Alert>}
      {inspectorNote && !error && <Alert variant="info">{inspectorNote}</Alert>}
      {busy && (
        <Alert variant="info">
          <span className="font-medium">{busy}</span> running. Watch the live terminal.
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div data-tour="beats" className="flex flex-wrap gap-2 rounded-full liquid-glass p-1" role="tablist" aria-label="Lab beats">
          {(
            [
              ['look', 'Look'],
              ['run', 'Run'],
              ['catch', 'Catch'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={beat === id}
              onClick={() => setBeat(id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                beat === id
                  ? 'bg-brand text-white shadow-glow'
                  : 'text-ink-muted hover:bg-canvas-hover hover:text-ink-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div data-tour="roles" className="flex items-center gap-2">
            <span className="text-xs text-ink-faint">You are</span>
            <div className="flex gap-1 rounded-full liquid-glass p-1">
            {(
              [
                ['red', 'Red'],
                ['blue', 'Blue'],
                ['purple', 'Purple'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setRole(id);
                  setShowEvidence(false);
                  if (id === 'red') setBeat(captureReady ? 'run' : 'look');
                  else setBeat('catch');
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  role === id
                    ? 'bg-brand text-white shadow-glow'
                    : 'text-ink-muted hover:bg-canvas-hover hover:text-ink-primary'
                }`}
              >
                {label}
              </button>
            ))}
            </div>
          </div>
          <span data-tour="reference">
            <Btn size="sm" variant={referenceOpen ? 'secondary' : 'ghost'} onClick={() => setReferenceOpen((v) => !v)}>
              {referenceOpen ? 'Hide reference' : 'Reference'}
            </Btn>
          </span>
        </div>
      </div>
      <p className="text-sm text-ink-secondary">{roleNote}</p>

      {beat === 'look' && (
        <div className="space-y-4">
          {lesson.drill ? (
            <DrillCard drill={lesson.drill} scenarioId={scenarioId} />
          ) : (
            <Card title="Before you run anything" subtitle="Read the job, then move to Run">
              {lesson.objectives.length > 0 && (
                <ul className="space-y-2 text-sm text-ink-secondary">
                  {lesson.objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              )}
              {lesson.caseStudy && (
                <p className={`text-sm leading-relaxed text-ink-secondary ${lesson.objectives.length ? 'mt-4' : ''}`}>
                  {lesson.caseStudy}
                </p>
              )}
            </Card>
          )}
          <Btn onClick={() => setBeat('run')}>Continue to Run</Btn>
        </div>
      )}

      {beat === 'run' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>
              Step {Math.max(activeIndex, 0) + 1}/{Math.max(visibleSteps.length, 1)}
            </span>
            <span>
              {doneCount}/{needCount || visibleSteps.length} verified
            </span>
            {decisionScore !== 0 && (
              <span>
                Call score {decisionScore > 0 ? '+' : ''}
                {decisionScore}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
            <Card title="Storyboard" subtitle="One step at a time">
              <ol className="space-y-1">
                {visibleSteps.map((step, i) => {
                  const done = stepClaimed(step.id);
                  const current = step.id === activeStepId;
                  const locked = !stepUnlocked(i);
                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => setActiveStepId(step.id)}
                        className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                          current ? 'bg-brand/10 ring-1 ring-brand/30' : locked ? 'opacity-40' : 'hover:bg-canvas-hover'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold ${
                            done
                              ? 'bg-state-ok/15 text-state-ok'
                              : current
                                ? 'bg-brand text-white'
                                : 'bg-canvas-hover text-ink-muted'
                          }`}
                        >
                          {done ? 'ok' : i + 1}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-ink-primary">{step.title}</span>
                          <span className="mt-0.5 block text-[11px] text-ink-faint">
                            {step.audience}
                            {locked ? ' · locked' : ''}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </Card>

            <div className="space-y-4 min-w-0">
              {diffNow && lesson.diffWorkbench && activeStep?.id === lesson.diffWorkbench.afterStep && (
                <DiffWorkbench scenarioId={scenarioId} config={lesson.diffWorkbench} />
              )}
              {scenario.act &&
                activeStep &&
                (activeStep.registry === 'run' || activeStep.registry === 'run-ci') && (
                  <ActRunnerCard act={scenario.act} runtime={scenario.actRuntime} />
                )}
              {activeStep && (
                <Card title={activeStep.title} subtitle="This is the only action on this beat">
                  <p className="text-sm leading-relaxed text-ink-secondary">{activeStep.teaching}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Btn disabled={!!busy || !stepUnlocked(activeIndex)} onClick={() => void runLessonStep()}>
                      {busy === activeStep.id
                        ? 'Checking...'
                        : activeStep.registry === null
                          ? 'Check the capture'
                          : activeStep.registry === 'services'
                            ? 'Start services'
                            : 'Run step'}
                    </Btn>
                    {activeStep.hint && (
                      <Btn variant="ghost" size="sm" onClick={openHint}>
                        {hintOpen ? 'Hide hint' : 'Hint'}
                      </Btn>
                    )}
                  </div>
                  {hintOpen && activeStep.hint && (
                    <div className="mt-4 rounded-xl border border-line bg-canvas-hover/60 px-4 py-3 text-sm text-ink-muted">
                      {activeStep.hint}
                    </div>
                  )}
                  {stepClaimed(activeStep.id) && (
                    <div className="mt-4">
                      <StatusPill
                        status="online"
                        label={verified[activeStep.id] ? 'Step verified' : 'Step completed'}
                      />
                    </div>
                  )}
                </Card>
              )}

              {activeStep &&
                stepClaimed(activeStep.id) &&
                (() => {
                  const decision = findDecisionAfter(visibleSteps, lesson.decisions, activeStep.id);
                  if (!decision) return null;
                  if (answeredDecisions.has(decision.id) && justAnsweredId !== decision.id) return null;
                  return (
                    <DecisionCard
                      key={decision.id}
                      scenarioId={scenarioId}
                      decision={decision}
                      onPathChosen={(gotoStepId) => {
                        setBranchGotos((prev) => ({ ...prev, [decision.id]: gotoStepId }));
                      }}
                      onNavigate={(gotoStepId) => {
                        setBranchGotos((prev) => ({ ...prev, [decision.id]: gotoStepId }));
                        setActiveStepId(gotoStepId);
                      }}
                      onScoreChange={(delta) => {
                        setDecisionScore((prev) => prev + delta);
                        setAnsweredDecisions((prev) => new Set(prev).add(decision.id));
                        setJustAnsweredId(decision.id);
                      }}
                    />
                  );
                })()}

              {lesson.prTriage &&
                stepClaimed(
                  lesson.prTriage.afterStep ||
                    visibleSteps.find((s) => s.id.startsWith('install') || s.id.startsWith('run'))?.id ||
                    '',
                ) && (
                  <PRInbox scenarioId={scenarioId} prs={lesson.prTriage.prs} onDone={() => void refreshVerify()} />
                )}

              {lesson.quiz && lesson.quiz.length > 0 && pathComplete && (
                <QuizGate scenarioId={scenarioId} questions={lesson.quiz} onPassed={() => void refreshVerify()} />
              )}
            </div>
          </div>

          {diffNow && lesson.diffWorkbench && activeStep?.id !== lesson.diffWorkbench.afterStep && (
            <DiffWorkbench scenarioId={scenarioId} config={lesson.diffWorkbench} />
          )}

          <div className="rounded-2xl border border-line bg-canvas-surface">
            <button
              type="button"
              onClick={() => setMachineOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <span>
                <span className="block text-sm font-medium text-ink-primary">Lab machine</span>
                <span className="mt-0.5 block text-xs text-ink-faint">
                  {servicesRunning ? 'Services are running.' : 'Services are stopped.'}
                  {freePortTarget != null ? ` Port :${freePortTarget}.` : ''} Stop and free-port live here, not beside the lesson.
                </span>
              </span>
              <span className="text-xs text-ink-muted">{machineOpen ? 'Hide' : 'Open'}</span>
            </button>
            {machineOpen && (
              <div className="space-y-4 border-t border-line px-4 py-4">
                <ul className="space-y-2 text-sm text-ink-muted">
                  {scenario.services.map((svc) => {
                    const running = scenario.processes?.some(
                      (p) => p.serviceId === svc.id && p.status === 'running',
                    );
                    return (
                      <li key={svc.id} className="flex items-center justify-between gap-2">
                        <span>{svc.label}</span>
                        <StatusPill status={running ? 'online' : 'offline'} label={running ? 'Running' : 'Stopped'} />
                      </li>
                    );
                  })}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Btn
                    variant="danger"
                    size="sm"
                    disabled={!!busy || !servicesRunning}
                    onClick={() =>
                      void (async () => {
                        setBusy('stop');
                        setError('');
                        try {
                          await cp.stopServices(scenarioId);
                          await onReload();
                          await refreshVerify();
                        } catch (e) {
                          setError(e instanceof Error ? e.message : 'Stop services failed');
                        } finally {
                          setBusy('');
                        }
                      })()
                    }
                  >
                    {busy === 'stop' ? 'Stopping...' : 'Stop services'}
                  </Btn>
                  {freePortTarget != null && (
                    <Btn
                      variant="secondary"
                      size="sm"
                      disabled={!!busy}
                      onClick={() =>
                        void (async () => {
                          setBusy('free-port');
                          setError('');
                          try {
                            const res = await cp.freePort(freePortTarget);
                            if (res.sessionId) await waitForSession(res.sessionId);
                            if (res.ok === false) setError(res.message || `Port :${freePortTarget} still busy`);
                            await onReload();
                            await refreshVerify();
                          } catch (e) {
                            setError(e instanceof Error ? e.message : `Failed to free :${freePortTarget}`);
                          } finally {
                            setBusy('');
                          }
                        })()
                      }
                    >
                      {busy === 'free-port' ? 'Freeing...' : `Free port :${freePortTarget}`}
                    </Btn>
                  )}
                </div>
                {scenario.flociRuntime && (
                  <FlociRunnerCard
                    runtime={scenario.flociRuntime}
                    busy={busy}
                    onSeed={
                      scenario.floci?.seed
                        ? () =>
                            void (async () => {
                              setBusy('floci-seed');
                              setError('');
                              try {
                                const res = await cp.floci(scenarioId, 'seed');
                                if (res.sessionId) setSessionId(res.sessionId, { followAll: true });
                                if (res.sessionId) await waitForSession(res.sessionId);
                                await onReload();
                              } catch (e) {
                                setError(e instanceof Error ? e.message : 'Floci seed failed');
                              } finally {
                                setBusy('');
                              }
                            })()
                        : undefined
                    }
                    onVerify={
                      scenario.floci?.verify
                        ? () =>
                            void (async () => {
                              setBusy('floci-verify');
                              setError('');
                              try {
                                const res = await cp.floci(scenarioId, 'verify');
                                if (res.sessionId) setSessionId(res.sessionId, { followAll: true });
                                if (res.sessionId) await waitForSession(res.sessionId);
                                await onReload();
                              } catch (e) {
                                setError(e instanceof Error ? e.message : 'Floci verify failed');
                              } finally {
                                setBusy('');
                              }
                            })()
                        : undefined
                    }
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {beat === 'catch' && (
        <div className="space-y-4">
          {role === 'red' && (
            <Alert variant="info">This beat is the evidence. Switch to Blue when you want to write the detection.</Alert>
          )}
          {role === 'purple' && reversalReady && lesson.reversal && !showEvidence ? (
            <div className="space-y-4">
              <PurpleReversal
                scenarioId={scenarioId}
                blockedPackage={lesson.reversal.blockedPackage}
                polymorphic={Boolean(lesson.reversal.variant)}
              />
              <Btn variant="ghost" onClick={() => setShowEvidence(true)}>
                Show the beacon and the rule
              </Btn>
            </div>
          ) : (
            <div className={`grid grid-cols-1 items-start gap-4 ${role === 'red' ? '' : 'lg:grid-cols-2'}`}>
              <div className="space-y-4 min-w-0">
                <CaptureTimeline captures={captures} />
                {captureReady && <BreachPanel captures={captures} />}
              </div>
              {role !== 'red' && (
                <div className="min-w-0">
                  {captureReady ? (
                    <RuleChallengeCard scenarioId={scenarioId} layout="bench" />
                  ) : (
                    <Card title="Write the detection" subtitle="It opens once a beacon lands">
                      <p className="text-sm leading-relaxed text-ink-secondary">
                        Run the install first. The rule editor uses the capture you just made, so there is something real to match.
                      </p>
                      <div className="mt-4">
                        <Btn variant="secondary" onClick={() => setBeat('run')}>
                          Back to Run
                        </Btn>
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {referenceOpen && (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <div className="space-y-4 min-w-0">
            {lesson.mitigation && lesson.mitigation.length > 0 && (
              <Card title="Mitigation" subtitle="Full runbook in DETECT.md">
                <ul className="space-y-2 text-sm text-ink-secondary">
                  {lesson.mitigation.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
          <div className="space-y-4 min-w-0">
            {(lesson.caseStudy || lesson.incidents.length > 0) && (
              <Card title="Real-world case" subtitle="Where this pattern showed up">
                {lesson.caseStudy && <p className="text-sm leading-relaxed text-ink-secondary">{lesson.caseStudy}</p>}
                {lesson.incidents.length > 0 && (
                  <ul className={`flex flex-wrap gap-2 ${lesson.caseStudy ? 'mt-4 border-t border-line pt-4' : ''}`}>
                    {lesson.incidents.map((inc) => (
                      <li key={inc} className="rounded-lg border border-line bg-canvas-hover/50 px-2.5 py-1 text-xs text-ink-secondary">
                        {inc}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}
            <LabAssistant scenarioId={scenarioId} stepId={activeStep?.id} />
          </div>
        </div>
      )}
    </div>
  );
}
