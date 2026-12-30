/**
 * Presentation modes over one run definition. The lab runtime never changes
 * between guided, blind, and team - only the lesson payload the learner sees
 * does. No lab is copied three times.
 *
 *   guided  Labels, hints, teaching narration, visible objectives (20-30 min)
 *   blind   No attack labels, decoys, limited hints (45-60 min)
 *   team    Shared clock, role decisions, containment, debrief (~90 min)
 */
import type { LessonDefinition, LessonMode, LessonStep } from '../registry/lesson-types.js';

const ATTACK_WORD = /\b(malicious|attacker|compromised|backdoor|evil|typosquat)\b/i;

/** Neutral label for a blind step: position-based, no attack vocabulary. */
function blindTitle(step: LessonStep, index: number): string {
  if (!ATTACK_WORD.test(step.title)) return step.title;
  return `Step ${index + 1}: review the evidence`;
}

/**
 * Return the lesson as the learner should see it under `mode`.
 * Guided returns the lesson unchanged (same object).
 */
export function applyLessonMode(lesson: LessonDefinition, mode: LessonMode): LessonDefinition {
  if (mode === 'guided') return lesson;

  if (mode === 'blind') {
    const hintLimit = lesson.modes?.blind?.hintLimit ?? 1;
    let hintsLeft = hintLimit;
    return {
      ...lesson,
      // Incident names and the case study name the attack - hidden in blind mode.
      incidents: [],
      caseStudy: undefined,
      objectives: lesson.objectives.map(() => 'Identify whether this build is safe, and prove it with evidence'),
      steps: lesson.steps.map((step, i) => {
        const hint = step.hint && hintsLeft > 0 ? (hintsLeft -= 1, step.hint) : undefined;
        return {
          ...step,
          title: blindTitle(step, i),
          // Teaching text that names the attack is replaced with the evidence question.
          teaching: ATTACK_WORD.test(step.teaching)
            ? 'Something in this stage may be wrong. Decide what evidence would settle it, then collect it.'
            : step.teaching,
          hint,
        };
      }),
      // Decoys are surfaced to the UI so evidence views mix noise with signal.
      modes: lesson.modes,
    };
  }

  // team: full lesson plus the shared-clock metadata; decisions already carry roles.
  return {
    ...lesson,
    modes: {
      ...lesson.modes,
      team: { clockMinutes: lesson.modes?.team?.clockMinutes ?? 90 },
    },
  };
}

export function isLessonMode(raw: unknown): raw is LessonMode {
  return raw === 'guided' || raw === 'blind' || raw === 'team';
}
