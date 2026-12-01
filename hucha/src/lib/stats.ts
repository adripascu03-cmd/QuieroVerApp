// Todos los cálculos del panel. Funciones puras: reciben movimientos y categorías, devuelven cifras.
import { INVESTMENT_GROUP_ID } from '../../shared/defaults.ts';
import { normalize } from '../../shared/text.ts';
import type { Category, Kind, Tx } from '../../shared/types.ts';
import { addMonths, dayOfMonth, daysInMonth, monthOf, monthsEndingAt } from './dates.ts';

export const NONE_ID = '_none';

export interface CatIndex {
  byId: Map<string, Category>;
  /** Grupos (nivel superior), en su orden. */
  groups: Category[];
  childrenOf: Map<string, Category[]>;
}

export function indexCategories(cats: Category[]): CatIndex {
  const alive = cats.filter((c) => !c.deleted);
  const byId = new Map(alive.map((c) => [c.id, c]));
  const groups = alive.filter((c) => !c.parentId).sort((a, b) => a.order - b.order);
  const childrenOf = new Map<string, Category[]>();
  for (const c of alive) {
    if (!c.parentId || !byId.has(c.parentId)) continue;
    const list = childrenOf.get(c.parentId) ?? [];
    list.push(c);
    childrenOf.set(c.parentId, list);
  }
  for (const list of childrenOf.values()) list.sort((a, b) => a.order - b.order);
  return { byId, groups, childrenOf };
}

/** El grupo al que pertenece una categoría (ella misma si ya es un grupo). */
export function groupOf(idx: CatIndex, categoryId: string | null): Category | null {
  if (!categoryId) return null;
  const c = idx.byId.get(categoryId);
  if (!c) return null;
  if (!c.parentId) return c;
  return idx.byId.get(c.parentId) ?? c;
}

export function kindOf(idx: CatIndex, tx: Tx): Kind {
  const c = tx.categoryId ? idx.byId.get(tx.categoryId) : undefined;
  if (c) return c.kind;
  return tx.amount < 0 ? 'expense' : 'income';
}

export function colorOf(idx: CatIndex, categoryId: string | null): number {
  return groupOf(idx, categoryId)?.color ?? 0;
}

export interface SubSlice {
  id: string;
  name: string;
  icon: string;
  amount: number;
  count: number;
  budget: number | null;
}

export interface GroupSlice {
  id: string;
  name: string;
  icon: string;
  color: number;
  amount: number;
  share: number;
  count: number;
  budget: number | null;
  children: SubSlice[];
}

export interface MonthSummary {
  month: string;
  income: number;
  expense: number;
  net: number;
  /** Dinero enviado a inversión y ahorro (no cuenta como gasto). */
  invested: number;
  groups: GroupSlice[];
  /** Gasto de cada día; la posición 0 es el día 1. */
  daily: number[];
  count: number;
  uncategorized: number;
}

export function txsOfMonth(txs: Tx[], month: string): Tx[] {
  return txs.filter((t) => !t.deleted && monthOf(t.date) === month);
}

