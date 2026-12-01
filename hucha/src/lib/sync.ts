// Sincronización con el servidor propio (Cloudflare Worker). Es opcional: sin ella la app
// funciona igual, solo que los datos se quedan en este dispositivo.
//
// Protocolo: cada registro viaja como { kind, id, updatedAt, deleted, data }. El servidor numera
// cada cambio que acepta (rev); el cliente pide «lo que haya después de mi última rev» y sube lo
// que tiene pendiente. Si dos dispositivos tocan lo mismo, gana el cambio más reciente.
import { useSyncExternalStore } from 'react';
import type { Category, DocKind, Rule, Setting, SyncDoc, Tx } from '../../shared/types.ts';
import { db, type Row } from './db.ts';
import { isLocalSetting, onLocalChange } from './store.ts';

export interface SyncConfig {
  /** Dirección del servidor. Vacío = el mismo sitio desde el que se sirve la app. */
  url: string;
  token: string;
}

export interface SyncStatus {
  state: 'off' | 'idle' | 'syncing' | 'error';
  lastSyncAt: number | null;
  error: string | null;
  /** Cambios locales que aún no han subido. */
  pending: number;
}

const CONFIG_KEY = 'hucha:sync';
const REV_KEY = 'hucha:rev';

let status: SyncStatus = { state: 'off', lastSyncAt: null, error: null, pending: 0 };
const listeners = new Set<() => void>();
function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  for (const fn of listeners) fn();
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => status,
  );
}

function readLocal<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeLocal(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento bloqueado: la sesión dura lo que dure la pestaña */
  }
}

