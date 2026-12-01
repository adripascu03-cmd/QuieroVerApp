import { Search, Smartphone, X } from 'lucide-react';
import { useMemo } from 'react';
import { normalize } from '../../shared/text.ts';
import type { Tx } from '../../shared/types.ts';
import { AddButton, Button, EmptyState, MonthSwitcher, Swatch } from '../components/ui.tsx';
import { useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { monthOf } from '../lib/dates.ts';
import { dayLabel, dayShort, money, money0, moneySigned, monthName } from '../lib/format.ts';
import { seriesVar } from '../lib/icons.ts';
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
        <div className="flex items-center gap-3">
          <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.02em]">Movimientos</h1>
          <AddButton onClick={() => openTx()} className="lg:hidden" />
        </div>
        <div className="-mx-2">
          <MonthSwitcher month={month} onChange={(m) => { setMonth(m); setFilter({ ...filter, day: undefined }); }} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <label className="relative block">
          <span className="sr-only">Buscar movimientos</span>
          <Search size={17} strokeWidth={1.7} className="pointer-events-none absolute top-1/2 left-0.5 -translate-y-1/2 text-ink-3" aria-hidden="true" />
          <input
            id="tx-search" type="search" value={query} placeholder="Buscar en todos los meses"
            onChange={(e) => setFilter({ ...filter, query: e.target.value })}
            className="h-11 w-full border-b border-line bg-transparent pr-2 pl-8 placeholder:text-ink-3 focus:border-ink focus:outline-none"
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
        <div className="flex flex-col gap-6">
          {days.map(([date, items]) => {
            const spent = items.reduce((a, t) => a + (kindOf(idx, t) === 'expense' ? -t.amount : 0), 0);
            return (
              <section key={date} aria-label={dayLabel(date)}>
                {/* el día y su total, unidos por un hilo */}
                <header className="flex items-center gap-3 pb-0.5">
                  <h2 className="label shrink-0">{dayLabel(date)}{searching ? ` ${date.slice(0, 4)}` : ''}</h2>
                  <span className="h-px flex-1 bg-line" aria-hidden="true" />
                  {spent > 0 && <span className="label tnum shrink-0">{money(spent)}</span>}
                </header>
                <ul className="divide-y divide-line">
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
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-medium whitespace-nowrap transition-colors ${
        on ? 'border-inverse bg-inverse text-on-inverse' : 'border-line text-ink hover:border-ink-3'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Un movimiento en una línea. La marca de la izquierda es el mismo punto que en los dibujos:
 * relleno y del color de su grupo si es un gasto (más grande cuanto mayor), anillo hueco si es
 * dinero que entra, y de trazo discontinuo si aún no tiene categoría.
 */
export function TxRow({
  t, idx, onOpen, showDate = false, bar, active = false, id,
}: {
  t: Tx;
  idx: CatIndex;
  onOpen: () => void;
  /** en listas que no van por días: la fecha delante de la categoría */
  showDate?: boolean;
  /** 0-1: un hilo bajo la fila tan largo como pese el importe frente al mayor de la lista */
  bar?: number;
  /** señalado desde el dibujo */
  active?: boolean;
  id?: string;
}) {
  const cat = t.categoryId ? idx.byId.get(t.categoryId) : undefined;
  const group = groupOf(idx, t.categoryId);
  const kind = kindOf(idx, t);
  const size = Math.round(7 + 11 * Math.min(1, Math.sqrt(Math.abs(t.amount) / 30000)));
  const mark = !cat
    ? { border: '1.5px dashed var(--ink-3)' }
    : kind === 'expense'
      ? { background: seriesVar(group?.color ?? 0) }
      : { border: `1.5px solid var(${kind === 'income' ? '--ink' : '--ink-3'})` };
  return (
    <li id={id} className={`relative ${active ? '-mx-2 rounded-[12px] bg-well px-2 ring-[1.5px] ring-ink' : ''}`}>
      {bar !== undefined && !active && (
        <span
          aria-hidden="true" className="grow-x absolute -bottom-px left-9 h-[1.5px] rounded-full"
          style={{ width: `calc((100% - 36px) * ${Math.max(0.02, Math.min(1, bar))})`, background: cat && kind === 'expense' ? seriesVar(group?.color ?? 0) : 'var(--ink)' }}
        />
      )}
      <button type="button" onClick={onOpen} className="group flex w-full items-center gap-3 py-3 text-left">
        <span className="grid w-6 shrink-0 place-items-center" aria-hidden="true">
          <span className="rounded-full transition-transform group-hover:scale-125" style={{ width: size, height: size, ...mark }} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium group-hover:underline group-hover:underline-offset-2">{t.merchant}</span>
          <span className="flex items-center gap-1.5 truncate text-[12.5px] text-ink-2">
            {showDate && <span className="shrink-0">{dayShort(t.date)} ·</span>}
            {cat ? cat.name : <span className="font-medium text-warn-ink">Sin clasificar</span>}
            {t.time && !showDate && <span aria-hidden="true">· {t.time}</span>}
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
