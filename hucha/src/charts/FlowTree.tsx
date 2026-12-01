// El mes dibujado como un haz de hilos. Arriba, de dónde entra el dinero; los hilos se juntan en el
// centro (el mes) y se abren hacia cada grupo de gasto con su color; de cada grupo cuelgan sus
// movimientos como puntos: cada punto es un pago, más grande cuanto mayor fue.
// Al tocar un grupo, el dibujo se queda solo con él y lo abre en subcategorías o comercios.
import { forceCollide, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { useMemo } from 'react';
import type { Tx } from '../../shared/types.ts';
import type { Flow, FlowNode } from '../lib/flow.ts';
import { money, money0 } from '../lib/format.ts';
import { useWidth } from '../lib/hooks.ts';
import { iconFor, onSeriesVar, seriesVar } from '../lib/icons.ts';

interface Line { id: string; d: string; color: number; gradient: boolean; delay: number }
interface Twig { id: string; d: string; color: number }
interface Dot { id: string; x: number; y: number; r: number; color: number; tx: Tx; value: number; /** nodo del que cuelga */ node: string }
interface Knot {
  id: string;
  x: number;
  y: number;
  r: number;
  color: number;
  icon?: string;
  /** hueco (fuentes de ingreso, ahorro) o relleno (gastos) */
  hollow: boolean;
  /** las fuentes se dibujan como una barra fina del ancho de su haz, no como un círculo */
  bar?: number;
  /** nodo del árbol al que lleva al tocarlo */
  target?: FlowNode;
  label?: { name: string; amount: string; at: 'above' | 'below' | 'right'; strong?: boolean };
  aria: string;
}
interface Scene {
  key: string;
  gradientFrom: number;
  gradientTo: number;
  lines: Line[];
  twigs: Twig[];
  dots: Dot[];
  knots: Knot[];
  pulses: { d: string; dur: number; begin: number }[];
  caption?: { x: number; y: number; text: string };
  /** alto que necesita el dibujo, si es menos que el disponible */
  height?: number;
}

interface Leaf extends SimulationNodeDatum {
  id: string;
  node: string;
  tx: Tx;
  value: number;
  gx: number;
  fromX: number;
  fromY: number;
  color: number;
  r: number;
  x: number;
  y: number;
}

const colorVar = (c: number) => (c < 0 ? 'var(--ink)' : seriesVar(c));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const short = (name: string, max: number) => (name.length > max ? `${name.slice(0, max - 1).trimEnd()}…` : name);

/** Reparte `total` hilos según los pesos: al menos uno para quien tenga algo, y que sumen exacto. */
export function allot(weights: number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + Math.max(0, b), 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (Math.max(0, w) / sum) * total);
  const out = raw.map((r, i) => (weights[i] > 0 ? Math.max(1, Math.floor(r)) : 0));
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).filter((o) => weights[o.i] > 0).sort((a, b) => b.frac - a.frac);
  for (let k = 0; left > 0 && order.length > 0; k++, left--) out[order[k % order.length].i]++;
  while (left < 0) {
    const j = out.indexOf(Math.max(...out));
    if (out[j] <= 1) break;
    out[j]--;
    left++;
  }
  return out;
}

/** El mayor en el centro y los demás alternando a los lados: el dibujo queda equilibrado. */
function centerOut<T>(sortedDesc: T[]): T[] {
  const out: T[] = [];
  sortedDesc.forEach((item, i) => (i % 2 === 0 ? out.push(item) : out.unshift(item)));
  return out;
}

const valueOf = (t: Tx, side: FlowNode['side']) => (side === 'in' ? t.amount : -t.amount);

