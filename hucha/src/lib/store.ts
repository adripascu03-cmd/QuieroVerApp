// Todas las escrituras pasan por aquí: guardan en el dispositivo, marcan el cambio
// como pendiente y avisan a la sincronización.
import { fitsSign, makeCategorizer } from '../../shared/categorize.ts';
import { defaultCategories } from '../../shared/defaults.ts';
import { cleanMerchant, hashString } from '../../shared/text.ts';
import type { Category, Kind, Rule, Tx } from '../../shared/types.ts';
import { db, uid, type Row } from './db.ts';

type Listener = () => void;
const changeListeners = new Set<Listener>();
/** La sincronización se suscribe aquí para subir los cambios poco después de cada escritura. */
export function onLocalChange(fn: Listener): () => void {
  changeListeners.add(fn);
  return () => changeListeners.delete(fn);
}
function changed() {
  for (const fn of changeListeners) fn();
}

/** Las claves locales (prefijo «local:») no salen del dispositivo: tema, sesión, etc. */
export const isLocalSetting = (key: string) => key.startsWith('local:');

export async function ensureSeed(): Promise<void> {
  if ((await db.categories.count()) > 0) return;
  // updatedAt = 1: cualquier versión que llegue del servidor es más nueva y gana
  await db.categories.bulkPut(defaultCategories(1).map((c) => ({ ...c, dirty: 0 as const })));
}

/**
 * Clasificador automático: reglas propias y diccionario, descartando lo que no cuadra con el signo
 * del importe (ver `fitsSign`). `kinds` dice de qué tipo es cada categoría que existe.
 */
export async function getAuto() {
  const [rules, cats] = await Promise.all([db.rules.toArray(), db.categories.toArray()]);
  const kinds = new Map<string, Kind>(cats.filter((c) => !c.deleted).map((c) => [c.id, c.kind]));
  const categorize = makeCategorizer(rules, new Set(kinds.keys()));
  const fits = (categoryId: string | null | undefined, amount: number, card: boolean) =>
    Boolean(categoryId) && fitsSign(kinds.get(categoryId!), amount, card);
  const auto = (text: string, amount: number, card = false) => categorize(text, (id) => fits(id, amount, card));
  return { kinds, auto, fits };
}

export type TxDraft = Pick<Tx, 'date' | 'amount' | 'merchant'> &
  Partial<Pick<Tx, 'id' | 'time' | 'categoryId' | 'note' | 'source' | 'raw' | 'manualCategory' | 'hash' | 'card'>>;

export async function saveTx(draft: TxDraft): Promise<string> {
  const existing = draft.id ? await db.txs.get(draft.id) : undefined;
  let categoryId = draft.categoryId;
  let manualCategory = draft.manualCategory ?? existing?.manualCategory ?? false;
  if (categoryId === undefined) {
    const card = draft.card ?? existing?.card ?? draft.source === 'applepay';
    categoryId = existing?.categoryId ?? (await getAuto()).auto(draft.merchant, draft.amount, card);
  } else if (!existing || existing.categoryId !== categoryId) {
    manualCategory = draft.manualCategory ?? true;
  }
  const row: Row<Tx> = {
    ...existing,
    id: draft.id ?? uid(),
    date: draft.date,
    time: draft.time ?? existing?.time,
    amount: draft.amount,
    merchant: draft.merchant.trim() || 'Sin nombre',
    raw: draft.raw ?? existing?.raw,
    categoryId: categoryId ?? null,
    note: draft.note?.trim() || undefined,
    source: draft.source ?? existing?.source ?? 'manual',
    manualCategory,
    card: draft.card ?? existing?.card,
    hash: draft.hash ?? existing?.hash,
    updatedAt: Date.now(),
    deleted: false,
    dirty: 1,
  };
  await db.txs.put(row);
  changed();
  return row.id;
}

export async function deleteTx(id: string): Promise<void> {
  await db.txs.update(id, { deleted: true, updatedAt: Date.now(), dirty: 1 });
  changed();
}

export async function restoreTx(id: string): Promise<void> {
  await db.txs.update(id, { deleted: false, updatedAt: Date.now(), dirty: 1 });
  changed();
}

