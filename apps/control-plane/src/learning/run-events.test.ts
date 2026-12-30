import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

let dir: string;

// Point the spine at a throwaway dir before importing it (runs dir resolves
// from SCAS_RUNS_PATH at call time, so env first, then dynamic import).
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'scas-runs-test-'));
  process.env.SCAS_RUNS_PATH = dir;
});

after(() => {
  rmSync(dir, { recursive: true, force: true });
  delete process.env.SCAS_RUNS_PATH;
});

test('run lifecycle writes a replayable JSONL stream', async () => {
  const events = await import('./run-events.js');
  const runId = events.startRun('01');
  events.appendRunEvent({
    scenario_id: '01',
    run_id: runId,
    type: 'attacker.action',
    actor: 'learner',
    artifact: 'step:install',
    result: 'completed',
  });
  events.endRun(runId, '01', 'completed');

  const read = events.readRunEvents(runId);
  assert.equal(read.length, 3);
  assert.equal(read[0].type, 'control.result');
  assert.equal(read[0].result, 'started');
  assert.equal(read[2].result, 'completed');
  for (const e of read) {
    assert.ok(e.event_id.startsWith('evt-'));
    assert.ok(e.occurred_at.includes('T'));
  }

  const runs = events.listRuns('01');
  assert.equal(runs.length, 1);
  assert.equal(runs[0].result, 'completed');
  assert.equal(runs[0].events, 3);
});

test('capture diffing emits telemetry.observed only for growth', async () => {
  const events = await import('./run-events.js');
  const runId = events.startRun('01');
  const first = events.observeCaptures('01', { 'capture-3000': { captures: [{ a: 1 }, { b: 2 }] } }, { runId });
  assert.equal(first.length, 1);
  assert.equal(first[0].type, 'telemetry.observed');
  assert.equal(first[0].detail?.newEntries, 2);

  // Same payload again: no new event.
  const second = events.observeCaptures('01', { 'capture-3000': { captures: [{ a: 1 }, { b: 2 }] } }, { runId });
  assert.equal(second.length, 0);

  // Growth: one more event with the delta.
  const third = events.observeCaptures(
    '01',
    { 'capture-3000': { captures: [{ a: 1 }, { b: 2 }, { c: 3 }] } },
    { runId },
  );
  assert.equal(third.length, 1);
  assert.equal(third[0].detail?.newEntries, 1);

  // Baseline reset re-observes from zero.
  events.resetCaptureBaseline('01');
  const fourth = events.observeCaptures('01', { 'capture-3000': { captures: [{ a: 1 }] } }, { runId });
  assert.equal(fourth.length, 1);
});

test('seeded run feeds timeline, correlation, score, and report', async () => {
  const { seedRun } = await import('./run-seed.js');
  const views = await import('./run-views.js');

  const { runId } = seedRun('01', 'seed-a');
  const timeline = views.runTimeline(runId);
  assert.ok(timeline.length >= 10);
  assert.equal(timeline[0].offsetSeconds, 0);
  assert.ok(timeline[timeline.length - 1].offsetSeconds >= 300);

  const alerts = views.runCorrelation(runId);
  assert.equal(alerts.length, 1);
  assert.ok(alerts[0].evidence.length >= 3);
  assert.equal(alerts[0].responses.length, 1);
  assert.equal(alerts[0].controls.length, 1);
  // Decoy telemetry stays out of the evidence chain.
  assert.ok(alerts[0].evidence.every((e) => e.detail?.benign !== true));

  const score = views.runScore(runId);
  assert.ok(score);
  assert.equal(score.detectionSeconds, 210);
  assert.equal(score.containmentSeconds, 90);
  assert.equal(score.controlsPassed, 1);
  assert.equal(score.controlsTotal, 1);
  assert.equal(score.capturesObserved, 1);

  const report = views.runReportMarkdown(runId);
  assert.ok(report.includes('# Run report: 01'));
  assert.ok(report.includes('seeded evidence'));
  assert.ok(report.includes('Detection time: 210s'));
});

