import Dexie, { type Table } from 'dexie';
import type { Category, Rule, Setting, Tx } from '../../shared/types.ts';

// Cada registro lleva `dirty`: 1 si tiene cambios que aún no han subido al servidor.
export type Row<T> = T & { dirty: 0 | 1 };

export class HuchaDB extends Dexie {
  txs!: Table<Row<Tx>, string>;
  categories!: Table<Row<Category>, string>;
  rules!: Table<Row<Rule>, string>;
  settings!: Table<Row<Setting>, string>;

  constructor(name = 'hucha', options?: ConstructorParameters<typeof Dexie>[1]) {
    super(name, options);
    this.version(1).stores({
      txs: 'id, date, categoryId, hash, dirty',
      categories: 'id, parentId, dirty',
      rules: 'id, dirty',
      settings: 'key, dirty',
    });
  }
}

export let db = new HuchaDB();

/**
 * Abre la base de datos. Si el navegador no deja usar almacenamiento (ventana privada,
 * vista previa incrustada), se usa una en memoria: la app funciona, pero no recuerda nada al cerrar.
 */
export async function initDb(): Promise<{ persistent: boolean }> {
  try {
    await db.open();
    return { persistent: true };
  } catch {
    const fake = await import('fake-indexeddb');
    // Dexie apaga las consultas en vivo si cree que no hay base de datos: hay que decirle cuál usar
    Dexie.dependencies.indexedDB = fake.indexedDB;
    Dexie.dependencies.IDBKeyRange = fake.IDBKeyRange;
    db = new HuchaDB('hucha-memoria', { indexedDB: fake.indexedDB, IDBKeyRange: fake.IDBKeyRange });
    await db.open();
    return { persistent: false };
  }
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
