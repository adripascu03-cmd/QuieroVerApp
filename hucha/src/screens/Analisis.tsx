import { ArrowDownRight, ArrowUpRight, ChevronDown, Equal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CalendarHeat, Meter, RankedBars } from '../charts/Bars.tsx';
import { Bubbles, type BubbleItem } from '../charts/Bubbles.tsx';
import { ChartCard } from '../charts/ChartCard.tsx';
import { ColumnChart, type ColumnSeries } from '../charts/ColumnChart.tsx';
import { PaceChart } from '../charts/PaceChart.tsx';
import { AnalysisTabs, Button, CatChip, Counter, EmptyState, MonthSwitcher } from '../components/ui.tsx';
import { useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { addMonths, dayOfMonth, daysInMonth, monthOf, today } from '../lib/dates.ts';
import { loadDemo } from '../lib/demo.ts';
import { money, money0, moneySigned, monthLabel, monthName, monthShort, pct } from '../lib/format.ts';
import { seriesVar } from '../lib/icons.ts';
import { monthlySeries, spendingPace, summarizeMonth, topMerchants, type GroupSlice, type Pace, type MonthSummary } from '../lib/stats.ts';

export function Analisis() {
  const { txs, idx, ready } = useData();
  const { month, setMonth, showTxs, openTx, go } = useApp();
  const now = today();

  const summary = useMemo(() => summarizeMonth(txs, idx, month), [txs, idx, month]);
  const pace = useMemo(() => spendingPace(txs, idx, month, now), [txs, idx, month, now]);
  const series = useMemo(() => monthlySeries(txs, idx, month, 6), [txs, idx, month]);
  const merchants = useMemo(() => topMerchants(txs, idx, month, 6), [txs, idx, month]);
  const prev = addMonths(month, -1);

  if (ready && txs.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <Header month={month} setMonth={setMonth} />
        <EmptyState
          title="Aún no hay movimientos"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => openTx()}>Añadir el primero</Button>
              <Button onClick={() => go('ajustes')}>Importar de Trade Republic</Button>
              <Button variant="ghost" onClick={() => void loadDemo()}>Ver con datos de ejemplo</Button>
            </div>
          }
        >
          Apunta un gasto a mano, importa el extracto de tu banco o conecta Apple Pay para que se apunten solos.
        </EmptyState>
      </div>
    );
  }

  // series del gráfico por meses: los 5 grupos con color que más pesan en el periodo; el resto, en gris
  const stack = (() => {
    const totals = new Map<string, number>();
    for (const p of series) for (const [id, v] of p.byGroup) totals.set(id, (totals.get(id) ?? 0) + v);
    const top = [...totals.entries()]
      .filter(([id, v]) => v > 0 && (idx.byId.get(id)?.color ?? 0) !== 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id]) => idx.byId.get(id)!)
      .sort((a, b) => a.order - b.order);
    const cols: ColumnSeries[] = top.map((g) => ({ id: g.id, name: g.name, color: seriesVar(g.color) }));
    const topIds = new Set(top.map((g) => g.id));
    const values = series.map((p) => {
      const row = top.map((g) => p.byGroup.get(g.id) ?? 0);
      let rest = 0;
      for (const [id, v] of p.byGroup) if (!topIds.has(id)) rest += v;
      return [...row, Math.max(0, rest)];
    });
    cols.push({ id: '_rest', name: 'Resto', color: 'var(--s0)' });
    return { cols, values };
  })();

  return (
    <div className="flex flex-col gap-5">
      <Header month={month} setMonth={setMonth} />

      {/* al cambiar de mes, todo el panel vuelve a entrar: las cifras cuentan y los gráficos se dibujan */}
      <div key={month} className="screen-enter flex flex-col gap-5">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Ticket summary={summary} pace={pace} month={month} isCurrent={monthOf(now) === month} now={now} onAudit={() => showTxs({ kind: 'expense' })} />
        </div>
        <ChartCard
          className="lg:col-span-7"
          title="Ritmo de gasto"
          subtitle={paceSentence(pace, month)}
          table={{
            headers: ['Día', monthLabel(month), monthLabel(prev)],
            rows: Array.from({ length: daysInMonth(month) }, (_, i) => [
              i + 1,
              i < pace.current.length ? money(pace.current[i]) : '—',
              i < pace.previous.length ? money(pace.previous[i]) : '—',
            ]),
          }}
        >
          <PaceChart
            current={pace.current} previous={pace.previous} days={daysInMonth(month)} projected={pace.projected}
            currentLabel={monthLabel(month)} previousLabel={monthLabel(prev)}
          />
        </ChartCard>
      </div>

      {summary.uncategorized > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line-strong px-5 py-3.5">
          <p className="text-[14px]">
            <strong>{summary.uncategorized} {summary.uncategorized === 1 ? 'movimiento' : 'movimientos'} sin clasificar</strong> este mes.
            Ponles categoría una vez y la app la recordará.
          </p>
          <Button size="sm" onClick={() => showTxs({ uncategorized: true })}>Revisar</Button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <Breakdown summary={summary} className="lg:col-span-7" />
        <ChartCard
          className="lg:col-span-5"
          title="Día a día"
          subtitle="Cuanta más tinta, más gastaste ese día."
          table={{
            headers: ['Día', 'Gasto'],
            rows: summary.daily.map((v, i) => [i + 1, money(v)]),
          }}
        >
          <CalendarHeat
            month={month} daily={summary.daily} todayISO={now}
            onSelectDay={(day) => showTxs({ day })}
          />
        </ChartCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Gasto de los últimos 6 meses"
          subtitle="Por grupos. Toca un mes para verlo entero."
          table={{
            headers: ['Mes', ...stack.cols.map((c) => c.name), 'Total'],
            rows: series.map((p, i) => [monthLabel(p.month), ...stack.values[i].map((v) => money(v)), money(p.expense)]),
          }}
        >
          <ColumnChart
            mode="stacked"
            labels={series.map((p) => monthShort(p.month))}
            longLabels={series.map((p) => monthLabel(p.month))}
            series={stack.cols}
            values={stack.values}
            selected={series.length - 1}
            onSelect={(i) => setMonth(series[i].month)}
          />
        </ChartCard>
        <ChartCard
          title="Ingresos y gastos"
          subtitle="Lo que entra frente a lo que sale. La diferencia es tu ahorro."
          table={{
            headers: ['Mes', 'Ingresos', 'Gastos', 'Ahorro'],
            rows: series.map((p) => [monthLabel(p.month), money(p.income), money(p.expense), moneySigned(p.net)]),
          }}
        >
          <ColumnChart
            mode="grouped"
            labels={series.map((p) => monthShort(p.month))}
            longLabels={series.map((p) => monthLabel(p.month))}
            series={[
              { id: 'income', name: 'Ingresos', color: 'var(--s0)' },
              { id: 'expense', name: 'Gastos', color: 'var(--ink)' },
            ]}
            values={series.map((p) => [p.income, p.expense])}
            selected={series.length - 1}
            onSelect={(i) => setMonth(series[i].month)}
            footer={(i) => ({ label: 'Ahorro', value: moneySigned(series[i].net) })}
          />
        </ChartCard>
      </div>

      {merchants.length > 0 && (
        <ChartCard
          title="Dónde más gastas"
          subtitle={`Los comercios que más pesan en ${monthName(month)}.`}
          table={{
            headers: ['Comercio', 'Pagos', 'Total'],
            rows: merchants.map((m) => [m.name, m.count, money(m.amount)]),
          }}
        >
          <RankedBars
            items={merchants.map((m) => ({
              key: m.key, label: m.name, value: m.amount, color: m.color,
              sub: m.count > 1 ? `${m.count} pagos` : undefined,
            }))}
            onSelect={(it) => showTxs({ query: it.label })}
          />
        </ChartCard>
      )}
      </div>
    </div>
  );
}

