import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { dayOfMonth, daysInMonth, monthOf, weekdayMondayFirst } from '../lib/dates.ts';
import { dayLabel, money, money0, pct } from '../lib/format.ts';
import { onSeriesVar, seriesVar } from '../lib/icons.ts';
import { useWidth } from '../lib/hooks.ts';

export interface Part {
  id: string;
  name: string;
  color: number;
  amount: number;
  share: number;
}

/** Un total repartido en bloques. Cada bloque lleva su porcentaje cuando cabe. */
export function SegmentedBar({ parts, active, onSelect }: { parts: Part[]; active?: string | null; onSelect?: (id: string) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const visible = parts.filter((p) => p.amount > 0);
  const total = visible.reduce((a, p) => a + p.amount, 0);
  const gaps = Math.max(0, visible.length - 1) * 2;
  return (
    <div
      ref={ref} role="img" className="flex h-7 w-full gap-0.5"
      aria-label={`Reparto del gasto: ${visible.map((p) => `${p.name} ${pct(p.share)}`).join(', ')}`}
    >
      {visible.map((p) => {
        const w = total > 0 ? ((width - gaps) * p.amount) / total : 0;
        const dim = active && active !== p.id;
        return (
          <button
            key={p.id} type="button" title={`${p.name}: ${money(p.amount)} (${pct(p.share)})`}
            onClick={() => onSelect?.(p.id)} tabIndex={-1} aria-hidden="true"
            className="flex h-full min-w-[3px] items-center rounded-[4px] pl-2 text-left text-[12px] font-semibold transition-opacity"
            style={{ flex: `${p.amount} 1 0`, background: seriesVar(p.color), color: onSeriesVar(p.color), opacity: dim ? 0.35 : 1 }}
          >
            {w >= 46 ? pct(p.share) : ''}
          </button>
        );
      })}
    </div>
  );
}

/** Presupuesto: cuánto llevas frente al límite. El estado se dice con icono y texto, no solo con color. */
export function Meter({ value, limit, compact = false }: { value: number; limit: number; compact?: boolean }) {
  const ratio = limit > 0 ? value / limit : 0;
  const state = ratio > 1 ? 'over' : ratio >= 0.85 ? 'near' : 'ok';
  const fill = { ok: 'var(--ink-2)', near: 'var(--warn)', over: 'var(--crit)' }[state];
  const track = { ok: 'var(--well)', near: 'var(--warn-wash)', over: 'var(--crit-wash)' }[state];
  const Icon = { ok: CircleCheck, near: TriangleAlert, over: CircleAlert }[state];
  const ink = { ok: 'text-ink-2', near: 'text-warn-ink', over: 'text-crit-ink' }[state];
  const text =
    state === 'over'
      ? `Te has pasado ${money0(value - limit)}`
      : state === 'near'
        ? `Casi al límite: quedan ${money0(limit - value)}`
        : `Quedan ${money0(limit - value)}`;
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="meter" aria-valuemin={0} aria-valuemax={limit / 100} aria-valuenow={Math.round(value) / 100}
        aria-valuetext={`${money0(value)} de ${money0(limit)}. ${text}`}
        className="h-2 w-full overflow-hidden rounded-full" style={{ background: track }}
      >
        <div className="grow-x h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%`, background: fill }} />
      </div>
      <p className={`flex items-center gap-1.5 text-[12.5px] ${ink}`}>
        <Icon size={13} aria-hidden="true" />
        <span>{text}</span>
        {!compact && <span className="ml-auto text-ink-2">de {money0(limit)}</span>}
      </p>
    </div>
  );
}

export interface RankedItem {
  key: string;
  label: string;
  sub?: string;
  value: number;
  color?: number;
}

