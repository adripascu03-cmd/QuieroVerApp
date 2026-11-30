import { ChartColumn, List, PiggyBank, Plus, Settings, Tags, Waypoints, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Tx } from '../shared/types.ts';
import { TxSheet } from './components/TxSheet.tsx';
import { AppContext, IS_PREVIEW, type AppCtx, type ToastMsg, type TxFilter } from './lib/app.tsx';
import { useData } from './lib/data.tsx';
import { currentMonth } from './lib/dates.ts';
import { useRoute, type Route } from './lib/hooks.ts';
import { clearDemo } from './lib/store.ts';
import { useSyncStatus } from './lib/sync.ts';
import { Ahorro } from './screens/Ahorro.tsx';
import { Ajustes } from './screens/Ajustes.tsx';
import { Categorias } from './screens/Categorias.tsx';
import { Movimientos } from './screens/Movimientos.tsx';
import { Analisis } from './screens/Analisis.tsx';
import { Inicio } from './screens/Inicio.tsx';

const NAV: { route: Route; label: string; icon: LucideIcon; mobile: boolean }[] = [
  { route: 'inicio', label: 'Inicio', icon: Waypoints, mobile: true },
  { route: 'movimientos', label: 'Movimientos', icon: List, mobile: true },
  { route: 'analisis', label: 'Análisis', icon: ChartColumn, mobile: true },
  { route: 'ahorro', label: 'Ahorro', icon: PiggyBank, mobile: false },
  { route: 'categorias', label: 'Categorías', icon: Tags, mobile: false },
  { route: 'ajustes', label: 'Ajustes', icon: Settings, mobile: true },
];

/** En el móvil hay cuatro pestañas: Ahorro vive dentro de Análisis y Categorías dentro de Ajustes. */
const MOBILE_HOME: Partial<Record<Route, Route>> = { ahorro: 'analisis', categorias: 'ajustes' };

