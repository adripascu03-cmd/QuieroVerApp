import { Target, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { parseAmount } from '../../shared/text.ts';
import { Meter } from '../charts/Bars.tsx';
import { ChartCard } from '../charts/ChartCard.tsx';
import { ForecastChart } from '../charts/ForecastChart.tsx';
import { BalanceSheet, useAnchor } from '../components/BalanceSheet.tsx';
import { Button, Card, CatChip, Counter, EmptyState, Field, Sheet, inputClass } from '../components/ui.tsx';
import { useApp } from '../lib/app.tsx';
import { balanceAt, monthBalance } from '../lib/balance.ts';
import { useData, useSetting } from '../lib/data.tsx';
import { addMonths, currentMonth, today } from '../lib/dates.ts';
import { money, money0, moneySigned, monthLabel, monthName, pct, plainAmount } from '../lib/format.ts';
import { detectRecurring, forecast, monthsToGoal, summarizeMonth } from '../lib/stats.ts';
import { setSetting } from '../lib/store.ts';

interface Goal {
  name: string;
  amount: number;
}

export function Ahorro() {
  const { txs, idx, ready } = useData();
  const { go, showTxs } = useApp();
  const goal = useSetting<Goal | null>('goal', null);
  const startingBalance = useSetting<number>('startingBalance', 0);
  const [cut, setCut] = useState(0);
  const [editing, setEditing] = useState(false);
  const [settingBalance, setSettingBalance] = useState(false);
  const anchor = useAnchor();
  const now = today();
  const month = currentMonth();

  // con tu saldo real, la línea son los saldos de verdad de cada fin de mes
  const balanceOf = useMemo(() => (anchor ? (d: string) => balanceAt(txs, anchor, d) : undefined), [txs, anchor]);
  const base = useMemo(() => forecast(txs, idx, now, { startingBalance, balanceOf }), [txs, idx, now, startingBalance, balanceOf]);
  const adjusted = useMemo(
    () => (cut ? forecast(txs, idx, now, { startingBalance, balanceOf, adjust: cut * 100 }) : base),
    [txs, idx, now, startingBalance, balanceOf, cut, base],
  );
  const thisBalance = useMemo(() => monthBalance(txs, idx, month, now, anchor), [txs, idx, month, now, anchor]);
  const recurring = useMemo(() => detectRecurring(txs, idx, month), [txs, idx, month]);
  const thisMonth = useMemo(() => summarizeMonth(txs, idx, month), [txs, idx, month]);
  const budgets = idx.groups.filter((g) => g.kind === 'expense' && g.budget);

  if (ready && txs.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.02em]">Ahorro</h1>
        <EmptyState title="La previsión necesita datos">
          En cuanto haya un mes de movimientos, aquí verás cuánto ahorras y a dónde llegas si sigues igual.
        </EmptyState>
      </div>
    );
  }

  const perMonth = base.avgNet + cut * 100;
  const eta = goal ? monthsToGoal(base.current, goal.amount, perMonth) : null;
  const etaBase = goal ? monthsToGoal(base.current, goal.amount, base.avgNet) : null;
  const rate = base.avgIncome > 0 ? base.avgNet / base.avgIncome : null;
  const inYear = adjusted.projection[adjusted.projection.length - 1]?.total ?? base.current;
  const basisText =
    base.basis.length === 0
      ? 'Aún sin meses completos.'
      : base.basis.length === 1
        ? `Calculado con ${monthName(base.basis[0].month)}, tu único mes con datos.`
        : `Media de tus últimos ${base.basis.length} meses cerrados.`;

  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.02em]">Ahorro</h1>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          {anchor ? (
            <>
              <span className="label">Tienes ahora</span>
              <p className="text-[52px] leading-none font-semibold tracking-[-0.03em]" aria-label={money(base.current)}>
                <Counter value={base.current} format={money0} />
              </p>
              <p className="text-[14px] leading-snug text-ink-2">
                Empezaste {monthName(month)} con <strong className="font-semibold text-ink">{money0(thisBalance.start)}</strong>
                {thisBalance.end !== thisBalance.start && <>; desde entonces, <strong className="font-semibold text-ink">{signed0(thisBalance.end - thisBalance.start)}</strong></>}.
                {' '}De media ahorras <strong className="font-semibold text-ink">{signed0(base.avgNet)}</strong> al mes.
              </p>
              <button type="button" onClick={() => setSettingBalance(true)} className="self-start text-[13px] font-semibold underline underline-offset-2">
                Corregir mi saldo
              </button>
            </>
          ) : (
            <>
              <span className="label">Ahorras de media al mes</span>
              <p className="text-[52px] leading-none font-semibold tracking-[-0.03em]" aria-label={moneySigned(base.avgNet)}>
                <Counter value={base.avgNet} format={moneySigned} />
              </p>
              <p className="text-[13.5px] text-ink-2">{basisText}</p>
              <Button size="sm" className="self-start" onClick={() => setSettingBalance(true)}>
                <Wallet size={15} aria-hidden="true" /> Poner mi saldo de hoy
              </Button>
            </>
          )}
          {base.basis.length > 1 && (
            <dl className="flex flex-col gap-1.5 text-[14px]">
              {base.basis.map((p) => (
                <div key={p.month} className="flex items-baseline">
                  <dt className="capitalize">{monthName(p.month)}</dt>
                  <span className="leader" aria-hidden="true" />
                  <dd className={`tnum font-medium ${p.net < 0 ? 'text-crit-ink' : ''}`}>{moneySigned(p.net)}</dd>
                </div>
              ))}
            </dl>
          )}
          <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-dashed border-line-strong pt-4">
            <Stat label="Ingresos" value={money0(base.avgIncome)} />
            <Stat label="Gastos" value={money0(base.avgExpense)} />
            <Stat label="Te quedas" value={rate === null ? '—' : pct(rate)} />
          </dl>
        </Card>

        <ChartCard
          className="lg:col-span-7"
          title={goal ? goal.name : 'Hacia dónde vas'}
          subtitle={goalSentence(goal, eta, base.current, inYear, month, Boolean(anchor))}
          table={{
            headers: ['Mes', anchor ? 'Saldo' : 'Ahorro acumulado', ''],
            rows: [
              ...adjusted.history.map((p) => [monthLabel(p.month), money(p.total), 'real']),
              ...adjusted.projection.map((p) => [monthLabel(p.month), money(p.total), 'previsto']),
            ],
          }}
        >
          <ForecastChart history={adjusted.history} projection={adjusted.projection} goal={goal?.amount ?? null} real={Boolean(anchor)} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setEditing(true)}>
              <Target size={15} aria-hidden="true" /> {goal ? 'Cambiar meta' : 'Ponerme una meta'}
            </Button>
          </div>
        </ChartCard>
      </div>

      <Card title="¿Y si gastaras un poco menos?" subtitle="Mueve el control y mira cómo cambia la previsión de arriba.">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-4">
            <input
              id="cut-slider" type="range" min={0} max={500} step={10} value={cut}
              onChange={(e) => setCut(Number(e.target.value))}
              aria-label="Euros menos de gasto al mes"
              className="h-11 min-w-0 flex-1 accent-[var(--ink)]"
            />
            <output htmlFor="cut-slider" className="tnum w-28 shrink-0 text-right text-[17px] font-semibold">
              {cut} € menos
            </output>
          </div>
          <p className="text-[14px] text-ink-2">
            {cut === 0 ? (
              'Sin cambios: la previsión usa tu ritmo actual.'
            ) : (
              <>
                Ahorrarías <strong className="text-ink">{money0(perMonth)}</strong> al mes y dentro de un año tendrías{' '}
                <strong className="text-ink">{money0(cut * 100 * 12)}</strong> más.
                {goal && eta !== null && etaBase !== null && etaBase - eta > 0 && (
                  <> Llegarías a tu meta <strong className="text-ink">{etaBase - eta} {etaBase - eta === 1 ? 'mes' : 'meses'} antes</strong>.</>
                )}
                {goal && eta !== null && etaBase === null && <> Con eso sí alcanzarías tu meta, en {eta} meses.</>}
              </>
            )}
          </p>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          title="Presupuestos de este mes"
          subtitle={budgets.length ? `Lo que llevas en ${monthName(month)} frente al límite que te has puesto.` : undefined}
        >
          {budgets.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-[14px] text-ink-2">
                Pon un tope mensual a los grupos que quieras vigilar (comida, ocio, ropa…) y aquí verás cuánto margen te queda.
              </p>
              <Button size="sm" onClick={() => go('categorias')}>Poner presupuestos</Button>
            </div>
          ) : (
            <ul className="flex flex-col gap-4">
              {budgets.map((g) => {
                const spent = thisMonth.groups.find((s) => s.id === g.id)?.amount ?? 0;
                return (
                  <li key={g.id} className="flex flex-col gap-2">
                    <div className="flex items-center gap-2.5">
                      <CatChip icon={g.icon} color={g.color} size={28} />
                      <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{g.name}</span>
                      <span className="tnum text-[14.5px] font-semibold">{money(spent)}</span>
                    </div>
                    <Meter value={spent} limit={g.budget!} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title="Gastos que se repiten cada mes"
          subtitle={
            recurring.length
              ? `${recurring.length} cargos fijos detectados: ${money0(recurring.reduce((a, r) => a + r.amount, 0))} al mes, ${money0(recurring.reduce((a, r) => a + r.amount, 0) * 12)} al año.`
              : 'Aquí aparecerán tus suscripciones y cuotas cuando haya tres meses de datos.'
          }
        >
          {recurring.length > 0 && (
            <ul className="-mx-2 flex flex-col">
              {recurring.slice(0, 10).map((r) => {
                const cat = r.categoryId ? idx.byId.get(r.categoryId) : undefined;
                return (
                  <li key={r.key}>
                    <button type="button" onClick={() => showTxs({ query: r.name })} className="flex w-full items-center gap-3 rounded-ctl px-2 py-2 text-left hover:bg-well">
                      <CatChip icon={cat?.icon ?? 'Repeat'} color={r.color} size={28} />
                      <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{r.name}</span>
                      <span className="tnum text-[14.5px] font-semibold">{money(r.amount)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {editing && <GoalSheet goal={goal} onClose={() => setEditing(false)} />}
      {settingBalance && <BalanceSheet onClose={() => setSettingBalance(false)} />}
    </div>
  );
}

/** Con signo y sin céntimos: «+301 €». */
const signed0 = (cents: number) => moneySigned(Math.round(cents / 100) * 100).replace(',00', '');

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="label">{label}</dt>
      <dd className="tnum truncate text-[18px] font-semibold">{value}</dd>
    </div>
  );
}

function goalSentence(goal: Goal | null, eta: number | null, current: number, inYear: number, month: string, real: boolean): string {
  if (!goal) return real ? `A este ritmo, dentro de un año tendrás ${money0(inYear)}.` : `A este ritmo, dentro de un año tendrás ${money0(inYear)} ahorrados.`;
  if (current >= goal.amount) return `Meta de ${money0(goal.amount)} conseguida.`;
  if (eta === null) return `Meta: ${money0(goal.amount)}. Al ritmo actual no se alcanza: ahora mismo no estás ahorrando.`;
  const when = monthLabel(addMonths(month, eta)).toLowerCase();
  return `Meta: ${money0(goal.amount)}. A este ritmo la alcanzas en ${when} (${eta} ${eta === 1 ? 'mes' : 'meses'}).`;
}

function GoalSheet({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const [name, setName] = useState(goal?.name ?? '');
  const [amount, setAmount] = useState(goal ? plainAmount(goal.amount) : '');
  const [error, setError] = useState('');

  const save = async () => {
    const cents = parseAmount(amount);
    if (!cents || cents <= 0) {
      setError('Escribe cuánto quieres reunir, por ejemplo 10000.');
      return;
    }
    await setSetting('goal', { name: name.trim() || 'Mi meta', amount: cents });
    onClose();
  };

  return (
    <Sheet
      title="Meta de ahorro" onClose={onClose}
      footer={
        <>
          {goal && (
            <Button onClick={async () => { await setSetting('goal', null); onClose(); }}>Quitar meta</Button>
          )}
          <Button variant="primary" className="flex-1" onClick={save}>Guardar</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Para qué es">
          {(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Entrada del piso, viaje, colchón…" className={inputClass} />}
        </Field>
        <Field label="Cuánto quieres reunir (€)">
          {(id) => <input id={id} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }} placeholder="10000" className={inputClass} />}
        </Field>
        {error && <p role="alert" className="rounded-ctl bg-crit-wash px-3 py-2 text-[13.5px] text-crit-ink">{error}</p>}
      </div>
    </Sheet>
  );
}
