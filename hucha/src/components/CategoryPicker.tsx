import { Check } from 'lucide-react';
import type { Kind } from '../../shared/types.ts';
import { useData } from '../lib/data.tsx';
import { iconFor, onSeriesVar, seriesVar } from '../lib/icons.ts';
import { groupOf } from '../lib/stats.ts';

/** Selector en dos pasos: primero el grupo, luego (si quieres afinar) la subcategoría. */
export function CategoryPicker({
  value, onChange, kinds,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  kinds: Kind[];
}) {
  const { idx } = useData();
  const groups = idx.groups.filter((g) => kinds.includes(g.kind));
  const activeGroup = groupOf(idx, value);
  const children = activeGroup ? (idx.childrenOf.get(activeGroup.id) ?? []) : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Grupo">
        {groups.map((g) => {
          const Icon = iconFor(g.icon);
          const on = activeGroup?.id === g.id;
          return (
            <button
              key={g.id} type="button" role="radio" aria-checked={on}
              onClick={() => onChange(on && value === g.id ? null : g.id)}
              className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-ctl border px-1.5 py-2 text-center text-[12px] leading-tight font-medium transition-colors ${
                on ? 'border-ink bg-well' : 'border-line hover:bg-well'
              }`}
            >
              <span
                className="grid size-7 place-items-center rounded-full" aria-hidden="true"
                style={{ background: seriesVar(g.color), color: onSeriesVar(g.color) }}
              >
                <Icon size={15} />
              </span>
              {g.name}
            </button>
          );
        })}
      </div>
      {children.length > 0 && (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Subcategoría de ${activeGroup?.name}`}>
          {children.map((c) => {
            const on = value === c.id;
            return (
              <button
                key={c.id} type="button" role="radio" aria-checked={on}
                onClick={() => onChange(on ? activeGroup!.id : c.id)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors ${
                  on ? 'border-inverse bg-inverse text-on-inverse' : 'border-line hover:bg-well'
                }`}
              >
                {on && <Check size={14} aria-hidden="true" />}
                {c.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Desplegable simple con todas las categorías, agrupadas. */
export function CategorySelect({
  value, onChange, id, allowNone = false, className = '',
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  id?: string;
  allowNone?: boolean;
  className?: string;
}) {
  const { idx } = useData();
  return (
    <select
      id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}
      className={`h-11 min-w-0 rounded-ctl border border-line bg-surface px-2 text-ink focus:border-ink focus:outline-none ${className}`}
    >
      {(allowNone || !value) && <option value="">Sin clasificar</option>}
      {idx.groups.map((g) => (
        <optgroup key={g.id} label={g.name}>
          <option value={g.id}>{g.name} (general)</option>
          {(idx.childrenOf.get(g.id) ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
