// Los gráficos de Análisis, con el mismo lenguaje que el dibujo de inicio: hilos finos, puntos
// (cada punto es dinero que salió), anillos huecos para lo que entra, y una línea de texto en vez de
// cajas flotantes. Sin rejillas: lo que hay que leer está escrito al lado.
import { forceCollide, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { curveMonotoneX, line as d3line } from 'd3-shape';
import { useMemo, useState } from 'react';
import { dayOfMonth, monthOf, weekdayMondayFirst } from '../lib/dates.ts';
import { dayLabel, money, money0, moneySigned, monthLabel, monthShort } from '../lib/format.ts';
import { useWidth } from '../lib/hooks.ts';
import { seriesVar } from '../lib/icons.ts';
import type { DayDetail, MonthPoint } from '../lib/stats.ts';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function Readout({ children }: { children: React.ReactNode }) {
  return <p aria-live="polite" className="tnum min-h-[20px] text-[12.5px] text-ink-2">{children}</p>;
}

// ------------------------------------------------------------------ ritmo: el gasto del mes como un hilo con cuentas

/**
 * Lo gastado, acumulado día a día. El hilo de este mes lleva una cuenta en cada día con gasto
 * (más grande cuanto más se gastó, del color del grupo que más pesó). El hilo tenue es el mes anterior.
 */
export function PaceThread({
  days, current, previous, projected, label, previousLabel,
}: {
  days: DayDetail[];
  /** acumulado de este mes hasta hoy */
  current: number[];
  /** acumulado del mes anterior, completo */
  previous: number[];
  projected: number | null;
  label: string;
  previousLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 230;
  const m = { top: 22, right: 66, bottom: 24, left: 14 };
  const n = days.length;
  const through = current.length;
  const last = current[through - 1] ?? 0;
  const prevLast = previous[previous.length - 1] ?? 0;
  const max = Math.max(last, prevLast, projected ?? 0, 100) * 1.05;
  const x = (day: number) => m.left + ((day - 1) / Math.max(1, n - 1)) * Math.max(10, width - m.left - m.right);
  const y = (v: number) => height - m.bottom - (v / max) * (height - m.top - m.bottom);
  const path = d3line<number>().x((_, i) => x(i + 1)).y((v) => y(v)).curve(curveMonotoneX);
  const maxDay = Math.max(1, ...days.slice(0, through).map((d) => d.spent));

  const pick = (clientX: number, el: Element) => {
    const rect = el.getBoundingClientRect();
    const t = (clientX - rect.left - m.left) / Math.max(10, width - m.left - m.right);
    setHover(clamp(Math.round(t * (n - 1)) + 1, 1, n));
  };

  // la etiqueta del mes anterior se aparta si cae encima de la de este mes
  const endY = y(last);
  let prevY = y(prevLast);
  if (previous.length > 0 && Math.abs(prevY - endY) < 26 && through >= n - 2) prevY = endY + (prevY >= endY ? 26 : -26);
  const h = hover !== null ? days[hover - 1] : null;

  return (
    <div className="flex flex-col gap-2">
      <div ref={ref} style={{ height }}>
        {width > 0 && (
          <svg
            width={width} height={height} role="img" tabIndex={0} className="block touch-pan-y outline-none select-none"
            aria-label={`Gasto acumulado de ${label}: ${money(last)} hasta el día ${through}. Con las flechas se recorren los días.`}
            onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
            onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
              e.preventDefault();
              setHover((d) => clamp((d ?? through) + (e.key === 'ArrowRight' ? 1 : -1), 1, n));
            }}
          >
            <line x1={m.left} x2={width - m.right} y1={y(0)} y2={y(0)} stroke="var(--line-strong)" strokeWidth="1" />
            {[1, 8, 15, 22, n].map((d) => (
              <text key={d} x={x(d)} y={height - 6} textAnchor={d === 1 ? 'start' : d === n ? 'end' : 'middle'} className="flow-caption" fill="var(--ink-2)">{d}</text>
            ))}

            {previous.length > 1 && (
              <>
                <path d={path(previous) ?? ''} pathLength={1} className="draw" fill="none" stroke="var(--ink-3)" strokeWidth="1" opacity="0.7" />
                <text x={x(previous.length) + 9} y={prevY + 4} className="flow-caption" fill="var(--ink-2)">{previousLabel}</text>
              </>
            )}
            {projected !== null && through >= 1 && through < n && (
              <>
                <line x1={x(through)} y1={endY} x2={x(n)} y2={y(projected)} stroke="var(--ink)" strokeWidth="1" strokeDasharray="1 4" strokeLinecap="round" />
                <circle cx={x(n)} cy={y(projected)} r="4" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" />
                <text x={x(n) + 9} y={y(projected) + 4} fontSize="12" fill="var(--ink-2)" className="tnum">≈ {money0(projected)}</text>
              </>
            )}
            {through > 1 && <path d={path(current) ?? ''} pathLength={1} className="draw" fill="none" stroke="var(--ink)" strokeWidth="1.25" strokeLinecap="round" />}

            {days.slice(0, through).map((d, i) =>
              d.spent > 0 ? (
                <circle
                  key={d.day} className="flow-dot" style={{ animationDelay: `${300 + i * 22}ms` }}
                  cx={x(d.day)} cy={y(current[i])} r={1.8 + 6.4 * Math.sqrt(d.spent / maxDay)}
                  fill={seriesVar(d.color)} stroke="var(--page)" strokeWidth="1.5"
                />
              ) : null,
            )}
            {through >= 1 && (projected === null || through >= n) && (
              <text x={x(through) + 9} y={endY + 4} fontSize="12.5" fontWeight="600" fill="var(--ink)" className="tnum">{money0(last)}</text>
            )}
            {through >= 1 && through < n && (
              <text x={x(through)} y={endY - 14} textAnchor="end" fontSize="12.5" fontWeight="600" fill="var(--ink)" className="flow-label tnum">{money0(last)}</text>
            )}

            {hover !== null && (
              <line x1={x(hover)} x2={x(hover)} y1={m.top - 8} y2={y(0)} stroke="var(--line-strong)" strokeWidth="1" pointerEvents="none" />
            )}
          </svg>
        )}
      </div>
      <Readout>
        {h ? (
          <>
            <span className="font-semibold text-ink">Día {h.day}</span>
            {h.day <= through ? <> · {h.spent > 0 ? `${money(h.spent)} ese día` : 'sin gasto'} · llevabas {money0(current[h.day - 1])}</> : ' · aún no ha llegado'}
            {h.day <= previous.length && <> · en {previousLabel}, {money0(previous[h.day - 1])}</>}
          </>
        ) : (
          'Cada cuenta es un día con gasto. Pasa el dedo para leerlos.'
        )}
      </Readout>
    </div>
  );
}

