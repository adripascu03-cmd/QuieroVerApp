import { Check } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { dayShort, moneySigned } from '../lib/format.ts';
import { guessCategories, pendingGroups, type Pending } from '../lib/insights.ts';
import { groupOf } from '../lib/stats.ts';
import { rememberMerchant, setTxCategory } from '../lib/store.ts';
import { CategoryPicker } from './CategoryPicker.tsx';
import { Button, CatChip, Sheet } from './ui.tsx';

/** Nombres que pone el importador cuando el banco no dice quién es la otra parte: no sirven para una regla. */
const GENERIC = /^(transferencia (recibida|enviada)|recibo domiciliado|movimiento|pago con (tarjeta|apple pay)|sin nombre)$/i;

function describe(p: Pending): string {
  const t = p.txs[0];
  const card = Boolean(t.card) || t.source === 'applepay';
  const what = card ? 'Pago con tarjeta' : t.amount < 0 ? 'Transferencia que enviaste' : 'Transferencia que recibiste';
  const when = p.txs.length === 1 ? dayShort(t.date) : `${p.txs.length} veces este mes`;
  return `${what} · ${when}`;
}

/** Clasificar lo pendiente de uno en uno: la app propone, tú tocas, y lo recuerda para la próxima. */
export function TriageSheet({ month, onClose }: { month: string; onClose: () => void }) {
  const { txs, idx } = useData();
  const { toast } = useApp();
  // la cola se fija al abrir: clasificar uno no reordena los que quedan
  const [queue] = useState<Pending[]>(() => pendingGroups(txs, idx, month));
  const [i, setI] = useState(0);
  const [more, setMore] = useState(false);
  const [done, setDone] = useState(0);
  const p = queue[i];

  const next = () => {
    setMore(false);
    setI((n) => n + 1);
  };
  const choose = async (categoryId: string | null) => {
    if (!p || !categoryId) return;
    if (GENERIC.test(p.merchant.trim())) {
      for (const t of p.txs) await setTxCategory(t.id, categoryId);
    } else {
      await rememberMerchant(p.merchant, categoryId);
    }
    setDone((n) => n + 1);
    next();
  };

  if (!p) {
    return (
      <Sheet title="Clasificar" onClose={onClose} footer={<Button variant="primary" className="flex-1" onClick={onClose}>Hecho</Button>}>
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-good-wash text-good-ink"><Check size={28} aria-hidden="true" /></span>
          <p className="font-display text-[20px] font-semibold">{queue.length === 0 ? 'No hay nada pendiente' : 'Todo en su sitio'}</p>
          {done > 0 && (
            <p className="max-w-xs text-[14px] text-ink-2">
              {done === 1 ? 'Has clasificado 1 comercio.' : `Has clasificado ${done} comercios.`} La próxima vez que aparezcan entrarán solos con su categoría.
            </p>
          )}
        </div>
      </Sheet>
    );
  }

  const guesses = guessCategories(p, idx);
  const kinds = p.amount < 0 ? (['expense', 'neutral'] as const) : (['income', 'neutral'] as const);

  return (
    <Sheet
      title={`Clasificar · ${i + 1} de ${queue.length}`}
      onClose={() => { if (done > 0) toast(done === 1 ? '1 comercio clasificado' : `${done} comercios clasificados`); onClose(); }}
      footer={<Button variant="ghost" className="flex-1" onClick={next}>Saltar este</Button>}
    >
      <div className="flex flex-col gap-5">
        <div className="h-1 overflow-hidden rounded-full bg-well" aria-hidden="true">
          <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${(i / queue.length) * 100}%` }} />
        </div>

        <div className="flex flex-col items-center gap-1 py-2 text-center">
          <p className="text-[40px] leading-none font-semibold tracking-[-0.02em]">{moneySigned(p.amount)}</p>
          <p className="mt-2 text-[18px] font-semibold">{p.merchant}</p>
          <p className="text-[13.5px] text-ink-2">{describe(p)}</p>
        </div>

        {!more ? (
          <div className="flex flex-col gap-2">
            <p className="label">¿Qué es?</p>
            {guesses.map((id) => {
              const c = idx.byId.get(id)!;
              const g = groupOf(idx, id);
              return (
                <button
                  key={id} type="button" onClick={() => void choose(id)}
                  className="flex min-h-14 items-center gap-3 rounded-ctl border border-line px-3 text-left transition-colors hover:bg-well active:scale-[0.99]"
                >
                  <CatChip icon={c.icon} color={g?.color ?? 0} size={34} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[15px] font-medium">{c.name}</span>
                    {g && g.id !== c.id && <span className="truncate text-[12.5px] text-ink-2">{g.name}</span>}
                  </span>
                </button>
              );
            })}
            <Button className="mt-1" onClick={() => setMore(true)}>Otra categoría</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="label">Elige grupo y, si quieres, subcategoría</p>
            <PickAndConfirm kinds={[...kinds]} onConfirm={(id) => void choose(id)} />
          </div>
        )}

        {!GENERIC.test(p.merchant.trim()) && (
          <p className="text-center text-[12.5px] text-ink-2">Lo recordaré: «{p.merchant}» entrará siempre con esa categoría.</p>
        )}
      </div>
    </Sheet>
  );
}

function PickAndConfirm({ kinds, onConfirm }: { kinds: ('expense' | 'income' | 'neutral')[]; onConfirm: (id: string) => void }) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <>
      <CategoryPicker value={value} onChange={setValue} kinds={kinds} />
      <Button variant="primary" disabled={!value} onClick={() => value && onConfirm(value)}>Usar esta</Button>
    </>
  );
}