/** Cambia la categoría de un movimiento y la deja fijada: las reglas ya no la tocan. */
export async function setTxCategory(id: string, categoryId: string | null): Promise<void> {
  await db.txs.update(id, { categoryId, manualCategory: true, updatedAt: Date.now(), dirty: 1 });
  changed();
}

export async function saveCategory(cat: Partial<Category> & Pick<Category, 'name' | 'kind'>): Promise<string> {
  const existing = cat.id ? await db.categories.get(cat.id) : undefined;
  const siblings = await db.categories.where('parentId').equals(cat.parentId ?? '').count();
  const row: Row<Category> = {
    id: cat.id ?? uid(),
    name: cat.name.trim() || 'Sin nombre',
    kind: cat.kind,
    parentId: cat.parentId ?? existing?.parentId ?? null,
    color: cat.color ?? existing?.color ?? 0,
    icon: cat.icon ?? existing?.icon ?? 'Receipt',
    budget: cat.budget === undefined ? (existing?.budget ?? null) : cat.budget,
    order: cat.order ?? existing?.order ?? siblings + 100,
    updatedAt: Date.now(),
    deleted: false,
    dirty: 1,
  };
  await db.transaction('rw', db.categories, async () => {
    await db.categories.put(row);
    // las subcategorías heredan tipo y color del grupo
    if (!row.parentId) {
      const kids = await db.categories.where('parentId').equals(row.id).toArray();
      for (const k of kids) {
        if (k.color !== row.color || k.kind !== row.kind) {
          await db.categories.put({ ...k, color: row.color, kind: row.kind, updatedAt: Date.now(), dirty: 1 });
        }
      }
    }
  });
  changed();
  return row.id;
}

/** Borra una categoría (y sus subcategorías). Sus movimientos pasan al grupo, o quedan sin clasificar. */
export async function deleteCategory(id: string): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.categories, db.txs, db.rules, async () => {
    const cat = await db.categories.get(id);
    if (!cat) return;
    const kids = cat.parentId ? [] : await db.categories.where('parentId').equals(id).toArray();
    const ids = [id, ...kids.map((k) => k.id)];
    const fallback = cat.parentId ?? null;
    for (const cid of ids) {
      await db.categories.update(cid, { deleted: true, updatedAt: now, dirty: 1 });
      await db.txs.where('categoryId').equals(cid).modify({ categoryId: fallback, updatedAt: now, dirty: 1 });
    }
    const rules = await db.rules.toArray();
    for (const r of rules) {
      if (ids.includes(r.categoryId)) await db.rules.update(r.id, { deleted: true, updatedAt: now, dirty: 1 });
    }
  });
  changed();
}

export async function saveRule(rule: Partial<Rule> & Pick<Rule, 'pattern' | 'categoryId'>): Promise<string> {
  const row: Row<Rule> = {
    id: rule.id ?? uid(),
    pattern: rule.pattern.trim(),
    categoryId: rule.categoryId,
    updatedAt: Date.now(),
    deleted: false,
    dirty: 1,
  };
  await db.rules.put(row);
  changed();
  return row.id;
}

export async function deleteRule(id: string): Promise<void> {
  await db.rules.update(id, { deleted: true, updatedAt: Date.now(), dirty: 1 });
  changed();
}

/**
 * «Recordar»: crea (o actualiza) una regla para un comercio y la aplica a todos sus movimientos.
 * Devuelve cuántos movimientos han cambiado.
 */
export async function rememberMerchant(merchant: string, categoryId: string): Promise<number> {
  const pattern = merchant.trim();
  const rules = await db.rules.toArray();
  const same = rules.find((r) => !r.deleted && r.pattern.toLowerCase() === pattern.toLowerCase());
  await saveRule({ id: same?.id, pattern, categoryId });
  return recategorize({ onlyMerchant: pattern, overrideManual: true });
}

/**
 * Vuelve a pasar las reglas por los movimientos. No toca los que tienen la categoría fijada
 * (a mano o por el tipo de movimiento) salvo que se pida. Si la categoría actual no cuadra con el
 * signo del importe y no hay otra mejor, el movimiento queda sin clasificar.
 */