export function App({ persistent }: { persistent: boolean }) {
  const [route, go] = useRoute();
  const [month, setMonth] = useState(currentMonth);
  const [sheet, setSheet] = useState<{ tx?: Tx } | null>(null);
  const [filter, setFilter] = useState<TxFilter>({});
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const { txs, ready } = useData();
  const sync = useSyncStatus();
  const hasDemo = useMemo(() => txs.some((t) => t.source === 'demo'), [txs]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), toast.action ? 6000 : 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const closeSheet = useCallback(() => setSheet(null), []);
  const ctx = useMemo<AppCtx>(
    () => ({
      month, setMonth, route, go,
      openTx: (tx) => setSheet({ tx }),
      filter, setFilter,
      showTxs: (f) => {
        setFilter(f);
        if (f.day) setMonth(f.day.slice(0, 7));
        go('movimientos');
      },
      toast: (t) => setToast(typeof t === 'string' ? { text: t } : t),
    }),
    [month, route, go, filter],
  );

  return (
    <AppContext.Provider value={ctx}>
      <div className="min-h-full lg:pl-[236px]">
        {/* barra lateral: pantallas grandes */}
        <aside className="glass fixed inset-y-0 left-0 z-20 hidden w-[236px] flex-col gap-1 border-r border-line pt-7 pb-5 pl-6 lg:flex">
          <div className="flex items-center gap-2.5 pb-8">
            <Logo />
            <span className="font-display text-[22px] font-semibold tracking-[-0.02em]">Hucha</span>
          </div>
          {/* el borde derecho de la barra es el hilo; la sección activa lleva su nudo sobre él */}
          <nav className="flex flex-col" aria-label="Secciones">
            {NAV.map((n) => (
              <button
                key={n.route} type="button" onClick={() => go(n.route)} aria-current={route === n.route ? 'page' : undefined}
                className={`nav-side relative flex h-11 items-center gap-3 text-left text-[14.5px] transition-colors ${
                  route === n.route ? 'font-semibold text-ink' : 'font-medium text-ink-2 hover:text-ink'
                }`}
              >
                <n.icon size={18} strokeWidth={1.7} aria-hidden="true" /> {n.label}
              </button>
            ))}
          </nav>
          <button
            type="button" onClick={() => setSheet({})}
            className="mt-6 mr-6 flex h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-ink font-medium transition-colors hover:bg-inverse hover:text-on-inverse"
          >
            <Plus size={18} strokeWidth={1.8} aria-hidden="true" /> Añadir movimiento
          </button>
          {!IS_PREVIEW && (
            <p className="label mt-auto pr-6 normal-case">
              {sync.state === 'off' ? 'Datos solo en este dispositivo' : sync.state === 'error' ? 'Sin conexión: se sube al volver' : sync.state === 'syncing' ? 'Sincronizando…' : 'Sincronizado'}
            </p>
          )}
        </aside>

        <main
          className="mx-auto flex max-w-[1180px] flex-col gap-4 pt-5 pb-28 lg:pt-8 lg:pb-12"
          style={{ paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))' }}
        >
          {ready && hasDemo && (
            <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-ctl border border-dashed border-line-strong px-4 py-2.5 text-[13.5px] text-ink-2">
              <span>
                <strong className="text-ink">Datos de ejemplo.</strong>{' '}
                {IS_PREVIEW
                  ? 'Nada de esto es tuyo todavía. Toca, edita y añade lo que quieras: se queda en este navegador.'
                  : 'Sirven para ver cómo queda la app antes de meter los tuyos.'}
              </span>
              {!IS_PREVIEW && (
                <button type="button" className="font-medium text-ink underline underline-offset-2" onClick={() => void clearDemo()}>
                  Quitarlos
                </button>
              )}
            </p>
          )}
          {ready && !persistent && !IS_PREVIEW && (
            <p role="alert" className="rounded-ctl bg-warn-wash px-4 py-2.5 text-[13.5px] text-warn-ink">
              Este navegador no deja guardar datos (¿ventana privada?). Lo que apuntes se perderá al cerrar.
            </p>
          )}
          <div key={route} className="screen-enter">
            {route === 'inicio' && <Inicio />}
            {route === 'analisis' && <Analisis />}
            {route === 'movimientos' && <Movimientos />}
            {route === 'ahorro' && <Ahorro />}
            {route === 'categorias' && <Categorias />}
            {route === 'ajustes' && <Ajustes />}
          </div>
        </main>

        {/* barra inferior: móvil */}
        <nav
          aria-label="Secciones"
          className="glass fixed inset-x-0 bottom-0 z-20 border-t border-line lg:hidden"
          style={{
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            paddingLeft: 'max(8px, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(8px, env(safe-area-inset-right, 0px))',
          }}
        >
          <div className="mx-auto grid h-[62px] max-w-md grid-cols-5 items-center">
            {NAV.filter((n) => n.mobile).map((n, i) => (
              <div key={n.route} className="contents">
                {i === 2 && (
                  <button
                    type="button" onClick={() => setSheet({})} aria-label="Añadir movimiento"
                    className="mx-auto grid size-12 place-items-center rounded-full border-[1.5px] border-ink bg-page transition-transform active:scale-95"
                  >
                    <Plus size={22} strokeWidth={1.8} />
                  </button>
                )}
                <button
                  type="button" onClick={() => go(n.route)}
                  aria-current={(MOBILE_HOME[route] ?? route) === n.route ? 'page' : undefined}
                  className={`nav-tab relative flex h-full flex-col items-center justify-center gap-1 text-[10.5px] ${
                    (MOBILE_HOME[route] ?? route) === n.route ? 'font-semibold text-ink' : 'font-medium text-ink-3'
                  }`}
                >
                  <n.icon size={21} strokeWidth={1.7} aria-hidden="true" />
                  {n.label}
                </button>
              </div>
            ))}
          </div>
        </nav>

        {toast && (
          <div
            role="status"
            className="sheet-enter fixed left-1/2 z-[60] flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-full bg-inverse py-2.5 pr-3 pl-4 text-[13.5px] font-medium text-on-inverse shadow-float"
            style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 84px)' }}
          >
            <span className="min-w-0">{toast.text}</span>
            {toast.action && (
              <button
                type="button" className="shrink-0 rounded-full px-2 py-0.5 underline underline-offset-2"
                onClick={() => { toast.action!.run(); setToast(null); }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}

        {sheet && <TxSheet tx={sheet.tx} onClose={closeSheet} />}
      </div>
    </AppContext.Provider>
  );
}

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="var(--inverse)" />
      <rect x="18" y="14" width="28" height="5" rx="2.5" fill="var(--on-inverse)" />
      <path d="M20 26h24v22l-4-3-4 3-4-3-4 3-4-3-4 3z" fill="var(--on-inverse)" />
    </svg>
  );
}
