import { describe, expect, it } from 'vitest';
import { defaultCategories } from '../../shared/defaults.ts';
import type { Tx } from '../../shared/types.ts';
import { detectRecurring, forecast, indexCategories, monthsToGoal, spendingPace, summarizeMonth, topMerchants } from './stats.ts';

const idx = indexCategories(defaultCategories());
let n = 0;
const tx = (date: string, amount: number, merchant: string, categoryId: string | null): Tx => ({
  id: `t${n++}`, date, amount, merchant, categoryId, source: 'manual', updatedAt: 1,
});

const data: Tx[] = [
  tx('2026-10-01', 180000, 'Nómina', 'c-nomina'),
  tx('2026-10-01', -70000, 'Alquiler', 'c-alquiler'),
  tx('2026-10-05', -5000, 'Mercadona', 'c-super'),
  tx('2026-10-20', -3000, 'Bar Pepe', 'c-cafes'),
  tx('2026-10-25', -20000, 'MSCI World', 'g-inversion'),
  tx('2026-11-01', 180000, 'Nómina', 'c-nomina'),
  tx('2026-11-01', -70000, 'Alquiler', 'c-alquiler'),
  tx('2026-11-03', -6000, 'Mercadona', 'c-super'),
  tx('2026-11-04', -2500, 'Zara', 'c-ropa'),
  tx('2026-11-06', 2500, 'Zara', 'c-ropa'), // devolución
  tx('2026-11-07', -1200, 'Tienda rara', null),
  tx('2026-11-08', 900, 'Bizum Ana', null),
];

describe('summarizeMonth', () => {
  const s = summarizeMonth(data, idx, '2026-11');
  it('suma ingresos y gastos, y las devoluciones restan gasto', () => {
    expect(s.income).toBe(180900);
    expect(s.expense).toBe(70000 + 6000 + 1200);
    expect(s.net).toBe(180900 - 77200);
  });
  it('agrupa por grupo y ordena de mayor a menor', () => {
    expect(s.groups.map((g) => g.id)).toEqual(['g-hogar', 'g-comida', '_none', 'g-ropa']);
    expect(s.groups[0].children[0].id).toBe('c-alquiler');
    expect(s.groups[3].amount).toBe(0);
  });
  it('la inversión no es gasto', () => {
    const oct = summarizeMonth(data, idx, '2026-10');
    expect(oct.expense).toBe(78000);
    expect(oct.invested).toBe(20000);
  });
  it('cuenta los movimientos sin clasificar', () => expect(s.uncategorized).toBe(2));
  it('reparte el gasto por día', () => {
    expect(s.daily[0]).toBe(70000);
    expect(s.daily[2]).toBe(6000);
    expect(s.daily.length).toBe(30);
  });
});

describe('spendingPace', () => {
  it('compara con el mes anterior a las mismas alturas y proyecta el cierre', () => {
    const p = spendingPace(data, idx, '2026-11', '2026-11-10');
    expect(p.throughDay).toBe(10);
    expect(p.current[9]).toBe(77200);
    expect(p.deltaVsPrevious).toBe(77200 - 75000);
    // del 11 al 31 de octubre se gastaron 30 € (el bar): eso es lo que se espera de aquí a fin de mes
    expect(p.projected).toBe(77200 + 3000);
  });
  it('un mes cerrado no tiene previsión', () => {
    const p = spendingPace(data, idx, '2026-10', '2026-11-10');
    expect(p.projected).toBeNull();
    expect(p.throughDay).toBe(31);
  });
});

describe('topMerchants', () => {
  it('ordena por gasto y descarta los que quedan a cero', () => {
    const top = topMerchants(data, idx, '2026-11');
    expect(top.map((m) => m.name)).toEqual(['Alquiler', 'Mercadona', 'Tienda rara']);
  });
});

describe('forecast', () => {
  const f = forecast(data, idx, '2026-11-10', { horizon: 3 });
  it('usa los meses cerrados para la media', () => {
    expect(f.basis.map((b) => b.month)).toEqual(['2026-10']);
    expect(f.avgNet).toBe(180000 - 78000);
  });
  it('acumula el histórico y proyecta', () => {
    expect(f.history.map((h) => h.total)).toEqual([102000, 102000 + 103700]);
    expect(f.projection[0]).toEqual({ month: '2026-12', total: 205700 + 102000 });
    expect(f.projection.length).toBe(3);
  });
  it('con el saldo real, el histórico son los saldos de cada fin de mes y se proyecta desde hoy', () => {
    const asked: string[] = [];
    const real = forecast(data, idx, '2026-11-10', { horizon: 2, balanceOf: (d) => { asked.push(d); return d === '2026-10-31' ? 500000 : 560000; } });
    expect(asked).toEqual(['2026-10-31', '2026-11-10']); // un mes cerrado se mira en su último día; el mes en curso, hoy
    expect(real.history.map((h) => h.total)).toEqual([500000, 560000]);
    expect(real.current).toBe(560000);
    expect(real.projection[0].total).toBe(560000 + real.avgNet);
  });
  it('monthsToGoal', () => {
    expect(monthsToGoal(1000, 5000, 1000)).toBe(4);
    expect(monthsToGoal(1000, 5000, 0)).toBeNull();
    expect(monthsToGoal(6000, 5000, 100)).toBe(0);
  });
});

describe('detectRecurring', () => {
  it('detecta cuotas mensuales estables', () => {
    const subs: Tx[] = ['2026-08', '2026-09', '2026-10', '2026-11'].flatMap((m) => [
      tx(`${m}-03`, -1299, 'Netflix', 'c-streaming'),
      tx(`${m}-05`, -4000, 'Mercadona', 'c-super'),
      tx(`${m}-15`, -5500, 'Mercadona', 'c-super'),
    ]);
    const r = detectRecurring(subs, idx, '2026-11');
    expect(r.map((x) => x.name)).toEqual(['Netflix']);
    expect(r[0].amount).toBe(1299);
  });
});

describe('dayDetails', () => {
  it('da cada día con sus pagos, el gasto neto y el color del grupo que más pesó', async () => {
    const { dayDetails } = await import('./stats.ts');
    const days = dayDetails(data, idx, '2026-11');
    expect(days.length).toBe(30);
    expect(days[0]).toMatchObject({ day: 1, spent: 70000, color: 3 }); // alquiler → Hogar
    expect(days[0].items.map((i) => i.tx.merchant)).toEqual(['Alquiler']); // la nómina no es un pago
    expect(days[3].items.length).toBe(1); // compra en Zara
    expect(days[5]).toMatchObject({ spent: -2500, items: [] }); // la devolución resta, pero no es un punto
    expect(days[6].color).toBe(0); // sin clasificar
  });
});
