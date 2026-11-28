// Todas las escrituras pasan por aquí: guardan en el dispositivo, marcan el cambio
// como pendiente y avisan a la sincronización.
import { makeCategorizer } from '../../shared/categorize.ts';
import { defaultCategories } from '../../shared/defaults.ts';
import { cleanMerchant, hashString } from '../../shared/text.ts';
import type { Category, Rule, Tx } from '../../shared/types.ts';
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

export async function getCategorizer() {
  const [rules, cats] = await Promise.all([db.rules.toArray(), db.categories.toArray()]);
  return makeCategorizer(rules, new Set(cats.filter((c) => !c.deleted).map((c) => c.id)));
}

export type TxDraft = Pick<Tx, 'date' | 'amount' | 'merchant'> &
  Partial<Pick<Tx, 'id' | 'time' | 'categoryId' | 'note' | 'source' | 'raw' | 'manualCategory' | 'hash'>>;

export async function saveTx(draft: TxDraft): Promise<string> {
  const existing = draft.id ? await db.txs.get(draft.id) : undefined;
  let categoryId = draft.categoryId;
  let manualCategory = draft.manualCategory ?? existing?.manualCategory ?? false;
  if (categoryId === undefined) {
    categoryId = existing?.categoryId ?? (await getCategorizer())(draft.merchant);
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

/** Vuelve a pasar las reglas por los movimientos. No toca los que clasificaste a mano salvo que se pida. */
export async function recategorize(opts: { onlyMerchant?: string; overrideManual?: boolean; onlyUncategorized?: boolean } = {}): Promise<number> {
  const categorize = await getCategorizer();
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
      const next = categorize(t.merchant) ?? (t.raw ? categorize(t.raw) : null);
      if (next && next !== t.categoryId) {
        await db.txs.update(t.id, { categoryId: next, manualCategory: false, updatedAt: now, dirty: 1 });
        count++;
      }
    }
  });
  if (count) changed();
  return count;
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
  /** Identificador del banco: la mejor clave para no duplicar. */
  externalId?: string;
}

export function candidateHash(c: ImportCandidate, occurrence: number): string {
  if (c.externalId) return c.externalId;
  return hashString(`${c.date}|${c.amount}|${c.description.toLowerCase().replace(/\s+/g, ' ').trim()}|${occurrence}`);
}

export interface ImportResult {
  added: number;
  duplicates: number;
  /** Pagos que ya estaban apuntados (por Apple Pay o a mano) y se han fusionado en vez de duplicarse. */
  merged: number;
}

/**
 * Importa movimientos de un extracto. No duplica: reconoce los que ya se importaron (misma huella)
 * y los pagos que ya entraron por Apple Pay o a mano el mismo día (±1) con el mismo importe.
 */
export async function importTxs(candidates: ImportCandidate[]): Promise<ImportResult> {
  const categorize = await getCategorizer();
  const categoryIds = new Set((await db.categories.toArray()).filter((c) => !c.deleted).map((c) => c.id));
  const now = Date.now();
  const result: ImportResult = { added: 0, duplicates: 0, merged: 0 };
  await db.transaction('rw', db.txs, async () => {
    const existing = (await db.txs.toArray()).filter((t) => !t.deleted);
    const hashes = new Set(existing.map((t) => t.hash).filter(Boolean));
    const unmatched = existing.filter((t) => !t.hash && t.source !== 'demo');
    const seen = new Map<string, number>();
    for (const c of candidates) {
      const base = `${c.date}|${c.amount}|${c.description.toLowerCase()}`;
      const occurrence = seen.get(base) ?? 0;
      seen.set(base, occurrence + 1);
      const hash = candidateHash(c, occurrence);
      if (hashes.has(hash)) {
        result.duplicates++;
        continue;
      }
      const twinIdx = unmatched.findIndex((t) => t.amount === c.amount && Math.abs(daysBetween(t.date, c.date)) <= 1);
      if (twinIdx >= 0) {
        const twin = unmatched.splice(twinIdx, 1)[0];
        await db.txs.update(twin.id, { hash, raw: twin.raw ?? c.description, updatedAt: now, dirty: 1 });
        hashes.add(hash);
        result.merged++;
        continue;
      }
      const merchant = c.merchant ?? cleanMerchant(c.description);
      const categoryId =
        c.categoryId && categoryIds.has(c.categoryId)
          ? c.categoryId
          : (categorize(merchant) ?? categorize(c.description) ??
            (c.fallbackCategoryId && categoryIds.has(c.fallbackCategoryId) ? c.fallbackCategoryId : null));
      await db.txs.put({
        id: uid(), date: c.date, time: c.time, amount: c.amount, merchant, raw: c.description,
        categoryId, source: 'import', hash, updatedAt: now, dirty: 1,
      });
      hashes.add(hash);
      result.added++;
    }
  });
  if (result.added || result.merged) changed();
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