export async function recategorize(
  opts: { onlyMerchant?: string; overrideManual?: boolean; onlyUncategorized?: boolean; onlyMisfits?: boolean } = {},
): Promise<number> {
  const { auto, fits } = await getAuto();
  const single = opts.onlyMerchant
    ? makeCategorizer([{ id: 'x', pattern: opts.onlyMerchant, categoryId: 'x', updatedAt: 0 }], new Set(['x']))
    : null;
  const now = Date.now();
  let count = 0;
  await db.transaction('rw', db.txs, async () => {
    const all = await db.txs.toArray();
    for (const t of all) {
      if (t.deleted) continue;
      if (single && !single(t.merchant) && !single(t.raw ?? '')) continue;
      if (t.manualCategory && !opts.overrideManual) continue;
      if (opts.onlyUncategorized && t.categoryId) continue;
      const card = Boolean(t.card) || t.source === 'applepay';
      const currentFits = !t.categoryId || fits(t.categoryId, t.amount, card);
      if (opts.onlyMisfits && currentFits) continue;
      const next = auto(t.merchant, t.amount, card) ?? (t.raw ? auto(t.raw, t.amount, card) : null);
      const target = next ?? (currentFits ? t.categoryId : null);
      if (target !== t.categoryId) {
        await db.txs.update(t.id, { categoryId: target, manualCategory: false, updatedAt: now, dirty: 1 });
        count++;
      }
    }
  });
  if (count) changed();
  return count;
}

/** Nombres que pone el importador de Trade Republic a los movimientos cuyo tipo ya dice qué son. */
const TR_PRESETS: [RegExp, string][] = [
  [/^(Compra|Venta|Saveback|Inversión)( |$)/, 'g-inversion'],
  [/^(Dividendo|Intereses|Reparto|Rendimiento)( |$)/, 'c-intereses'],
  [/^Recarga de saldo$/, 'g-traspasos'],
  [/^Impuestos Trade Republic$/, 'c-comisiones'],
];

/**
 * Repara datos guardados con versiones anteriores. Se puede ejecutar siempre: no cambia nada si todo está bien.
 *  1. Movimientos de Trade Republic cuyo tipo fija la categoría (compras y ventas de valores, intereses,
 *     recargas): antes las reglas podían moverlos («Venta Amazon» acababa restando gasto en compras).
 *     Se devuelven a su sitio y se fijan.
 *  2. Categorías puestas automáticamente que no cuadran con el signo del importe.
 */
export async function repairData(): Promise<number> {
  const { kinds } = await getAuto();
  const now = Date.now();
  let count = 0;
  await db.transaction('rw', db.txs, async () => {
    for (const t of await db.txs.toArray()) {
      if (t.deleted || t.manualCategory || t.source !== 'import' || !t.hash?.startsWith('tr:')) continue;
      const preset = TR_PRESETS.find(([re]) => re.test(t.merchant))?.[1];
      if (!preset || !kinds.has(preset)) continue;
      await db.txs.update(t.id, { categoryId: preset, manualCategory: true, updatedAt: now, dirty: 1 });
      count++;
    }
  });
  // 3. Abonos en la tarjeta que venían de una entidad financiera (una nómina de Deel) y que la versión
  //    anterior tomó por devoluciones: quedaban restando gasto en «Comisiones» o «Efectivo».
  const { auto } = await getAuto();
  await db.transaction('rw', db.txs, async () => {
    for (const t of await db.txs.toArray()) {
      if (t.deleted || t.manualCategory || !t.card || t.amount <= 0) continue;
      if (t.categoryId !== 'c-comisiones' && t.categoryId !== 'c-efectivo') continue;
      const next = auto(t.merchant, t.amount, false) ?? (t.raw ? auto(t.raw, t.amount, false) : null);
      await db.txs.update(t.id, { card: false, categoryId: next, updatedAt: now, dirty: 1 });
      count++;
    }
  });
  if (count) changed();
  return count + (await recategorize({ onlyMisfits: true }));
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value, updatedAt: Date.now(), dirty: isLocalSetting(key) ? 0 : 1 });
  if (!isLocalSetting(key)) changed();
}

export interface ImportCandidate {
  date: string;
  time?: string;
  amount: number;
  /** Texto original del banco. */
  description: string;
  /** Nombre ya limpio, si el importador lo sabe; si no, se saca de la descripción. */
  merchant?: string;
  /** Categoría que viene dada por el tipo de movimiento (una compra de acciones es inversión). */
  categoryId?: string;
  /** Categoría de reserva (p. ej. por el tipo de comercio de la tarjeta) si el nombre no dice nada. */
  fallbackCategoryId?: string | null;
  /** Tipo de movimiento según el banco. */
  type?: string;
  /** Pago con tarjeta: si el importe es positivo, es una devolución. */
  card?: boolean;
  /** Identificador del banco: la mejor clave para no duplicar. */
  externalId?: string;
}

