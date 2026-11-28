import { BUILTIN_RULES } from './defaults.ts';
import { containsWords, normalize } from './text.ts';
import type { Rule } from './types.ts';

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
  /** Devuelve la categoría que corresponde al texto, o null si no hay ninguna pista. */
  (text: string): string | null;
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

  return (text: string) => {
    const t = normalize(text);
    if (!t) return null;
    for (const r of user) if (containsWords(t, r.pattern)) return r.categoryId;
    for (const r of base) if (containsWords(t, r.pattern)) return r.categoryId;
    return null;
  };
}
