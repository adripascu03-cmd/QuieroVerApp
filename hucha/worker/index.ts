// Servidor de Hucha: un Cloudflare Worker con una base de datos D1.
// Hace tres cosas: guarda y reparte los cambios entre tus dispositivos, recibe los pagos
// que manda el atajo de Apple Pay, y da el resumen del mes al widget.
import { fitsSign, makeCategorizer } from '../shared/categorize.ts';
import { defaultCategories } from '../shared/defaults.ts';
import { cleanMerchant, normalize, parseAmount } from '../shared/text.ts';
import type { Category, Rule, SyncDoc, Tx } from '../shared/types.ts';
import { balanceAt, isAnchor } from '../src/lib/balance.ts';
import { NONE_ID, groupOf, indexCategories, kindOf, spendingPace, summarizeMonth } from '../src/lib/stats.ts';

interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  /**
   * Frase que el dueño guarda como secreto en su Cloudflare cuando ha olvidado la contraseña.
   * Quien la sabe demuestra que el servidor es suyo y puede poner una contraseña nueva.
   */
  RESET_CODE?: string;
}

/** La frase tiene que ser larga: es, mientras exista, una segunda llave. */
const RESET_MIN = 12;

type Scope = 'full' | 'ingest' | 'read';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
  'access-control-allow-headers': 'authorization,content-type',
  'access-control-max-age': '86400',
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS },
  });
const fail = (status: number, error: string) => json({ ok: false, error }, status);

// ---------------------------------------------------------------- base de datos

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS docs (
     kind TEXT NOT NULL, id TEXT NOT NULL, rev INTEGER NOT NULL, updated_at INTEGER NOT NULL,
     deleted INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL, PRIMARY KEY (kind, id))`,
  `CREATE INDEX IF NOT EXISTS docs_rev ON docs (rev)`,
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tokens (
     id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, scope TEXT NOT NULL, label TEXT NOT NULL,
     created_at INTEGER NOT NULL, last_used_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS attempts (at INTEGER NOT NULL)`,
  `INSERT OR IGNORE INTO meta (key, value) VALUES ('rev', '0')`,
];

let schemaReady: Promise<void> | null = null;
/** Crea las tablas la primera vez. Así desplegar no requiere ningún paso manual con la base de datos. */
function ensureSchema(env: Env): Promise<void> {
  schemaReady ??= env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql)))
    .then(() => undefined)
    .catch((e) => {
      schemaReady = null;
      throw e;
    });
  return schemaReady;
}

async function getMeta(env: Env, key: string): Promise<string | null> {
  const row = await env.DB.prepare('SELECT value FROM meta WHERE key = ?').bind(key).first<{ value: string }>();
  return row?.value ?? null;
}

// ---------------------------------------------------------------- contraseña y claves

const enc = new TextEncoder();
const b64 = (bytes: ArrayBuffer | Uint8Array) => {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const PBKDF2_ITERATIONS = 100_000;

async function hashPassword(password: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256);
  return b64(bits);
}

