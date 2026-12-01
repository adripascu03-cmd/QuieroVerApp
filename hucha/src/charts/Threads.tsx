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
import type { MonthBalance } from '../lib/balance.ts';
import type { DayDetail, MonthPoint } from '../lib/stats.ts';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function Readout({ children }: { children: React.ReactNode }) {
  return <p aria-live="polite" className="tnum min-h-[20px] text-[12.5px] text-ink-2">{children}</p>;
}

// ------------------------------------------------------------------ saldo: lo que hay en la cuenta, día a día

/**
 * El saldo del mes como un hilo: empieza donde acabó el mes anterior, sube el día que cobras
 * (anillo) y baja con cada día de gasto (una cuenta, más grande cuanto más se gastó). La línea
 * de puntos marca el nivel con el que empezaste: por encima, vas ganando; por debajo, perdiendo.
 * Si aún no se conoce el saldo real, se dibuja lo que ha cambiado desde el día 1.
 */
export function BalanceThread({ balance: b, days, todayISO }: { balance: MonthBalance; days: DayDetail[]; todayISO: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 250;
  const n = days.length;
  const through = b.throughDay;
  const base = b.known ? 0 : b.start;
  // posición 0 = el arranque del mes; posición d = al acabar el día d
  const series = [b.start - base, ...b.daily.map((v) => v - base)];
  const show = (v: number) => (b.known ? money0(v) : moneySigned(Math.round(v / 100) * 100).replace(',00', ''));
  const live = monthOf(todayISO) === b.month;
  // el arranque y el final se rotulan a los lados del hilo, cada uno en su margen: así nunca lo pisan
  const startText = { caption: b.known ? 'Inicio' : 'Día 1', value: b.known ? money0(b.start) : '' };
  const endText = { caption: live ? 'Hoy' : 'Final', value: show(series[through] ?? series[0]) };
  const room = (t: { caption: string; value: string }) => 22 + Math.max(t.caption.length * 7.4, t.value.length * 7.7);
  // a mitad de mes el final cae en medio del dibujo y su rótulo ya tiene sitio a la derecha
  const m = { top: 46, right: live && through / n < 0.7 ? 16 : room(endText), bottom: 58, left: room(startText) };
  const lo = Math.min(...series);
  const hi = Math.max(...series);
  const span = Math.max(hi - lo, 1);
  const plotW = Math.max(10, width - m.left - m.right);
  const x = (day: number) => m.left + (day / n) * plotW;
  const y = (v: number) => m.top + (1 - (v - lo) / span) * (height - m.top - m.bottom);
  const path = d3line<number>().x((_, i) => x(i)).y((v) => y(v)).curve(curveMonotoneX);
  const maxSpent = Math.max(1, ...days.slice(0, through).map((d) => d.spent));

  const pick = (clientX: number, el: Element) => {
    const rect = el.getBoundingClientRect();
    setHover(clamp(Math.round(((clientX - rect.left - m.left) / plotW) * n), 1, n));
  };

  const startY = y(series[0]);
  const endX = x(through);
  const endY = y(series[through] ?? series[0]);
  const pay = b.payday;
  const payX = pay ? x(pay.day) : 0;
  const payY = pay ? y(series[pay.day]) : 0;
  const payCaption = pay ? `Día ${pay.day}${pay.merchant ? ` · ${pay.merchant.slice(0, 14)}` : ''}` : '';
  // la etiqueta del cobro va centrada sobre su anillo, sin salirse por los lados
  const payHalf = payCaption.length * 3.7 + 4;
  const payLabelX = clamp(payX, payHalf, Math.max(payHalf, width - payHalf));
  const h = hover !== null && hover <= through ? hover : null;

  return (
    <div className="flex flex-col gap-2">
      <div ref={ref} style={{ height }}>
        {width > 0 && through > 0 && (
          <svg
            width={width} height={height} role="img" tabIndex={0} className="block touch-pan-y outline-none select-none"
            aria-label={b.known
              ? `Saldo: empiezas con ${money(b.start)} y ${live ? 'hoy tienes' : 'acabas con'} ${money(b.end)}. Con las flechas se recorren los días.`
              : `Tu cuenta ha cambiado ${moneySigned(b.end - b.start)} en el mes. Con las flechas se recorren los días.`}
            onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
            onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
              e.preventDefault();
              setHover((d) => clamp((d ?? through) + (e.key === 'ArrowRight' ? 1 : -1), 1, through));
            }}
          >
            {[1, 8, 15, 22, n].map((d) => (
              <text key={d} x={x(d)} y={height - 6} textAnchor={d === n ? 'end' : 'middle'} className="flow-caption" fill="var(--ink-2)">{d}</text>
            ))}
            <line x1={m.left} x2={x(n)} y1={height - 22} y2={height - 22} stroke="var(--line)" strokeWidth="1" />

            {/* el nivel con el que empezaste */}
            <line x1={m.left} x2={x(n)} y1={startY} y2={startY} stroke="var(--ink-3)" strokeWidth="1" strokeDasharray="1 5" strokeLinecap="round" />

            <path d={path(series) ?? ''} pathLength={1} className="draw" fill="none" stroke="var(--ink)" strokeWidth="1.25" strokeLinecap="round" />

            {days.slice(0, through).map((d, i) =>
              d.spent > 0 && d.day !== pay?.day ? (
                <circle
                  key={d.day} className="flow-dot" style={{ animationDelay: `${300 + i * 22}ms` }}
                  cx={x(d.day)} cy={y(series[d.day])} r={1.8 + 6 * Math.sqrt(d.spent / maxSpent)}
                  fill={seriesVar(d.color)} stroke="var(--page)" strokeWidth="1.5"
                />
              ) : null,
            )}

            {/* arranque */}
            <circle cx={x(0)} cy={startY} r="3.5" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" />
            <text x={x(0) - 11} y={startText.value ? startY - 5 : startY + 4} textAnchor="end" className="flow-label">
              <tspan className="flow-caption" fill="var(--ink-2)">{startText.caption}</tspan>
              {startText.value && <tspan x={x(0) - 11} dy="15" fontSize="13" fontWeight="600" fill="var(--ink)" className="tnum">{startText.value}</tspan>}
            </text>

            {/* el día que cobras: lo que entra es un anillo */}
            {pay && (
              <>
                <circle cx={payX} cy={payY} r="6.5" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" className="flow-dot" style={{ animationDelay: '500ms' }} />
                <text x={payLabelX} y={payY - 30} textAnchor="middle" className="flow-label">
                  <tspan className="flow-caption" fill="var(--ink-2)">{payCaption}</tspan>
                  <tspan x={payLabelX} dy="15" fontSize="13" fontWeight="600" fill="var(--ink)" className="tnum">+{money0(pay.amount)}</tspan>
                </text>
              </>
            )}

            {/* dónde estás (o cómo acabó) */}
            <circle cx={endX} cy={endY} r="4.5" fill="var(--ink)" stroke="var(--page)" strokeWidth="2" />
            <text x={endX + 11} y={endY - 5} className="flow-label">
              <tspan className="flow-caption" fill="var(--ink-2)">{endText.caption}</tspan>
              <tspan x={endX + 11} dy="15" fontSize="13" fontWeight="600" fill="var(--ink)" className="tnum">{endText.value}</tspan>
            </text>

            {h !== null && (
              <g pointerEvents="none">
                <line x1={x(h)} x2={x(h)} y1={m.top - 30} y2={height - 22} stroke="var(--line-strong)" strokeWidth="1" />
                <circle cx={x(h)} cy={y(series[h])} r="4" fill="var(--page)" stroke="var(--ink)" strokeWidth="1.5" />
              </g>
            )}
          </svg>
        )}
        {width > 0 && through === 0 && (
          <p className="grid h-full place-items-center text-[14px] text-ink-2">Este mes aún no ha empezado.</p>
        )}
      </div>
      <Readout>
        {h !== null ? (
          <>
            <span className="font-semibold text-ink">Día {h}</span> · {b.change[h - 1] === 0 ? 'sin movimientos' : `${moneySigned(b.change[h - 1])} ese día`} ·{' '}
            {b.known ? `quedaban ${money0(b.daily[h - 1])}` : `${moneySigned(b.daily[h - 1] - b.start)} desde el día 1`}
          </>
        ) : (
          'El anillo es el día que cobras; cada punto, un día con gasto. Pasa el dedo para leerlos.'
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
