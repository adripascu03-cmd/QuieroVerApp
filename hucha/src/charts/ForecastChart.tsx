import { scaleLinear } from 'd3-scale';
import { line as d3line } from 'd3-shape';
import { useState } from 'react';
import { axisMoney, money, money0, monthLabel, monthShort } from '../lib/format.ts';
import { useWidth } from '../lib/hooks.ts';
import { Legend, Tip, TipRow } from './ChartCard.tsx';

type Point = { month: string; total: number };

/** Ahorro acumulado: lo que ya ha pasado (línea continua) y a dónde vas si sigues igual (punteada). */
export function ForecastChart({ history, projection, goal, real = false }: { history: Point[]; projection: Point[]; goal: number | null; real?: boolean }) {
  const what = real ? 'Saldo' : 'Ahorro acumulado';
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 240;
  const m = { top: 18, right: 18, bottom: 26, left: 50 };
  const all = [...history, ...projection];
  const n = all.length;
  const values = all.map((p) => p.total).concat(goal ?? [], 0);
  const lo = Math.min(...values);
  const hi = Math.max(...values, 100);
  const pad = (hi - lo) * 0.08;
  const y = scaleLinear().domain([lo < 0 ? lo - pad : 0, hi + pad]).nice(4).range([height - m.bottom, m.top]);
  const x = scaleLinear().domain([0, Math.max(1, n - 1)]).range([m.left, Math.max(m.left + 10, width - m.right)]);
  const ticks = y.ticks(4);
  const compact = Math.max(Math.abs(lo), hi) >= 1_000_000;
  const path = d3line<{ i: number; v: number }>().x((d) => x(d.i)).y((d) => y(d.v));
  const hist = history.map((p, i) => ({ i, v: p.total }));
  const nowIdx = history.length - 1;
  const proj = [hist[nowIdx], ...projection.map((p, k) => ({ i: nowIdx + 1 + k, v: p.total }))].filter(Boolean);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((width - m.left) / 46))));
  const goalReached = goal !== null ? all.findIndex((p, i) => i > nowIdx && p.total >= goal) : -1;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(n - 1, Math.round(x.invert(e.clientX - rect.left)))));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setHover((h) => Math.max(0, Math.min(n - 1, (h ?? nowIdx) + (e.key === 'ArrowRight' ? 1 : -1))));
  };
  const nowPoint = hist[nowIdx];

  return (
    <div className="flex flex-col gap-3">
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && n > 0 && (
          <svg
            width={width} height={height} role="img" tabIndex={0}
            aria-label={`${what}: ${money(nowPoint?.v ?? 0)} hoy; ${money(all[n - 1].total)} en ${monthLabel(all[n - 1].month)} si sigues al mismo ritmo.`}
            onPointerMove={onMove} onPointerLeave={() => setHover(null)} onKeyDown={onKey} onBlur={() => setHover(null)}
            className="block touch-pan-y outline-none"
          >
            {/* sin rejilla: solo la línea del cero y unas marcas discretas a la izquierda */}
            {ticks.map((t) => (
              <g key={t}>
                {t === 0 && <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke="var(--line-strong)" strokeWidth="1" />}
                <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="flow-caption" fill="var(--ink-3)">
                  {axisMoney(t, compact)}
                </text>
              </g>
            ))}
            {all.map((p, i) =>
              i % every === 0 ? (
                <text key={p.month} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : 'middle'} className="flow-caption" fill="var(--ink-2)">
                  {monthShort(p.month)}{p.month.endsWith('-01') || i === 0 ? ` ${p.month.slice(2, 4)}` : ''}
                </text>
              ) : null,
            )}
            {goal !== null && (
              <g>
                <line x1={m.left} x2={width - m.right} y1={y(goal)} y2={y(goal)} stroke="var(--ink-3)" strokeWidth="1" />
                <text x={width - m.right} y={y(goal) - 6} textAnchor="end" fontSize="11" fontWeight="600" fill="var(--ink)" stroke="var(--page)" strokeWidth="4" paintOrder="stroke">
                  Meta {money0(goal)}
                </text>
              </g>
            )}
            {proj.length > 1 && <path d={path(proj) ?? ''} fill="none" stroke="var(--ink)" strokeWidth="1" strokeDasharray="1 4" strokeLinecap="round" />}
            {hist.length > 1 && <path d={path(hist) ?? ''} pathLength={1} className="draw" fill="none" stroke="var(--ink)" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round" />}
            {/* una cuenta por cada mes ya vivido */}
            {hist.slice(0, -1).map((h) => <circle key={h.i} cx={x(h.i)} cy={y(h.v)} r="2.4" fill="var(--ink)" stroke="var(--page)" strokeWidth="1.5" />)}
            {proj.length > 1 && (
              <circle cx={x(proj[proj.length - 1].i)} cy={y(proj[proj.length - 1].v)} r="4" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" />
            )}
            {goalReached >= 0 && goal !== null && (
              <circle cx={x(goalReached)} cy={y(all[goalReached].total)} r="4" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" />
            )}
            {nowPoint && (
              <>
                <circle cx={x(nowPoint.i)} cy={y(nowPoint.v)} r="4.5" fill="var(--ink)" stroke="var(--page)" strokeWidth="2" />
                {/* si el hilo llega desde arriba, el rótulo va debajo del punto para no pisarlo */}
                <text x={x(nowPoint.i)} y={y(nowPoint.v) + ((hist[nowIdx - 1]?.v ?? -Infinity) > nowPoint.v ? 22 : -12)} textAnchor={nowPoint.i === 0 ? 'start' : 'middle'} fontSize="12" fontWeight="600" fill="var(--ink)" stroke="var(--page)" strokeWidth="4" paintOrder="stroke" className="tnum">
                  Hoy {money0(nowPoint.v)}
                </text>
              </>
            )}
            {hover !== null && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={height - m.bottom} stroke="var(--line-strong)" strokeWidth="1" />
                <circle cx={x(hover)} cy={y(all[hover].total)} r="4" fill="var(--ink)" stroke="var(--page)" strokeWidth="2" />
              </g>
            )}
          </svg>
        )}
        {hover !== null && width > 0 && (
          <Tip x={x(hover)} y={8} width={width}>
            <p className="mb-1 font-semibold">{monthLabel(all[hover].month)}</p>
            <TipRow line swatch="var(--ink)" label={hover > nowIdx ? 'Previsto' : real ? 'Saldo' : 'Acumulado'} value={money0(all[hover].total)} />
          </Tip>
        )}
      </div>
      <Legend
        items={[
          { label: real ? 'Tu saldo a fin de mes' : 'Ahorro acumulado', color: 'var(--ink)', line: true },
          { label: 'Previsión al ritmo actual', color: 'var(--ink)', line: true, dashed: true },
        ]}
      />
    </div>
  );
}