export function summarizeMonth(txs: Tx[], idx: CatIndex, month: string): MonthSummary {
  const list = txsOfMonth(txs, month);
  const daily = new Array<number>(daysInMonth(month)).fill(0);
  const groups = new Map<string, GroupSlice>();
  const subs = new Map<string, SubSlice>();
  let income = 0;
  let expense = 0;
  let invested = 0;
  let uncategorized = 0;

  for (const t of list) {
    const kind = kindOf(idx, t);
    const cat = t.categoryId ? idx.byId.get(t.categoryId) : undefined;
    if (!cat) uncategorized++;
    if (kind === 'income') {
      income += t.amount;
      continue;
    }
    if (kind === 'neutral') {
      if (groupOf(idx, t.categoryId)?.id === INVESTMENT_GROUP_ID) invested += -t.amount;
      continue;
    }
    const spent = -t.amount; // una devolución (importe positivo) resta gasto
    expense += spent;
    daily[dayOfMonth(t.date) - 1] += spent;

    const g = groupOf(idx, t.categoryId);
    const gid = g?.id ?? NONE_ID;
    let slice = groups.get(gid);
    if (!slice) {
      slice = {
        id: gid,
        name: g?.name ?? 'Sin clasificar',
        icon: g?.icon ?? 'CircleHelp',
        color: g?.color ?? 0,
        amount: 0,
        share: 0,
        count: 0,
        budget: g?.budget ?? null,
        children: [],
      };
      groups.set(gid, slice);
    }
    slice.amount += spent;
    slice.count++;

    if (cat && cat.parentId) {
      let sub = subs.get(cat.id);
      if (!sub) {
        sub = { id: cat.id, name: cat.name, icon: cat.icon, amount: 0, count: 0, budget: cat.budget };
        subs.set(cat.id, sub);
        slice.children.push(sub);
      }
      sub.amount += spent;
      sub.count++;
    }
  }

  const sorted = [...groups.values()].sort((a, b) => b.amount - a.amount);
  for (const g of sorted) {
    g.share = expense > 0 ? Math.max(0, g.amount) / expense : 0;
    g.children.sort((a, b) => b.amount - a.amount);
  }
  return {
    month, income, expense, net: income - expense, invested,
    groups: sorted, daily, count: list.length, uncategorized,
  };
}

export interface DayDetail {
  /** 1-31 */
  day: number;
  /** Gasto neto del día (las devoluciones restan). */
  spent: number;
  /** Tono del grupo en el que más se gastó ese día. */
  color: number;
  /** Los pagos del día, de mayor a menor. */
  items: { tx: Tx; value: number; color: number }[];
}

/** El mes día a día, con cada pago por separado: lo que dibujan el ritmo y el calendario de puntos. */
export function dayDetails(txs: Tx[], idx: CatIndex, month: string): DayDetail[] {
  const out: DayDetail[] = Array.from({ length: daysInMonth(month) }, (_, i) => ({ day: i + 1, spent: 0, color: 0, items: [] }));
  const byColor = out.map(() => new Map<number, number>());
  for (const t of txsOfMonth(txs, month)) {
    if (kindOf(idx, t) !== 'expense') continue;
    const d = dayOfMonth(t.date) - 1;
    const value = -t.amount;
    out[d].spent += value;
    if (value <= 0) continue;
    const color = colorOf(idx, t.categoryId);
    out[d].items.push({ tx: t, value, color });
    byColor[d].set(color, (byColor[d].get(color) ?? 0) + value);
  }
  out.forEach((o, i) => {
    let best = -1;
    for (const [color, v] of byColor[i]) {
      if (v > best) {
        best = v;
        o.color = color;
      }
    }
    o.items.sort((a, b) => b.value - a.value);
  });
  return out;
}

/** Gasto acumulado día a día: [día 1, día 1+2, …] */
export function cumulative(daily: number[]): number[] {
  let acc = 0;
  return daily.map((v) => (acc += v));
}

export interface Pace {
  /** Acumulado de este mes hasta hoy (o el mes entero si ya terminó). */
  current: number[];
  /** Acumulado del mes anterior, mes completo. */
  previous: number[];
  /** Día hasta el que hay datos reales en el mes mostrado (1-31). */
  throughDay: number;
  /** Gasto previsto al cierre del mes; null si el mes ya terminó. */
  projected: number | null;
  /** Diferencia con el mes anterior a estas mismas alturas (positivo = gastas más). */
  deltaVsPrevious: number | null;
}

