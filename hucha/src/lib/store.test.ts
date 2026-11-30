import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db.ts';
import { deleteCategory, ensureSeed, importTxs, recategorize, rememberMerchant, repairData, saveRule, saveTx, setTxCategory } from './store.ts';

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
    expect(await importTxs(rows)).toEqual({ added: 3, duplicates: 0, updated: 0, merged: 0 });
    const byHash = Object.fromEntries((await alive()).map((t) => [t.hash, t]));
    expect(byHash['tr:1']).toMatchObject({ merchant: 'Mercadona Av. del Puerto', categoryId: 'c-super', source: 'import' });
    expect(byHash['tr:2'].categoryId).toBe('c-restaurantes');
    expect(byHash['tr:3']).toMatchObject({ merchant: 'Compra MSCI World', categoryId: 'g-inversion' });
  });

  it('importar lo mismo otra vez no duplica', async () => {
    await importTxs(rows);
    expect(await importTxs(rows)).toEqual({ added: 0, duplicates: 3, updated: 0, merged: 0 });
    expect((await alive()).length).toBe(3);
  });

  it('un pago que ya entró por Apple Pay se une al del extracto en vez de duplicarse', async () => {
    const id = await saveTx({ date: '2026-11-03', amount: -4235, merchant: 'Mercadona', source: 'applepay', categoryId: 'c-regalos' });
    expect(await importTxs(rows)).toEqual({ added: 2, duplicates: 0, updated: 0, merged: 1 });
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

// Casos que hacían que el gasto del mes saliera más bajo de lo real.
describe('el sentido del dinero manda sobre las coincidencias de palabras', () => {
  const byHash = async () => Object.fromEntries((await alive()).map((t) => [t.hash, t]));

  it('una transferencia recibida no resta gasto aunque el nombre suene a comercio', async () => {
    await importTxs([
      { date: '2026-11-10', amount: 150000, description: 'BAR PEPE SL · NOMINA NOVIEMBRE', merchant: 'BAR PEPE SL', externalId: 'tr:a' },
      { date: '2026-11-11', amount: 4000, description: 'Marta · regalo cumple', merchant: 'Marta', externalId: 'tr:b' },
    ]);
    const t = await byHash();
    expect(t['tr:a'].categoryId).toBe('c-nomina'); // «nomina» sí encaja con un ingreso; «bar» no
    expect(t['tr:b'].categoryId).toBeNull(); // «regalo» es un gasto: entra como ingreso sin clasificar
  });

  it('un pago no acaba en ingresos por una palabra', async () => {
    await importTxs([
      { date: '2026-11-03', amount: -5460, description: 'ABONO TRANSPORTE CRTM', card: true, externalId: 'tr:c' },
      { date: '2026-11-04', amount: -2000, description: 'Bizum enviado a Ana', externalId: 'tr:d' },
    ]);
    const t = await byHash();
    expect(t['tr:c'].categoryId).toBe('c-publico');
    expect(t['tr:d'].categoryId).toBeNull(); // sale dinero: cuenta como gasto sin clasificar
  });

  it('la devolución de un pago con tarjeta sí resta gasto en su categoría', async () => {
    await importTxs([{ date: '2026-11-06', amount: 2995, description: 'ZARA', card: true, externalId: 'tr:e' }]);
    expect((await byHash())['tr:e']).toMatchObject({ categoryId: 'c-ropa', card: true });
  });

  it('las reglas que creas tú se respetan tal cual', async () => {
    await saveRule({ pattern: 'marta', categoryId: 'c-restaurantes' });
    await importTxs([{ date: '2026-11-11', amount: 3000, description: 'Marta · cena', merchant: 'Marta', externalId: 'tr:f' }]);
    expect((await byHash())['tr:f'].categoryId).toBe('c-restaurantes');
  });
});

describe('la categoría que fija el tipo de movimiento no se mueve', () => {
  const trades = [
    { date: '2026-11-05', amount: -50000, description: 'Buy trade US0231351067 AMAZON.COM INC.', merchant: 'Compra Amazon', categoryId: 'g-inversion', externalId: 'tr:buy' },
    { date: '2026-11-20', amount: 62000, description: 'Sell trade US0231351067 AMAZON.COM INC.', merchant: 'Venta Amazon', categoryId: 'g-inversion', externalId: 'tr:sell' },
  ];

  it('«Volver a clasificar todo» no convierte una venta de acciones de Amazon en una compra en Amazon', async () => {
    await importTxs(trades);
    await recategorize();
    const all = await alive();
    expect(all.map((t) => t.categoryId)).toEqual(['g-inversion', 'g-inversion']);
    expect(all.every((t) => t.manualCategory)).toBe(true);
  });

  it('repara los datos que ya se habían estropeado con la versión anterior', async () => {
    // así quedaban: sin fijar, y movidos a «Otras compras» por la palabra «amazon»
    await db.txs.bulkPut([
      { id: 'x1', date: '2026-11-05', amount: -50000, merchant: 'Compra Amazon', categoryId: 'c-compras', source: 'import', hash: 'tr:buy', updatedAt: 1, dirty: 0 },
      { id: 'x2', date: '2026-11-20', amount: 62000, merchant: 'Venta Amazon', categoryId: 'c-compras', source: 'import', hash: 'tr:sell', updatedAt: 1, dirty: 0 },
      { id: 'x3', date: '2026-11-11', amount: 4000, merchant: 'Marta', raw: 'Marta · regalo', categoryId: 'c-regalos', source: 'import', hash: 'tr:b', updatedAt: 1, dirty: 0 },
      { id: 'x4', date: '2026-11-12', amount: -1250, merchant: 'Mercadona', categoryId: 'c-super', source: 'import', hash: 'tr:ok', updatedAt: 1, dirty: 0 },
      { id: 'x5', date: '2026-11-13', amount: 9000, merchant: 'Venta de la bici', categoryId: 'c-compras', manualCategory: true, source: 'manual', updatedAt: 1, dirty: 0 },
    ]);
    expect(await repairData()).toBe(3);
    const get = async (id: string) => (await db.txs.get(id))!;
    expect(await get('x1')).toMatchObject({ categoryId: 'g-inversion', manualCategory: true, dirty: 1 });
    expect(await get('x2')).toMatchObject({ categoryId: 'g-inversion', manualCategory: true });
    expect((await get('x3')).categoryId).toBeNull();
    expect(await get('x4')).toMatchObject({ categoryId: 'c-super', dirty: 0 }); // lo que estaba bien no se toca
    expect((await get('x5')).categoryId).toBe('c-compras'); // lo que pusiste a mano, tampoco
    expect(await repairData()).toBe(0); // repetirlo no cambia nada
  });

  it('volver a importar el mismo extracto pone al día lo que no has tocado', async () => {
    await db.txs.bulkPut([
      { id: 'y1', date: '2026-11-20', amount: 62000, merchant: 'Venta Amazon', categoryId: 'c-compras', source: 'import', hash: 'tr:sell', updatedAt: 1, dirty: 0 },
      { id: 'y2', date: '2026-11-05', amount: -50000, merchant: 'Compra Amazon', categoryId: 'c-regalos', manualCategory: true, source: 'import', hash: 'tr:buy', updatedAt: 1, dirty: 0 },
    ]);
    expect(await importTxs(trades)).toEqual({ added: 0, duplicates: 1, updated: 1, merged: 0 });
    expect((await db.txs.get('y1'))?.categoryId).toBe('g-inversion');
    expect((await db.txs.get('y2'))?.categoryId).toBe('c-regalos');
  });
});

describe('ensayo de importación', () => {
  it('dice cuánto trae el archivo y cómo se contará, sin guardar nada', async () => {
    const { dryRun } = await import('./store.ts');
    const report = await dryRun([
      { date: '2026-11-03', amount: -4235, description: 'MERCADONA', card: true, type: 'CARD_TRANSACTION' },
      { date: '2026-11-28', amount: 325000, description: "LET'S DEEL LTD · Payroll", merchant: "LET'S DEEL LTD", type: 'TRANSFER_INBOUND' },
      { date: '2026-11-05', amount: -50000, description: 'Buy', merchant: 'Compra Amazon', categoryId: 'g-inversion', type: 'BUY' },
      { date: '2026-10-28', amount: 325000, description: "LET'S DEEL LTD · Payroll", merchant: "LET'S DEEL LTD", type: 'TRANSFER_INBOUND' },
    ]);
    expect(report.byMonth[0]).toEqual({ key: '2026-11', count: 3, inflow: 325000, outflow: 54235, income: 325000, expense: 4235, neutral: 1 });
    expect(report.byMonth[1].key).toBe('2026-10');
    expect(report.byType.find((t) => t.key === 'TRANSFER_INBOUND')).toMatchObject({ count: 2, income: 650000, expense: 0 });
    expect(await db.txs.count()).toBe(0);
  });
});

// El caso que dejaba el mes con los ingresos casi a cero y el gasto en negativo: la nómina de Deel llega
// como un abono en la tarjeta y se tomaba por una devolución, así que restaba gasto en vez de sumar ingreso.
describe('nómina que llega como abono en la tarjeta', () => {
  const payroll = { date: '2026-11-05', amount: 150000, description: 'Ltd, Lets Deel', card: false, type: 'CARD_TRANSACTION', externalId: 'tr:deel' };

  it('se importa como ingreso', async () => {
    await importTxs([payroll]);
    const [t] = await alive();
    expect(t).toMatchObject({ categoryId: 'c-nomina', merchant: 'Ltd, Lets Deel' });
    expect(t.card).toBeFalsy();
  });

  it('los datos ya guardados se arreglan solos al abrir la app', async () => {
    await db.txs.bulkPut([
      { id: 'd1', date: '2026-11-05', amount: 150000, merchant: 'Ltd, Lets Deel', raw: 'Ltd, Lets Deel', categoryId: 'c-comisiones', card: true, source: 'import', hash: 'tr:deel', updatedAt: 1, dirty: 0 },
      { id: 'd2', date: '2026-11-11', amount: 2995, merchant: 'Zara', raw: 'ZARA', categoryId: 'c-ropa', card: true, source: 'import', hash: 'tr:zara', updatedAt: 1, dirty: 0 },
    ]);
    expect(await repairData()).toBe(1);
    expect(await db.txs.get('d1')).toMatchObject({ categoryId: 'c-nomina', card: false });
    expect(await db.txs.get('d2')).toMatchObject({ categoryId: 'c-ropa', card: true }); // una devolución de verdad no se toca
  });

  it('y también al volver a importar el mismo archivo', async () => {
    await db.txs.put({ id: 'd1', date: '2026-11-05', amount: 150000, merchant: 'Ltd, Lets Deel', categoryId: null, card: true, source: 'import', hash: 'tr:deel', updatedAt: 1, dirty: 0 });
    expect((await importTxs([payroll])).updated).toBe(1);
    expect(await db.txs.get('d1')).toMatchObject({ categoryId: 'c-nomina', card: false });
  });
});
