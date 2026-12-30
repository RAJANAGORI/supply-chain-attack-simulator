/**
 * Views over the run-event spine. Timeline, alert correlation, score, and
 * report all read the same JSONL evidence - they are renderers, not separate
 * evidence stores. This is what the attacker console (#9), defender console
 * (#10), correlator (#11), and forensics view (#12) draw from.
 */
import { readRunEvents, type RunEvent } from './run-events.js';

export interface TimelineRow {
  at: string;
  /** Seconds since the run's first event. */
  offsetSeconds: number;
  type: RunEvent['type'];
  actor: string;
  artifact: string;
  result: string;
  eventId: string;
  parentId?: string;
}

export function runTimeline(runId: string): TimelineRow[] {
  const events = readRunEvents(runId);
  if (events.length === 0) return [];
  const t0 = Date.parse(events[0].occurred_at);
  return events.map((e) => ({
    at: e.occurred_at,
    offsetSeconds: Math.max(0, Math.round((Date.parse(e.occurred_at) - t0) / 1000)),
    type: e.type,
    actor: e.actor,
    artifact: e.artifact,
    result: e.result,
    eventId: e.event_id,
    parentId: e.parent_id,
  }));
}

export interface CorrelatedAlert {
  alert: RunEvent;
  /** Telemetry and attacker events that led to the alert, oldest first. */
  evidence: RunEvent[];
  /** Defender moves made in answer to this alert. */
  responses: RunEvent[];
  /** Control checks that verified the response held. */
  controls: RunEvent[];
}

/**
 * Walk parent links from each alert back to its evidence, then forward to
 * the responses and control results chained off it. Decoy telemetry (events
 * marked benign in detail) is excluded from evidence chains.
 */
export function runCorrelation(runId: string): CorrelatedAlert[] {
  const events = readRunEvents(runId);
  const byId = new Map(events.map((e) => [e.event_id, e]));
  const alerts = events.filter((e) => e.type === 'defender.alert');

  const chainBack = (evt: RunEvent): RunEvent[] => {
    const chain: RunEvent[] = [];
    let cur: RunEvent | undefined = evt;
    const seen = new Set<string>();
    while (cur?.parent_id && !seen.has(cur.parent_id)) {
      seen.add(cur.parent_id);
      const parent = byId.get(cur.parent_id);
      if (!parent) break;
      if (parent.detail?.benign !== true) chain.unshift(parent);
      cur = parent;
    }
    return chain;
  };

  return alerts.map((alert) => ({
    alert,
    evidence: chainBack(alert),
    responses: events.filter((e) => e.type === 'response.action' && e.parent_id === alert.event_id),
    // Control checks tied to a response that answered this alert.
    controls: events.filter(
      (e) =>
        e.type === 'control.result' &&
        e.parent_id !== undefined &&
        events.some(
          (r) => r.type === 'response.action' && r.event_id === e.parent_id && r.parent_id === alert.event_id,
        ),
    ),
  }));
}

export interface RunScore {
  runId: string;
  scenarioId: string;
  /** Seconds from first attacker action to first defender alert. */
  detectionSeconds: number | null;
  /** Seconds from first alert to first response action. */
  containmentSeconds: number | null;
  /** Benign decoy telemetry that a response action targeted. */
  falsePositives: number;
  /** Control checks that passed out of total control checks. */
  controlsPassed: number;
  controlsTotal: number;
  capturesObserved: number;
  events: number;
}

export function runScore(runId: string): RunScore | null {
  const events = readRunEvents(runId);
  if (events.length === 0) return null;
  const firstAttack = events.find((e) => e.type === 'attacker.action');
  const firstAlert = events.find((e) => e.type === 'defender.alert');
  const firstResponse = events.find((e) => e.type === 'response.action');
  const controls = events.filter((e) => e.type === 'control.result' && e.artifact !== 'run');
  const responses = events.filter((e) => e.type === 'response.action');
  const byId = new Map(events.map((e) => [e.event_id, e]));

  let falsePositives = 0;
  for (const r of responses) {
    const parent = r.parent_id ? byId.get(r.parent_id) : undefined;
    if (parent?.detail?.benign === true) falsePositives += 1;
  }

  const seconds = (a?: RunEvent, b?: RunEvent): number | null =>
    a && b ? Math.max(0, Math.round((Date.parse(b.occurred_at) - Date.parse(a.occurred_at)) / 1000)) : null;

  return {
    runId,
    scenarioId: events[0].scenario_id,
    detectionSeconds: seconds(firstAttack, firstAlert),
    containmentSeconds: seconds(firstAlert, firstResponse),
    falsePositives,
    controlsPassed: controls.filter((c) => c.result === 'passed').length,
    controlsTotal: controls.length,
    capturesObserved: events.filter((e) => e.type === 'telemetry.observed' && e.detail?.benign !== true).length,
    events: events.length,
  };
}

/** Printable assessment report for one run, rendered from the same stream. */
export function runReportMarkdown(runId: string): string {
  const events = readRunEvents(runId);
  if (events.length === 0) return `# Run report\n\nNo events for run ${runId}.\n`;
  const score = runScore(runId)!;
  const timeline = runTimeline(runId);
  const correlations = runCorrelation(runId);
  const seeded = events[0].detail?.seeded === true;

  const lines: string[] = [
    `# Run report: ${score.scenarioId}`,
    '',
    `Run: ${runId}${seeded ? ' (seeded evidence)' : ''}`,
    `Events: ${score.events}`,
    `Detection time: ${score.detectionSeconds === null ? 'no alert raised' : `${score.detectionSeconds}s`}`,
    `Containment time: ${score.containmentSeconds === null ? 'no response' : `${score.containmentSeconds}s`}`,
    `Controls: ${score.controlsPassed}/${score.controlsTotal} passed`,
    `False positives: ${score.falsePositives}`,
    '',
    '## Timeline',
    '',
    '| T+ | Type | Actor | Artifact | Result |',
    '|----|------|-------|----------|--------|',
  ];
  for (const row of timeline) {
    lines.push(`| ${row.offsetSeconds}s | ${row.type} | ${row.actor} | ${row.artifact} | ${row.result} |`);
  }
  if (correlations.length > 0) {
    lines.push('', '## Alert correlation', '');
    for (const c of correlations) {
      lines.push(`- ${c.alert.artifact}: ${c.evidence.length} evidence event(s), ${c.responses.length} response(s)`);
    }
  }
  lines.push('');
  return lines.join('\n');
}