/** Coloca los puntos bajo su nodo sin que se pisen y devuelve también la rama que llega a cada uno. */
function scatter(
  groups: { id: string; x: number; fromY: number; color: number; side: FlowNode['side']; txs: Tx[] }[],
  box: { left: number; right: number; top: number; bottom: number },
): { dots: Dot[]; twigs: Twig[] } {
  let leaves: Leaf[] = [];
  for (const g of groups) {
    g.txs
      .map((t) => ({ t, v: valueOf(t, g.side) }))
      .filter((x) => x.v > 0)
      .sort((a, b) => b.v - a.v)
      .forEach(({ t, v }, i) => {
        leaves.push({
          id: `${g.id}:${t.id}`, node: g.id, tx: t, value: v, gx: g.x, fromX: g.x, fromY: g.fromY, color: g.color, r: 2,
          x: g.x + ((i % 5) - 2) * 5, y: box.top + 6 + Math.floor(i / 5) * 7,
        });
      });
  }
  // con muchísimos movimientos se dibujan los 260 mayores: el resto serían motas
  if (leaves.length > 260) leaves = leaves.sort((a, b) => b.value - a.value).slice(0, 260);
  if (leaves.length === 0 || box.bottom - box.top < 20) return { dots: [], twigs: [] };
  const max = Math.max(...leaves.map((l) => l.value));
  const room = Math.sqrt(((box.right - box.left) * (box.bottom - box.top)) / leaves.length);
  const rMax = clamp(room * 0.5, 4, 11);
  for (const l of leaves) l.r = 1.7 + (rMax - 1.7) * Math.pow(l.value / max, 0.5);

  const sim = forceSimulation(leaves)
    .stop()
    .force('x', forceX<Leaf>((d) => d.gx).strength(0.085))
    .force('y', forceY<Leaf>(box.top + (box.bottom - box.top) * 0.4).strength(0.03))
    .force('hit', forceCollide<Leaf>((d) => d.r + 1.5).iterations(3));
  for (let i = 0; i < 220; i++) {
    sim.tick();
    for (const l of leaves) {
      l.x = clamp(l.x, box.left + l.r, box.right - l.r);
      l.y = clamp(l.y, box.top + l.r, box.bottom - l.r);
    }
  }
  const dots: Dot[] = leaves.map((l) => ({ id: l.id, x: l.x, y: l.y, r: l.r, color: l.color, tx: l.tx, value: l.value, node: l.node }));
  const twigs: Twig[] = leaves.map((l) => {
    const mid = (l.fromY + l.y) / 2;
    return {
      id: l.id, color: l.color,
      d: `M${l.fromX.toFixed(1)},${l.fromY.toFixed(1)}C${l.fromX.toFixed(1)},${mid.toFixed(1)} ${l.x.toFixed(1)},${mid.toFixed(1)} ${l.x.toFixed(1)},${(l.y - l.r).toFixed(1)}`,
    };
  });
  return { dots, twigs };
}

/**
 * Los movimientos de un nodo sin partes (un comercio), en fila: de mayor a menor, como cuentas
 * ensartadas en hilos. Cada fila va centrada bajo el nodo.
 */
