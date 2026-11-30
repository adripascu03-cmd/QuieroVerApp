import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import { money0 } from '../lib/format.ts';

/** Presupuesto: cuánto llevas frente al límite. El estado se dice con icono y texto, no solo con color. */
export function Meter({ value, limit, compact = false }: { value: number; limit: number; compact?: boolean }) {
  const ratio = limit > 0 ? value / limit : 0;
  const state = ratio > 1 ? 'over' : ratio >= 0.85 ? 'near' : 'ok';
  const fill = { ok: 'var(--ink)', near: 'var(--warn)', over: 'var(--crit)' }[state];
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
        className="h-1 w-full overflow-hidden rounded-full bg-line"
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
