import { createContext, useContext } from 'react';
import type { Tx } from '../../shared/types.ts';
import type { Route } from './hooks.ts';

export interface TxFilter {
  query?: string;
  groupId?: string;
  day?: string;
  uncategorized?: boolean;
}

export interface ToastMsg {
  text: string;
  action?: { label: string; run: () => void };
}

export interface AppCtx {
  month: string;
  setMonth: (m: string) => void;
  route: Route;
  go: (r: Route) => void;
  /** Abre la hoja de movimiento: sin argumento para uno nuevo, con uno existente para editarlo. */
  openTx: (tx?: Tx) => void;
  filter: TxFilter;
  setFilter: (f: TxFilter) => void;
  /** Va a Movimientos con un filtro puesto. */
  showTxs: (f: TxFilter) => void;
  toast: (t: ToastMsg | string) => void;
}

export const AppContext = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(AppContext);

/** true cuando la app corre como vista previa de un solo archivo (sin servidor ni instalación). */
export const IS_PREVIEW: boolean = __PREVIEW__;
declare const __PREVIEW__: boolean;
