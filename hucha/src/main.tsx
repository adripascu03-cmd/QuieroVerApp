import './lib/guard.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './index.css';
import { IS_PREVIEW } from './lib/app.tsx';
import { DataProvider } from './lib/data.tsx';
import { today } from './lib/dates.ts';
import { db, initDb } from './lib/db.ts';
import { loadDemo } from './lib/demo.ts';
import { DICTIONARY_VERSION } from '../shared/defaults.ts';
import { ensureSeed, recategorize, repairData, setSetting } from './lib/store.ts';
import { startSync } from './lib/sync.ts';
import { applyTheme, readTheme } from './lib/theme.ts';

async function boot() {
  if (!IS_PREVIEW) applyTheme(readTheme());
  const { persistent } = await initDb();
  await ensureSeed();
  await repairData().catch(() => 0);
  // diccionario nuevo: se vuelve a pasar por lo que no has clasificado tú a mano
  if ((await db.settings.get('local:dict'))?.value !== DICTIONARY_VERSION) {
    await recategorize().catch(() => 0);
    await setSetting('local:dict', DICTIONARY_VERSION);
  }
  // la vista previa arranca con datos de ejemplo para que se vea qué hace la app
  if (IS_PREVIEW && (await db.txs.count()) === 0) await loadDemo();
  // …y con un saldo de ejemplo, para que la gráfica de saldo salga con cifras
  if (IS_PREVIEW && !(await db.settings.get('balanceAnchor'))) await setSetting('balanceAnchor', { date: today(), amount: 320540 });
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <DataProvider>
        <App persistent={persistent} />
      </DataProvider>
    </StrictMode>,
  );
  if (!IS_PREVIEW) {
    // el servidor fecha los pagos de Apple Pay en tu zona horaria, no en la suya
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && (await db.settings.get('timezone'))?.value !== tz) await setSetting('timezone', tz);
    startSync();
  }
}

void boot();
