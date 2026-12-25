import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import { INFO } from '../data/info';
import { getInterferenceOrder, ORDER_STEP_NM } from '../engine/order';
import { DrawFn } from '../render/export';

// ============================================================================
// 20. INTERFACE COMPONENTS
// ============================================================================

/** Small "i" button that opens an explanation. Closes on outside click, Escape, scroll or resize. */
export function Info({ id }: { id: string }) {
  const item = INFO[id];
  const btn = useRef<HTMLButtonElement | null>(null);
  const pop = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!pos) return;
    // keep the popover inside the window: flip above the button if it would overflow below
    const el = pop.current;
    const b = btn.current;
    if (el && b) {
      const h = el.offsetHeight;
      const r = b.getBoundingClientRect();
      if (pos.y + h > window.innerHeight - 8 && r.top - h - 8 > 8) setPos({ x: pos.x, y: r.top - h - 8 });
    }
    const close = () => setPos(null);
    const onDown = (e: Event) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || btn.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        btn.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos === null]);
  if (!item) return null;
  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (pos) return setPos(null);
    const r = (btn.current as HTMLButtonElement).getBoundingClientRect();
    const w = Math.min(310, window.innerWidth - 20);
    setPos({ x: Math.max(10, Math.min(window.innerWidth - w - 10, r.left - 16)), y: r.bottom + 8 });
  };
  return (
    <>
      <button ref={btn} type="button" className="pom-info" aria-label={`About: ${item.t}`} aria-expanded={!!pos} onClick={toggle}>
        i
      </button>
      {pos && (
        <div ref={pop} role="tooltip" className="pom-pop" style={{ left: pos.x, top: pos.y }}>
          <strong>{item.t}</strong>
          {item.b.split('\n').map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
    </>
  );
}

export function Lab({ children, info, htmlFor }: { children: React.ReactNode; info?: string; htmlFor?: string }) {
  return (
    <span className="pom-lab">
      {htmlFor ? <label htmlFor={htmlFor}>{children}</label> : <span>{children}</span>}
      {info && <Info id={info} />}
    </span>
  );
}

/** Slider with an exact-value box. */
export function Slider({
  label,
  info,
  value,
  min,
  max,
  step,
  onChange,
  unit = '',
  digits = 0,
  hint
}: {
  label: string;
  info?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  unit?: string;
  digits?: number;
  hint?: string;
}) {
  const id = useMemo(() => 'f' + Math.random().toString(36).slice(2, 9), []);
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (s: string) => {
    const v = parseFloat(s);
    if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
    setDraft(null);
  };
  return (
    <div>
      <div className="pom-ftop">
        <Lab info={info} htmlFor={id}>
          {label}
        </Lab>
        <span className="pom-numbox">
          <input
            type="number"
            inputMode="decimal"
            aria-label={`${label}, exact value`}
            value={draft ?? value.toFixed(digits)}
            min={min}
            max={max}
            step={step}
            onChange={(e) => setDraft((e.target as HTMLInputElement).value)}
            onBlur={(e) => commit((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
            }}
          />
          {unit}
        </span>
      </div>
      <input id={id} className="pom-range" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat((e.target as HTMLInputElement).value))} />
      {hint && <div className="pom-hint">{hint}</div>}
    </div>
  );
}

/** Segmented choice. */
export function Choice<T extends string | number>({
  label,
  info,
  options,
  value,
  onChange,
  cols
}: {
  label?: string;
  info?: string;
  options: { id: T; label: string; sub?: string }[];
  value: T;
  onChange: (v: T) => void;
  cols?: number;
}) {
  return (
    <div>
      {label && (
        <div style={{ marginBottom: 6 }}>
          <Lab info={info}>{label}</Lab>
        </div>
      )}
      <div className="pom-choice" role="radiogroup" aria-label={label} style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button key={String(o.id)} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
            {o.label}
            {o.sub && <small>{o.sub}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ label, info, checked, onChange }: { label: string; info?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
      <label className="pom-check">
        <input type="checkbox" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
        <span>{label}</span>
      </label>
      {info && <Info id={info} />}
    </span>
  );
}

export function Pick<T extends string>({ label, info, value, onChange, options }: { label: string; info?: string; value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  const id = useMemo(() => 's' + Math.random().toString(36).slice(2, 9), []);
  return (
    <div>
      <div style={{ marginBottom: 6 }}>
        <Lab info={info} htmlFor={id}>
          {label}
        </Lab>
      </div>
      <select id={id} className="pom-select" value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value as T)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Collapsible section of the control rail. Advanced sections start closed and show a one-line summary. */
export function Section({ title, info, summary, open, onToggle, children }: { title: string; info?: string; summary?: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section className="pom-sec">
      <div className="pom-sec-h">
        <button type="button" className="pom-sec-t" aria-expanded={open} onClick={onToggle}>
          <span>{title}</span>
          <ChevronDown className="pom-chev" size={18} aria-hidden />
        </button>
        {info && <Info id={info} />}
      </div>
      {open ? <div className="pom-sec-b">{children}</div> : summary ? <div className="pom-sec-sum">{summary}</div> : null}
    </section>
  );
}

export function Btn({ onClick, children, primary, disabled, title }: { onClick: () => void; children: React.ReactNode; primary?: boolean; disabled?: boolean; title?: string }) {
  return (
    <button type="button" className="pom-btn" data-primary={primary ? 'true' : undefined} onClick={onClick} disabled={disabled} title={title}>
      {children}
    </button>
  );
}

/**
 * HiDPI canvas: draws in logical units, renders at up to 2× device pixels, maps the pointer to logical
 * coordinates, and can show a hover readout without re-rendering the rest of the app.
 */
export function PlotCanvas({
  draw,
  width: designW,
  height: designH,
  label,
  onPointer,
  onKeyDown,
  hover,
  fit,
  overlay
}: {
  draw: DrawFn;
  /** Light layer (cursor, probe) drawn on its own transparent canvas above the figure. */
  overlay?: DrawFn;
  width: number;
  height: number;
  label: string;
  onPointer?: (x: number, y: number, W: number, H: number) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLCanvasElement>) => void;
  hover?: (x: number, y: number, W: number, H: number) => { lines: string[]; hex?: string } | null;
  /** Logical drawing size for a given container width, so figures are redrawn (not shrunk) on small screens. */
  fit?: (containerWidth: number) => [number, number];
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const top = useRef<HTMLCanvasElement | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[]; hex?: string } | null>(null);
  const [size, setSize] = useState<[number, number]>([designW, designH]);
  useEffect(() => {
    const el = box.current;
    if (!el || !fit) return setSize([designW, designH]);
    const measure = () => {
      const [w, h] = fit(el.clientWidth || designW);
      setSize((s) => (s[0] === w && s[1] === h ? s : [w, h]));
    };
    measure();
    const RO = (window as any).ResizeObserver;
    if (RO) {
      const ro = new RO(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [fit, designW, designH]);
  const [width, height] = size;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);
    if (c.width !== pw) c.width = pw;
    if (c.height !== ph) c.height = ph;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const id = requestAnimationFrame(() => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, width, height, dpr);
    });
    return () => cancelAnimationFrame(id);
  }, [draw, width, height]);
  useEffect(() => {
    const c = top.current;
    if (!c || !overlay) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);
    if (c.width !== pw) c.width = pw;
    if (c.height !== ph) c.height = ph;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const id = requestAnimationFrame(() => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      overlay(ctx, width, height, dpr);
    });
    return () => cancelAnimationFrame(id);
  }, [overlay, width, height]);
  const toLogical = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height, r] as const;
  };
  return (
    <div className="pom-plot" ref={box}>
      <canvas
        ref={ref}
        role="img"
        aria-label={label}
        tabIndex={onKeyDown ? 0 : -1}
        onKeyDown={onKeyDown}
        onPointerDown={
          onPointer
            ? (e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const [x, y] = toLogical(e);
                onPointer(x, y, width, height);
              }
            : undefined
        }
        onPointerMove={(e) => {
          const [x, y, r] = toLogical(e);
          if (onPointer && e.buttons === 1) onPointer(x, y, width, height);
          if (hover && e.pointerType === 'mouse') {
            const h = hover(x, y, width, height);
            setTip(h ? { x: e.clientX - r.left, y: e.clientY - r.top, ...h } : null);
          }
        }}
        onPointerLeave={() => setTip(null)}
        style={{ aspectRatio: `${width} / ${height}`, touchAction: onPointer ? 'pan-y' : 'auto', cursor: onPointer ? 'crosshair' : 'default' }}
      />
      {overlay && <canvas ref={top} className="ov" aria-hidden style={{ aspectRatio: `${width} / ${height}` }} />}
      {tip && (
        <div className="pom-tip" style={{ left: Math.max(4, tip.x + 14), top: Math.max(4, tip.y - 12 - tip.lines.length * 17) }}>
          {tip.lines.map((l, i) => (
            <div key={i}>
              {i === 0 && tip.hex && <i style={{ background: tip.hex }} />}
              {l}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The crystal wedge: the signature element. A live strip of interference colour with a draggable lens. */
export function Wedge({ draw, maxG, selG, hex, onPick, animate }: { draw: DrawFn; maxG: number; selG: number; hex: string; onPick: (g: number) => void; animate: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const paint = () => {
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const w = Math.max(200, Math.round(c.clientWidth));
      const h = Math.max(20, Math.round(c.clientHeight));
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      const ctx = c.getContext('2d');
      if (ctx) draw(ctx, w, h, dpr);
    };
    paint();
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, [draw]);
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onPick(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * maxG));
  };
  const orders = Math.ceil(maxG / ORDER_STEP_NM);
  return (
    <>
      <div
        className="pom-wedge"
        role="slider"
        tabIndex={0}
        aria-label="Path difference along the crystal wedge"
        aria-valuemin={0}
        aria-valuemax={maxG}
        aria-valuenow={Math.round(selG)}
        aria-valuetext={`${Math.round(selG)} nanometres`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) pick(e);
        }}
        onKeyDown={(e) => {
          const big = e.shiftKey ? 10 : 1;
          const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? big : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -big : e.key === 'PageUp' ? 50 : e.key === 'PageDown' ? -50 : 0;
          if (!d) return;
          e.preventDefault();
          onPick(Math.min(maxG, Math.max(0, Math.round(selG) + d)));
        }}
      >
        <canvas ref={ref} className={animate ? 'pom-wipe' : undefined} aria-hidden />
        <div className="pom-lens" style={{ left: `${(Math.min(maxG, Math.max(0, selG)) / maxG) * 100}%`, background: hex }} />
      </div>
      <div className="pom-orders" aria-hidden>
        {Array.from({ length: orders }, (_, k) => {
          const g0 = k * ORDER_STEP_NM;
          const g1 = Math.min(maxG, (k + 1) * ORDER_STEP_NM);
          return (
            <React.Fragment key={k}>
              {g1 - g0 > maxG * 0.035 && <span style={{ left: `${((g0 + g1) / 2 / maxG) * 100}%` }}>{getInterferenceOrder(g0 + 1).roman}</span>}
              {(k + 1) * ORDER_STEP_NM <= maxG && <i style={{ left: `${(((k + 1) * ORDER_STEP_NM) / maxG) * 100}%` }} />}
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
}

/** Round live preview used on preset cards. */
export function Thumb({ draw }: { draw: DrawFn }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    c.width = Math.round(72 * dpr);
    c.height = Math.round(72 * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, 72, 72, dpr);
  }, [draw]);
  return <canvas ref={ref} className="sw" aria-hidden />;
}
