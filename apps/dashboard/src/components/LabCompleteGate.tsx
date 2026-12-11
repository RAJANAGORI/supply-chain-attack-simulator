'use client';

import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Btn } from '@/components/ui';
import { cp, type LessonDefinition } from '@/lib/api';

type Beat = 'look' | 'run' | 'catch';

type Gap = {
  id: string;
  label: string;
  beat: Beat;
};

function exclusiveGroups(lesson: LessonDefinition): string[][] {
  const stepIds = new Set(lesson.steps.map((s) => s.id));
  const groups: string[][] = [];
  const seen = new Set<string>();
  for (const decision of lesson.decisions ?? []) {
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

function short(text: string, max = 88): string {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length <= max ? one : `${one.slice(0, max - 3)}...`;
}

export function LabCompleteGate({
  scenarioId,
  lesson,
  verified,
  progressSteps,
  onGo,
}: {
  scenarioId: string;
  lesson: LessonDefinition;
  verified: Record<string, boolean>;
  progressSteps: string[];
  onGo: (beat: Beat) => void;
}) {
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [gaps, setGaps] = useState<Gap[]>([]);
  const [checkError, setCheckError] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const check = async () => {
    setBusy(true);
    setCheckError('');
    try {
      const progress = await cp.getProgress();
      const entry = progress.scenarios[scenarioId];
      const done = new Set([...(entry?.completedSteps ?? []), ...progressSteps]);
      for (const [id, ok] of Object.entries(verified)) {
        if (ok) done.add(id);
      }
      const answered = new Set((entry?.decisions ?? []).map((d) => d.decisionId));
      const missing: Gap[] = [];

      if (lesson.drill && !entry?.drill) {
        missing.push({ id: 'drill', label: 'Make the call on Look', beat: 'look' });
      }

      const groups = exclusiveGroups(lesson);
      const exclusiveIds = new Set(groups.flat());
      for (const step of lesson.steps) {
        if (exclusiveIds.has(step.id)) continue;
        if (!done.has(step.id)) {
          missing.push({ id: `step-${step.id}`, label: step.title, beat: 'run' });
        }
      }
      for (const group of groups) {
        if (group.some((id) => done.has(id))) continue;
        const titles = group
          .map((id) => lesson.steps.find((s) => s.id === id)?.title)
          .filter((t): t is string => !!t);
        missing.push({
          id: `branch-${group.join('-')}`,
          label: titles.length > 0 ? `Finish one path: ${titles.join(' or ')}` : 'Finish one branch of the storyboard',
          beat: 'run',
        });
      }

      for (const decision of lesson.decisions ?? []) {
        if (decision.afterStep && !done.has(decision.afterStep)) continue;
        if (answered.has(decision.id)) continue;
        missing.push({
          id: `decision-${decision.id}`,
          label: `Make the call: ${short(decision.prompt)}`,
          beat: 'run',
        });
      }

      const prs = lesson.prTriage?.prs ?? [];
      const prUnlocked = !lesson.prTriage?.afterStep || done.has(lesson.prTriage.afterStep);
      if (prUnlocked) {
        for (const pr of prs) {
          if (answered.has(`pr-triage-${pr.id}`)) continue;
          missing.push({ id: `pr-${pr.id}`, label: `Review the pull request: ${pr.title}`, beat: 'run' });
        }
      }

      if (lesson.quiz && lesson.quiz.length > 0) {
        const quiz = entry?.quiz;
        const passed = !!quiz && quiz.total === lesson.quiz.length && quiz.score === quiz.total;
        if (!passed) {
          missing.push({ id: 'quiz', label: 'Pass the quiz on Run', beat: 'run' });
        }
      }

      try {
        const challenge = await cp.getRuleChallenge(scenarioId);
        const passed = challenge.board?.some((row) => row.passed) ?? false;
        if (!passed) {
          missing.push({ id: 'rule', label: 'Write a detection that passes on Catch', beat: 'catch' });
        }
      } catch {
        /* This lab has no scored detection board. */
      }

      setGaps(missing);
      setOpen(true);
    } catch (e) {
      setGaps([]);
      setCheckError(e instanceof Error ? e.message : 'Could not read lab progress');
      setOpen(true);
    } finally {
      setBusy(false);
    }
  };

  const done = open && gaps.length === 0 && !checkError;

  return (
    <>
      <div className="flex justify-end pt-2">
        <Btn onClick={() => void check()} disabled={busy}>
          {busy ? 'Checking...' : 'Lab completed'}
        </Btn>
      </div>
      {mounted && open
        ? createPortal(
            <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
              <button
                type="button"
                aria-label="Close"
                className="absolute inset-0 bg-[#050315]/70"
                onClick={() => setOpen(false)}
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="relative w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-line bg-canvas-elevated p-5"
              >
                <h2 id={titleId} className="text-lg font-semibold text-ink-primary">
                  {done ? 'Lab completed' : 'Finish these first'}
                </h2>
                {checkError ? (
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{checkError}</p>
                ) : done ? (
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    Every required action for this lab is done. The storyboard, the calls, and the quiz are on the record.
                  </p>
                ) : (
                  <>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      These are still open. Finish them, then press Lab completed again.
                    </p>
                    <ul className="mt-4 space-y-2">
                      {gaps.map((gap) => (
                        <li key={gap.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onGo(gap.beat);
                              setOpen(false);
                            }}
                            className="w-full rounded-xl border border-line px-3 py-2 text-left text-sm text-ink-primary hover:bg-canvas-hover"
                          >
                            {gap.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <div className="mt-4 flex justify-end">
                  <Btn variant="secondary" onClick={() => setOpen(false)}>
                    {done ? 'Close' : 'Back to the lab'}
                  </Btn>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
