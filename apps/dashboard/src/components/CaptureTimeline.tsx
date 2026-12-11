'use client';

import { useMemo, useState } from 'react';

export interface CaptureRow {
  id: string;
  title: string;
  source: string;
  destination: string;
  when: string;
  fields: Array<[string, string]>;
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
    if (out.length >= 8 || SKIP_FIELDS.has(key.split('.').pop() ?? key)) return;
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
        rows.push({
          id: `${bucket}-${key}-${index}`,
          title,
          source,
          destination,
          when,
          fields: rec ? fieldsOf(rec) : [],
        });
      });
    }
  }
  return rows;
}

export function CaptureTimeline({ captures }: { captures: Record<string, unknown> }) {
  const rows = useMemo(() => captureRows(captures), [captures]);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = rows.find((r) => r.id === openId) ?? rows[0] ?? null;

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
      <ul className="mt-3 space-y-2">
        {rows.map((row) => {
          const selected = open?.id === row.id;
          return (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => setOpenId(row.id)}
                className={`w-full rounded-xl border px-3 py-3 text-left transition ${
                  selected ? 'border-brand/50 bg-brand/10' : 'border-line hover:bg-canvas-hover'
                }`}
              >
                <span className="block font-display text-base font-semibold text-ink-primary">{row.title}</span>
                <span className="mt-1 block text-sm text-ink-secondary">
                  {row.source}
                  {row.destination ? ` to ${row.destination}` : ''}
                </span>
                {row.when && <span className="mt-1 block font-mono text-[11px] text-ink-faint">{row.when}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {open && open.fields.length > 0 && (
        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Fields you can name in a rule</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {open.fields.map(([key, value]) => (
              <span
                key={key}
                className="rounded-md bg-canvas-hover px-2 py-1 font-mono text-[11px] text-brand-light"
                title={value}
              >
                {key}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