function strung(node: FlowNode, W: number, fromY: number): { dots: Dot[]; twigs: Twig[]; trunk: string; bottom: number } {
  const pad = 22;
  const gap = 6;
  const items = node.txs
    .map((t) => ({ t, v: valueOf(t, node.side) }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, 150);
  if (items.length === 0) return { dots: [], twigs: [], trunk: '', bottom: fromY };
  const max = items[0].v;
  const rMax = items.length > 60 ? 8 : items.length > 14 ? 11 : 13;
  const rOf = (v: number) => 2.6 + (rMax - 2.6) * Math.sqrt(v / max);
  const rows: { t: Tx; v: number; r: number }[][] = [[]];
  let used = 0;
  for (const it of items) {
    const r = rOf(it.v);
    if (used + r * 2 + gap > W - pad * 2 && rows[rows.length - 1].length > 0) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push({ ...it, r });
    used += r * 2 + gap;
  }
  const rowH = rMax * 2 + 12;
  const y0 = fromY + 30 + rMax;
  const dots: Dot[] = [];
  const twigs: Twig[] = [];
  rows.forEach((row, k) => {
    const y = y0 + k * rowH;
    const total = row.reduce((a, b) => a + b.r * 2 + gap, -gap);
    let x = W / 2 - total / 2;
    for (const b of row) {
      dots.push({ id: `${node.id}:${b.t.id}`, node: node.id, x: x + b.r, y, r: b.r, color: node.color, tx: b.t, value: b.v });
      x += b.r * 2 + gap;
    }
    const half = Math.max(total / 2, 10);
    twigs.push({ id: `rail${k}`, color: node.color, d: `M${(W / 2 - half).toFixed(1)},${y}L${(W / 2 + half).toFixed(1)},${y}` });
  });
  const lastY = y0 + (rows.length - 1) * rowH;
  return { dots, twigs, trunk: `M${(W / 2).toFixed(1)},${fromY}L${(W / 2).toFixed(1)},${lastY}`, bottom: lastY + rMax };
}

// ------------------------------------------------------------------ vista general: entra → mes → sale

interface End { name: string; amount: number; color: number; icon?: string; node?: FlowNode; save?: boolean; deficit?: boolean }

function overview(flow: Flow, W: number, H: number, monthLabel: string): Scene {
  const pad = 18;
  const inner = W - pad * 2;
  const cx = W / 2;
  const yIn = 50;
  const yWaist = Math.round(H * 0.3);
  const yOut = Math.round(H * 0.52);
  const half = 12;
  const income = Math.max(0, flow.income);
  const expense = Math.max(0, flow.expense);

  // de dónde entra
  const inNodes = flow.byId.get('in')?.children ?? [];
  let sources: End[] = inNodes.slice(0, 3).map((n) => ({ name: n.name, amount: n.amount, color: -1, icon: n.icon, node: n }));
  if (inNodes.length > 3) {
    sources.push({ name: 'Otros ingresos', amount: inNodes.slice(3).reduce((a, n) => a + n.amount, 0), color: -1, icon: 'HandCoins' });
  }
  if (expense > income) sources.push({ name: 'De tus ahorros', amount: expense - income, color: -1, icon: 'PiggyBank', deficit: true });
  sources = centerOut(sources.sort((a, b) => b.amount - a.amount));

  // a dónde va
  const outNodes = flow.byId.get('out')?.children ?? [];
  let dests: End[] = outNodes.slice(0, 10).map((n) => ({ name: n.name, amount: n.amount, color: n.color, icon: n.icon, node: n }));
  dests = centerOut(dests);
  if (income > expense) dests.push({ name: 'Ahorro', amount: income - expense, color: -1, icon: 'PiggyBank', save: true });

  const L = clamp(Math.round(inner / 4.2), 46, 120);
  const nDest = allot(dests.map((d) => d.amount), L);
  const nSrc = allot(sources.map((s) => s.amount), L);

  // posiciones
  // arriba los hilos salen separados y se van juntando, como en un haz que se estrecha
  // con muchas fuentes se separan más, para que quepan sus nombres
  const between = sources.length >= 4 ? 58 : sources.length === 3 ? 42 : 30;
  const gapS = clamp((inner * 0.8 - between * (sources.length - 1)) / L, 1.2, 3.4);
  const widthS = nSrc.map((n) => Math.max(6, (n - 1) * gapS));
  const totalS = widthS.reduce((a, b) => a + b, 0) + between * (sources.length - 1);
  let at = cx - totalS / 2;
  const xs = widthS.map((w) => {
    const x = at + w / 2;
    at += w + between;
    return x;
  });
  const minW = 30;
  const widths = nDest.map((n) => Math.max(minW, (inner * n) / L));
  const fit = inner / widths.reduce((a, b) => a + b, 0);
  let acc = pad;
  const xd = widths.map((w) => {
    const x = acc + (w * fit) / 2;
    acc += w * fit;
    return x;
  });
  const gapW = Math.min(2.5, (inner * 0.36) / L);

  // cada hilo: en el centro van ordenados por destino; arriba, mezclados entre las fuentes
  const destOf: number[] = [];
  nDest.forEach((n, i) => { for (let k = 0; k < n; k++) destOf.push(i); });
  const pool: number[] = [];
  nSrc.forEach((n, j) => { for (let k = 0; k < n; k++) pool.push(j); });
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  let step = Math.max(1, Math.round(L * 0.382));
  while (gcd(step, L) !== 1) step++;
  const srcOf = destOf.map((_, i) => pool[(i * step) % L] ?? 0);

  const rankSrc = new Array<number>(L).fill(0);
  const seenSrc = sources.map(() => 0);
  const rankDest = new Array<number>(L).fill(0);
  const seenDest = dests.map(() => 0);
  for (let i = 0; i < L; i++) {
    rankSrc[i] = seenSrc[srcOf[i]]++;
    rankDest[i] = seenDest[destOf[i]]++;
  }

  const lines: Line[] = [];
  const pulses: Scene['pulses'] = [];
  for (let i = 0; i < L; i++) {
    const s = srcOf[i];
    const dIdx = destOf[i];
    const gapD = Math.min(2, 20 / Math.max(1, nDest[dIdx]));
    const sx = xs[s] + (rankSrc[i] - (nSrc[s] - 1) / 2) * gapS;
    const wx = cx + (i - (L - 1) / 2) * gapW;
    const dx = xd[dIdx] + (rankDest[i] - (nDest[dIdx] - 1) / 2) * gapD;
    const y0 = yIn + 3;
    const a = (yWaist - half - y0) * 0.55;
    const y2 = yWaist + half;
    const y3 = yOut - 11;
    const mid = (y2 + y3) / 2;
    const d =
      `M${sx.toFixed(1)},${y0}C${sx.toFixed(1)},${(y0 + a).toFixed(1)} ${wx.toFixed(1)},${(yWaist - half - a).toFixed(1)} ${wx.toFixed(1)},${yWaist - half}` +
      `L${wx.toFixed(1)},${y2}C${wx.toFixed(1)},${mid.toFixed(1)} ${dx.toFixed(1)},${mid.toFixed(1)} ${dx.toFixed(1)},${y3}`;
    lines.push({ id: `l${i}`, d, color: dests[dIdx].color, gradient: true, delay: Math.abs(i - L / 2) * 5 });
    if (i % Math.ceil(L / 10) === Math.floor(L / 20)) pulses.push({ d, dur: 3.4 + (i % 5) * 0.35, begin: (i % 7) * 0.45 });
  }

  const knots: Knot[] = [];
  sources.forEach((s, j) => {
    knots.push({
      id: `s${j}`, x: xs[j], y: yIn, r: 4, color: -1, hollow: true, target: s.node, bar: widthS[j],
      label: { name: short(s.name, sources.length > 3 ? 9 : sources.length === 3 ? 12 : sources.length === 2 ? 16 : 24), amount: money0(s.amount), at: 'above' },
      aria: `${s.name}: ${money(s.amount)}`,
    });
  });
  dests.forEach((d, i) => {
    knots.push({
      id: `d${i}`, x: xd[i], y: yOut, r: 10.5, color: d.color, icon: d.icon, hollow: Boolean(d.save), target: d.node,
      label: d.save ? { name: 'Ahorro', amount: money0(d.amount), at: 'below' } : undefined,
      aria: `${d.name}: ${money(d.amount)}`,
    });
  });

  const { dots, twigs } = scatter(
    dests.flatMap((d, i) => (d.node ? [{ id: d.node.id, x: xd[i], fromY: yOut + 11, color: d.color, side: 'out' as const, txs: d.node.txs }] : [])),
    { left: pad - 8, right: W - pad + 8, top: yOut + 30, bottom: H - 8 },
  );

  return {
    key: 'overview', gradientFrom: yIn, gradientTo: yWaist, lines, twigs, dots, knots, pulses,
    caption: { x: cx + ((L - 1) / 2) * gapW + 12, y: yWaist + 4, text: monthLabel },
  };
}

// ------------------------------------------------------------------ un nodo abierto: él, sus partes y sus movimientos

function focus(node: FlowNode, weight: number, W: number, H: number): Scene {
  const pad = 18;
  const inner = W - pad * 2;
  const cx = W / 2;
  const yX = 54;
  const kids = node.children.filter((k) => k.amount > 0).slice(0, 8);
  const n = clamp(Math.round(weight * 70), 4, 26);
  const lines: Line[] = [];
  const pulses: Scene['pulses'] = [];
  const knots: Knot[] = [];

  // el tronco baja desde arriba: es su parte del haz
  for (let k = 0; k < n; k++) {
    const x0 = cx + (k - (n - 1) / 2) * 2.4;
    const x1 = cx + (k - (n - 1) / 2) * 1.2;
    const d = `M${x0.toFixed(1)},-6C${x0.toFixed(1)},${(yX * 0.45).toFixed(1)} ${x1.toFixed(1)},${(yX * 0.5).toFixed(1)} ${x1.toFixed(1)},${yX - 13}`;
    lines.push({ id: `t${k}`, d, color: node.color, gradient: false, delay: k * 6 });
  }
  knots.push({
    id: 'x', x: cx, y: yX, r: 12.5, color: node.color, icon: node.icon, hollow: node.color < 0,
    label: { name: short(node.name, 20), amount: money(node.amount), at: 'right', strong: true },
    aria: `${node.name}: ${money(node.amount)}`,
  });

  // un comercio no se abre en más partes: sus pagos se ponen en fila, de mayor a menor
  if (kids.length === 0) {
    const row = strung(node, W, yX + 13);
    if (row.trunk) lines.push({ id: 'trunk', d: row.trunk, color: node.color, gradient: false, delay: 140 });
    return {
      key: `focus:${node.id}`, gradientFrom: 0, gradientTo: 1, lines, twigs: row.twigs, dots: row.dots, knots, pulses,
      height: Math.max(150, row.bottom + 18),
    };
  }

  // cada parte en su columna; si son muchas van en zigzag (una arriba, otra abajo) para que quepan los nombres
  const order = centerOut(kids);
  const twoRows = order.length > 4 || (W < 480 && order.length > 2);
  const y1 = yX + clamp(H * 0.2, 78, 120);
  const y2 = y1 + 62;
  const perRow = twoRows ? Math.ceil(order.length / 2) : order.length;
  const place = order.map((kid, i) => {
    const row = twoRows ? i % 2 : 0;
    const x = pad + (inner * (i + 0.5)) / order.length;
    return { kid, x: clamp(x, pad + 22, W - pad - 22), y: row === 0 ? y1 : y2, row };
  });

  const share = allot(order.map((k) => k.amount), Math.max(n, order.length));
  let used = 0;
  const totalThreads = share.reduce((a, b) => a + b, 0);
  place.forEach(({ kid, x, y }, i) => {
    for (let k = 0; k < share[i]; k++) {
      const x0 = cx + (used - (totalThreads - 1) / 2) * 1.2;
      const x1 = x + (k - (share[i] - 1) / 2) * 1.5;
      const ya = yX + 13;
      const yb = y - 9;
      const mid = (ya + yb) / 2;
      const d = `M${x0.toFixed(1)},${ya}C${x0.toFixed(1)},${mid.toFixed(1)} ${x1.toFixed(1)},${mid.toFixed(1)} ${x1.toFixed(1)},${yb}`;
      lines.push({ id: `c${i}-${k}`, d, color: node.color, gradient: false, delay: 120 + used * 5 });
      if (k === 0 && i % 2 === 0) pulses.push({ d, dur: 2.6 + (i % 3) * 0.4, begin: i * 0.3 });
      used++;
    }
    const nameMax = Math.max(9, Math.floor((inner / Math.max(1, perRow)) / 6.4));
    knots.push({
      id: kid.id, x, y, r: 7.5, color: node.color, hollow: node.color < 0, target: kid,
      label: { name: short(kid.name, nameMax), amount: money0(kid.amount), at: 'below' },
      aria: `${kid.name}: ${money(kid.amount)}`,
    });
  });

  const lastY = twoRows ? y2 : y1;
  const groups = place.map(({ kid, x, y }) => ({ id: kid.id, x, fromY: y + 40, color: node.color, side: node.side, txs: kid.txs }));
  // el dibujo ocupa lo que piden sus puntos, no todo el alto: debajo va la lista
  const top = lastY + 58;
  const bottom = Math.min(H - 8, top + clamp(Math.sqrt(node.count) * 23, 70, 210));
  const { dots, twigs } = scatter(groups, { left: pad - 8, right: W - pad + 8, top, bottom });

  return { key: `focus:${node.id}`, gradientFrom: 0, gradientTo: 1, lines, twigs, dots, knots, pulses, height: bottom + 10 };
}

// ------------------------------------------------------------------ dibujo

export function FlowTree({
  flow, path, onSelect, onPickTx, picked, monthLabel, height,
}: {
  flow: Flow;
  /** nodos abiertos, de la raíz al seleccionado */
  path: string[];
  onSelect: (id: string) => void;
  /** al tocar un punto: el movimiento y el nodo del que cuelga */
  onPickTx: (tx: Tx, nodeId: string) => void;
  /** el movimiento señalado: su punto lleva un anillo */
  picked?: string | null;
  monthLabel: string;
  /** alto disponible; un nodo abierto puede pedir menos */
  height: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const selected = flow.byId.get(path[path.length - 1]);
  const scene = useMemo(() => {
    if (width <= 0) return null;
    const total = Math.max(flow.income, flow.expense, 1);
    if (selected && selected.level >= 2) return focus(selected, selected.amount / total, width, height);
    return overview(flow, width, height, monthLabel);
  }, [flow, selected, width, height, monthLabel]);
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const colors = useMemo(() => [...new Set(scene?.lines.filter((l) => l.gradient).map((l) => l.color) ?? [])], [scene]);

  const h = scene?.height ? Math.min(scene.height, height) : height;
  return (
    <div ref={ref} className="relative w-full" style={{ height: h }}>
      {scene && (
        <svg key={scene.key} width={width} height={h} className="flow block select-none" role="group" aria-label="El dinero del mes: de dónde entra y a dónde va">
          <defs>
            {colors.map((c) => (
              <linearGradient key={c} id={`flow-g${c}`} gradientUnits="userSpaceOnUse" x1="0" y1={scene.gradientFrom} x2="0" y2={scene.gradientTo}>
                <stop offset="0" stopColor="var(--ink-2)" stopOpacity="0.5" />
                <stop offset="1" stopColor={colorVar(c)} />
              </linearGradient>
            ))}
          </defs>

          <g className="flow-lines" fill="none" strokeWidth="1" strokeLinecap="round">
            {scene.lines.map((l) => (
              <path
                key={l.id} d={l.d} pathLength={1} className="draw"
                stroke={l.gradient ? `url(#flow-g${l.color})` : colorVar(l.color)}
                style={{ animationDelay: `${l.delay}ms` }}
              />
            ))}
          </g>

          <g className="flow-twigs" fill="none" strokeWidth="0.75">
            {scene.twigs.map((t) => <path key={t.id} d={t.d} stroke={colorVar(t.color)} />)}
          </g>

          {!reduced && scene.pulses.map((p, i) => (
            <circle key={i} r="1.7" fill="var(--ink)" opacity="0">
              <animateMotion dur={`${p.dur}s`} begin={`${1 + p.begin}s`} repeatCount="indefinite" path={p.d} />
              <animate attributeName="opacity" values="0;0.95;0.95;0" keyTimes="0;0.12;0.85;1" dur={`${p.dur}s`} begin={`${1 + p.begin}s`} repeatCount="indefinite" />
            </circle>
          ))}

          <g className="flow-dots">
            {scene.dots.map((d, i) => (
              <g key={d.id} className="flow-dot" style={{ animationDelay: `${420 + (i % 60) * 9}ms` }} onClick={() => onPickTx(d.tx, d.node)}>
                <title>{`${d.tx.merchant} · ${money(d.value)}`}</title>
                <circle cx={d.x} cy={d.y} r={d.r + 4} fill="transparent" />
                <circle cx={d.x} cy={d.y} r={d.r} fill={colorVar(d.color)} />
                {picked === d.tx.id && <circle cx={d.x} cy={d.y} r={d.r + 3.5} fill="none" stroke="var(--ink)" strokeWidth="1.5" />}
              </g>
            ))}
          </g>

          {scene.caption && (
            <text x={scene.caption.x} y={scene.caption.y} className="flow-caption" fill="var(--ink-2)">{scene.caption.text}</text>
          )}

          {scene.knots.map((k) => {
            const Icon = k.icon ? iconFor(k.icon) : null;
            const tappable = Boolean(k.target);
            const size = Math.round(k.r * 1.15);
            return (
              <g
                key={k.id} className={`flow-knot ${tappable ? 'cursor-pointer' : ''}`}
                role={tappable ? 'button' : 'img'} tabIndex={tappable ? 0 : undefined} aria-label={tappable ? `${k.aria}. Abrir` : k.aria}
                onClick={() => k.target && onSelect(k.target.id)}
                onKeyDown={(e) => { if (k.target && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect(k.target.id); } }}
              >
                {tappable && <circle cx={k.x} cy={k.y} r={Math.max(20, k.r + 8)} fill="transparent" />}
                {k.bar !== undefined ? (
                  <line
                    x1={k.x - k.bar / 2 - 3} x2={k.x + k.bar / 2 + 3} y1={k.y} y2={k.y}
                    stroke="var(--ink)" strokeWidth="2" strokeLinecap="round"
                  />
                ) : (
                  <circle
                    cx={k.x} cy={k.y} r={k.r} className="flow-knot-mark"
                    fill={k.hollow ? 'var(--page)' : colorVar(k.color)} stroke={k.hollow ? 'var(--ink)' : 'var(--page)'} strokeWidth={k.hollow ? 1.5 : 2}
                  />
                )}
                {Icon && k.r >= 9 && (
                  <Icon
                    x={k.x - size / 2} y={k.y - size / 2} width={size} height={size} strokeWidth={2.1} aria-hidden="true"
                    style={{ color: k.hollow ? 'var(--ink)' : onSeriesVar(Math.max(0, k.color)) }}
                  />
                )}
                {k.label && (
                  <text
                    x={k.label.at === 'right' ? k.x + k.r + 9 : k.x}
                    y={k.label.at === 'above' ? k.y - k.r - (k.bar !== undefined ? 22 : 20) : k.label.at === 'below' ? k.y + k.r + 15 : k.y - 2}
                    textAnchor={k.label.at === 'right' ? 'start' : 'middle'}
                    className="flow-label"
                  >
                    <tspan fill="var(--ink)" fontWeight="600" fontSize={k.label.strong ? 14 : 11.5}>{k.label.name}</tspan>
                    <tspan x={k.label.at === 'right' ? k.x + k.r + 9 : k.x} dy={k.label.strong ? 16 : 13} fill="var(--ink-2)" fontSize={k.label.strong ? 12.5 : 11}>
                      {k.label.amount}
                    </tspan>
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
