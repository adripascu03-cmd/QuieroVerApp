// El saldo: cuánto hay en la cuenta en cada momento. Se parte de un dato que das tú («hoy tengo
// tanto») y el resto sale de sumar y restar movimientos hacia delante y hacia atrás. Aquí cuenta
// todo lo que mueve dinero, también lo que no es gasto (mandar dinero a invertir baja el saldo).
import type { Tx } from '../../shared/types.ts';
import { addMonths, dayOfMonth, daysInMonth, monthOf } from './dates.ts';
import { kindOf, type CatIndex } from './stats.ts';

/** «Ese día, a esa hora, tenía esto.» Sin hora se entiende al acabar el día. */
export interface Anchor {
  date: string;
  time?: string;
  amount: number;
}

/** ¿El movimiento es posterior al momento en que se anotó el saldo? */
function isAfter(t: Tx, a: Anchor): boolean {
  if (t.date !== a.date) return t.date > a.date;
  return Boolean(a.time && t.time && t.time > a.time);
}

export function isAnchor(v: unknown): v is Anchor {
  const a = v as Anchor | null;
  return Boolean(a && typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && Number.isFinite(a.amount));
}

/** Saldo al acabar el día `date`. Sin ancla se cuenta desde cero antes del primer movimiento. */
export function balanceAt(txs: Tx[], anchor: Anchor | null, date: string): number {
  if (!anchor) {
    let sum = 0;
    for (const t of txs) if (!t.deleted && t.date <= date) sum += t.amount;
    return sum;
  }
  let balance = anchor.amount;
  for (const t of txs) {
    if (t.deleted) continue;
    const after = isAfter(t, anchor);
    if (after && t.date <= date) balance += t.amount;
    else if (!after && t.date > date) balance -= t.amount;
  }
  return balance;
}

/** Por debajo de esto (150 €) una entrada no se considera «cobrar». */
const PAYDAY_MIN = 15000;

export interface MonthBalance {
  month: string;
  /** ¿Se sabe el saldo real, o es solo la variación desde cero? */
  known: boolean;
  /** Con cuánto empezaste el mes (saldo al acabar el día anterior al 1). */
  start: number;
  /** Con cuánto lo acabas (o cuánto tienes hoy, si el mes va en curso). */
  end: number;
  /** Saldo al acabar cada día, hasta hoy. La posición 0 es el día 1. */
  daily: number[];
  /** Lo que cambió el saldo cada día. */
  change: number[];
  income: number;
  expense: number;
  /** Dinero movido que no es gasto ni ingreso (inversión, traspasos), con su signo. */
  moved: number;
  /** El día en que más dinero entró: tu «recarga». */
  payday: { day: number; amount: number; merchant: string } | null;
  /** Día hasta el que hay datos (1-31). */
  throughDay: number;
}

export function monthBalance(txs: Tx[], idx: CatIndex, month: string, todayISO: string, anchor: Anchor | null): MonthBalance {
  const days = daysInMonth(month);
  const isCurrent = monthOf(todayISO) === month;
  const isFuture = month > monthOf(todayISO);
  const throughDay = isFuture ? 0 : isCurrent ? dayOfMonth(todayISO) : days;
  const prevMonth = addMonths(month, -1);
  const dayBefore = `${prevMonth}-${String(daysInMonth(prevMonth)).padStart(2, '0')}`;
  const start = balanceAt(txs, anchor, dayBefore);

  const change = new Array<number>(days).fill(0);
  const inflow = new Array<number>(days).fill(0);
  const biggest = new Array<{ amount: number; merchant: string } | null>(days).fill(null);
  let income = 0;
  let expense = 0;
  let moved = 0;
  for (const t of txs) {
    if (t.deleted || monthOf(t.date) !== month) continue;
    const d = dayOfMonth(t.date) - 1;
    change[d] += t.amount;
    const kind = kindOf(idx, t);
    if (kind === 'income') {
      income += t.amount;
      inflow[d] += t.amount;
      if (!biggest[d] || t.amount > biggest[d]!.amount) biggest[d] = { amount: t.amount, merchant: t.merchant };
    } else if (kind === 'expense') expense += -t.amount;
    else moved += t.amount;
  }
  const daily: number[] = [];
  let acc = start;
  for (let d = 0; d < throughDay; d++) daily.push((acc += change[d]));

  let payday: MonthBalance['payday'] = null;
  for (let d = 0; d < throughDay; d++) {
    // una recarga es una entrada que pesa: al menos un tercio de lo que entró en el mes, y no calderilla
    if (inflow[d] >= PAYDAY_MIN && inflow[d] >= income * 0.33 && (!payday || inflow[d] > payday.amount)) {
      payday = { day: d + 1, amount: inflow[d], merchant: biggest[d]?.merchant ?? '' };
    }
  }
  return {
    month, known: Boolean(anchor), start, end: daily[daily.length - 1] ?? start, daily, change: change.slice(0, throughDay),
    income, expense, moved, payday, throughDay,
  };
}
