import { useState } from 'react';
import { parseAmount } from '../../shared/text.ts';
import { isAnchor, type Anchor } from '../lib/balance.ts';
import { useApp } from '../lib/app.tsx';
import { useSetting } from '../lib/data.tsx';
import { nowTime, today } from '../lib/dates.ts';
import { plainAmount } from '../lib/format.ts';
import { setSetting } from '../lib/store.ts';
import { Button, Field, Sheet, inputClass } from './ui.tsx';

/** El dato del que sale todo el saldo: «ahora mismo tengo esto en la cuenta». */
export function useAnchor(): Anchor | null {
  const raw = useSetting<unknown>('balanceAnchor', null);
  return isAnchor(raw) ? raw : null;
}

export function BalanceSheet({ onClose }: { onClose: () => void }) {
  const anchor = useAnchor();
  const { toast } = useApp();
  const [amount, setAmount] = useState(anchor ? plainAmount(anchor.amount) : '');
  const [date, setDate] = useState(today());
  const [error, setError] = useState('');

  const save = async () => {
    const cents = parseAmount(amount);
    if (cents === null || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today()) {
      setError(cents === null ? 'Escribe la cifra que ves en tu banco, por ejemplo 3250,40.' : 'Elige un día que ya haya pasado, u hoy.');
      return;
    }
    // hoy vale «a esta hora»: lo que pagues después también restará. Otro día, al acabar ese día.
    const value: Anchor = date === today() ? { date, time: nowTime(), amount: cents } : { date, amount: cents };
    await setSetting('balanceAnchor', value);
    toast('Saldo guardado');
    onClose();
  };

  return (
    <Sheet
      title="Tu saldo" onClose={onClose}
      footer={
        <>
          {anchor && <Button onClick={async () => { await setSetting('balanceAnchor', null); onClose(); }}>Quitar</Button>}
          <Button variant="primary" className="flex-1" onClick={save}>Guardar</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-[14px] leading-snug text-ink-2">
          Dime cuánto tienes en la cuenta y la app calcula el saldo de cualquier otro día sumando y restando tus movimientos.
          Solo hace falta una vez; si algún día no cuadra, vuelve aquí y corrígelo.
        </p>
        <Field label="Cuánto tienes en la cuenta (€)" hint="El efectivo que ves en Trade Republic, sin contar lo invertido.">
          {(id) => (
            <input
              id={id} inputMode="decimal" autoFocus value={amount} placeholder="3250,40"
              onChange={(e) => { setAmount(e.target.value); setError(''); }} className={inputClass}
            />
          )}
        </Field>
        <Field label="Con fecha de">
          {(id) => <input id={id} type="date" value={date} max={today()} onChange={(e) => { setDate(e.target.value); setError(''); }} className={inputClass} />}
        </Field>
        {error && <p role="alert" className="rounded-ctl bg-crit-wash px-3 py-2 text-[13.5px] text-crit-ink">{error}</p>}
      </div>
    </Sheet>
  );
}
