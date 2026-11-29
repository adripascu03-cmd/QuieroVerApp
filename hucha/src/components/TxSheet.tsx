import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { fitsSign, makeCategorizer } from '../../shared/categorize.ts';
import { parseAmount } from '../../shared/text.ts';
import type { Tx } from '../../shared/types.ts';
import { useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { nowTime, today } from '../lib/dates.ts';
import { plainAmount } from '../lib/format.ts';
import { deleteTx, rememberMerchant, restoreTx, saveTx } from '../lib/store.ts';
import { CategoryPicker } from './CategoryPicker.tsx';
import { Button, Field, Segmented, Sheet, inputClass } from './ui.tsx';

type Sign = 'expense' | 'income';

export function TxSheet({ tx, onClose }: { tx?: Tx; onClose: () => void }) {
  const { idx, rules, txs } = useData();
  const { toast } = useApp();
  const categorize = useMemo(() => makeCategorizer(rules, new Set(idx.byId.keys())), [rules, idx]);

  const [sign, setSign] = useState<Sign>(tx && tx.amount > 0 ? 'income' : 'expense');
  const [amount, setAmount] = useState(tx ? plainAmount(Math.abs(tx.amount)) : '');
  const [merchant, setMerchant] = useState(tx?.merchant ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(tx?.categoryId ?? null);
  const [picked, setPicked] = useState(Boolean(tx?.categoryId));
  const [date, setDate] = useState(tx?.date ?? today());
  const [note, setNote] = useState(tx?.note ?? '');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');

  const direction = sign === 'expense' ? -1 : 1;
  const fits = (id: string | null) => Boolean(id) && fitsSign(idx.byId.get(id!)?.kind, direction, false);
  const suggestion = merchant.trim() ? categorize(merchant, fits) : null;

  // al pasar de gasto a ingreso (o al revés), una categoría que ya no encaja se suelta
  const changeSign = (next: Sign) => {
    setSign(next);
    const kind = categoryId ? idx.byId.get(categoryId)?.kind : undefined;
    if (picked && !fitsSign(kind, next === 'expense' ? -1 : 1, false)) {
      setCategoryId(null);
      setPicked(false);
    }
  };
  const effectiveCategory = picked ? categoryId : suggestion;
  const catName = effectiveCategory ? idx.byId.get(effectiveCategory)?.name : null;
  const canRemember = Boolean(merchant.trim() && effectiveCategory && effectiveCategory !== suggestion);

  const knownMerchants = useMemo(() => {
    const seen = new Set<string>();
    for (const t of txs) {
      seen.add(t.merchant);
      if (seen.size >= 150) break;
    }
    return [...seen];
  }, [txs]);

  const save = async () => {
    const cents = parseAmount(amount);
    if (cents === null || cents === 0) {
      setError('Escribe el importe, por ejemplo 12,50.');
      return;
    }
    if (!merchant.trim()) {
      setError('Escribe dónde fue o de qué es.');
      return;
    }
    const value = Math.abs(cents) * (sign === 'expense' ? -1 : 1);
    await saveTx({
      id: tx?.id, date, time: tx?.time ?? (date === today() ? nowTime() : undefined),
      amount: value, merchant, note,
      categoryId: effectiveCategory, manualCategory: picked,
    });
    if (remember && canRemember && effectiveCategory) {
      const n = await rememberMerchant(merchant, effectiveCategory);
      toast(n > 0 ? `Regla guardada. ${n} movimientos más pasan a ${catName}.` : `A partir de ahora «${merchant.trim()}» irá a ${catName}.`);
    } else {
      toast(tx ? 'Movimiento actualizado' : 'Movimiento añadido');
    }
    onClose();
  };

  const remove = async () => {
    if (!tx) return;
    await deleteTx(tx.id);
    toast({ text: 'Movimiento borrado', action: { label: 'Deshacer', run: () => void restoreTx(tx.id) } });
    onClose();
  };

  return (
    <Sheet
      title={tx ? 'Editar movimiento' : 'Nuevo movimiento'}
      onClose={onClose}
      footer={
        <>
          {tx && (
            <Button variant="danger" onClick={remove} aria-label="Borrar movimiento">
              <Trash2 size={18} />
            </Button>
          )}
          <Button variant="primary" className="flex-1" onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="flex flex-col items-center gap-3 pt-1">
          <Segmented
            label="Tipo de movimiento" value={sign} onChange={changeSign}
            options={[{ value: 'expense', label: 'Gasto' }, { value: 'income', label: 'Ingreso' }]}
          />
          <label className="flex w-full items-baseline justify-center gap-2">
            <span className="sr-only">Importe en euros</span>
            <input
              id="tx-amount" inputMode="decimal" autoComplete="off" placeholder="0,00" autoFocus={!tx}
              value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }}
              className="w-full min-w-0 bg-transparent text-right text-[44px] leading-none font-semibold tracking-[-0.02em] placeholder:text-ink-3 focus:outline-none"
              style={{ fontSize: 44, maxWidth: '8ch' }}
            />
            <span className="text-[28px] font-semibold text-ink-2" aria-hidden="true">€</span>
          </label>
        </div>

        <Field label="Comercio o concepto">
          {(id) => (
            <>
              <input
                id={id} list="known-merchants" value={merchant} autoComplete="off" placeholder="Mercadona, alquiler, nómina…"
                onChange={(e) => { setMerchant(e.target.value); setError(''); }} className={inputClass}
              />
              <datalist id="known-merchants">
                {knownMerchants.map((m) => <option key={m} value={m} />)}
              </datalist>
            </>
          )}
        </Field>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="label">Categoría</span>
            {!picked && suggestion && <span className="text-[12.5px] text-ink-2">Sugerida por el nombre</span>}
          </div>
          <CategoryPicker
            value={effectiveCategory}
            onChange={(id) => { setCategoryId(id); setPicked(true); }}
            kinds={sign === 'expense' ? ['expense', 'neutral'] : ['income', 'neutral']}
          />
          {canRemember && (
            <label className="mt-1 flex items-start gap-2.5 rounded-ctl bg-well px-3 py-2.5 text-[13.5px]">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="mt-0.5 size-4 accent-[var(--ink)]" />
              <span>
                Usar siempre <strong>{catName}</strong> para «{merchant.trim()}», también en los movimientos que ya tengo.
              </span>
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha">
            {(id) => <input id={id} type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} className={inputClass} />}
          </Field>
          <Field label="Nota">
            {(id) => <input id={id} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" className={inputClass} />}
          </Field>
        </div>

        {error && <p role="alert" className="rounded-ctl bg-crit-wash px-3 py-2 text-[13.5px] text-crit-ink">{error}</p>}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
