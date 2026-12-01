import { describe, expect, it } from 'vitest';
import { defaultCategories } from '../../shared/defaults.ts';
import type { Tx } from '../../shared/types.ts';
import { balanceAt, monthBalance } from './balance.ts';
import { indexCategories } from './stats.ts';

const idx = indexCategories(defaultCategories());
let n = 0;
const tx = (date: string, amount: number, merchant: string, categoryId: string | null): Tx => ({
  id: `b${n++}`, date, amount, merchant, categoryId, source: 'import', updatedAt: 1,
});

// El ejemplo tal cual: 3.000 ahorrados, entran 4.000, se gastan 2.000 → se acaba con 5.000.
const data: Tx[] = [
  tx('2026-10-20', -50000, 'Octubre', 'c-super'),
  tx('2026-11-05', 400000, 'Empresa', 'c-nomina'),
  tx('2026-11-06', -120000, 'Casero', 'c-alquiler'),
  tx('2026-11-15', -80000, 'Varios', 'c-compras'),
  tx('2026-11-20', -30000, 'ETF', 'g-inversion'),
  tx('2026-12-02', -10000, 'Diciembre', 'c-super'),
];
// «el 30 de noviembre tenía 4.700» (3.000 + 4.000 − 2.000 de gasto − 300 a inversión)
const anchor = { date: '2026-11-30', amount: 470000 };

describe('balanceAt', () => {
  it('reconstruye el saldo hacia atrás y hacia delante desde el dato que das', () => {
    expect(balanceAt(data, anchor, '2026-11-30')).toBe(470000);
    expect(balanceAt(data, anchor, '2026-10-31')).toBe(300000);
    expect(balanceAt(data, anchor, '2026-11-05')).toBe(700000);
    expect(balanceAt(data, anchor, '2026-10-19')).toBe(350000);
    expect(balanceAt(data, anchor, '2026-12-05')).toBe(460000);
  });
  it('sin ese dato cuenta desde cero', () => {
    expect(balanceAt(data, null, '2026-10-31')).toBe(-50000);
    expect(balanceAt(data, null, '2026-11-30')).toBe(120000);
  });
  it('lo que pagas el mismo día, después de anotar el saldo, también cuenta', () => {
    const noon = { date: '2026-12-02', time: '12:00', amount: 100000 };
    const day: Tx[] = [
      { ...tx('2026-12-02', -1500, 'Desayuno', 'c-super'), time: '09:10' },
      { ...tx('2026-12-02', -4000, 'Cena', 'c-super'), time: '21:30' },
      tx('2026-12-02', -700, 'Sin hora', 'c-super'),
    ];
    expect(balanceAt(day, noon, '2026-12-02')).toBe(96000);
    expect(balanceAt(day, noon, '2026-12-01')).toBe(102200);
    expect(balanceAt(day, noon, '2026-12-03')).toBe(96000);
  });
  it('importar movimientos antiguos después no descoloca el presente', () => {
    const more = [...data, tx('2026-09-01', 90000, 'Septiembre', 'c-nomina')];
    expect(balanceAt(more, anchor, '2026-11-30')).toBe(470000);
    expect(balanceAt(more, anchor, '2026-08-31')).toBe(260000);
  });
});

describe('monthBalance', () => {
  const m = monthBalance(data, idx, '2026-11', '2026-12-01', anchor);
  it('con cuánto empiezas y con cuánto acabas', () => {
    expect(m.start).toBe(300000);
    expect(m.end).toBe(470000);
    expect(m.known).toBe(true);
  });
  it('lo que entra, lo que sale y lo que solo cambia de sitio', () => {
    expect(m.income).toBe(400000);
    expect(m.expense).toBe(200000);
    expect(m.moved).toBe(-30000);
    expect(m.start + m.income - m.expense + m.moved).toBe(m.end);
  });
  it('el saldo día a día y el día de la recarga', () => {
    expect(m.daily.length).toBe(30);
    expect(m.daily[3]).toBe(300000);
    expect(m.daily[4]).toBe(700000);
    expect(m.daily[5]).toBe(580000);
    expect(m.payday).toEqual({ day: 5, amount: 400000, merchant: 'Empresa' });
  });
  it('en el mes en curso llega hasta hoy', () => {
    const dec = monthBalance(data, idx, '2026-12', '2026-12-03', anchor);
    expect(dec.throughDay).toBe(3);
    expect(dec.daily).toEqual([470000, 460000, 460000]);
    expect(dec.start).toBe(470000);
    expect(dec.payday).toBeNull();
  });
});
