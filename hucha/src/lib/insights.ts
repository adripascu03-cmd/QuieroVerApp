// Avisos del mes: frases cortas sacadas de tus propios movimientos. Todo se calcula en el dispositivo.
import { normalize } from '../../shared/text.ts';
import type { Tx } from '../../shared/types.ts';
import type { TxFilter } from './app.tsx';
import { addMonths, dayOfMonth, daysInMonth, monthOf } from './dates.ts';
import { money0, monthName, pct } from './format.ts';
import { kindOf, spendingPace, summarizeMonth, txsOfMonth, type CatIndex } from './stats.ts';

export interface Insight {
  id: string;
  /** good = buena noticia · warn = conviene mirarlo · info = dato */
  tone: 'good' | 'warn' | 'info';
  icon: string;
  title: string;
  body: string;
  /** Qué hace la tarjeta al tocarla. */
  action?: { label: string; triage?: true; filter?: TxFilter; route?: 'ahorro' | 'analisis' | 'categorias' };
}

/** Movimientos del mes que siguen sin categoría, agrupados por comercio (el más gordo primero). */
export interface Pending {
  key: string;
  merchant: string;
  /** Suma con signo. */
  amount: number;
  txs: Tx[];
}

export function pendingGroups(txs: Tx[], idx: CatIndex, month: string): Pending[] {
  const map = new Map<string, Pending>();
  for (const t of txsOfMonth(txs, month)) {
    if (t.categoryId && idx.byId.has(t.categoryId)) continue;
    const key = `${normalize(t.merchant)}|${t.amount < 0 ? 'out' : 'in'}`;
    const p = map.get(key) ?? { key, merchant: t.merchant, amount: 0, txs: [] };
    p.amount += t.amount;
    p.txs.push(t);
    map.set(key, p);
  }
  return [...map.values()].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
}

/**
 * Categorías que más probablemente le tocan a un movimiento sin clasificar, por orden.
 * No adivina por el nombre (eso ya lo intentó el diccionario): razona por tipo e importe.
 */
export function guessCategories(p: Pending, idx: CatIndex): string[] {
  const t = p.txs[0];
  const each = Math.abs(t.amount);
  const isCard = Boolean(t.card) || t.source === 'applepay';
  let ids: string[];
  if (t.amount > 0) {
    ids = each >= 80000 ? ['c-nomina', 'c-otros-ingresos', 'c-bizum', 'g-traspasos'] : ['c-bizum', 'c-otros-ingresos', 'g-traspasos', 'c-nomina'];
  } else if (isCard) {
    ids = ['c-restaurantes', 'c-compras', 'c-super', 'c-cafes'];
  } else if (each >= 30000) {
    // una transferencia grande a una persona: casi siempre el alquiler
    ids = ['c-alquiler', 'g-traspasos', 'g-inversion', 'c-regalos'];
  } else {
    ids = ['c-regalos', 'c-salidas', 'g-traspasos', 'c-deporte'];
  }
  return ids.filter((id) => idx.byId.has(id));
}

