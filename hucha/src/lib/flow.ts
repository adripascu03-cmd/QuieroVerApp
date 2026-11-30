// El mes como un árbol: de dónde entra el dinero y a dónde se va. Es lo que dibuja el mapa de nodos.
import { normalize } from '../../shared/text.ts';
import type { Tx } from '../../shared/types.ts';
import type { TxFilter } from './app.tsx';
import { NONE_ID, groupOf, kindOf, txsOfMonth, type CatIndex } from './stats.ts';

export interface FlowNode {
  id: string;
  /** 0 centro · 1 ingresos/gastos · 2 grupo o fuente · 3 subcategoría o comercio · 4 comercio */
  level: number;
  side: 'center' | 'in' | 'out';
  kind: 'root' | 'hub' | 'category' | 'merchant';
  name: string;
  icon: string;
  /** Tono de la paleta (0-8), o -1 para tinta neutra. */
  color: number;
  /** Céntimos, en positivo. */
  amount: number;
  count: number;
  /** Parte que supone dentro de su nodo padre. */
  share: number;
  budget?: number | null;
  /** Filtro para ver sus movimientos. */
  filter: TxFilter;
  /** Los movimientos que suma este nodo. */
  txs: Tx[];
  children: FlowNode[];
}

export interface Flow {
  root: FlowNode;
  income: number;
  expense: number;
  net: number;
  byId: Map<string, FlowNode>;
  parentOf: Map<string, string>;
}

const MAX_MERCHANTS = 6;

interface Bucket {
  amount: number;
  count: number;
  txs: Tx[];
}
const bucket = (): Bucket => ({ amount: 0, count: 0, txs: [] });
function add(b: Bucket, t: Tx, value: number) {
  b.amount += value;
  b.count++;
  b.txs.push(t);
}

/** Los comercios de un conjunto de movimientos, de mayor a menor; la cola se agrupa en un solo nodo. */
function merchants(
  txs: Tx[],
  sign: 1 | -1,
  parent: { id: string; level: number; side: 'center' | 'in' | 'out'; color: number; amount: number },
): FlowNode[] {
  const side = parent.side === 'in' ? 'in' : 'out';
  const map = new Map<string, { name: string; amount: number; count: number; txs: Tx[] }>();
  for (const t of txs) {
    const key = normalize(t.merchant) || '—';
    const m = map.get(key) ?? { name: t.merchant, amount: 0, count: 0, txs: [] };
    m.amount += t.amount * sign;
    m.count++;
    m.txs.push(t);
    map.set(key, m);
  }
  const sorted = [...map.entries()].filter(([, m]) => m.amount > 0).sort((a, b) => b[1].amount - a[1].amount);
  const top = sorted.slice(0, MAX_MERCHANTS);
  const rest = sorted.slice(MAX_MERCHANTS);
  const out: FlowNode[] = top.map(([key, m]) => ({
    id: `${parent.id}/m:${key}`, level: parent.level + 1, side, kind: 'merchant', name: m.name,
    icon: 'Store', color: parent.color, amount: m.amount, count: m.count,
    share: parent.amount > 0 ? m.amount / parent.amount : 0, filter: { query: m.name }, txs: m.txs, children: [],
  }));
  if (rest.length > 0) {
    const amount = rest.reduce((a, [, m]) => a + m.amount, 0);
    out.push({
      id: `${parent.id}/m:_otros`, level: parent.level + 1, side, kind: 'merchant',
      name: `${rest.length} más`, icon: 'Ellipsis', color: parent.color, amount,
      count: rest.reduce((a, [, m]) => a + m.count, 0),
      share: parent.amount > 0 ? amount / parent.amount : 0, filter: {}, txs: rest.flatMap(([, m]) => m.txs), children: [],
    });
  }
  return out;
}