export function spendingPace(txs: Tx[], idx: CatIndex, month: string, todayISO: string): Pace {
  const cur = summarizeMonth(txs, idx, month);
  const prevMonth = addMonths(month, -1);
  const prev = summarizeMonth(txs, idx, prevMonth);
  const days = daysInMonth(month);
  const isCurrent = monthOf(todayISO) === month;
  const isFuture = month > monthOf(todayISO);
  const throughDay = isFuture ? 0 : isCurrent ? dayOfMonth(todayISO) : days;

  const curCum = cumulative(cur.daily).slice(0, throughDay);
  const prevCum = cumulative(prev.daily);
  const spent = curCum[curCum.length - 1] ?? 0;

  let projected: number | null = null;
  if (isCurrent && throughDay < days) {
    // Lo que queda de mes se estima con lo que gastaste en ese mismo tramo los tres meses anteriores,
    // así un alquiler pagado el día 1 no infla la previsión.
    const tails: number[] = [];
    for (let k = 1; k <= 3; k++) {
      const m = addMonths(month, -k);
      const s = summarizeMonth(txs, idx, m);
      if (s.count === 0) continue;
      tails.push(s.daily.slice(throughDay).reduce((a, b) => a + b, 0));
    }
    if (tails.length > 0) {
      projected = spent + Math.round(tails.reduce((a, b) => a + b, 0) / tails.length);
    } else if (throughDay > 0) {
      projected = Math.round((spent / throughDay) * days);
    }
  }

  let deltaVsPrevious: number | null = null;
  if (prev.count > 0 && throughDay > 0) {
    const sameDay = prevCum[Math.min(throughDay, prevCum.length) - 1] ?? 0;
    deltaVsPrevious = spent - sameDay;
  }
  return { current: curCum, previous: prev.count > 0 ? prevCum : [], throughDay, projected, deltaVsPrevious };
}

export interface MonthPoint {
  month: string;
  income: number;
  expense: number;
  net: number;
  invested: number;
  byGroup: Map<string, number>;
  count: number;
}

export function monthlySeries(txs: Tx[], idx: CatIndex, end: string, count: number): MonthPoint[] {
  return monthsEndingAt(end, count).map((m) => {
    const s = summarizeMonth(txs, idx, m);
    return {
      month: m, income: s.income, expense: s.expense, net: s.net, invested: s.invested,
      byGroup: new Map(s.groups.map((g) => [g.id, g.amount])), count: s.count,
    };
  });
}

export interface MerchantTotal {
  key: string;
  name: string;
  amount: number;
  count: number;
  color: number;
  categoryId: string | null;
}

export function topMerchants(txs: Tx[], idx: CatIndex, month: string, limit = 6): MerchantTotal[] {
  const map = new Map<string, MerchantTotal>();
  for (const t of txsOfMonth(txs, month)) {
    if (kindOf(idx, t) !== 'expense') continue;
    const key = normalize(t.merchant) || '—';
    let m = map.get(key);
    if (!m) {
      m = { key, name: t.merchant, amount: 0, count: 0, color: colorOf(idx, t.categoryId), categoryId: t.categoryId };
      map.set(key, m);
    }
    m.amount += -t.amount;
    m.count++;
  }
  return [...map.values()].filter((m) => m.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, limit);
}

export interface Recurring {
  key: string;
  name: string;
  /** Importe habitual al mes. */
  amount: number;
  months: number;
  categoryId: string | null;
  color: number;
}