export function candidateHash(c: ImportCandidate, occurrence: number): string {
  if (c.externalId) return c.externalId;
  return hashString(`${c.date}|${c.amount}|${c.description.toLowerCase().replace(/\s+/g, ' ').trim()}|${occurrence}`);
}

export interface ImportResult {
  added: number;
  /** Ya importados antes y sin nada que cambiar. */
  duplicates: number;
  /** Ya importados antes, pero con la clasificación puesta al día (solo los que no has tocado tú). */
  updated: number;
  /** Pagos que ya estaban apuntados (por Apple Pay o a mano) y se han fusionado en vez de duplicarse. */
  merged: number;
}

/**
 * Importa movimientos de un extracto. No duplica: reconoce los que ya se importaron (misma huella)
 * y los pagos que ya entraron por Apple Pay o a mano el mismo día (±1) con el mismo importe.
 */
/** La categoría que le toca a un movimiento del extracto y si queda fijada por su tipo. */
async function makeClassifier() {
  const { kinds, auto, fits } = await getAuto();
  const classify = (c: ImportCandidate, merchant: string) => {
    const card = Boolean(c.card);
    if (c.categoryId && kinds.has(c.categoryId)) return { categoryId: c.categoryId, fixed: true, card };
    const fallback = fits(c.fallbackCategoryId, c.amount, card) ? c.fallbackCategoryId! : null;
    return { categoryId: auto(merchant, c.amount, card) ?? auto(c.description, c.amount, card) ?? fallback, fixed: false, card };
  };
  return { kinds, classify };
}

export interface DryRunLine {
  /** Mes ('YYYY-MM') o tipo de movimiento del banco. */
  key: string;
  count: number;
  /** Lo que entra y lo que sale según el archivo, en céntimos. */
  inflow: number;
  outflow: number;
  /** Cómo lo contará la app. */
  income: number;
  expense: number;
  /** Movimientos que no cuentan (inversión, traspasos). */
  neutral: number;
}

/**
 * Ensayo de importación: no guarda nada. Dice, por mes y por tipo de movimiento del banco,
 * cuánto dinero trae el archivo y cuánto de eso contará como ingreso, como gasto o no contará.
 */
export async function dryRun(candidates: ImportCandidate[]): Promise<{ byMonth: DryRunLine[]; byType: DryRunLine[] }> {
  const { kinds, classify } = await makeClassifier();
  const months = new Map<string, DryRunLine>();
  const types = new Map<string, DryRunLine>();
  const line = (map: Map<string, DryRunLine>, key: string) => {
    let l = map.get(key);
    if (!l) {
      l = { key, count: 0, inflow: 0, outflow: 0, income: 0, expense: 0, neutral: 0 };
      map.set(key, l);
    }
    return l;
  };
  for (const c of candidates) {
    const { categoryId } = classify(c, c.merchant ?? cleanMerchant(c.description));
    const kind: Kind = (categoryId && kinds.get(categoryId)) || (c.amount < 0 ? 'expense' : 'income');
    for (const l of [line(months, c.date.slice(0, 7)), line(types, c.type || '(sin tipo)')]) {
      l.count++;
      if (c.amount > 0) l.inflow += c.amount;
      else l.outflow += -c.amount;
      if (kind === 'income') l.income += c.amount;
      else if (kind === 'expense') l.expense += -c.amount;
      else l.neutral++;
    }
  }
  return {
    byMonth: [...months.values()].sort((a, b) => (a.key < b.key ? 1 : -1)),
    byType: [...types.values()].sort((a, b) => b.inflow + b.outflow - (a.inflow + a.outflow)),
  };
}