test('seed variants differ but keep the safety contract', async () => {
  const { seedRun, SEED_VARIANTS } = await import('./run-seed.js');
  const events = await import('./run-events.js');
  const a = seedRun('01', 'seed-a');
  const b = seedRun('01', 'seed-b');
  assert.notEqual(a.runId, b.runId);
  const aInstall = events.readRunEvents(a.runId).find((e) => e.artifact === 'step:install');
  const bInstall = events.readRunEvents(b.runId).find((e) => e.artifact === 'step:install');
  assert.notEqual(aInstall?.detail?.package, bInstall?.detail?.package);
  for (const run of [a, b]) {
    const capture = events.readRunEvents(run.runId).find((e) => e.type === 'telemetry.observed' && e.detail?.benign !== true);
    assert.ok(String(capture?.detail?.exfilTarget).startsWith('127.0.0.1'));
  }
  assert.equal(SEED_VARIANTS['01'].length, 2);
});

test('every flagship lab has two seeds with a full attack-defend arc', async () => {
  const { seedRun, SEED_VARIANTS } = await import('./run-seed.js');
  const views = await import('./run-views.js');
  for (const id of ['01', '05', '06', '21', '25', '26', '27', '28', '29', '30', '31', '32', '33', '34', '35', '36']) {
    assert.equal(SEED_VARIANTS[id].length, 2, `lab ${id} needs two seed variants`);
    for (const variant of SEED_VARIANTS[id]) {
      const { runId } = seedRun(id, variant.id);
      const score = views.runScore(runId);
      assert.ok(score, `score for ${id}/${variant.id}`);
      assert.ok(score.detectionSeconds !== null && score.detectionSeconds > 0, `detection time for ${id}/${variant.id}`);
      assert.ok(score.containmentSeconds !== null && score.containmentSeconds > 0, `containment time for ${id}/${variant.id}`);
      assert.equal(score.controlsPassed, 1, `control passes for ${id}/${variant.id}`);
      const alerts = views.runCorrelation(runId);
      assert.equal(alerts.length, 1, `one alert for ${id}/${variant.id}`);
      assert.ok(alerts[0].evidence.length >= 3, `evidence chain for ${id}/${variant.id}`);
      assert.equal(alerts[0].responses.length, 1, `one response for ${id}/${variant.id}`);
    }
  }
});

test('blind mode strips attack labels and caps hints; team adds a clock', async () => {
  const { applyLessonMode } = await import('./lesson-modes.js');
  const lesson = {
    id: '01',
    etaMinutes: 25,
    category: 'package-manager',
    incidents: ['event-stream incident'],
    caseStudy: 'A malicious typosquat stole tokens.',
    objectives: ['Watch the malicious package exfiltrate'],
    mitigation: [],
    modes: { blind: { hintLimit: 1, decoys: ['axios-utils'] }, team: {} },
    steps: [
      { id: 'a', registry: 'setup', audience: 'both', title: 'Setup the lab', teaching: 'Plain setup.', hint: 'h1', verify: { type: 'exit-zero' } },
      { id: 'b', registry: 'run', audience: 'attack', title: 'Run the malicious package', teaching: 'The malicious package exfiltrates.', hint: 'h2', verify: { type: 'exit-zero' } },
      { id: 'c', registry: null, audience: 'detect', title: 'Review captures', teaching: 'Look at the log.', hint: 'h3', verify: { type: 'exit-zero' } },
    ],
  } as const;

  const guided = applyLessonMode(lesson as never, 'guided');
  assert.equal(guided, lesson);

  const blind = applyLessonMode(lesson as never, 'blind');
  assert.deepEqual(blind.incidents, []);
  assert.equal(blind.caseStudy, undefined);
  assert.equal(blind.steps[1].title, 'Step 2: review the evidence');
  assert.ok(!/malicious/i.test(blind.steps[1].teaching));
  const hints = blind.steps.map((s) => s.hint).filter(Boolean);
  assert.equal(hints.length, 1);

  const team = applyLessonMode(lesson as never, 'team');
  assert.equal(team.modes?.team?.clockMinutes, 90);
  assert.equal(team.steps[1].title, 'Run the malicious package');
});
