import { describe, expect, it } from 'vitest';
import { defaultCategories } from '../../shared/defaults.ts';
import type { Tx } from '../../shared/types.ts';
import { buildFlow, pathTo } from './flow.ts';
import { buildInsights, guessCategories, pendingGroups } from './insights.ts';
import { indexCategories } from './stats.ts';

const idx = indexCategories(defaultCategories());
let n = 0;
const tx = (date: string, amount: number, merchant: string, categoryId: string | null, extra: Partial<Tx> = {}): Tx => ({
  id: `t${n++}`, date, amount, merchant, categoryId, source: 'import', updatedAt: 1, ...extra,
});

const data: Tx[] = [
  tx('2026-11-05', 300000, 'Empresa SL', 'c-nomina'),
  tx('2026-11-01', 1000, 'Intereses', 'c-intereses'),
  tx('2026-11-08', 4000, 'Marta', null),
  tx('2026-11-04', -90000, 'Casero', null),
  tx('2026-11-02', -4000, 'Súper Uno', 'c-super', { card: true }),
  tx('2026-11-09', -6000, 'Súper Uno', 'c-super', { card: true }),
  tx('2026-11-10', -3000, 'Bar Dos', 'c-restaurantes', { card: true }),
  tx('2026-11-11', -2000, 'Mercado', 'g-comida', { card: true }),
  tx('2026-11-12', -1200, 'Cine', 'g-ocio', { card: true }),
  tx('2026-11-13', -50000, 'Compra ETF', 'g-inversion'),
  tx('2026-11-14', 1500, 'Súper Uno', 'c-super', { card: true }), // devolución
  tx('2026-10-20', -9999, 'Otro mes', 'c-super'),
];

describe('buildFlow', () => {
  const flow = buildFlow(data, idx, '2026-11');

  it('cuadra con el resumen del mes y deja fuera lo que no cuenta', () => {
    expect(flow.income).toBe(305000);
    expect(flow.expense).toBe(90000 + 4000 + 6000 + 3000 + 2000 + 1200 - 1500);
    expect(flow.net).toBe(flow.income - flow.expense);
    expect([...flow.byId.keys()].some((id) => id.includes('g-inversion'))).toBe(false);
  });

  it('el centro tiene dos ramas: ingresos y gastos', () => {
    expect(flow.root.children.map((c) => c.id)).toEqual(['in', 'out']);
    expect(flow.byId.get('in')!.children.map((c) => [c.name, c.amount])).toEqual([
      ['Nómina', 300000], ['Sin clasificar', 4000], ['Intereses y dividendos', 1000],
    ]);
  });

  it('los gastos se ordenan de mayor a menor, con lo que está sin clasificar a la vista', () => {
    const out = flow.byId.get('out')!;
    expect(out.children.map((c) => c.name)).toEqual(['Sin clasificar', 'Comida', 'Ocio']);
    expect(out.children.reduce((a, c) => a + c.amount, 0)).toBe(flow.expense);
    expect(out.children[0].share).toBeCloseTo(90000 / flow.expense);
  });

  it('un grupo se abre en subcategorías y estas en comercios; lo suelto del grupo también tiene nodo', () => {
    const comida = flow.byId.get('out/g-comida')!;
    expect(comida.children.map((c) => [c.name, c.amount])).toEqual([
      ['Supermercado', 8500], ['Restaurantes', 3000], ['Sin subcategoría', 2000],
    ]);
    const supermercado = comida.children[0];
    expect(supermercado.children.map((c) => [c.name, c.amount, c.count])).toEqual([['Súper Uno', 8500, 3]]);
    expect(supermercado.filter).toEqual({ categoryId: 'c-super' });
    expect(comida.children[2].filter).toEqual({ categoryId: 'g-comida' });
  });

  it('un grupo sin subcategorías se abre directamente en comercios', () => {
    expect(flow.byId.get('out/g-ocio')!.children.map((c) => c.kind)).toEqual(['merchant']);
  });

  it('pathTo da el camino desde el centro', () => {
    expect(pathTo(flow, 'out/g-comida/c-super')).toEqual(['root', 'out', 'out/g-comida', 'out/g-comida/c-super']);
    expect(pathTo(flow, 'no-existe')).toEqual([]);
  });

  it('con muchos comercios, la cola se agrupa', () => {
    const many = Array.from({ length: 9 }, (_, i) => tx('2026-09-03', -(1000 + i * 100), `Tienda ${i}`, 'g-ocio'));
    const f = buildFlow(many, idx, '2026-09');
    const kids = f.byId.get('out/g-ocio')!.children;
    expect(kids.length).toBe(7);
    expect(kids[6].name).toBe('3 más');
    expect(kids.reduce((a, c) => a + c.amount, 0)).toBe(f.expense);
  });

  it('un mes vacío no tiene ramas', () => {
    expect(buildFlow(data, idx, '2025-01').root.children).toEqual([]);
  });
});