export async function importTxs(candidates: ImportCandidate[]): Promise<ImportResult> {
  const { classify } = await makeClassifier();
  const now = Date.now();
  const result: ImportResult = { added: 0, duplicates: 0, updated: 0, merged: 0 };

  await db.transaction('rw', db.txs, async () => {
    const existing = (await db.txs.toArray()).filter((t) => !t.deleted);
    const byHash = new Map(existing.filter((t) => t.hash).map((t) => [t.hash!, t]));
    const unmatched = existing.filter((t) => !t.hash && t.source !== 'demo');
    const seen = new Map<string, number>();
    for (const c of candidates) {
      const base = `${c.date}|${c.amount}|${c.description.toLowerCase()}`;
      const occurrence = seen.get(base) ?? 0;
      seen.set(base, occurrence + 1);
      const hash = candidateHash(c, occurrence);
      const merchant = c.merchant ?? cleanMerchant(c.description);

      const known = byHash.get(hash);
      if (known) {
        // ya estaba: si no lo has tocado tú, se le pone al día la clasificación
        const next = classify(c, known.merchant);
        const patch: Partial<Row<Tx>> = {};
        if (Boolean(known.card) !== next.card && known.source === 'import') patch.card = next.card;
        if (!known.manualCategory && (known.categoryId !== next.categoryId || next.fixed)) {
          patch.categoryId = next.categoryId;
          patch.manualCategory = next.fixed;
        }
        if (Object.keys(patch).length > 0) {
          await db.txs.update(known.id, { ...patch, updatedAt: now, dirty: 1 });
          result.updated++;
        } else {
          result.duplicates++;
        }
        continue;
      }

      const twinIdx = unmatched.findIndex((t) => t.amount === c.amount && Math.abs(daysBetween(t.date, c.date)) <= 1);
      if (twinIdx >= 0) {
        const twin = unmatched.splice(twinIdx, 1)[0];
        await db.txs.update(twin.id, { hash, raw: twin.raw ?? c.description, card: twin.card || c.card || undefined, updatedAt: now, dirty: 1 });
        result.merged++;
        continue;
      }

      const cls = classify(c, merchant);
      const row: Row<Tx> = {
        id: uid(), date: c.date, time: c.time, amount: c.amount, merchant, raw: c.description,
        categoryId: cls.categoryId, manualCategory: cls.fixed, card: cls.card || undefined,
        source: 'import', hash, updatedAt: now, dirty: 1,
      };
      await db.txs.put(row);
      byHash.set(hash, row);
      result.added++;
    }
  });
  if (result.added || result.merged || result.updated) changed();
  return result;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000);
}

/** Copia de seguridad completa en JSON. */
export async function exportAll() {
  const [txs, categories, rules, settings] = await Promise.all([
    db.txs.toArray(), db.categories.toArray(), db.rules.toArray(), db.settings.toArray(),
  ]);
  const strip = <T extends { dirty: 0 | 1 }>(rows: T[]) => rows.map(({ dirty: _d, ...rest }) => rest);
  return {
    app: 'hucha', version: 1, exportedAt: new Date().toISOString(),
    txs: strip(txs).filter((t) => t.source !== 'demo'),
    categories: strip(categories),
    rules: strip(rules),
    settings: strip(settings).filter((s) => !isLocalSetting(s.key)),
  };
}

export async function importBackup(data: unknown): Promise<number> {
  const d = data as Partial<Awaited<ReturnType<typeof exportAll>>>;
  if (!d || d.app !== 'hucha' || !Array.isArray(d.txs)) throw new Error('Este archivo no es una copia de Hucha.');
  const now = Date.now();
  const mark = <T extends object>(rows: T[] | undefined) =>
    (rows ?? []).map((r) => ({ ...r, updatedAt: now, dirty: 1 as const }));
  await db.transaction('rw', db.txs, db.categories, db.rules, db.settings, async () => {
    await db.txs.bulkPut(mark(d.txs) as Row<Tx>[]);
    await db.categories.bulkPut(mark(d.categories) as Row<Category>[]);
    await db.rules.bulkPut(mark(d.rules) as Row<Rule>[]);
    await db.settings.bulkPut(mark(d.settings) as never[]);
  });
  changed();
  return d.txs.length;
}

export async function clearDemo(): Promise<void> {
  const demo = await db.txs.filter((t) => t.source === 'demo').primaryKeys();
  await db.txs.bulkDelete(demo);
}

export async function hasDemo(): Promise<boolean> {
  return (await db.txs.filter((t) => t.source === 'demo').count()) > 0;
}
