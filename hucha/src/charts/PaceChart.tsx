import { scaleLinear } from 'd3-scale';
import { line as d3line } from 'd3-shape';
import { useState } from 'react';
import { axisMoney, money, money0 } from '../lib/format.ts';
import { useWidth } from '../lib/hooks.ts';
import { Legend, Tip, TipRow, niceTicks } from './ChartCard.tsx';

/** «Noviembre 2026» → «Noviembre»: en la caja de datos el año sobra. */
const short = (label: string) => label.replace(/ \d{4}$/, '');

/** Gasto acumulado del mes frente al mes anterior. La línea de tinta es este mes; la gris, la referencia. */
export function PaceChart({
  current, previous, days, projected, currentLabel, previousLabel,
}: {
  current: number[];
  previous: number[];
  days: number;
  projected: number | null;
  currentLabel: string;
  previousLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 220;
  const m = { top: 14, right: 18, bottom: 26, left: 44 };
  const last = current[current.length - 1] ?? 0;
  const max = Math.max(last, previous[previous.length - 1] ?? 0, projected ?? 0, 100);
  const ticks = niceTicks(max * 1.05);
  const top = ticks[ticks.length - 1];
  const compact = top >= 1_000_000;

  const x = scaleLinear().domain([1, days]).range([m.left, Math.max(m.left + 10, width - m.right)]);
  const y = scaleLinear().domain([0, top]).range([height - m.bottom, m.top]);
  const path = d3line<number>().x((_, i) => x(i + 1)).y((v) => y(v));
  const through = current.length;
  const xTicks = [1, 8, 15, 22, days];

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const day = Math.round(x.invert(e.clientX - rect.left));
    setHover(Math.max(1, Math.min(days, day)));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setHover((h) => Math.max(1, Math.min(days, (h ?? through) + (e.key === 'ArrowRight' ? 1 : -1))));
  };

  // la etiqueta del último punto se aparta del borde derecho y de la línea
  const endX = x(Math.max(1, through));
  const endY = y(last);
  const labelLeft = endX > width - 110;

  return (
    <div className="flex flex-col gap-3">
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && (
          <svg
            width={width} height={height} role="img" tabIndex={0}
            aria-label={`Gasto acumulado de ${currentLabel}: ${money(last)} hasta el día ${through}. Usa las flechas para recorrer los días.`}
            onPointerMove={onMove} onPointerLeave={() => setHover(null)} onKeyDown={onKey} onBlur={() => setHover(null)}
            className="block touch-pan-y outline-none"
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--line-strong)' : 'var(--grid)'} strokeWidth="1" />
                <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--ink-2)" className="tnum">
                  {axisMoney(t, compact)}
                </text>
              </g>
            ))}
            {xTicks.map((d) => (
              <text key={d} x={x(d)} y={height - 6} textAnchor={d === days ? 'end' : d === 1 ? 'start' : 'middle'} fontSize="11" fill="var(--ink-2)" className="tnum">
                {d}
              </text>
            ))}
            {previous.length > 1 && (
              <path d={path(previous) ?? ''} fill="none" stroke="var(--s0)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            )}
            {projected !== null && through >= 1 && through < days && (
              <>
                <line x1={endX} y1={endY} x2={x(days)} y2={y(projected)} stroke="var(--ink)" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
                <circle cx={x(days)} cy={y(projected)} r="4" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
              </>
            )}
            {through > 1 && (
              <path d={path(current) ?? ''} pathLength={1} className="draw" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            )}
            {through >= 1 && (
              <>
                <circle cx={endX} cy={endY} r="6" fill="var(--surface)" />
                <circle cx={endX} cy={endY} r="4" fill="var(--ink)" />
                <text
                  x={labelLeft ? endX - 10 : endX + 10} y={endY - 10} textAnchor={labelLeft ? 'end' : 'start'}
                  fontSize="12" fontWeight="600" fill="var(--ink)" stroke="var(--surface)" strokeWidth="4" paintOrder="stroke" className="tnum"
                >
                  {money0(last)}
                </text>
              </>
            )}
            {hover !== null && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={height - m.bottom} stroke="var(--line-strong)" strokeWidth="1" />
                {hover <= previous.length && (
                  <circle cx={x(hover)} cy={y(previous[hover - 1])} r="4" fill="var(--s0)" stroke="var(--surface)" strokeWidth="2" />
                )}
                {hover <= through && (
                  <circle cx={x(hover)} cy={y(current[hover - 1])} r="4" fill="var(--ink)" stroke="var(--surface)" strokeWidth="2" />
                )}
              </g>
            )}
          </svg>
        )}
        {hover !== null && width > 0 && (
          <Tip x={x(hover)} y={8} width={width}>
            <p className="mb-1 font-semibold">Día {hover}</p>
            {hover <= through && <TipRow line swatch="var(--ink)" label={short(currentLabel)} value={money(current[hover - 1])} />}
            {hover <= previous.length && <TipRow line swatch="var(--s0)" label={short(previousLabel)} value={money(previous[hover - 1])} />}
            {hover > through && projected !== null && hover === days && (
              <TipRow line swatch="var(--ink)" label="Previsto" value={`≈ ${money0(projected)}`} />
            )}
          </Tip>
        )}
      </div>
      <Legend
        items={[
          { label: currentLabel, color: 'var(--ink)', line: true },
          ...(previous.length > 1 ? [{ label: previousLabel, color: 'var(--s0)', line: true }] : []),
          ...(projected !== null ? [{ label: `Previsto a fin de mes ≈ ${money0(projected)}`, color: 'var(--ink)', line: true, dashed: true }] : []),
        ]}
      />
    </div>
  );
}