let config: SyncConfig | null = readLocal<SyncConfig>(CONFIG_KEY);
export const getSyncConfig = () => config;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(base: string, path: string, opts: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${base.replace(/\/$/, '')}/api${path}`, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        ...(opts.body ? { 'content-type': 'application/json' } : {}),
        ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor.');
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* respuesta que no es JSON (p. ej. la página de la app en un alojamiento sin servidor) */
  }
  if (!res.ok || data === null) {
    const msg = (data as { error?: string } | null)?.error ?? (res.ok ? 'Aquí no hay servidor de Hucha.' : `Error ${res.status}`);
    throw new ApiError(res.ok ? 404 : res.status, msg);
  }
  return data as T;
}

/** ¿Hay un servidor de Hucha en esa dirección? ¿Tiene ya contraseña? */
export async function probeServer(url: string): Promise<{ claimed: boolean; reset: boolean } | null> {
  try {
    const r = await api<{ ok: boolean; claimed: boolean; reset?: boolean }>(url, '/status');
    return r.ok ? { claimed: r.claimed, reset: Boolean(r.reset) } : null;
  } catch {
    return null;
  }
}

const deviceName = () => (/iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Windows/.test(navigator.userAgent) ? 'PC' : 'Navegador');

/** Contraseña olvidada: con la frase guardada en Cloudflare se pone una nueva y este dispositivo queda dentro. */
export async function resetPassword(url: string, code: string, password: string): Promise<void> {
  const r = await api<{ token: string }>(url, '/reset', { body: { code, password, device: deviceName() } });
  config = { url, token: r.token };
  writeLocal(CONFIG_KEY, config);
  writeLocal(REV_KEY, 0);
  setStatus({ state: 'idle', error: null });
  await syncNow();
}

export async function connect(url: string, password: string, create: boolean): Promise<void> {
  const device = deviceName();
  const r = await api<{ token: string }>(url, create ? '/setup' : '/login', { body: { password, device } });
  config = { url, token: r.token };
  writeLocal(CONFIG_KEY, config);
  writeLocal(REV_KEY, 0);
  setStatus({ state: 'idle', error: null });
  await syncNow();
}

export async function disconnect(): Promise<void> {
  const c = config;
  config = null;
  writeLocal(CONFIG_KEY, null);
  writeLocal(REV_KEY, null);
  setStatus({ state: 'off', error: null, lastSyncAt: null, pending: 0 });
  if (c) await api(c.url, '/logout', { method: 'POST', token: c.token }).catch(() => undefined);
}

export function authed<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!config) throw new ApiError(401, 'Sin conexión configurada.');
  return api<T>(config.url, path, { ...opts, token: config.token });
}

// ---------------------------------------------------------------- registros ↔ documentos

function strip<T extends { dirty: 0 | 1 }>(row: T): Omit<T, 'dirty'> {
  const { dirty: _dirty, ...rest } = row;
  return rest;
}

async function collectDirty(): Promise<SyncDoc[]> {
  const docs: SyncDoc[] = [];
  for (const t of await db.txs.where('dirty').equals(1).toArray()) {
    if (t.source === 'demo') continue;
    docs.push({ kind: 'tx', id: t.id, updatedAt: t.updatedAt, deleted: Boolean(t.deleted), data: strip(t) });
  }
  for (const c of await db.categories.where('dirty').equals(1).toArray()) {
    docs.push({ kind: 'cat', id: c.id, updatedAt: c.updatedAt, deleted: Boolean(c.deleted), data: strip(c) });
  }
  for (const r of await db.rules.where('dirty').equals(1).toArray()) {
    docs.push({ kind: 'rule', id: r.id, updatedAt: r.updatedAt, deleted: Boolean(r.deleted), data: strip(r) });
  }
  for (const s of await db.settings.where('dirty').equals(1).toArray()) {
    if (isLocalSetting(s.key)) continue;
    docs.push({ kind: 'setting', id: s.key, updatedAt: s.updatedAt, deleted: false, data: strip(s) });
  }
  return docs;
}

function tableFor(kind: DocKind) {
  return { tx: db.txs, cat: db.categories, rule: db.rules, setting: db.settings }[kind];
}

async function applyRemote(docs: SyncDoc[]): Promise<void> {
  await db.transaction('rw', db.txs, db.categories, db.rules, db.settings, async () => {
    for (const d of docs) {
      const table = tableFor(d.kind) as unknown as import('dexie').Table<Row<{ updatedAt: number }>, string>;
      if (!table) continue;
      const local = await table.get(d.id);
      // un cambio local más reciente y aún sin subir no se pisa
      if (local && local.dirty === 1 && local.updatedAt > d.updatedAt) continue;
      if (local && local.updatedAt > d.updatedAt) continue;
      const data = d.data as Tx | Category | Rule | Setting;
      await table.put({ ...(data as object), updatedAt: d.updatedAt, deleted: d.deleted, dirty: 0 } as never);
    }
  });
}

async function markClean(docs: SyncDoc[]): Promise<void> {
  await db.transaction('rw', db.txs, db.categories, db.rules, db.settings, async () => {
    for (const d of docs) {
      const table = tableFor(d.kind) as unknown as import('dexie').Table<Row<{ updatedAt: number }>, string>;
      const local = await table.get(d.id);
      // si cambió mientras subía, sigue pendiente para la próxima
      if (local && local.updatedAt === d.updatedAt) await table.update(d.id, { dirty: 0 } as never);
    }
  });
}

let running: Promise<void> | null = null;
let again = false;

export function syncNow(): Promise<void> {
  if (!config) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    setStatus({ state: 'syncing' });
    try {
      // 1) bajar lo nuevo
      let since = readLocal<number>(REV_KEY) ?? 0;
      for (let page = 0; page < 50; page++) {
        const r = await authed<{ rev: number; docs: SyncDoc[]; more: boolean }>(`/sync?since=${since}`);
        if (r.docs.length) await applyRemote(r.docs);
        since = r.rev;
        writeLocal(REV_KEY, since);
        if (!r.more) break;
      }
      // 2) subir lo pendiente, por tandas
      const dirty = await collectDirty();
      for (let i = 0; i < dirty.length; i += 400) {
        const batch = dirty.slice(i, i + 400);
        await authed('/sync', { body: { docs: batch } });
        await markClean(batch);
      }
      setStatus({ state: 'idle', lastSyncAt: Date.now(), error: null, pending: 0 });
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) {
        // la sesión ya no vale (contraseña cambiada o sesión cerrada desde otro dispositivo)
        config = null;
        writeLocal(CONFIG_KEY, null);
        setStatus({ state: 'off', error: 'La sesión ha caducado. Vuelve a conectar en Ajustes.' });
      } else {
        const pending = (await collectDirty().catch(() => [])).length;
        setStatus({ state: 'error', error: err.message || 'No se pudo sincronizar.', pending });
      }
    } finally {
      running = null;
      if (again) {
        again = false;
        void syncNow();
      }
    }
  })();
  return running;
}

let started = false;
/** Arranca la sincronización automática: al abrir, al volver a la app, tras cada cambio y cada minuto. */
export function startSync(): void {
  if (started) return;
  started = true;
  if (config) setStatus({ state: 'idle' });
  let timer: ReturnType<typeof setTimeout> | undefined;
  onLocalChange(() => {
    if (!config) return;
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 1500);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow();
  });
  window.addEventListener('online', () => void syncNow());
  setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow();
  }, 60_000);
  void syncNow();
}
