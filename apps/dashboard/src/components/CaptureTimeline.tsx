'use client';

import { useMemo } from 'react';

export interface CaptureRow {
  id: string;
  title: string;
  source: string;
  destination: string;
  when: string;
  fields: Array<[string, string]>;
  /** Pretty JSON of the object that actually left the machine. */
  body: string;
}

function asRecord(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  return v as Record<string, unknown>;
}

function text(v: unknown): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '';
}

const SKIP_FIELDS = new Set(['timestamp', 'timestamp_utc', 'installedAt', 'received_at']);

function namedThing(v: unknown): string {
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return String(v);
  const rec = asRecord(v);
  if (!rec) return '';
  return text(rec.name) || text(rec.id) || text(rec.package);
}

function payloadOf(rec: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!rec) return null;
  return asRecord(rec.data) ?? asRecord(rec.payload) ?? rec;
}

function fieldsOf(entry: Record<string, unknown>): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const root = payloadOf(entry) ?? entry;
  const push = (key: string, value: unknown) => {
    if (out.length >= 20 || SKIP_FIELDS.has(key.split('.').pop() ?? key)) return;
    if (value == null || typeof value === 'object') return;
    const shown = text(value);
    if (!shown || shown.length > 160) return;
    if (out.some(([k]) => k === key)) return;
    out.push([key, shown]);
  };
  for (const [key, value] of Object.entries(root)) {
    const nested = asRecord(value);
    if (nested) {
      for (const [childKey, childValue] of Object.entries(nested)) push(`${key}.${childKey}`, childValue);
    } else push(key, value);
  }
  return out;
}

/** Flatten mock-collector payloads into rows a learner can scan. */
export function captureRows(captures: Record<string, unknown>): CaptureRow[] {
  const rows: CaptureRow[] = [];
  const lists = ['captures', 'events', 'beacons', 'publishes', 'prs', 'credentials'] as const;
  for (const [bucket, payload] of Object.entries(captures)) {
    const obj = asRecord(payload);
    if (!obj) continue;
    for (const key of lists) {
      const arr = obj[key];
      if (!Array.isArray(arr)) continue;
      arr.forEach((entry, index) => {
        const rec = asRecord(entry);
        const bag = payloadOf(rec);
        const pkg = bag ? namedThing(bag.package) : '';
        const event =
          text(bag?.event_type) ||
          text(bag?.event) ||
          text(bag?.stage) ||
          text(bag?.type) ||
          text(rec?.event_type);
        const title = event || (pkg ? 'install beacon' : key.replace(/s$/, ''));
        const source = pkg || text(bag?.source) || text(rec?.source) || bucket;
        const destination = text(bag?.destination) || text(bag?.dest) || text(rec?.destination);
        const when =
          text(bag?.timestamp_utc) ||
          text(bag?.timestamp) ||
          text(rec?.timestamp_utc) ||
          text(rec?.timestamp);
        const raw = bag ?? rec ?? {};
        let body = '';
        try {
          body = JSON.stringify(raw, null, 2);
        } catch {
          body = '';
        }
        if (body.length > 4000) body = `${body.slice(0, 4000)}\n...`;
        rows.push({
          id: `${bucket}-${key}-${index}`,
          title,
          source,
          destination,
          when,
          fields: rec ? fieldsOf(rec) : [],
          body,
        });
      });
    }
  }
  return rows;
}

export function CaptureTimeline({ captures }: { captures: Record<string, unknown> }) {
  const rows = useMemo(() => captureRows(captures), [captures]);

  if (rows.length === 0) {
    return (
      <div id="live-inspector" className="scroll-mt-4 rounded-2xl border border-line bg-canvas-surface px-5 py-8">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-light">Capture</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Nothing has phoned home yet. Run the install, then come back. The beacon shows up here as a row, not a JSON dump.
        </p>
      </div>
    );
  }

  return (
    <div id="live-inspector" className="scroll-mt-4 rounded-2xl border border-line bg-canvas-surface p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-light">Capture</p>
      <ul className="mt-3 space-y-4">
        {rows.map((row) => (
          <li key={row.id} className="rounded-xl border border-line px-3 py-3">
            <p className="font-display text-base font-semibold text-ink-primary">{row.title}</p>
            <p className="mt-1 text-sm text-ink-secondary">
              {row.source}
              {row.destination ? ` to ${row.destination}` : ''}
            </p>
            {row.when && <p className="mt-1 font-mono text-[11px] text-ink-faint">{row.when}</p>}
            <LiveInspector row={row} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function LiveInspector({ row }: { row: CaptureRow }) {
  return (
    <div className="mt-2 rounded-xl border border-brand/30 bg-canvas px-3 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-light">Live inspector</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
        This is the object that left the machine. The names on the left are what a detection rule can match.
      </p>
      {row.fields.length > 0 && (
        <dl className="mt-3 space-y-1.5">
          {row.fields.map(([key, value]) => (
            <div key={key} className="grid grid-cols-1 gap-0.5 sm:grid-cols-[minmax(0,11rem)_1fr] sm:gap-3">
              <dt className="font-mono text-[11px] text-brand-light">{key}</dt>
              <dd className="break-all font-mono text-[11px] text-ink-primary">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {row.body && (
        <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-canvas-elevated p-3 font-mono text-[11px] leading-relaxed text-ink-secondary">
          {row.body}
        </pre>
      )}
    </div>
  );
}