export function buildInsights(txs: Tx[], idx: CatIndex, month: string, todayISO: string): Insight[] {
  const out: Insight[] = [];
  const s = summarizeMonth(txs, idx, month);
  const list = txsOfMonth(txs, month);
  if (list.length === 0) return out;
  const isCurrent = monthOf(todayISO) === month;
  const prevName = monthName(addMonths(month, -1));

  // 1. por clasificar: es lo único que pide algo de ti
  const pending = pendingGroups(txs, idx, month);
  if (pending.length > 0) {
    const n = pending.reduce((a, p) => a + p.txs.length, 0);
    const big = pending[0];
    out.push({
      id: 'triage', tone: 'warn', icon: 'CircleHelp',
      title: n === 1 ? '1 movimiento sin clasificar' : `${n} movimientos sin clasificar`,
      body: `El mayor: ${big.merchant}, ${money0(Math.abs(big.amount))}. Se resuelven en un momento.`,
      action: { label: 'Clasificar ahora', triage: true },
    });
  }

  // 2. cuánto puedes gastar al día y seguir en positivo
  const daysLeft = isCurrent ? daysInMonth(month) - dayOfMonth(todayISO) : 0;
  if (isCurrent && daysLeft > 0 && s.income > 0) {
    if (s.net > 0) {
      out.push({
        id: 'daily', tone: 'good', icon: 'Wallet',
        title: `${money0(Math.floor(s.net / daysLeft))} al día`,
        body: `Es lo que puedes gastar los ${daysLeft} días que quedan y cerrar ${monthName(month)} sin pasarte de lo ingresado.`,
      });
    } else {
      out.push({
        id: 'daily', tone: 'warn', icon: 'TrendingUp',
        title: `Vas ${money0(-s.net)} por encima`,
        body: `Este mes llevas gastado más de lo que has ingresado, y quedan ${daysLeft} días.`,
      });
    }
  }

  // 3. ritmo frente al mes anterior
  const pace = spendingPace(txs, idx, month, todayISO);
  if (pace.deltaVsPrevious !== null && Math.abs(pace.deltaVsPrevious) >= 2000) {
    const less = pace.deltaVsPrevious < 0;
    out.push({
      id: 'pace', tone: less ? 'good' : 'warn', icon: less ? 'TrendingUp' : 'Flame',
      title: `${money0(Math.abs(pace.deltaVsPrevious))} ${less ? 'menos' : 'más'} que en ${prevName}`,
      body: `A estas mismas alturas del mes.${pace.projected !== null ? ` Si sigues así cerrarás en torno a ${money0(pace.projected)}.` : ''}`,
      action: { label: 'Ver el ritmo', route: 'analisis' },
    });
  }

  // 4. cuánto te quedas
  if (s.income > 0 && (!isCurrent || daysLeft === 0 || out.every((i) => i.id !== 'daily'))) {
    const rate = s.net / s.income;
    out.push({
      id: 'rate', tone: rate >= 0.1 ? 'good' : rate >= 0 ? 'info' : 'warn', icon: 'PiggyBank',
      title: rate >= 0 ? `Te quedas con el ${pct(rate)}` : 'Gastas más de lo que entra',
      body: rate >= 0
        ? `De ${money0(s.income)} ingresados has gastado ${money0(s.expense)}: ahorras ${money0(s.net)}.`
        : `Has ingresado ${money0(s.income)} y gastado ${money0(s.expense)}.`,
      action: { label: 'Ver la previsión', route: 'ahorro' },
    });
  }

  // 5. tu costumbre del mes: el comercio al que más veces has ido
  const visits = new Map<string, { name: string; count: number; amount: number }>();
  let biggest: Tx | null = null;
  const spends: number[] = [];
  for (const t of list) {
    if (kindOf(idx, t) !== 'expense' || t.amount >= 0) continue;
    const isCard = Boolean(t.card) || t.source === 'applepay';
    if (isCard) {
      const key = normalize(t.merchant);
      const v = visits.get(key) ?? { name: t.merchant, count: 0, amount: 0 };
      v.count++;
      v.amount += -t.amount;
      visits.set(key, v);
      spends.push(-t.amount);
      if (!biggest || t.amount < biggest.amount) biggest = t;
    }
  }
  const habit = [...visits.values()].sort((a, b) => b.count - a.count)[0];
  if (habit && habit.count >= 5) {
    out.push({
      id: 'habit', tone: 'info', icon: 'Store',
      title: `${habit.count} veces en ${habit.name}`,
      body: `${money0(habit.amount)} en total, unos ${money0(Math.round(habit.amount / habit.count))} cada vez.`,
      action: { label: 'Ver esos pagos', filter: { query: habit.name } },
    });
  }

  // 6. el pago que se sale de lo normal
  spends.sort((a, b) => a - b);
  const median = spends.length ? spends[Math.floor(spends.length / 2)] : 0;
  if (biggest && -biggest.amount >= 10000 && -biggest.amount >= median * 4) {
    out.push({
      id: 'biggest', tone: 'info', icon: 'Star',
      title: `Tu pago más grande: ${money0(-biggest.amount)}`,
      body: `${biggest.merchant}. Tu pago normal con tarjeta ronda los ${money0(median)}.`,
      action: { label: 'Verlo', filter: { query: biggest.merchant } },
    });
  }

  // 7. suscripciones: poco cada una, bastante al año
  const subs = s.groups.find((g) => g.id === 'g-suscripciones');
  if (subs && subs.count >= 2 && subs.amount >= 1500) {
    out.push({
      id: 'subs', tone: 'info', icon: 'Repeat',
      title: `${money0(subs.amount)} en suscripciones`,
      body: `${subs.count} cargos este mes. Si se repiten todos los meses son ${money0(subs.amount * 12)} al año.`,
      action: { label: 'Ver cuáles', filter: { groupId: 'g-suscripciones' } },
    });
  }

  return out.slice(0, 6);
}