function Header({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.02em]">Análisis</h1>
        <div className="-mx-2">
          <MonthSwitcher month={month} onChange={setMonth} />
        </div>
      </div>
      <AnalysisTabs current="analisis" />
    </div>
  );
}

function paceSentence(pace: Pace, month: string): string {
  const prev = monthName(addMonths(month, -1));
  if (pace.deltaVsPrevious === null) return 'Lo que llevas gastado, día a día.';
  const d = pace.deltaVsPrevious;
  if (Math.abs(d) < 500) return `Vas prácticamente igual que en ${prev} a estas alturas.`;
  return d > 0
    ? `Llevas ${money0(d)} más que en ${prev} a estas alturas.`
    : `Llevas ${money0(-d)} menos que en ${prev} a estas alturas.`;
}

/** El resumen del mes, impreso como un ticket de caja. */
function Ticket({
  summary, pace, month, isCurrent, now, onAudit,
}: {
  summary: MonthSummary;
  pace: Pace;
  month: string;
  isCurrent: boolean;
  now: string;
  onAudit: () => void;
}) {
  const d = pace.deltaVsPrevious;
  const prev = monthName(addMonths(month, -1));
  const rate = summary.income > 0 ? summary.net / summary.income : null;
  const Delta = d === null || Math.abs(d) < 500 ? Equal : d > 0 ? ArrowUpRight : ArrowDownRight;
  const deltaTone = d === null || Math.abs(d) < 500 ? 'bg-well text-ink-2' : d > 0 ? 'bg-crit-wash text-crit-ink' : 'bg-good-wash text-good-ink';

  return (
    <section className="ticket mb-2.5 flex h-[calc(100%-10px)] flex-col gap-5 px-5 pt-5 pb-5" aria-label={`Resumen de ${monthLabel(month)}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="label">Gastado en {monthName(month)}</span>
        <span className="label">
          {isCurrent ? `día ${dayOfMonth(now)} de ${daysInMonth(month)}` : 'mes cerrado'}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-[52px] leading-none font-semibold tracking-[-0.03em]" aria-label={money(summary.expense)}>
          <Counter value={summary.expense} format={money} />
        </p>
        {d !== null && (
          <p className={`inline-flex items-center gap-1.5 self-start rounded-full py-1 pr-3 pl-2 text-[13px] font-medium ${deltaTone}`}>
            <Delta size={15} aria-hidden="true" />
            {Math.abs(d) < 500
              ? `Igual que en ${prev} a estas alturas`
              : `${money0(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} que en ${prev} a estas alturas`}
          </p>
        )}
      </div>

      <dl className="mt-auto flex flex-col gap-2 border-t border-dashed border-line-strong pt-4 text-[14.5px]">
        <Line label="Ingresos" value={moneySigned(summary.income)} />
        <Line label="Gastos" value={moneySigned(-summary.expense)} />
        {summary.invested > 0 && <Line label="A inversión" value={money(summary.invested)} muted />}
        <div className="mt-1 border-t-[3px] border-double border-line-strong pt-3">
          <div className="flex items-baseline">
            <dt className="font-semibold">Ahorro del mes</dt>
            <span className="leader" aria-hidden="true" />
            <dd className="tnum text-[17px] font-semibold">{moneySigned(summary.net)}</dd>
          </div>
          {rate !== null && (
            <p className="mt-1 text-[13px] text-ink-2">
              {summary.net >= 0 ? `Te quedas con el ${pct(rate)} de lo que ingresas.` : 'Este mes gastas más de lo que ingresas.'}
            </p>
          )}
        </div>
      </dl>
      <button type="button" onClick={onAudit} className="-mt-2 self-start text-[13px] font-medium text-ink-2 underline underline-offset-2 hover:text-ink">
        Ver qué movimientos cuentan como gasto
      </button>
    </section>
  );
}

function Line({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex items-baseline ${muted ? 'text-ink-2' : ''}`}>
      <dt>{label}</dt>
      <span className="leader" aria-hidden="true" />
      <dd className="tnum font-medium">{value}</dd>
    </div>
  );
}

/** En qué se va el dinero: barra de reparto y lista de grupos, cada uno con su desglose. */
function Breakdown({ summary, className }: { summary: MonthSummary; className?: string }) {
  const { showTxs } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const groups = summary.groups.filter((g) => g.amount > 0);
  const bubbles: BubbleItem[] = groups.map((g) => {
    const children: BubbleItem[] = g.children
      .filter((c) => c.amount > 0)
      .map((c) => ({ id: c.id, name: c.name, icon: c.icon, color: g.color, amount: c.amount, share: c.amount / g.amount }));
    const general = g.amount - children.reduce((a, c) => a + c.amount, 0);
    // lo que está en el grupo sin subcategoría también ocupa su sitio
    if (children.length > 0 && general > 0) {
      children.push({ id: `${g.id}:general`, name: 'Sin subcategoría', icon: g.icon, color: g.color, amount: general, share: general / g.amount });
    }
    return { id: g.id, name: g.name, icon: g.icon, color: g.color, amount: g.amount, share: g.share, children };
  });

  return (
    <ChartCard
      className={className}
      title="En qué se va"
      subtitle={groups.length ? `${groups[0].name} es tu mayor gasto: ${pct(groups[0].share)} del total.` : 'Sin gastos este mes.'}
      table={{
        headers: ['Grupo', 'Movimientos', 'Gasto', 'Parte'],
        rows: groups.map((g) => [g.name, g.count, money(g.amount), pct(g.share)]),
      }}
    >
      {groups.length > 0 && <Bubbles items={bubbles} focus={open} onFocus={setOpen} />}
      <ul className="-mx-2 flex flex-col">
        {groups.map((g) => (
          <GroupRow key={g.id} g={g} open={open === g.id} onToggle={() => setOpen(open === g.id ? null : g.id)} onShow={() => showTxs({ groupId: g.id })} />
        ))}
      </ul>
    </ChartCard>
  );
}

function GroupRow({ g, open, onToggle, onShow }: { g: GroupSlice; open: boolean; onToggle: () => void; onShow: () => void }) {
  const general = g.amount - g.children.reduce((a, c) => a + c.amount, 0);
  return (
    <li className={`rounded-ctl ${open ? 'bg-well' : ''}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 rounded-ctl px-2 py-2.5 text-left hover:bg-well">
        <CatChip icon={g.icon} color={g.color} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium">{g.name}</span>
          <span className="text-[12.5px] text-ink-2">
            {g.count} {g.count === 1 ? 'movimiento' : 'movimientos'}
            {g.budget ? ` · presupuesto ${money0(g.budget)}` : ''}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end">
          <span className="tnum text-[15px] font-semibold">{money(g.amount)}</span>
          <span className="tnum text-[12.5px] text-ink-2">{pct(g.share)}</span>
        </span>
        <ChevronDown size={16} className={`shrink-0 text-ink-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="flex flex-col gap-3 px-3 pt-1 pb-3 sm:pl-[60px]">
          {g.budget ? <Meter value={g.amount} limit={g.budget} /> : null}
          <dl className="flex flex-col gap-1.5 text-[13.5px]">
            {g.children.map((c) => (
              <div key={c.id} className="flex items-baseline">
                <dt>{c.name}</dt>
                <span className="leader" aria-hidden="true" />
                <dd className="tnum font-medium">{money(c.amount)}</dd>
              </div>
            ))}
            {g.children.length > 0 && general > 0 && (
              <div className="flex items-baseline text-ink-2">
                <dt>Sin subcategoría</dt>
                <span className="leader" aria-hidden="true" />
                <dd className="tnum font-medium">{money(general)}</dd>
              </div>
            )}
          </dl>
          <Button size="sm" className="self-start bg-surface" onClick={onShow}>Ver los movimientos</Button>
        </div>
      )}
    </li>
  );
}
