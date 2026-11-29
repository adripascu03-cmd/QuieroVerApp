import { scaleBand, scaleLinear } from 'd3-scale';
import { useState } from 'react';
import { axisMoney, money } from '../lib/format.ts';
import { useWidth } from '../lib/hooks.ts';
import { Legend, Tip, TipRow, niceTicks } from './ChartCard.tsx';

export interface ColumnSeries {
  id: string;
  name: string;
  /** color CSS, p. ej. var(--s1) */
  color: string;
}

function topRounded(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/**
 * Columnas por periodo. `stacked`: las series se apilan (reparto de un total).
 * `grouped`: van una al lado de otra (comparar dos magnitudes).
 */
export function ColumnChart({
  mode, labels, longLabels, series, values, selected, onSelect, footer,
}: {
  mode: 'stacked' | 'grouped';
  labels: string[];
  longLabels: string[];
  series: ColumnSeries[];
  /** values[periodo][serie] en céntimos */
  values: number[][];
  selected?: number;
  onSelect?: (index: number) => void;
  /** línea extra en la caja de datos (p. ej. el ahorro) */
  footer?: (index: number) => { label: string; value: string } | null;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 220;
  const m = { top: 12, right: 6, bottom: 26, left: 44 };
  const clean = values.map((row) => row.map((v) => Math.max(0, v)));
  const totals = clean.map((row) => row.reduce((a, b) => a + b, 0));
  const max = Math.max(100, ...(mode === 'stacked' ? totals : clean.flat()));
  const ticks = niceTicks(max * 1.04);
  const top = ticks[ticks.length - 1];
  const compact = top >= 1_000_000;

  const band = scaleBand<number>().domain(labels.map((_, i) => i)).range([m.left, Math.max(m.left + 10, width - m.right)]).paddingInner(0.25).paddingOuter(0.15);
  const y = scaleLinear().domain([0, top]).range([height - m.bottom, m.top]);
  const bw = band.bandwidth();
  const base = y(0);
  const gap = 2;

  return (
    <div className="flex flex-col gap-3">
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label="Gráfico de columnas por meses. La tabla equivalente está en el botón de la tarjeta." className="block">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--line-strong)' : 'var(--grid)'} strokeWidth="1" />
                <text x={m.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--ink-2)" className="tnum">
                  {axisMoney(t, compact)}
                </text>
              </g>
            ))}
            {labels.map((label, i) => {
              const x0 = band(i) ?? 0;
              const dim = hover !== null && hover !== i;
              const marks: React.ReactNode[] = [];
              if (mode === 'stacked') {
                const w = Math.min(24, bw);
                const cx = x0 + (bw - w) / 2;
                let acc = 0;
                const present = clean[i].map((v, s) => ({ v, s })).filter((d) => d.v > 0);
                present.forEach((d, k) => {
                  const y1 = y(acc);
                  acc += d.v;
                  const y0 = y(acc);
                  const isTop = k === present.length - 1;
                  const h = Math.max(1, y1 - y0 - (isTop ? 0 : gap));
                  const yy = y1 - h;
                  marks.push(
                    isTop
                      ? <path key={d.s} d={topRounded(cx, y0, w, Math.max(1, y1 - y0), 4)} fill={series[d.s].color} />
                      : <rect key={d.s} x={cx} y={yy} width={w} height={h} fill={series[d.s].color} />,
                  );
                });
              } else {
                const w = Math.min(24, (bw - gap * (series.length - 1)) / series.length);
                const groupW = w * series.length + gap * (series.length - 1);
                const gx = x0 + (bw - groupW) / 2;
                series.forEach((s, k) => {
                  const v = clean[i][k];
                  if (v <= 0) return;
                  marks.push(<path key={s.id} d={topRounded(gx + k * (w + gap), y(v), w, base - y(v), 4)} fill={s.color} />);
                });
              }
              return (
                <g key={i} opacity={dim ? 0.45 : 1} style={{ transition: 'opacity .12s' }}>
                  <g className="grow-y" style={{ animationDelay: `${i * 45}ms` }}>{marks}</g>
                  <text
                    x={x0 + bw / 2} y={height - 6} textAnchor="middle" fontSize="11"
                    fill={selected === i ? 'var(--ink)' : 'var(--ink-2)'} fontWeight={selected === i ? 600 : 400}
                  >
                    {label}
                  </text>
                  {selected === i && <line x1={x0 + bw / 2 - 8} x2={x0 + bw / 2 + 8} y1={height - 1} y2={height - 1} stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />}
                  <rect
                    x={x0 - (band.step() - bw) / 2} y={m.top} width={band.step()} height={height - m.top}
                    fill="transparent" tabIndex={0} role="button"
                    aria-label={`${longLabels[i]}: ${series.map((s, k) => `${s.name} ${money(clean[i][k])}`).join(', ')}`}
                    onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                    onClick={() => onSelect?.(i)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect?.(i)}
                    style={{ cursor: onSelect ? 'pointer' : 'default', outline: 'none' }}
                  />
                </g>
              );
            })}
          </svg>
        )}
        {hover !== null && width > 0 && (
          <Tip x={(band(hover) ?? 0) + bw / 2} y={4} width={width}>
            <p className="mb-1 font-semibold">{longLabels[hover]}</p>
            {series
              .map((s, k) => ({ s, v: clean[hover][k] }))
              .filter((d) => d.v > 0)
              .sort((a, b) => (mode === 'stacked' ? b.v - a.v : 0))
              .map(({ s, v }) => <TipRow key={s.id} swatch={s.color} label={s.name} value={money(v)} />)}
            {mode === 'stacked' && (
              <div className="mt-1 border-t border-line pt-1">
                <TipRow label="Total" value={money(totals[hover])} />
              </div>
            )}
            {(() => {
              const f = footer?.(hover);
              return f ? <div className="mt-1 border-t border-line pt-1"><TipRow label={f.label} value={f.value} /></div> : null;
            })()}
          </Tip>
        )}
      </div>
      <Legend items={series.map((s) => ({ label: s.name, color: s.color }))} />
    </div>
  );
}
