/**
 * Run-event spine - one evidence stream for attacker console, defender
 * console, correlator, and reports (rebases issues #9-#12 onto the Command
 * Center). Every surface renders from the same JSONL run records instead of
 * four bespoke views.
 *
 * Records live beside learner progress: ~/.scas/runs/<run_id>.jsonl
 * (override the root with SCAS_RUNS_PATH, or SCAS_PROGRESS_PATH for the
 * parent dir). progress.json keeps working untouched; runs sit next to it.
 *
 * Event types are fixed by design:
 *   attacker.action     - setup, service start, attack step, publish attempt
 *   telemetry.observed  - a mock collector captured something new
 *   defender.alert      - detection surfaced (scanner, reversal guard, rule)
 *   response.action     - defender move (clear captures, quarantine, reversal)
 *   control.result      - verify / quiz / drill / run lifecycle outcome
 *
 * Where live telemetry is missing (fixtures, seeds), events still get
 * synthetic correlation IDs and timestamps so replay works end to end.
 */
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';

export const RUN_EVENT_TYPES = [
  'attacker.action',
  'telemetry.observed',
  'defender.alert',
  'response.action',
  'control.result',
] as const;

export type RunEventType = (typeof RUN_EVENT_TYPES)[number];

export interface RunEvent {
  scenario_id: string;
  run_id: string;
  event_id: string;
  /** Links an event to the one that caused it (step -> capture, alert -> response). */
  parent_id?: string;
  occurred_at: string;
  type: RunEventType;
  /** Who acted: learner, control-plane, mock-server, defender, fixture. */
  actor: string;
  /** What was acted on: step:install, service:mock, capture:capture-3000, run. */
  artifact: string;
  /** Outcome word: started, completed, failed, captured, cleared, passed. */
  result: string;
  detail?: Record<string, unknown>;
}

export interface RunSummary {
  run_id: string;
  scenario_id: string;
  started_at: string;
  last_event_at: string;
  events: number;
  result: string;
  seeded: boolean;
}

function runsDir(): string {
  if (process.env.SCAS_RUNS_PATH) return resolve(process.env.SCAS_RUNS_PATH);
  if (process.env.SCAS_PROGRESS_PATH) {
    return resolve(dirname(resolve(process.env.SCAS_PROGRESS_PATH)), 'runs');
  }
  return resolve(homedir(), '.scas', 'runs');
}

function runFile(runId: string): string {
  return resolve(runsDir(), `${runId}.jsonl`);
}

/** Latest run per scenario, so ad-hoc steps and capture polls attach to it. */
function indexFile(): string {
  return resolve(runsDir(), 'index.json');
}

function readIndex(): Record<string, string> {
  try {
    const raw = JSON.parse(readFileSync(indexFile(), 'utf8')) as Record<string, string>;
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function writeIndex(next: Record<string, string>): void {
  mkdirSync(runsDir(), { recursive: true });
  writeFileSync(indexFile(), `${JSON.stringify(next, null, 2)}\n`, 'utf8');
}

export function currentRunId(scenarioId: string): string | null {
  return readIndex()[scenarioId] ?? null;
}

export function appendRunEvent(
  event: Omit<RunEvent, 'event_id' | 'occurred_at'> & { occurred_at?: string },
): RunEvent {
  const full: RunEvent = {
    ...event,
    event_id: `evt-${randomUUID()}`,
    occurred_at: event.occurred_at ?? new Date().toISOString(),
  };
  mkdirSync(runsDir(), { recursive: true });
  appendFileSync(runFile(full.run_id), `${JSON.stringify(full)}\n`, 'utf8');
  return full;
}

/** Open a run and mark it as the scenario's current one. Returns the run id. */
export function startRun(
  scenarioId: string,
  opts: { seeded?: boolean; actor?: string; occurredAt?: string; mode?: string } = {},
): string {
  const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const runId = `run-${scenarioId}-${stamp}-${randomUUID().slice(0, 8)}`;
  appendRunEvent({
    scenario_id: scenarioId,
    run_id: runId,
    type: 'control.result',
    actor: opts.actor ?? 'control-plane',
    artifact: 'run',
    result: 'started',
    occurred_at: opts.occurredAt,
    detail: {
      ...(opts.seeded ? { seeded: true } : {}),
      ...(opts.mode && opts.mode !== 'guided' ? { mode: opts.mode } : {}),
    },
  });
  const index = readIndex();
  index[scenarioId] = runId;
  writeIndex(index);
  return runId;
}

export function endRun(
  runId: string,
  scenarioId: string,
  result: 'completed' | 'failed' | 'stopped',
  opts: { occurredAt?: string } = {},
): RunEvent {
  return appendRunEvent({
    scenario_id: scenarioId,
    run_id: runId,
    type: 'control.result',
    actor: 'control-plane',
    artifact: 'run',
    result,
    occurred_at: opts.occurredAt,
  });
}

export function readRunEvents(runId: string): RunEvent[] {
  const file = runFile(runId);
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as RunEvent)
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
}

export function listRuns(scenarioId?: string): RunSummary[] {
  const dir = runsDir();
  if (!existsSync(dir)) return [];
  const summaries: RunSummary[] = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.jsonl')) continue;
    const runId = name.replace(/\.jsonl$/, '');
    const events = readRunEvents(runId);
    if (events.length === 0) continue;
    const first = events[0];
    if (scenarioId && first.scenario_id !== scenarioId) continue;
    const last = events[events.length - 1];
    const end = [...events].reverse().find((e) => e.type === 'control.result' && e.artifact === 'run' && e.result !== 'started');
    summaries.push({
      run_id: runId,
      scenario_id: first.scenario_id,
      started_at: first.occurred_at,
      last_event_at: last.occurred_at,
      events: events.length,
      result: end?.result ?? 'running',
      seeded: first.detail?.seeded === true,
    });
  }
  return summaries.sort((a, b) => b.started_at.localeCompare(a.started_at));
}

