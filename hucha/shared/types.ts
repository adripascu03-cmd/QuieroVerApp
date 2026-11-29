// Modelo de datos. Lo comparten la app y el servidor de sincronización.

/** expense = gasto · income = ingreso · neutral = no cuenta (inversión, traspasos entre tus cuentas) */
export type Kind = 'expense' | 'income' | 'neutral';

export interface Category {
  id: string;
  name: string;
  kind: Kind;
  /** null = grupo (p. ej. «Comida»). Con valor = subcategoría (p. ej. «Supermercado»). */
  parentId: string | null;
  /** Tono de la paleta, 1-8. 0 = gris. Las subcategorías usan el del grupo. */
  color: number;
  icon: string;
  /** Presupuesto mensual en céntimos. */
  budget: number | null;
  order: number;
  updatedAt: number;
  deleted?: boolean;
}

export type TxSource = 'manual' | 'applepay' | 'import' | 'demo';

export interface Tx {
  id: string;
  /** Día del movimiento, 'YYYY-MM-DD'. */
  date: string;
  /** Hora local 'HH:mm' si se conoce. */
  time?: string;
  /** Céntimos. Negativo = sale dinero, positivo = entra. */
  amount: number;
  /** Nombre del comercio o concepto, ya limpio. */
  merchant: string;
  /** Texto original del banco o del atajo. */
  raw?: string;
  categoryId: string | null;
  note?: string;
  source: TxSource;
  /**
   * La categoría está fijada y las reglas no la cambian: la puso la persona a mano, o viene dada
   * por el tipo de movimiento del banco (una compra de acciones es inversión, se llame como se llame).
   */
  manualCategory?: boolean;
  /** Pago con tarjeta. Aquí un importe positivo es una devolución y resta gasto. */
  card?: boolean;
  /** Huella para no duplicar al importar. */
  hash?: string;
  updatedAt: number;
  deleted?: boolean;
}

export interface Rule {
  id: string;
  /** Texto que debe aparecer en el comercio (sin distinguir mayúsculas ni acentos). */
  pattern: string;
  categoryId: string;
  updatedAt: number;
  deleted?: boolean;
}

export interface Setting {
  key: string;
  value: unknown;
  updatedAt: number;
}

/** Registro genérico que viaja en la sincronización. */
export type DocKind = 'tx' | 'cat' | 'rule' | 'setting';
export interface SyncDoc {
  kind: DocKind;
  id: string;
  updatedAt: number;
  deleted: boolean;
  data: unknown;
}