/** Lista ordenada: nombre, barra fina y cifra. Un solo color: lo que se compara es la longitud. */
export function RankedBars({ items, onSelect }: { items: RankedItem[]; onSelect?: (item: RankedItem) => void }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ol className="flex flex-col gap-3.5">
      {items.map((it) => (
        <li key={it.key}>
          <button
            type="button" onClick={() => onSelect?.(it)} disabled={!onSelect}
            className="group flex w-full flex-col gap-1.5 text-left"
          >
            <span className="flex items-baseline gap-2">
              {it.color !== undefined && (
                <span className="size-2 shrink-0 translate-y-[-1px] rounded-full" style={{ background: seriesVar(it.color) }} aria-hidden="true" />
              )}
              <span className="min-w-0 truncate text-[14px] font-medium group-enabled:group-hover:underline">{it.label}</span>
              {it.sub && <span className="shrink-0 text-[12.5px] text-ink-2">{it.sub}</span>}
              <span className="tnum ml-auto shrink-0 text-[14px] font-semibold">{money(it.value)}</span>
            </span>
            <span className="block h-2 w-full rounded-full bg-well">
              <span className="grow-x block h-full rounded-full bg-ink" style={{ width: `${Math.max(1.5, (it.value / max) * 100)}%` }} />
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Calendario del mes: cuanta más tinta, más gasto ese día. */
export function CalendarHeat({
  month, daily, todayISO, onSelectDay,
}: {
  month: string;
  daily: number[];
  todayISO: string;
  onSelectDay?: (date: string) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const days = daysInMonth(month);
  const offset = weekdayMondayFirst(`${month}-01`);
  // el tope de la escala es un día «caro pero normal» (percentil 85): el día del alquiler no aplasta al resto
  const spent = daily.filter((v) => v > 0).sort((a, b) => a - b);
  const max = spent.length ? spent[Math.min(spent.length - 1, Math.floor(spent.length * 0.85))] : 0;
  const step = (v: number) => (v <= 0 || max <= 0 ? 0 : Math.min(5, 1 + Math.floor(Math.min(1, v / max) * 4.999)));
  const iso = (d: number) => `${month}-${String(d).padStart(2, '0')}`;
  const isThisMonth = monthOf(todayISO) === month;
  const today = isThisMonth ? dayOfMonth(todayISO) : -1;
  const shown = hover ?? (isThisMonth ? today : null);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((w) => (
          <span key={w} className="label text-center" aria-hidden="true">{w}</span>
        ))}
        {Array.from({ length: offset }, (_, i) => <span key={`pad${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1;
          const v = daily[i] ?? 0;
          const s = step(v);
          const future = isThisMonth && d > today;
          return (
            <button
              key={d} type="button"
              aria-label={`${dayLabel(iso(d))}: ${v > 0 ? money(v) : 'sin gasto'}`}
              onPointerEnter={() => setHover(d)} onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(d)} onBlur={() => setHover(null)}
              onClick={() => onSelectDay?.(iso(d))}
              className="tnum grid aspect-square max-h-12 place-items-center rounded-[8px] text-[12px] font-medium transition-transform hover:scale-105"
              style={{
                background: `var(--heat-${s})`, color: `var(--on-heat-${s})`,
                opacity: future ? 0.4 : 1,
                boxShadow: d === today ? '0 0 0 2px var(--surface), 0 0 0 4px var(--ink)' : undefined,
              }}
            >
              {d}
            </button>
          );
        })}
      </div>
      <div className="flex min-h-[20px] items-center justify-between gap-3 text-[12.5px] text-ink-2">
        <p aria-live="polite">
          {shown !== null && shown >= 1 ? (
            <>
              {dayLabel(iso(shown))} · <span className="tnum font-semibold text-ink">{(daily[shown - 1] ?? 0) > 0 ? money(daily[shown - 1]) : 'sin gasto'}</span>
            </>
          ) : (
            'Toca un día para ver su gasto'
          )}
        </p>
        <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
          menos
          {[0, 1, 2, 3, 4, 5].map((s) => (
            <span key={s} className="size-2.5 rounded-[3px]" style={{ background: `var(--heat-${s})` }} />
          ))}
          más
        </span>
      </div>
    </div>
  );
}