/* ------------------------------------------------------------------ *
 * Session binding: ad-hoc steps start an event at spawn time; the      *
 * process-end listener closes it without the route staying open.       *
 * ------------------------------------------------------------------ */

const sessionEvents = new Map<string, { runId: string; scenarioId: string; parentId: string }>();

export function noteSessionRun(sessionId: string, runId: string, scenarioId: string, parentId: string): void {
  sessionEvents.set(sessionId, { runId, scenarioId, parentId });
}

/**
 * Emit the completion event for a bound session. Called from the
 * process-manager 'process-end' listener (registered in routes/api.ts).
 */
export function finishSessionRun(record: { id: string; status: string; exitCode?: number | null }): RunEvent | null {
  const bound = sessionEvents.get(record.id);
  if (!bound) return null;
  sessionEvents.delete(record.id);
  return appendRunEvent({
    scenario_id: bound.scenarioId,
    run_id: bound.runId,
    parent_id: bound.parentId,
    type: 'attacker.action',
    actor: 'learner',
    artifact: `session:${record.id}`,
    result: record.status === 'completed' ? 'completed' : record.status === 'stopped' ? 'stopped' : 'failed',
    detail: { exitCode: record.exitCode ?? null },
  });
}

/* ------------------------------------------------------------------ *
 * Capture diffing: mock collectors receive exfil out-of-band, so the    *
 * spine learns about it when someone reads captures. New rows become    *
 * telemetry.observed events tied to the scenario's current run.         *
 * ------------------------------------------------------------------ */

const CAPTURE_KEYS = ['captures', 'events', 'beacons', 'publishes', 'prs', 'credentials'] as const;
const seenCaptureCounts = new Map<string, number>();

export function countCapturePayload(payload: unknown): number {
  if (!payload || typeof payload !== 'object') return 0;
  let n = 0;
  for (const key of CAPTURE_KEYS) {
    const arr = (payload as Record<string, unknown>)[key];
    if (Array.isArray(arr)) n += arr.length;
  }
  return n;
}

/**
 * Diff a capture read against the last seen count. Emits one
 * telemetry.observed event per capture endpoint that grew. Returns the
 * events emitted (empty when nothing changed or no run is active).
 */
export function observeCaptures(
  scenarioId: string,
  captures: Record<string, unknown>,
  opts: { runId?: string | null; actor?: string } = {},
): RunEvent[] {
  const runId = opts.runId === undefined ? currentRunId(scenarioId) : opts.runId;
  if (!runId) return [];
  const emitted: RunEvent[] = [];
  for (const [capId, payload] of Object.entries(captures)) {
    const key = `${scenarioId}:${capId}`;
    const count = countCapturePayload(payload);
    const prev = seenCaptureCounts.get(key) ?? 0;
    if (count > prev) {
      emitted.push(
        appendRunEvent({
          scenario_id: scenarioId,
          run_id: runId,
          type: 'telemetry.observed',
          actor: opts.actor ?? 'mock-server',
          artifact: `capture:${capId}`,
          result: 'captured',
          detail: { newEntries: count - prev, total: count },
        }),
      );
    }
    seenCaptureCounts.set(key, count);
  }
  return emitted;
}

/** Reset the diff baseline (teardown / capture clear) so the next run re-observes. */
export function resetCaptureBaseline(scenarioId?: string): void {
  if (!scenarioId) {
    seenCaptureCounts.clear();
    return;
  }
  for (const key of [...seenCaptureCounts.keys()]) {
    if (key.startsWith(`${scenarioId}:`)) seenCaptureCounts.delete(key);
  }
}
