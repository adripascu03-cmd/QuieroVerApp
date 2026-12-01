import { useMemo, useState } from 'react';
import { ChartCard } from '../charts/ChartCard.tsx';
import { BalanceThread, DotCalendar, MonthDumbbells } from '../charts/Threads.tsx';
import { BalanceSheet, useAnchor } from '../components/BalanceSheet.tsx';
import { Button, EmptyState, MonthSwitcher } from '../components/ui.tsx';
import { useApp } from '../lib/app.tsx';
import { monthBalance, type MonthBalance } from '../lib/balance.ts';
import { useData } from '../lib/data.tsx';
import { today } from '../lib/dates.ts';
import { money, money0, moneySigned, monthLabel, monthName } from '../lib/format.ts';
import { dayDetails, monthlySeries, type MonthPoint } from '../lib/stats.ts';

/** El mes mirado de cerca: con cuánto empiezas y acabas, en qué días gastas, y cuánto te queda cada mes. */
export function Analisis() {
  const { txs, idx, ready } = useData();
  const { month, setMonth, showTxs, openTx, go } = useApp();
  const anchor = useAnchor();
  const [editing, setEditing] = useState(false);
  const now = today();

  const days = useMemo(() => dayDetails(txs, idx, month), [txs, idx, month]);
  const balance = useMemo(() => monthBalance(txs, idx, month, now, anchor), [txs, idx, month, now, anchor]);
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
          Con un mes de movimientos, aquí verás con cuánto empiezas y acabas, tus días y lo que te queda cada mes.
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
          title="Saldo"
          subtitle={balanceSentence(balance, now)}
          table={{
            headers: ['Día', 'Ese día', balance.known ? 'Saldo' : 'Desde el día 1'],
            rows: balance.daily.map((v, i) => [i + 1, moneySigned(balance.change[i]), balance.known ? money(v) : moneySigned(v - balance.start)]),
          }}
        >
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10">
            <div className="min-w-0 lg:col-span-8">
              <BalanceThread balance={balance} days={days} todayISO={now} />
            </div>
            <Ledger b={balance} live={now.startsWith(month)} onEdit={() => setEditing(true)} />
          </div>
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

      {editing && <BalanceSheet onClose={() => setEditing(false)} />}
    </div>
  );
}

function Header({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.02em]">Análisis</h1>
      <div className="-mx-2">
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>
    </div>
  );
}

/** La cuenta del mes, renglón a renglón, como en un ticket: empiezas, entra, sale, te queda. */
function Ledger({ b, live, onEdit }: { b: MonthBalance; live: boolean; onEdit: () => void }) {
  const rows: { label: string; value: string; strong?: boolean }[] = [];
  if (b.known) rows.push({ label: 'Empiezas con', value: money(b.start) });
  rows.push({ label: 'Entra', value: `+${money(b.income)}` });
  rows.push({ label: 'Gastas', value: `−${money(b.expense)}` });
  if (b.moved !== 0) rows.push({ label: b.moved < 0 ? 'A inversión y otras cuentas' : 'De inversión y otras cuentas', value: moneySigned(b.moved) });
  rows.push(b.known
    ? { label: live ? 'Tienes hoy' : 'Acabas con', value: money(b.end), strong: true }
    : { label: 'Tu cuenta cambia', value: moneySigned(b.end - b.start), strong: true });
  return (
    <div className="flex min-w-0 flex-col gap-3 lg:col-span-4">
      <dl className="flex flex-col gap-2 text-[14.5px]">
        {rows.map((r) => (
          <div key={r.label} className={`flex items-baseline ${r.strong ? 'mt-1 border-t border-dashed border-line-strong pt-3' : ''}`}>
            <dt className={r.strong ? 'font-semibold' : 'text-ink-2'}>{r.label}</dt>
            <span className="leader" aria-hidden="true" />
            <dd className={`tnum ${r.strong ? 'text-[17px] font-semibold' : 'font-medium'}`}>{r.value}</dd>
          </div>
        ))}
      </dl>
      {b.known ? (
        <button type="button" onClick={onEdit} className="self-start text-[13px] font-semibold underline underline-offset-2">Corregir mi saldo</button>
      ) : (
        <div className="flex flex-col items-start gap-2 rounded-ctl border border-dashed border-line-strong p-3.5">
          <p className="text-[13.5px] leading-snug text-ink-2">
            Dime cuánto tienes hoy en la cuenta y verás tu saldo real: con cuánto empiezas cada mes y con cuánto lo acabas.
          </p>
          <Button size="sm" variant="primary" onClick={onEdit}>Poner mi saldo de hoy</Button>
        </div>
      )}
    </div>
  );
}

function balanceSentence(b: MonthBalance, todayISO: string): string {
  const name = monthName(b.month);
  if (b.throughDay === 0) return `${name[0].toUpperCase()}${name.slice(1)} aún no ha empezado.`;
  const live = todayISO.startsWith(b.month);
  const diff = b.end - b.start;
  if (!b.known) {
    if (Math.abs(diff) < 100) return `En ${name} tu cuenta está igual que el día 1.`;
    return diff > 0
      ? `En ${name} tu cuenta ${live ? 'lleva' : 'acabó con'} ${money0(diff)} más que el día 1.`
      : `En ${name} tu cuenta ${live ? 'lleva' : 'acabó con'} ${money0(-diff)} menos que el día 1.`;
  }
  const end = live ? `hoy tienes ${money0(b.end)}` : `lo acabaste con ${money0(b.end)}`;
  const delta = Math.abs(diff) >= 100 ? `: ${money0(Math.abs(diff))} ${diff > 0 ? 'más' : 'menos'}` : '';
  // si cobras al principio, el mes se cuenta como tú lo piensas: lo que había, lo que sube al cobrar y lo que queda
  const peak = b.payday ? b.daily[b.payday.day - 1] : 0;
  if (b.payday && b.payday.day <= 12 && peak > b.start) {
    return `Empezaste ${name} con ${money0(b.start)}, al cobrar subió a ${money0(peak)} y ${end}${delta}.`;
  }
  return `Empezaste ${name} con ${money0(b.start)} y ${end}${delta}.`;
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