/** Cargos que aparecen casi todos los meses con un importe parecido (suscripciones, alquiler, cuotas). */
export function detectRecurring(txs: Tx[], idx: CatIndex, end: string, window = 6): Recurring[] {
  const months = new Set(monthsEndingAt(end, window));
  const byMerchant = new Map<string, { name: string; perMonth: Map<string, number[]>; categoryId: string | null }>();
  for (const t of txs) {
    if (t.deleted || !months.has(monthOf(t.date))) continue;
    if (kindOf(idx, t) !== 'expense' || t.amount >= 0) continue;
    const key = normalize(t.merchant);
    if (!key) continue;
    let e = byMerchant.get(key);
    if (!e) {
      e = { name: t.merchant, perMonth: new Map(), categoryId: t.categoryId };
      byMerchant.set(key, e);
    }
    const list = e.perMonth.get(monthOf(t.date)) ?? [];
    list.push(-t.amount);
    e.perMonth.set(monthOf(t.date), list);
  }
  const out: Recurring[] = [];
  for (const [key, e] of byMerchant) {
    if (e.perMonth.size < 3) continue;
    const charges = [...e.perMonth.values()];
    if (charges.some((c) => c.length > 1)) continue; // más de un cargo al mes: es un hábito, no una cuota
    const amounts = charges.map((c) => c[0]).sort((a, b) => a - b);
    const median = amounts[Math.floor(amounts.length / 2)];
    const spread = amounts[amounts.length - 1] - amounts[0];
    if (spread > Math.max(200, median * 0.2)) continue;
    out.push({
      key, name: e.name, amount: median, months: e.perMonth.size,
      categoryId: e.categoryId, color: colorOf(idx, e.categoryId),
    });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

export interface Forecast {
  /** Meses completos usados para la media. */
  basis: MonthPoint[];
  avgIncome: number;
  avgExpense: number;
  /** Ahorro medio mensual. */
  avgNet: number;
  /** Ahorro acumulado mes a mes desde el primer dato hasta hoy. */
  history: { month: string; total: number }[];
  /** Proyección: siguientes `horizon` meses al ritmo medio (más el ajuste). */
  projection: { month: string; total: number }[];
  /** Total acumulado a día de hoy (incluye el punto de partida). */
  current: number;
}

/**
 * Previsión de ahorro. `adjust` son céntimos extra de ahorro al mes («si recorto 100 €»).
 * `startingBalance` es lo que ya tenías ahorrado antes del primer movimiento.
 */
export function forecast(
  txs: Tx[],
  idx: CatIndex,
  todayISO: string,
  opts: {
    horizon?: number; basisMonths?: number; adjust?: number; startingBalance?: number;
    /** Saldo real al acabar un día. Si se da, el histórico son saldos de verdad y no una suma desde cero. */
    balanceOf?: (date: string) => number;
  } = {},
): Forecast {
  const { horizon = 12, basisMonths = 6, adjust = 0, startingBalance = 0, balanceOf } = opts;
  const thisMonth = monthOf(todayISO);
  const alive = txs.filter((t) => !t.deleted);
  const first = alive.reduce((min, t) => (t.date < min ? t.date : min), todayISO);
  const firstMonth = monthOf(first);

  const span: string[] = [];
  for (let m = firstMonth; m <= thisMonth; m = addMonths(m, 1)) span.push(m);
  const points = span.map((m) => {
    const s = summarizeMonth(alive, idx, m);
    return { month: m, income: s.income, expense: s.expense, net: s.net, invested: s.invested, byGroup: new Map<string, number>(), count: s.count };
  });

  // la media usa meses ya cerrados; si aún no hay ninguno, el mes en curso
  const closed = points.filter((p) => p.month < thisMonth && p.count > 0);
  const basis = (closed.length > 0 ? closed : points.filter((p) => p.count > 0)).slice(-basisMonths);
  const mean = (f: (p: MonthPoint) => number) =>
    basis.length ? Math.round(basis.reduce((a, p) => a + f(p), 0) / basis.length) : 0;
  const avgIncome = mean((p) => p.income);
  const avgExpense = mean((p) => p.expense);
  const avgNet = avgIncome - avgExpense;

  let acc = startingBalance;
  const history = points.map((p) => {
    acc += p.net;
    if (!balanceOf) return { month: p.month, total: acc };
    const end = `${p.month}-${String(daysInMonth(p.month)).padStart(2, '0')}`;
    return { month: p.month, total: balanceOf(end < todayISO ? end : todayISO) };
  });
  const current = history[history.length - 1]?.total ?? startingBalance;

  const projection: { month: string; total: number }[] = [];
  let future = current;
  for (let i = 1; i <= horizon; i++) {
    future += avgNet + adjust;
    projection.push({ month: addMonths(thisMonth, i), total: future });
  }
  return { basis, avgIncome, avgExpense, avgNet, history, projection, current };
}

/** Meses que faltan para llegar a `goal` al ritmo dado; null si no se llega nunca. */
export function monthsToGoal(current: number, goal: number, perMonth: number): number | null {
  if (current >= goal) return 0;
  if (perMonth <= 0) return null;
  return Math.ceil((goal - current) / perMonth);
}
