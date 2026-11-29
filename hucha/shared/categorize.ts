import { BUILTIN_RULES } from './defaults.ts';
import { containsWords, normalize } from './text.ts';
import type { Kind, Rule } from './types.ts';

interface Compiled {
  pattern: string;
  categoryId: string;
}

let builtinCache: Compiled[] | null = null;

function builtin(): Compiled[] {
  if (!builtinCache) {
    builtinCache = [];
    for (const [categoryId, patterns] of Object.entries(BUILTIN_RULES)) {
      for (const p of patterns) builtinCache.push({ pattern: normalize(p), categoryId });
    }
    builtinCache.sort((a, b) => b.pattern.length - a.pattern.length);
  }
  return builtinCache;
}

export interface Categorizer {
  /**
   * Devuelve la categoría que corresponde al texto, o null si no hay ninguna pista.
   * `accept` permite descartar propuestas del diccionario de serie (p. ej. por el signo del importe);
   * las reglas que ha creado la persona se respetan siempre.
   */
  (text: string, accept?: (categoryId: string) => boolean): string | null;
}

/**
 * ¿Encaja una categoría con el sentido del dinero? Un ingreso tiene que entrar y un gasto tiene que
 * salir. La única excepción es la devolución de un pago con tarjeta: entra dinero, pero resta gasto.
 * Sin esta comprobación, una transferencia recibida de «Bar Pepe SL» restaría gasto en bares, y un
 * «abono transporte» pagado con tarjeta se apuntaría como ingreso.
 */
export function fitsSign(kind: Kind | undefined, amount: number, card: boolean): boolean {
  if (!kind) return false;
  if (kind === 'neutral') return true;
  if (kind === 'income') return amount > 0;
  return amount < 0 || card;
}

/**
 * Prepara el clasificador: primero las reglas propias (la más larga gana),
 * después el diccionario incorporado. Ignora categorías que ya no existen.
 */
export function makeCategorizer(userRules: Rule[], existingCategoryIds: Set<string>): Categorizer {
  const user: Compiled[] = userRules
    .filter((r) => !r.deleted && r.pattern.trim() && existingCategoryIds.has(r.categoryId))
    .map((r) => ({ pattern: normalize(r.pattern), categoryId: r.categoryId }))
    .filter((r) => r.pattern.length > 0)
    .sort((a, b) => b.pattern.length - a.pattern.length);
  const base = builtin().filter((r) => existingCategoryIds.has(r.categoryId));

  return (text, accept) => {
    const t = normalize(text);
    if (!t) return null;
    for (const r of user) if (containsWords(t, r.pattern)) return r.categoryId;
    for (const r of base) if (containsWords(t, r.pattern) && (!accept || accept(r.categoryId))) return r.categoryId;
    return null;
  };
}