describe('avisos', () => {
  it('agrupa lo pendiente por comercio, lo más gordo primero', () => {
    const pending = pendingGroups(data, idx, '2026-11');
    expect(pending.map((p) => [p.merchant, p.amount, p.txs.length])).toEqual([['Casero', -90000, 1], ['Marta', 4000, 1]]);
  });

  it('propone categorías con sentido según el tipo de movimiento', () => {
    const [rent, friend] = pendingGroups(data, idx, '2026-11');
    expect(guessCategories(rent, idx)[0]).toBe('c-alquiler'); // transferencia grande a una persona
    expect(guessCategories(friend, idx)[0]).toBe('c-bizum'); // dinero que te manda alguien
    const card = { key: 'x', merchant: 'Sitio Raro', amount: -1500, txs: [tx('2026-11-20', -1500, 'Sitio Raro', null, { card: true })] };
    expect(guessCategories(card, idx)).toContain('c-restaurantes');
  });

  it('avisa de lo pendiente, del margen diario y de cuánto te quedas', () => {
    const mid = buildInsights(data, idx, '2026-11', '2026-11-15');
    expect(mid[0]).toMatchObject({ id: 'triage', title: '2 movimientos sin clasificar', action: { triage: true } });
    const daily = mid.find((i) => i.id === 'daily')!;
    expect(daily.tone).toBe('good');
    expect(daily.title).toMatch(/al día$/);
    const closed = buildInsights(data, idx, '2026-11', '2026-12-03');
    expect(closed.find((i) => i.id === 'rate')!.title).toMatch(/^Te quedas con el/);
    expect(closed.some((i) => i.id === 'daily')).toBe(false);
  });

  it('detecta la costumbre del mes y el pago que se sale de lo normal', () => {
    const habits: Tx[] = [
      ...Array.from({ length: 6 }, (_, i) => tx(`2026-08-${String(i + 1).padStart(2, '0')}`, -800, 'Café Fijo', 'c-cafes', { card: true })),
      tx('2026-08-20', -25000, 'Gimnasio', 'c-deporte', { card: true }),
      tx('2026-08-01', 200000, 'Empresa SL', 'c-nomina'),
    ];
    const list = buildInsights(habits, idx, '2026-08', '2026-09-02');
    expect(list.find((i) => i.id === 'habit')!.title).toBe('6 veces en Café Fijo');
    expect(list.find((i) => i.id === 'biggest')!.body).toMatch(/^Gimnasio/);
  });

  it('un mes sin movimientos no dice nada', () => {
    expect(buildInsights(data, idx, '2025-01', '2026-11-15')).toEqual([]);
  });
});

describe('reparto de hilos', () => {
  it('suma exacto, da al menos uno a quien tiene algo y nada a quien no', async () => {
    const { allot } = await import('../charts/FlowTree.tsx');
    expect(allot([50, 30, 20], 10)).toEqual([5, 3, 2]);
    const tiny = allot([1000, 1, 1, 0], 20);
    expect(tiny.reduce((a, b) => a + b, 0)).toBe(20);
    expect(tiny[1]).toBe(1);
    expect(tiny[2]).toBe(1);
    expect(tiny[3]).toBe(0);
    expect(allot([0, 0], 10)).toEqual([0, 0]);
    expect(allot([3, 3, 3], 10).reduce((a, b) => a + b, 0)).toBe(10);
  });
});
