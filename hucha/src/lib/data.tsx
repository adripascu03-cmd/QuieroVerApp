import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Category, Rule, Tx } from '../../shared/types.ts';
import { db } from './db.ts';
import { indexCategories, type CatIndex } from './stats.ts';

export interface Data {
  ready: boolean;
  /** Movimientos vivos, del más reciente al más antiguo. */
  txs: Tx[];
  cats: Category[];
  idx: CatIndex;
  rules: Rule[];
  settings: Record<string, unknown>;
}

const empty: Data = { ready: false, txs: [], cats: [], idx: indexCategories([]), rules: [], settings: {} };
const Ctx = createContext<Data>(empty);

export function DataProvider({ children }: { children: ReactNode }) {
  const txRows = useLiveQuery(() => db.txs.toArray(), []);
  const catRows = useLiveQuery(() => db.categories.toArray(), []);
  const ruleRows = useLiveQuery(() => db.rules.toArray(), []);
  const settingRows = useLiveQuery(() => db.settings.toArray(), []);

  const value = useMemo<Data>(() => {
    if (!txRows || !catRows || !ruleRows || !settingRows) return empty;
    const txs = txRows
      .filter((t) => !t.deleted)
      .sort((a, b) => {
        const ka = a.date + (a.time ?? '00:00');
        const kb = b.date + (b.time ?? '00:00');
        return ka < kb ? 1 : ka > kb ? -1 : b.updatedAt - a.updatedAt;
      });
    const cats = catRows.filter((c) => !c.deleted);
    return {
      ready: true,
      txs,
      cats,
      idx: indexCategories(cats),
      rules: ruleRows.filter((r) => !r.deleted),
      settings: Object.fromEntries(settingRows.map((s) => [s.key, s.value])),
    };
  }, [txRows, catRows, ruleRows, settingRows]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useData = () => useContext(Ctx);

export function useSetting<T>(key: string, fallback: T): T {
  const { settings } = useData();
  const v = settings[key];
  return v === undefined ? fallback : (v as T);
}
