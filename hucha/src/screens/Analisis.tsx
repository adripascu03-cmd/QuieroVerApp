import { useMemo } from 'react';
import { ChartCard } from '../charts/ChartCard.tsx';
import { DotCalendar, MonthDumbbells, PaceThread } from '../charts/Threads.tsx';
import { AnalysisTabs, Button, EmptyState, MonthSwitcher } from '../components/ui.tsx';
import { useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { addMonths, daysInMonth, today } from '../lib/dates.ts';
import { money, money0, moneySigned, monthLabel, monthName, monthShort } from '../lib/format.ts';
import { dayDetails, monthlySeries, spendingPace, type MonthPoint, type Pace } from '../lib/stats.ts';

/** El mes mirado de cerca: a qué ritmo gastas, en qué días, y cuánto te queda cada mes. */
export function Analisis() {
  const { txs, idx, ready } = useData();
  const { month, setMonth, showTxs, openTx, go } = useApp();
  const now = today();
  const prev = addMonths(month, -1);

  const days = useMemo(() => dayDetails(txs, idx, month), [txs, idx, month]);
  const pace = useMemo(() => spendingPace(txs, idx, month, now), [txs, idx, month, now]);
  const series = useMemo(() => {
    const six = monthlySeries(txs, idx, month, 6);
    // los meses vacíos de antes de tu primer dato no se dibujan
    const first = six.findIndex((p) => p.count > 0);
    return first > 0 ? six.slice(first) : six;
  }, [txs, idx, month]);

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
            </div>
          }
        >
          Con un mes de movimientos, aquí verás tu ritmo de gasto, tus días y lo que te queda cada mes.
        </EmptyState>
      </div>
    );
  }

  const busiest = days.reduce((a, d) => (d.spent > a.spent ? d : a), days[0]);
  return (
    <div className="flex flex-col gap-6">
      <Header month={month} setMonth={setMonth} />

      {/* al cambiar de mes todo vuelve a entrar: los hilos se dibujan de nuevo */}
      <div key={month} className="screen-enter flex flex-col gap-12 lg:grid lg:grid-cols-2 lg:gap-x-14 lg:gap-y-12">
        <ChartCard
          className="lg:col-span-2"
          title="Ritmo"
          subtitle={paceSentence(pace, month)}
          table={{
            headers: ['Día', 'Ese día', monthLabel(month), monthLabel(prev)],
            rows: Array.from({ length: daysInMonth(month) }, (_, i) => [
              i + 1,
              i < pace.current.length ? money(days[i].spent) : '—',
              i < pace.current.length ? money(pace.current[i]) : '—',
              i < pace.previous.length ? money(pace.previous[i]) : '—',
            ]),
          }}
        >
          <PaceThread
            days={days} current={pace.current} previous={pace.previous} projected={pace.projected}
            label={monthLabel(month)} previousLabel={monthShort(prev)}
          />
        </ChartCard>

        <ChartCard
          title="Día a día"
          subtitle={busiest && busiest.spent > 0
            ? `Tu día más caro fue el ${busiest.day}: ${money0(busiest.spent)}.`
            : 'Sin gastos este mes.'}
          table={{
            headers: ['Día', 'Pagos', 'Gasto'],
            rows: days.map((d) => [d.day, d.items.length, money(d.spent)]),
          }}
        >
          <DotCalendar month={month} days={days} todayISO={now} onShowDay={(day) => showTxs({ day })} />
        </ChartCard>

        <ChartCard
          title="Entra y sale"
          subtitle={flowSentence(series)}
          table={{
            headers: ['Mes', 'Entra', 'Sale', 'Queda'],
            rows: series.map((p) => [monthLabel(p.month), money(p.income), money(p.expense), moneySigned(p.net)]),
          }}
        >
          <MonthDumbbells series={series} selected={month} onSelect={setMonth} />
        </ChartCard>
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

function flowSentence(series: MonthPoint[]): string {
  const withData = series.filter((p) => p.count > 0);
  if (withData.length === 0) return 'Sin movimientos todavía.';
  const saved = withData.filter((p) => p.net > 0).length;
  if (withData.length === 1) {
    const p = withData[0];
    return p.net >= 0 ? `En ${monthName(p.month)} te quedaron ${money0(p.net)}.` : `En ${monthName(p.month)} gastaste ${money0(-p.net)} más de lo que entró.`;
  }
  return saved === withData.length
    ? `Los ${withData.length} últimos meses te ha quedado dinero.`
    : `Te ha quedado dinero en ${saved} de los últimos ${withData.length} meses.`;
}
