import './lib/guard.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './index.css';
import { IS_PREVIEW } from './lib/app.tsx';
import { DataProvider } from './lib/data.tsx';
import { db, initDb } from './lib/db.ts';
import { loadDemo } from './lib/demo.ts';
import { ensureSeed, repairData, setSetting } from './lib/store.ts';
import { startSync } from './lib/sync.ts';
import { applyTheme, readTheme } from './lib/theme.ts';

async function boot() {
  if (!IS_PREVIEW) applyTheme(readTheme());
  const { persistent } = await initDb();
  await ensureSeed();
  await repairData().catch(() => 0);
  // la vista previa arranca con datos de ejemplo para que se vea qué hace la app
  if (IS_PREVIEW && (await db.txs.count()) === 0) await loadDemo();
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
