import { CircleHelp, Search, Smartphone, X } from 'lucide-react';
import { useMemo } from 'react';
import { normalize } from '../../shared/text.ts';
import type { Tx } from '../../shared/types.ts';
import { Button, CatChip, EmptyState, MonthSwitcher, Swatch } from '../components/ui.tsx';
import { useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { monthOf } from '../lib/dates.ts';
import { dayLabel, money, money0, moneySigned, monthName } from '../lib/format.ts';
import { NONE_ID, groupOf, kindOf, type CatIndex } from '../lib/stats.ts';

export function Movimientos() {
  const { txs, idx } = useData();
  const { month, setMonth, filter, setFilter, openTx } = useApp();
  const query = filter.query ?? '';
  const searching = query.trim().length > 0;

  const inMonth = useMemo(() => txs.filter((t) => monthOf(t.date) === month), [txs, month]);

  const list = useMemo(() => {
    const q = normalize(query);
    // al buscar se mira en todo el historial, no solo en el mes
    let base = searching ? txs : inMonth;
    if (searching) {
      base = base.filter((t) => {
        const cat = t.categoryId ? idx.byId.get(t.categoryId)?.name ?? '' : '';
        return normalize(`${t.merchant} ${t.raw ?? ''} ${t.note ?? ''} ${cat}`).includes(q);
      });
    }
    if (filter.uncategorized) base = base.filter((t) => !t.categoryId || !idx.byId.has(t.categoryId));
    if (filter.groupId) {
      base = base.filter((t) =>
        filter.groupId === NONE_ID
          ? (!t.categoryId || !idx.byId.has(t.categoryId)) && t.amount < 0
          : groupOf(idx, t.categoryId)?.id === filter.groupId,
      );
    }
    if (filter.day) base = base.filter((t) => t.date === filter.day);
    if (filter.kind) base = base.filter((t) => kindOf(idx, t) === filter.kind);
    if (filter.categoryId) base = base.filter((t) => t.categoryId === filter.categoryId);
    return base.slice(0, 400);
  }, [txs, inMonth, idx, query, searching, filter]);

  const days = useMemo(() => {
    const map = new Map<string, Tx[]>();
    for (const t of list) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return [...map.entries()];
  }, [list]);

  const groupsInMonth = useMemo(() => {
    const seen = new Map<string, number>();
    for (const t of inMonth) {
      const g = groupOf(idx, t.categoryId);
      if (g) seen.set(g.id, (seen.get(g.id) ?? 0) + 1);
    }
    return idx.groups.filter((g) => seen.has(g.id));
  }, [inMonth, idx]);
  const uncategorizedCount = inMonth.filter((t) => !t.categoryId || !idx.byId.has(t.categoryId)).length;
  const hasFilter = Boolean(filter.groupId || filter.day || filter.uncategorized || filter.kind || filter.categoryId);
  // cómo se reparte el mes: es la cuenta exacta que usa el balance de Inicio
  const tally = useMemo(() => {
    const t = { expense: 0, income: 0, neutral: 0 };
    for (const x of inMonth) {
      const k = kindOf(idx, x);
      if (k === 'expense') t.expense += -x.amount;
      else if (k === 'income') t.income += x.amount;
      else t.neutral += 1;
    }
    return t;
  }, [inMonth, idx]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.02em]">Movimientos</h1>
        <div className="-mx-2">
          <MonthSwitcher month={month} onChange={(m) => { setMonth(m); setFilter({ ...filter, day: undefined }); }} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <label className="relative block">
          <span className="sr-only">Buscar movimientos</span>
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input
            id="tx-search" type="search" value={query} placeholder="Buscar en todos los meses"
            onChange={(e) => setFilter({ ...filter, query: e.target.value })}
            className="h-11 w-full rounded-ctl border border-transparent bg-surface pr-3 pl-10 placeholder:text-ink-3 focus:border-ink focus:outline-none"
          />
        </label>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:flex-wrap lg:px-0">
          <Chip on={!hasFilter} onClick={() => setFilter({ query })}>Todos</Chip>
          <Chip on={filter.kind === 'expense'} onClick={() => setFilter({ query, kind: filter.kind === 'expense' ? undefined : 'expense' })}>
            Gastos · {money0(tally.expense)}
          </Chip>
          <Chip on={filter.kind === 'income'} onClick={() => setFilter({ query, kind: filter.kind === 'income' ? undefined : 'income' })}>
            Ingresos · {money0(tally.income)}
          </Chip>
          {(tally.neutral > 0 || filter.kind === 'neutral') && (
            <Chip on={filter.kind === 'neutral'} onClick={() => setFilter({ query, kind: filter.kind === 'neutral' ? undefined : 'neutral' })}>
              No cuentan · {tally.neutral}
            </Chip>
          )}
          {filter.categoryId && (
            <Chip on onClick={() => setFilter({ ...filter, categoryId: undefined })}>
              {idx.byId.get(filter.categoryId)?.name ?? 'Categoría'} <X size={14} aria-label="Quitar filtro" />
            </Chip>
          )}
          {filter.day && (
            <Chip on onClick={() => setFilter({ ...filter, day: undefined })}>
              {dayLabel(filter.day)} <X size={14} aria-label="Quitar filtro" />
            </Chip>
          )}
          {(uncategorizedCount > 0 || filter.uncategorized) && (
            <Chip on={Boolean(filter.uncategorized)} onClick={() => setFilter({ query, uncategorized: !filter.uncategorized })}>
              Sin clasificar · {uncategorizedCount}
            </Chip>
          )}
          {groupsInMonth.map((g) => (
            <Chip key={g.id} on={filter.groupId === g.id} onClick={() => setFilter({ query, groupId: filter.groupId === g.id ? undefined : g.id })}>
              <Swatch color={g.color} /> {g.name}
            </Chip>
          ))}
        </div>
      </div>

      {days.length === 0 ? (
        <EmptyState
          title={searching || hasFilter ? 'Nada con ese filtro' : `Sin movimientos en ${monthName(month)}`}
          action={searching || hasFilter
            ? <Button onClick={() => setFilter({})}>Quitar filtros</Button>
            : <Button variant="primary" onClick={() => openTx()}>Añadir movimiento</Button>}
        >
          {searching || hasFilter ? 'Prueba con otra palabra o quita el filtro.' : 'Añade uno a mano o importa el extracto de tu banco desde Ajustes.'}
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          {days.map(([date, items]) => {
            const spent = items.reduce((a, t) => a + (kindOf(idx, t) === 'expense' ? -t.amount : 0), 0);
            return (
              <section key={date} aria-label={dayLabel(date)}>
                <header className="flex items-baseline justify-between px-1 pb-1.5">
                  <h2 className="label">{dayLabel(date)}{searching ? ` ${date.slice(0, 4)}` : ''}</h2>
                  {spent > 0 && <span className="label tnum">{money(spent)}</span>}
                </header>
                <ul className="card divide-y divide-line overflow-hidden">
                  {items.map((t) => <TxRow key={t.id} t={t} idx={idx} onOpen={() => openTx(t)} />)}
                </ul>
              </section>
            );
          })}
          {list.length >= 400 && <p className="text-center text-[13px] text-ink-2">Se muestran los 400 primeros. Afina la búsqueda para ver el resto.</p>}
        </div>
      )}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" onClick={onClick} aria-pressed={on}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium whitespace-nowrap transition-colors ${
        on ? 'bg-inverse text-on-inverse' : 'bg-surface text-ink hover:bg-line'
      }`}
    >
      {children}
    </button>
  );
}

export function TxRow({ t, idx, onOpen }: { t: Tx; idx: CatIndex; onOpen: () => void }) {
  const cat = t.categoryId ? idx.byId.get(t.categoryId) : undefined;
  const group = groupOf(idx, t.categoryId);
  const kind = kindOf(idx, t);
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-well">
        {cat ? (
          <CatChip icon={cat.icon} color={group?.color ?? 0} />
        ) : (
          <span className="inline-grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-line-strong text-ink-3" aria-hidden="true">
            <CircleHelp size={18} />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium">{t.merchant}</span>
          <span className="flex items-center gap-1.5 truncate text-[12.5px] text-ink-2">
            {cat ? cat.name : <span className="font-medium text-warn-ink">Sin clasificar</span>}
            {t.time && <span aria-hidden="true">· {t.time}</span>}
            {t.source === 'applepay' && (
              <span className="inline-flex items-center gap-0.5" title="Apuntado desde Apple Pay">
                · <Smartphone size={11} aria-hidden="true" /> Apple Pay
              </span>
            )}
            {t.note && <span className="truncate">· {t.note}</span>}
          </span>
        </span>
        <span className={`tnum shrink-0 text-[15px] font-semibold ${t.amount > 0 && kind !== 'neutral' ? 'text-good-ink' : kind === 'neutral' ? 'text-ink-2' : ''}`}>
          {/* un gasto se lee sin signo; todo lo demás lo lleva, para que se vea si entra o sale */}
          {kind === 'expense' && t.amount < 0 ? money(-t.amount) : moneySigned(t.amount)}
        </span>
      </button>
    </li>
  );
}