// ------------------------------------------------------------------ día a día: un calendario donde cada pago es un punto

interface Speck extends SimulationNodeDatum {
  r: number;
  color: number;
  x: number;
  y: number;
}

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Empaqueta los pagos de un día dentro de su casilla: el mayor al centro, el resto alrededor. */
function pack(items: DayDetail['items'], cell: number, rOf: (v: number) => number): Speck[] {
  const shown = items.slice(0, 14);
  const specks: Speck[] = shown.map((it, i) => {
    const angle = i * 2.4;
    const dist = i === 0 ? 0 : 4 + i * 1.6;
    return { r: rOf(it.value), color: it.color, x: cell / 2 + Math.cos(angle) * dist, y: cell / 2 + Math.sin(angle) * dist };
  });
  if (specks.length > 1) {
    const sim = forceSimulation(specks)
      .stop()
      .force('x', forceX<Speck>(cell / 2).strength(0.16))
      .force('y', forceY<Speck>(cell / 2 + 3).strength(0.16))
      .force('hit', forceCollide<Speck>((d) => d.r + 0.9).iterations(3));
    for (let i = 0; i < 90; i++) {
      sim.tick();
      for (const s of specks) {
        s.x = clamp(s.x, s.r + 1, cell - s.r - 1);
        s.y = clamp(s.y, s.r + 9, cell - s.r - 1);
      }
    }
  } else if (specks.length === 1) {
    specks[0].y = cell / 2 + 3;
  }
  return specks;
}