export function buildFlow(txs: Tx[], idx: CatIndex, month: string): Flow {
  const list = txsOfMonth(txs, month);
  const outGroups = new Map<string, { total: Bucket; subs: Map<string, Bucket> }>();
  const inCats = new Map<string, Bucket>();
  let income = 0;
  let expense = 0;

  for (const t of list) {
    const kind = kindOf(idx, t);
    if (kind === 'neutral') continue;
    if (kind === 'income') {
      income += t.amount;
      const key = t.categoryId && idx.byId.has(t.categoryId) ? t.categoryId : NONE_ID;
      const b = inCats.get(key) ?? bucket();
      add(b, t, t.amount);
      inCats.set(key, b);
      continue;
    }
    expense += -t.amount;
    const g = groupOf(idx, t.categoryId);
    const gid = g?.id ?? NONE_ID;
    const entry = outGroups.get(gid) ?? { total: bucket(), subs: new Map<string, Bucket>() };
    add(entry.total, t, -t.amount);
    const cat = t.categoryId ? idx.byId.get(t.categoryId) : undefined;
    const subKey = cat?.parentId ? cat.id : '_general';
    const sb = entry.subs.get(subKey) ?? bucket();
    add(sb, t, -t.amount);
    entry.subs.set(subKey, sb);
    outGroups.set(gid, entry);
  }

  // ---- gastos
  const outChildren: FlowNode[] = [];
  for (const [gid, entry] of outGroups) {
    if (entry.total.amount <= 0) continue;
    const g = idx.byId.get(gid);
    const node: FlowNode = {
      id: `out/${gid}`, level: 2, side: 'out', kind: 'category',
      name: g?.name ?? 'Sin clasificar', icon: g?.icon ?? 'CircleHelp', color: g?.color ?? 0,
      amount: entry.total.amount, count: entry.total.count, share: expense > 0 ? entry.total.amount / expense : 0,
      budget: g?.budget ?? null, filter: { groupId: gid }, txs: entry.total.txs, children: [],
    };
    const realSubs = [...entry.subs.entries()].filter(([k, b]) => k !== '_general' && b.amount > 0);
    if (realSubs.length === 0) {
      // un grupo sin subcategorías se abre directamente en sus comercios
      node.children = merchants(entry.total.txs, -1, node);
    } else {
      for (const [key, b] of [...entry.subs.entries()].sort((a, c) => c[1].amount - a[1].amount)) {
        if (b.amount <= 0) continue;
        const c = key === '_general' ? undefined : idx.byId.get(key);
        const sub: FlowNode = {
          id: `${node.id}/${key}`, level: 3, side: 'out', kind: 'category',
          name: c?.name ?? 'Sin subcategoría', icon: c?.icon ?? node.icon, color: node.color,
          amount: b.amount, count: b.count, share: b.amount / node.amount, budget: c?.budget ?? null,
          filter: { categoryId: c?.id ?? gid }, txs: b.txs, children: [],
        };
        sub.children = merchants(b.txs, -1, sub);
        node.children.push(sub);
      }
    }
    outChildren.push(node);
  }
  outChildren.sort((a, b) => b.amount - a.amount);

  // ---- ingresos
  const inChildren: FlowNode[] = [];
  for (const [key, b] of inCats) {
    if (b.amount <= 0) continue;
    const c = key === NONE_ID ? undefined : idx.byId.get(key);
    const node: FlowNode = {
      id: `in/${key}`, level: 2, side: 'in', kind: 'category',
      name: c?.name ?? 'Sin clasificar', icon: c?.icon ?? 'CircleHelp', color: -1,
      amount: b.amount, count: b.count, share: income > 0 ? b.amount / income : 0,
      filter: c ? { categoryId: c.id } : { uncategorized: true, kind: 'income' }, txs: b.txs, children: [],
    };
    node.children = merchants(b.txs, 1, node);
    inChildren.push(node);
  }
  inChildren.sort((a, b) => b.amount - a.amount);

  const hubIn: FlowNode = {
    id: 'in', level: 1, side: 'in', kind: 'hub', name: 'Ingresos', icon: 'Wallet', color: -1,
    amount: Math.max(0, income), count: inChildren.reduce((a, n) => a + n.count, 0), share: 1,
    filter: { kind: 'income' }, txs: [], children: inChildren,
  };
  const hubOut: FlowNode = {
    id: 'out', level: 1, side: 'out', kind: 'hub', name: 'Gastos', icon: 'Receipt', color: -1,
    amount: Math.max(0, expense), count: outChildren.reduce((a, n) => a + n.count, 0), share: 1,
    filter: { kind: 'expense' }, txs: [], children: outChildren,
  };
  const root: FlowNode = {
    id: 'root', level: 0, side: 'center', kind: 'root', name: 'Balance', icon: 'PiggyBank', color: -1,
    amount: Math.abs(income - expense), count: list.length, share: 1, filter: {}, txs: [],
    children: [hubIn, hubOut].filter((h) => h.amount > 0),
  };

  const byId = new Map<string, FlowNode>();
  const parentOf = new Map<string, string>();
  const walk = (n: FlowNode) => {
    byId.set(n.id, n);
    for (const c of n.children) {
      parentOf.set(c.id, n.id);
      walk(c);
    }
  };
  walk(root);
  return { root, income, expense, net: income - expense, byId, parentOf };
}

/** El camino desde la raíz hasta un nodo, ambos incluidos. */
export function pathTo(flow: Flow, id: string): string[] {
  const path: string[] = [];
  let cur: string | undefined = id;
  while (cur && flow.byId.has(cur)) {
    path.unshift(cur);
    cur = flow.parentOf.get(cur);
  }
  return path;
}
