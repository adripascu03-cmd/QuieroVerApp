import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db.ts';
import { deleteCategory, ensureSeed, importTxs, rememberMerchant, saveTx, setTxCategory } from './store.ts';

beforeEach(async () => {
  await Promise.all([db.txs.clear(), db.categories.clear(), db.rules.clear(), db.settings.clear()]);
  await ensureSeed();
});

const alive = async () => (await db.txs.toArray()).filter((t) => !t.deleted);

describe('guardar movimientos', () => {
  it('clasifica solo por el nombre del comercio', async () => {
    const id = await saveTx({ date: '2026-11-03', amount: -4235, merchant: 'Mercadona' });
    const t = await db.txs.get(id);
    expect(t).toMatchObject({ categoryId: 'c-super', manualCategory: false, dirty: 1, source: 'manual' });
  });
  it('respeta la categoría elegida a mano', async () => {
    const id = await saveTx({ date: '2026-11-03', amount: -4235, merchant: 'Mercadona', categoryId: 'c-regalos' });
    expect(await db.txs.get(id)).toMatchObject({ categoryId: 'c-regalos', manualCategory: true });
  });
});

describe('importar un extracto', () => {
  const rows = [
    { date: '2026-11-03', amount: -4235, description: 'MERCADONA AV. DEL PUERTO', externalId: 'tr:1' },
    { date: '2026-11-04', amount: -890, description: 'LS TOT BO SCP', externalId: 'tr:2', fallbackCategoryId: 'c-restaurantes' },
    { date: '2026-11-05', amount: -15000, description: 'Savings plan', merchant: 'Compra MSCI World', categoryId: 'g-inversion', externalId: 'tr:3' },
  ];

  it('añade, limpia nombres y clasifica (nombre, tipo de comercio o tipo de movimiento)', async () => {
    expect(await importTxs(rows)).toEqual({ added: 3, duplicates: 0, merged: 0 });
    const byHash = Object.fromEntries((await alive()).map((t) => [t.hash, t]));
    expect(byHash['tr:1']).toMatchObject({ merchant: 'Mercadona Av. del Puerto', categoryId: 'c-super', source: 'import' });
    expect(byHash['tr:2'].categoryId).toBe('c-restaurantes');
    expect(byHash['tr:3']).toMatchObject({ merchant: 'Compra MSCI World', categoryId: 'g-inversion' });
  });

  it('importar lo mismo otra vez no duplica', async () => {
    await importTxs(rows);
    expect(await importTxs(rows)).toEqual({ added: 0, duplicates: 3, merged: 0 });
    expect((await alive()).length).toBe(3);
  });

  it('un pago que ya entró por Apple Pay se une al del extracto en vez de duplicarse', async () => {
    const id = await saveTx({ date: '2026-11-03', amount: -4235, merchant: 'Mercadona', source: 'applepay', categoryId: 'c-regalos' });
    expect(await importTxs(rows)).toEqual({ added: 2, duplicates: 0, merged: 1 });
    const t = await db.txs.get(id);
    // conserva lo que ya tenías (nombre y categoría) y gana la huella del banco
    expect(t).toMatchObject({ merchant: 'Mercadona', categoryId: 'c-regalos', hash: 'tr:1', raw: 'MERCADONA AV. DEL PUERTO' });
    expect((await alive()).length).toBe(3);
  });

  it('dos pagos iguales el mismo día son dos pagos', async () => {
    const twice = [
      { date: '2026-11-06', amount: -150, description: 'EMT' },
      { date: '2026-11-06', amount: -150, description: 'EMT' },
    ];
    expect((await importTxs(twice)).added).toBe(2);
    expect((await importTxs(twice)).duplicates).toBe(2);
  });
});

describe('recordar un comercio', () => {
  it('crea la regla y recoloca los movimientos que ya había', async () => {
    const a = await saveTx({ date: '2026-11-01', amount: -890, merchant: 'LS Tot Bo SCP' });
    const b = await saveTx({ date: '2026-11-08', amount: -1200, merchant: 'LS Tot Bo SCP' });
    await setTxCategory(a, 'c-regalos');
    const moved = await rememberMerchant('LS Tot Bo SCP', 'c-restaurantes');
    expect(moved).toBe(2);
    expect((await db.txs.get(a))?.categoryId).toBe('c-restaurantes');
    expect((await db.txs.get(b))?.categoryId).toBe('c-restaurantes');
    const next = await saveTx({ date: '2026-11-09', amount: -700, merchant: 'ls tot bo scp' });
    expect((await db.txs.get(next))?.categoryId).toBe('c-restaurantes');
  });
});

describe('borrar categorías', () => {
  it('los movimientos de una subcategoría pasan a su grupo', async () => {
    const id = await saveTx({ date: '2026-11-01', amount: -500, merchant: 'Mercadona' });
    await deleteCategory('c-super');
    expect((await db.txs.get(id))?.categoryId).toBe('g-comida');
    expect((await db.categories.get('c-super'))?.deleted).toBe(true);
  });
  it('al borrar un grupo quedan sin clasificar', async () => {
    const id = await saveTx({ date: '2026-11-01', amount: -500, merchant: 'Mercadona' });
    await deleteCategory('g-comida');
    expect((await db.txs.get(id))?.categoryId).toBeNull();
    expect((await db.categories.get('c-restaurantes'))?.deleted).toBe(true);
  });
});