async function sha256(text: string): Promise<string> {
  return b64(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

/** Comparación en tiempo constante, para no filtrar nada por el reloj. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const PREFIX: Record<Scope, string> = { full: 'hk_app_', ingest: 'hk_pago_', read: 'hk_ver_' };

async function issueToken(env: Env, scope: Scope, label: string): Promise<string> {
  const token = PREFIX[scope] + b64(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare('INSERT INTO tokens (id, hash, scope, label, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), await sha256(token), scope, label.slice(0, 60) || 'Dispositivo', Date.now())
    .run();
  return token;
}

async function authenticate(req: Request, env: Env, url: URL): Promise<{ id: string; scope: Scope } | null> {
  const header = req.headers.get('authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '').trim() || url.searchParams.get('key') || '';
  if (!token.startsWith('hk_')) return null;
  const row = await env.DB.prepare('SELECT id, scope, last_used_at FROM tokens WHERE hash = ?')
    .bind(await sha256(token))
    .first<{ id: string; scope: Scope; last_used_at: number | null }>();
  if (!row) return null;
  // se anota el último uso como mucho una vez por hora: no hace falta escribir en cada petición
  if (!row.last_used_at || Date.now() - row.last_used_at > 3_600_000) {
    await env.DB.prepare('UPDATE tokens SET last_used_at = ? WHERE id = ?').bind(Date.now(), row.id).run();
  }
  return { id: row.id, scope: row.scope };
}

const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 8;

async function tooManyAttempts(env: Env): Promise<boolean> {
  const since = Date.now() - WINDOW_MS;
  await env.DB.prepare('DELETE FROM attempts WHERE at < ?').bind(since).run();
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM attempts').first<{ n: number }>();
  return (row?.n ?? 0) >= MAX_ATTEMPTS;
}

// ---------------------------------------------------------------- documentos

async function writeDocs(env: Env, docs: SyncDoc[]): Promise<void> {
  if (docs.length === 0) return;
  // todo en una sola transacción: se sube la numeración y los documentos toman ese número
  const stmts = [env.DB.prepare(`UPDATE meta SET value = CAST(value AS INTEGER) + 1 WHERE key = 'rev'`)];
  for (const d of docs) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO docs (kind, id, rev, updated_at, deleted, data)
         VALUES (?, ?, (SELECT CAST(value AS INTEGER) FROM meta WHERE key = 'rev'), ?, ?, ?)
         ON CONFLICT (kind, id) DO UPDATE SET
           rev = excluded.rev, updated_at = excluded.updated_at, deleted = excluded.deleted, data = excluded.data
         WHERE excluded.updated_at >= docs.updated_at`,
      ).bind(d.kind, d.id, d.updatedAt, d.deleted ? 1 : 0, JSON.stringify(d.data ?? null)),
    );
  }
  await env.DB.batch(stmts);
}

const KINDS = new Set(['tx', 'cat', 'rule', 'setting']);
const PAGE = 1000;
const MAX_PUSH = 500;

function validDoc(d: unknown): d is SyncDoc {
  const x = d as SyncDoc;
  return Boolean(
    x && typeof x === 'object' && KINDS.has(x.kind) && typeof x.id === 'string' && x.id.length > 0 && x.id.length <= 120 &&
      Number.isFinite(x.updatedAt) && x.updatedAt > 0,
  );
}

interface DocRow {
  kind: string;
  id: string;
  rev: number;
  updated_at: number;
  deleted: number;
  data: string;
}

async function pull(env: Env, since: number) {
  const { results } = await env.DB.prepare('SELECT kind, id, rev, updated_at, deleted, data FROM docs WHERE rev > ? ORDER BY rev LIMIT ?')
    .bind(since, PAGE)
    .all<DocRow>();
  let rows = results;
  let more = false;
  let rev: number;
  if (rows.length === PAGE) {
    // la página está llena: la última numeración puede venir a medias, se deja para la siguiente petición
    const lastRev = rows[rows.length - 1].rev;
    rows = rows.filter((r) => r.rev < lastRev);
    more = true;
    rev = rows.length ? rows[rows.length - 1].rev : lastRev - 1;
  } else {
    rev = rows.length ? rows[rows.length - 1].rev : since;
  }
  const docs: SyncDoc[] = rows.map((r) => ({
    kind: r.kind as SyncDoc['kind'], id: r.id, updatedAt: r.updated_at, deleted: r.deleted === 1, data: JSON.parse(r.data),
  }));
  return { ok: true, rev, docs, more };
}

async function loadDocs<T>(env: Env, kind: string, where = '', ...binds: unknown[]): Promise<{ data: T; deleted: boolean }[]> {
  const { results } = await env.DB.prepare(`SELECT data, deleted FROM docs WHERE kind = ? ${where}`)
    .bind(kind, ...binds)
    .all<{ data: string; deleted: number }>();
  return results.map((r) => ({ data: JSON.parse(r.data) as T, deleted: r.deleted === 1 }));
}

/** Las categorías vigentes: las de serie más lo que se haya cambiado o borrado desde la app. */
async function loadCategories(env: Env): Promise<Category[]> {
  const map = new Map(defaultCategories(1).map((c) => [c.id, c]));
  for (const { data, deleted } of await loadDocs<Category>(env, 'cat')) {
    if (deleted || data.deleted) map.delete(data.id);
    else map.set(data.id, data);
  }
  return [...map.values()];
}

// ---------------------------------------------------------------- fechas en la zona de quien paga

/** Zona horaria: la que pida la llamada, la que guardó la app, la que deduce Cloudflare, o Madrid. */
async function zoneFor(req: Request, env: Env, explicit: string | null): Promise<string> {
  if (explicit) return explicit;
  const saved = await env.DB.prepare(`SELECT data FROM docs WHERE kind = 'setting' AND id = 'timezone' AND deleted = 0`).first<{ data: string }>();
  const value = saved ? (JSON.parse(saved.data) as { value?: unknown }).value : null;
  if (typeof value === 'string' && value) return value;
  return (req as unknown as { cf?: { timezone?: string } }).cf?.timezone || 'Europe/Madrid';
}

function localNow(timeZone: string): { date: string; time: string } {
  let tz = timeZone;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
  } catch {
    tz = 'Europe/Madrid';
  }
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour') === '24' ? '00' : get('hour')}:${get('minute')}` };
}

const euros = (cents: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const euros0 = (cents: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Math.round(cents / 100));

async function monthTxs(env: Env, months: string[]): Promise<Tx[]> {
  const from = `${months[0]}-01`;
  const to = `${months[months.length - 1]}-31`;
  const rows = await loadDocs<Tx>(env, 'tx', `AND deleted = 0 AND json_extract(data, '$.date') BETWEEN ? AND ?`, from, to);
  return rows.map((r) => r.data);
}

function prevMonth(month: string, back: number): string {
  const [y, m] = month.split('-').map(Number);
  const total = y * 12 + (m - 1) - back;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

const HEX_LIGHT = ['#b4bac3', '#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const HEX_DARK = ['#59606b', '#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

// ---------------------------------------------------------------- rutas

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, '').replace(/\/$/, '') || '/';
  const method = req.method;
  await ensureSchema(env);

  if (path === '/status' && method === 'GET') {
    return json({ ok: true, app: 'hucha', claimed: (await getMeta(env, 'auth')) !== null, reset: (env.RESET_CODE ?? '').length >= RESET_MIN });
  }

  const body = async <T,>(): Promise<T | null> => {
    try {
      const text = await req.text();
      if (text.length > 4_000_000) return null;
      return text ? (JSON.parse(text) as T) : ({} as T);
    } catch {
      return null;
    }
  };

  if (path === '/setup' && method === 'POST') {
    const b = await body<{ password?: string; device?: string }>();
    if (!b?.password || b.password.length < 10) return fail(400, 'La contraseña necesita al menos 10 caracteres.');
    if (b.password.length > 200) return fail(400, 'La contraseña es demasiado larga.');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const record = JSON.stringify({ salt: b64(salt), hash: await hashPassword(b.password, salt) });
    // solo la primera persona que llega puede poner la contraseña
    const res = await env.DB.prepare(`INSERT OR IGNORE INTO meta (key, value) VALUES ('auth', ?)`).bind(record).run();
    if (!res.meta.changes) return fail(409, 'Este servidor ya tiene contraseña. Entra con ella.');
    return json({ ok: true, token: await issueToken(env, 'full', b.device ?? 'Dispositivo') });
  }

  if (path === '/login' && method === 'POST') {
    const b = await body<{ password?: string; device?: string }>();
    const auth = await getMeta(env, 'auth');
    if (!auth) return fail(409, 'Este servidor aún no tiene contraseña.');
    if (await tooManyAttempts(env)) return fail(429, 'Demasiados intentos. Espera un cuarto de hora.');
    const { salt, hash } = JSON.parse(auth) as { salt: string; hash: string };
    const candidate = await hashPassword(b?.password ?? '', unb64(salt));
    if (!safeEqual(candidate, hash)) {
      await env.DB.prepare('INSERT INTO attempts (at) VALUES (?)').bind(Date.now()).run();
      return fail(401, 'Contraseña incorrecta.');
    }
    return json({ ok: true, token: await issueToken(env, 'full', b?.device ?? 'Dispositivo') });
  }

  // contraseña olvidada: no se puede recuperar, pero el dueño del servidor puede poner otra
  if (path === '/reset' && method === 'POST') {
    const b = await body<{ code?: string; password?: string; device?: string }>();
    const code = env.RESET_CODE ?? '';
    if (code.length < RESET_MIN) return fail(403, 'Todavía no veo la frase en tu Cloudflare (o tiene menos de 12 caracteres).');
    if (await tooManyAttempts(env)) return fail(429, 'Demasiados intentos. Espera un cuarto de hora.');
    if (!safeEqual(await sha256(b?.code ?? ''), await sha256(code))) {
      await env.DB.prepare('INSERT INTO attempts (at) VALUES (?)').bind(Date.now()).run();
      return fail(401, 'Esa frase no coincide con la que guardaste en Cloudflare.');
    }
    if (!b?.password || b.password.length < 10) return fail(400, 'La contraseña necesita al menos 10 caracteres.');
    if (b.password.length > 200) return fail(400, 'La contraseña es demasiado larga.');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const record = JSON.stringify({ salt: b64(salt), hash: await hashPassword(b.password, salt) });
    await env.DB.prepare(`INSERT INTO meta (key, value) VALUES ('auth', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(record).run();
    // los dispositivos que estaban dentro tienen que volver a entrar; el atajo y el widget siguen como estaban
    await env.DB.prepare(`DELETE FROM tokens WHERE scope = 'full'`).run();
    return json({ ok: true, token: await issueToken(env, 'full', b.device ?? 'Dispositivo') });
  }

  const who = await authenticate(req, env, url);
  if (!who) return fail(401, 'Falta la clave o no es válida.');
  const allow = (...scopes: Scope[]) => scopes.includes(who.scope);

  // ---- apuntar un pago (atajo de Apple Pay)
  if (path === '/ingest' && (method === 'POST' || method === 'GET')) {
    if (!allow('ingest', 'full')) return fail(403, 'Esta clave no sirve para apuntar pagos.');
    let input: Record<string, unknown> = Object.fromEntries(url.searchParams);
    if (method === 'POST') {
      const type = req.headers.get('content-type') ?? '';
      if (type.includes('form')) input = { ...input, ...Object.fromEntries((await req.formData()) as unknown as Iterable<[string, string]>) };
      else input = { ...input, ...((await body<Record<string, unknown>>()) ?? {}) };
    }
    const pick = (...keys: string[]) => {
      for (const k of keys) {
        const v = input[k];
        if (v !== undefined && v !== null && String(v).trim()) return String(v).trim();
      }
      return '';
    };
    const cents = parseAmount(pick('amount', 'importe', 'cantidad'));
    if (!cents) return fail(400, 'No he recibido el importe del pago.');
    const rawMerchant = pick('merchant', 'comercio', 'name', 'nombre').slice(0, 120) || 'Pago con Apple Pay';
    const amount = pick('type', 'tipo') === 'income' ? Math.abs(cents) : -Math.abs(cents);
    const now = localNow(await zoneFor(req, env, pick('tz') || null));
    const date = /^\d{4}-\d{2}-\d{2}$/.test(pick('date', 'fecha')) ? pick('date', 'fecha') : now.date;

    // Atajos a veces repite la llamada: el mismo pago dos veces en dos minutos se apunta una sola vez
    const recent = await loadDocs<Tx>(env, 'tx', `AND deleted = 0 AND updated_at > ? AND json_extract(data, '$.source') = 'applepay'`, Date.now() - 120_000);
    const twin = recent.find((r) => r.data.amount === amount && normalize(r.data.raw ?? r.data.merchant) === normalize(rawMerchant));

    const [cats, rules] = await Promise.all([loadCategories(env), loadDocs<Rule>(env, 'rule', 'AND deleted = 0')]);
    const idx = indexCategories(cats);
    let tx = twin?.data;
    if (!tx) {
      const categorize = makeCategorizer(rules.map((r) => r.data), new Set(cats.map((c) => c.id)));
      const merchant = cleanMerchant(rawMerchant);
      tx = {
        id: crypto.randomUUID(), date, time: now.time, amount, merchant, raw: rawMerchant,
        // un pago no puede caer en una categoría de ingresos por una coincidencia de palabras
        categoryId: categorize(rawMerchant, (id) => fitsSign(idx.byId.get(id)?.kind, amount, true)),
        card: true, source: 'applepay', updatedAt: Date.now(),
      };
      await writeDocs(env, [{ kind: 'tx', id: tx.id, updatedAt: tx.updatedAt, deleted: false, data: tx }]);
    }
    const month = tx.date.slice(0, 7);
    const summary = summarizeMonth(await monthTxs(env, [month]), idx, month);
    const category = tx.categoryId ? idx.byId.get(tx.categoryId)?.name : null;
    const message = `${tx.merchant}: ${euros(Math.abs(tx.amount))}${category ? ` en ${category}` : ' (sin clasificar)'}. Llevas ${euros0(summary.expense)} este mes.`;
    return json({ ok: true, duplicate: Boolean(twin), id: tx.id, category, message });
  }

  // ---- resumen para el widget
  if (path === '/summary' && method === 'GET') {
    if (!allow('read', 'full')) return fail(403, 'Esta clave no sirve para leer el resumen.');
    const now = localNow(await zoneFor(req, env, url.searchParams.get('tz')));
    const month = now.date.slice(0, 7);
    const months = [prevMonth(month, 3), prevMonth(month, 2), prevMonth(month, 1), month];
    const [cats, txs] = await Promise.all([loadCategories(env), monthTxs(env, months)]);
    const idx = indexCategories(cats);
    const s = summarizeMonth(txs, idx, month);
    const pace = spendingPace(txs, idx, month, now.date);
    const budget = idx.groups.reduce((a, g) => a + (g.kind === 'expense' && g.budget ? g.budget : 0), 0);
    // cuántos pagos hay en cada grupo: el widget dibuja un punto por cada uno
    const counts = new Map<string, number>();
    for (const t of txs) {
      if (!t.date.startsWith(month) || kindOf(idx, t) !== 'expense' || t.amount >= 0) continue;
      const id = groupOf(idx, t.categoryId)?.id ?? NONE_ID;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    // el saldo, si en la app se ha dicho cuánto hay en la cuenta
    let balance: { now: number; monthStart: number } | null = null;
    const saved = await env.DB.prepare(`SELECT data FROM docs WHERE kind = 'setting' AND id = 'balanceAnchor' AND deleted = 0`).first<{ data: string }>();
    const anchor = saved ? (JSON.parse(saved.data) as { value?: unknown }).value : null;
    if (isAnchor(anchor)) {
      const before = `${prevMonth(month, 1)}-31`;
      const from = anchor.date < before ? anchor.date : before;
      const since = (await loadDocs<Tx>(env, 'tx', `AND deleted = 0 AND json_extract(data, '$.date') >= ?`, from)).map((r) => r.data);
      balance = { now: balanceAt(since, anchor, now.date), monthStart: balanceAt(since, anchor, before) };
    }
    const recent = txs
      .filter((t) => t.date.startsWith(month))
      .sort((a, b) => (a.date + (a.time ?? '') < b.date + (b.time ?? '') ? 1 : -1))
      .slice(0, 5)
      .map((t) => ({ merchant: t.merchant, amount: t.amount, date: t.date, category: t.categoryId ? (idx.byId.get(t.categoryId)?.name ?? null) : null }));
    return json({
      ok: true, month, day: Number(now.date.slice(8)),
      spent: s.expense, income: s.income, net: s.net,
      today: s.daily[Number(now.date.slice(8)) - 1] ?? 0,
      projected: pace.projected, deltaVsPrevious: pace.deltaVsPrevious,
      budget: budget || null, uncategorized: s.uncategorized, balance,
      groups: s.groups.filter((g) => g.amount > 0).map((g) => ({
        name: g.name, amount: g.amount, share: g.share, count: counts.get(g.id) ?? 0,
        color: HEX_LIGHT[g.color] ?? HEX_LIGHT[0], colorDark: HEX_DARK[g.color] ?? HEX_DARK[0],
      })),
      recent,
    });
  }

  // a partir de aquí, solo la app
  if (!allow('full')) return fail(403, 'Esta clave no da acceso a los datos.');

  if (path === '/sync' && method === 'GET') {
    const since = Math.max(0, Number(url.searchParams.get('since')) || 0);
    return json(await pull(env, since));
  }

  if (path === '/sync' && method === 'POST') {
    const b = await body<{ docs?: unknown[] }>();
    if (!b || !Array.isArray(b.docs)) return fail(400, 'Petición no válida.');
    if (b.docs.length > MAX_PUSH) return fail(413, `Como mucho ${MAX_PUSH} registros por envío.`);
    const docs = b.docs.filter(validDoc);
    await writeDocs(env, docs);
    return json({ ok: true, accepted: docs.length });
  }

  if (path === '/tokens' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, label, scope, created_at, last_used_at FROM tokens ORDER BY created_at DESC')
      .all<{ id: string; label: string; scope: Scope; created_at: number; last_used_at: number | null }>();
    // `current` dice cuál es la sesión de quien pregunta, para no dejarle cerrarse a sí mismo por error
    return json({ ok: true, current: who.id, tokens: results.map((t) => ({ id: t.id, label: t.label, scope: t.scope, createdAt: t.created_at, lastUsedAt: t.last_used_at })) });
  }

  if (path === '/tokens' && method === 'POST') {
    const b = await body<{ scope?: Scope; label?: string }>();
    if (b?.scope !== 'ingest' && b?.scope !== 'read') return fail(400, 'Tipo de clave no válido.');
    return json({ ok: true, token: await issueToken(env, b.scope, b.label ?? '') });
  }

  const tokenMatch = path.match(/^\/tokens\/([\w-]+)$/);
  if (tokenMatch && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM tokens WHERE id = ?').bind(tokenMatch[1]).run();
    return json({ ok: true });
  }

  if (path === '/logout' && method === 'POST') {
    await env.DB.prepare('DELETE FROM tokens WHERE id = ?').bind(who.id).run();
    return json({ ok: true });
  }

  return fail(404, 'Esa dirección no existe.');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      try {
        return await handleApi(req, env, url);
      } catch (e) {
        console.error('api', url.pathname, e);
        return fail(500, 'Algo ha fallado en el servidor.');
      }
    }
    return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Hucha', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
