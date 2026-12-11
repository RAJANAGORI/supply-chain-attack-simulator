'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Btn } from '@/components/ui';

const SEEN_KEY = 'scas.tour.lab.v1';

const STEPS = [
  {
    id: 'map',
    target: 'map',
    label: 'Map',
    title: 'See the shape first',
    body: 'This card is the overview. Lab topology is how the pieces connect. Compromise path is the order they fall. Lab brief is the short writeup. Open one before you run anything.',
  },
  {
    id: 'beats',
    target: 'beats',
    label: 'Beats',
    title: 'Look, then Run, then Catch',
    body: 'Look is a guess you make before the lab explains itself. Run is one next action, plus the storyboard. Catch is the beacon, and where Blue writes the detection.',
  },
  {
    id: 'roles',
    target: 'roles',
    label: 'Role',
    title: 'The role changes the job',
    body: 'Red runs the attack and never sees the rule editor. Blue starts from the capture and writes the detection. Purple walks the whole path, and once a beacon exists the job becomes the guard.',
  },
  {
    id: 'dock',
    target: 'dock',
    label: 'Dock',
    title: 'Logs live over here',
    body: 'When a step is running, stdout shows in this dock. Leave it until something is actually running. Empty just means the lab is quiet.',
  },
  {
    id: 'reference',
    target: 'reference',
    label: 'Reference',
    title: 'The answer stays folded',
    body: 'Mitigation, the real incident, and the coach sit under Reference. Open it when you want the runbook. The drill is stronger if you answer first.',
  },
] as const;

function markSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* private mode */
  }
}

function placeCard(rect: DOMRect, cardW: number, cardH: number) {
  const gap = 14;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const h = Math.min(cardH, vh - 32);
  const spots = [
    { left: rect.left, top: rect.bottom + gap },
    { left: rect.left, top: rect.top - h - gap },
    { left: rect.right + gap, top: rect.top },
    { left: rect.left - cardW - gap, top: rect.top },
  ];
  let best = { left: 16, top: 16, overlap: Number.POSITIVE_INFINITY };
  for (const spot of spots) {
    const left = Math.min(Math.max(16, spot.left), vw - cardW - 16);
    const top = Math.min(Math.max(16, spot.top), vh - h - 16);
    const overlapW = Math.max(0, Math.min(left + cardW, rect.right) - Math.max(left, rect.left));
    const overlapH = Math.max(0, Math.min(top + h, rect.bottom) - Math.max(top, rect.top));
    const overlap = overlapW * overlapH;
    if (overlap < best.overlap) best = { left, top, overlap };
  }
  return { left: best.left, top: best.top };
}

export function LabTour() {
  const titleId = useId();
  const bodyId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [mounted, setMounted] = useState(false);

  const close = useCallback(() => {
    markSeen();
    setOpen(false);
    setStep(0);
  }, []);

  const go = useCallback((next: number) => {
    setStep(Math.min(STEPS.length - 1, Math.max(0, next)));
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SEEN_KEY) === '1') return;
    } catch {
      return;
    }
    const t = window.setTimeout(() => setOpen(true), 450);
    return () => window.clearTimeout(t);
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const current = STEPS[step];
    const el = document.querySelector(`[data-tour="${current.target}"]`);
    if (!el) {
      setBox(null);
      return;
    }
    if (el.closest('[class*="overflow-y-auto"]')) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    const update = () => setBox(el.getBoundingClientRect());
    update();
    const frame = window.requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const pane = el.closest('[class*="overflow-y-auto"]');
    pane?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.cancelAnimationFrame(frame);
      ro.disconnect();
      pane?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStep((n) => Math.min(STEPS.length - 1, n + 1));
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStep((n) => Math.max(0, n - 1));
        return;
      }
      if (e.key !== 'Tab' || !cardRef.current) return;
      const nodes = cardRef.current.querySelectorAll<HTMLElement>('button');
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  useEffect(() => {
    if (!open) return;
    cardRef.current?.querySelector<HTMLElement>('[data-tour-next] button')?.focus();
  }, [open, step]);

  const current = STEPS[step];
  const cardW = 352;
  const cardH = cardRef.current?.offsetHeight || 400;
  const pos = box ? placeCard(box, cardW, cardH) : { left: 24, top: 24 };

  return (
    <>
      <Btn size="sm" variant="ghost" onClick={() => { setStep(0); setOpen(true); }}>
        Show me around
      </Btn>
      {mounted && open
        ? createPortal(
            <div className="fixed inset-0 z-[80]">
              <div className="absolute inset-0" />
              {box && (
                <div
                  className="pointer-events-none fixed rounded-xl border-2 border-brand transition-all duration-300 ease-out"
                  style={{
                    top: Math.max(0, box.top - 6),
                    left: Math.max(0, box.left - 6),
                    width: box.width + 12,
                    height: box.height + 12,
                    boxShadow: '0 0 0 9999px rgba(5, 3, 21, 0.72)',
                  }}
                />
              )}
              <div
                ref={cardRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={bodyId}
                className="fixed max-h-[calc(100vh-2rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-canvas-elevated p-4"
                style={{ left: pos.left, top: pos.top }}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-[11px] text-ink-faint">
                    {step + 1} of {STEPS.length}
                  </p>
                  <button type="button" onClick={close} className="text-xs text-ink-muted hover:text-ink-primary">
                    Skip
                  </button>
                </div>
                <h2 id={titleId} className="mt-2 text-base font-semibold text-ink-primary">
                  {current.title}
                </h2>
                <p id={bodyId} className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {current.body}
                </p>
                <nav aria-label="Tour steps" className="mt-4">
                  <ol className="space-y-1">
                    {STEPS.map((item, index) => {
                      const active = index === step;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            aria-current={active ? 'step' : undefined}
                            onClick={() => go(index)}
                            className={`flex w-full items-center gap-2 rounded-lg border-l-2 px-2 py-1.5 text-left text-xs ${
                              active
                                ? 'border-brand bg-brand/10 font-medium text-ink-primary'
                                : 'border-transparent text-ink-muted hover:bg-canvas-hover hover:text-ink-primary'
                            }`}
                          >
                            <span className="w-4 font-mono text-[11px] text-ink-faint">{index + 1}</span>
                            {item.label}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </nav>
                <div className="mt-4 flex items-center justify-end gap-2">
                  <Btn size="sm" variant="ghost" disabled={step === 0} onClick={() => go(step - 1)}>
                    Back
                  </Btn>
                  <span data-tour-next>
                    <Btn
                      size="sm"
                      onClick={() => {
                        if (step === STEPS.length - 1) close();
                        else go(step + 1);
                      }}
                    >
                      {step === STEPS.length - 1 ? 'Start the lab' : 'Next'}
                    </Btn>
                  </span>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