export function DotCalendar({
  month, days, todayISO, onShowDay,
}: {
  month: string;
  days: DayDetail[];
  todayISO: string;
  onShowDay: (date: string) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [selected, setSelected] = useState<number | null>(null);
  const gap = 4;
  const cell = width > 0 ? Math.floor((width - gap * 6) / 7) : 0;
  const offset = weekdayMondayFirst(`${month}-01`);
  const isThisMonth = monthOf(todayISO) === month;
  const today = isThisMonth ? dayOfMonth(todayISO) : -1;
  const iso = (d: number) => `${month}-${String(d).padStart(2, '0')}`;

  const packed = useMemo(() => {
    if (cell <= 0) return [];
    const max = Math.max(1, ...days.flatMap((d) => d.items.map((i) => i.value)));
    const rMax = Math.min(cell * 0.36, 17);
    const rOf = (v: number) => 1.5 + (rMax - 1.5) * Math.sqrt(v / max);
    return days.map((d) => pack(d.items, cell, rOf));
  }, [days, cell]);

  const shown = selected ?? (isThisMonth ? today : null);
  const info = shown !== null && shown >= 1 ? days[shown - 1] : null;

  return (
    <div className="flex flex-col gap-3">
      <div ref={ref} className="grid grid-cols-7" style={{ gap }}>
        {WEEKDAYS.map((w) => <span key={w} className="flow-caption pb-1 text-center text-ink-2" aria-hidden="true">{w}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`pad${i}`} />)}
        {cell > 0 && days.map((d, i) => {
          const future = isThisMonth && d.day > today;
          const on = shown === d.day;
          return (
            <button
              key={d.day} type="button" onClick={() => setSelected(d.day)}
              aria-label={`${dayLabel(iso(d.day))}: ${d.spent > 0 ? `${money(d.spent)} en ${d.items.length} ${d.items.length === 1 ? 'pago' : 'pagos'}` : 'sin gasto'}`}
              aria-pressed={on}
              className={`relative rounded-[10px] transition-colors ${on ? 'bg-well' : 'hover:bg-well'}`}
              style={{ height: cell, opacity: future ? 0.35 : 1 }}
            >
              <svg width={cell} height={cell} className="block" aria-hidden="true">
                {(packed[i] ?? []).map((s, k) => (
                  <circle key={k} className="flow-dot" style={{ animationDelay: `${150 + i * 14}ms` }} cx={s.x} cy={s.y} r={s.r} fill={seriesVar(s.color)} />
                ))}
              </svg>
              <span
                className={`flow-caption absolute top-1 left-1.5 ${d.day === today ? 'font-semibold text-ink underline underline-offset-2' : 'text-ink-2'}`}
                style={{ textShadow: '0 0 3px var(--page), 0 0 6px var(--page)' }}
              >
                {d.day}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <Readout>
          {info ? (
            <>
              <span className="font-semibold text-ink">{dayLabel(iso(info.day))}</span> ·{' '}
              {info.spent > 0 ? `${money(info.spent)} en ${info.items.length} ${info.items.length === 1 ? 'pago' : 'pagos'}` : 'sin gasto'}
            </>
          ) : (
            'Toca un día para ver qué pagaste.'
          )}
        </Readout>
        {info && info.items.length > 0 && (
          <button type="button" onClick={() => onShowDay(iso(info.day))} className="shrink-0 text-[13px] font-semibold underline underline-offset-2">
            Ver los pagos
          </button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ entra y sale: un mes, dos marcas y el hilo que las une

/**
 * Por cada mes, un anillo (lo que entró) y un punto (lo que salió) unidos por un hilo: la longitud
 * del hilo es lo que te quedó. Si el punto está por encima del anillo, ese mes gastaste de más.
 */
export function MonthDumbbells({
  series, selected, onSelect,
}: {
  series: MonthPoint[];
  selected: string;
  onSelect: (month: string) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const height = 210;
  const m = { top: 30, bottom: 28, side: 4 };
  const values = series.filter((p) => p.count > 0).flatMap((p) => [p.income, p.expense]);
  const hi = Math.max(100, ...values);
  const lo = values.length ? Math.min(...values) : 0;
  const room = Math.max(hi - lo, hi * 0.25);
  const top = hi + room * 0.06;
  const floor = Math.max(0, lo - room * 0.14);
  const band = (width - m.side * 2) / Math.max(1, series.length);
  const cx = (i: number) => m.side + band * (i + 0.5);
  const y = (v: number) => height - m.bottom - 14 - ((clamp(v, floor, top) - floor) / (top - floor)) * (height - m.top - m.bottom - 14);
  const sel = series.find((p) => p.month === selected) ?? series[series.length - 1];

  return (
    <div className="flex flex-col gap-2">
      <div ref={ref} style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} className="block select-none" role="group" aria-label="Lo que entró y lo que salió cada mes">
            <line x1={m.side} x2={width - m.side} y1={height - m.bottom} y2={height - m.bottom} stroke="var(--line)" strokeWidth="1" />
            {series.map((p, i) => {
              const empty = p.count === 0;
              const on = p.month === sel?.month;
              const over = p.net < 0;
              const yi = y(p.income);
              const ye = y(p.expense);
              const upper = Math.min(yi, ye);
              // el hilo va de borde a borde de las marcas; si casi coinciden, el punto queda dentro del anillo
              const apart = Math.abs(yi - ye) > 11;
              const dir = ye > yi ? 1 : -1;
              return (
                <g
                  key={p.month} role="button" tabIndex={0} className="flow-knot cursor-pointer" opacity={on ? 1 : 0.5}
                  aria-label={`${monthLabel(p.month)}: entra ${money(p.income)}, sale ${money(p.expense)}, queda ${moneySigned(p.net)}`}
                  aria-pressed={on}
                  onClick={() => onSelect(p.month)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(p.month); } }}
                >
                  <rect x={cx(i) - band / 2} y={0} width={band} height={height} fill="transparent" />
                  {!empty && (
                    <>
                      {apart && (
                        <line
                          x1={cx(i)} x2={cx(i)} y1={yi + dir * 6} y2={ye - dir * 5} className="draw" pathLength={1}
                          stroke={over ? 'var(--crit)' : 'var(--ink)'} strokeWidth="1.25" style={{ animationDelay: `${i * 60}ms` }}
                        />
                      )}
                      <circle cx={cx(i)} cy={ye} r={apart ? 5 : 2.8} fill={over ? 'var(--crit)' : 'var(--ink)'} />
                      <circle cx={cx(i)} cy={apart ? yi : ye} r="5.5" fill="none" stroke="var(--ink)" strokeWidth="1.5" />
                      <text x={cx(i)} y={upper - 13} textAnchor="middle" fontSize="11.5" fontWeight={on ? 600 : 400} className="tnum" fill={over ? 'var(--crit-ink)' : on ? 'var(--ink)' : 'var(--ink-2)'}>
                        {moneySigned(Math.round(p.net / 100) * 100).replace(',00', '')}
                      </text>
                    </>
                  )}
                  <text x={cx(i)} y={height - 8} textAnchor="middle" className="flow-caption" fill={on ? 'var(--ink)' : 'var(--ink-2)'} fontWeight={on ? 600 : 400}>
                    {monthShort(p.month)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Readout>
          {sel && sel.count > 0 ? (
            <>
              <span className="font-semibold text-ink">{monthLabel(sel.month)}</span> · entra {money0(sel.income)} · sale {money0(sel.expense)}
            </>
          ) : (
            'Sin movimientos ese mes.'
          )}
        </Readout>
        <p className="flex items-center gap-3 text-[12px] text-ink-2" aria-hidden="true">
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full border-[1.5px] border-ink" /> entra</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-ink" /> sale</span>
        </p>
      </div>
    </div>
  );
}
