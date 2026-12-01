// Prueba de punta a punta del servidor. Con `npm run dev:server` en marcha sobre una base vacía:
//   node worker/e2e.mjs [http://localhost:8787]
import assert from 'node:assert/strict';

const base = process.argv[2] ?? 'http://localhost:8787';
const call = async (path, { method, body, token, headers } = {}) => {
  const res = await fetch(`${base}/api${path}`, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
};
const step = (name) => console.log(`✓ ${name}`);
const password = 'una-clave-larga-de-prueba';
const today = new Date().toISOString().slice(0, 10);

let r = await call('/status');
assert.equal(r.data.claimed, false, 'esta prueba necesita un servidor sin estrenar');

r = await call('/sync?since=0');
assert.equal(r.status, 401);
step('sin clave no se entra');

r = await call('/setup', { body: { password: 'corta' } });
assert.equal(r.status, 400);
r = await call('/setup', { body: { password, device: 'PC' } });
assert.equal(r.status, 200);
const app = r.data.token;
assert.match(app, /^hk_app_/);
r = await call('/setup', { body: { password: 'otra-clave-distinta' } });
assert.equal(r.status, 409);
step('la contraseña se crea una sola vez');

r = await call('/login', { body: { password: 'incorrecta-incorrecta' } });
assert.equal(r.status, 401);
r = await call('/login', { body: { password, device: 'iPhone' } });
assert.equal(r.status, 200);
const phone = r.data.token;
step('entrar desde un segundo dispositivo');

// el PC sube una regla, una categoría propia y un movimiento
const t0 = Date.now();
const docs = [
  { kind: 'cat', id: 'mi-cat', updatedAt: t0, deleted: false, data: { id: 'mi-cat', name: 'Mascotas', kind: 'expense', parentId: null, color: 5, icon: 'Dog', budget: 5000, order: 50, updatedAt: t0 } },
  { kind: 'rule', id: 'r1', updatedAt: t0, deleted: false, data: { id: 'r1', pattern: 'tot bo', categoryId: 'mi-cat', updatedAt: t0 } },
  { kind: 'tx', id: 't1', updatedAt: t0, deleted: false, data: { id: 't1', date: today, amount: -1250, merchant: 'Mercadona', categoryId: 'c-super', source: 'manual', updatedAt: t0 } },
  { kind: 'nope', id: 'x', updatedAt: t0, deleted: false, data: {} },
];
r = await call('/sync', { token: app, body: { docs } });
assert.equal(r.data.accepted, 3, 'los registros de tipo desconocido se descartan');
r = await call('/sync?since=0', { token: phone });
assert.equal(r.data.docs.length, 3);
const rev1 = r.data.rev;
assert.ok(rev1 >= 1);
step('lo que sube un dispositivo lo baja el otro');

// el móvil edita el movimiento; una versión vieja no debe pisarlo
r = await call('/sync', { token: phone, body: { docs: [{ kind: 'tx', id: 't1', updatedAt: t0 + 5000, deleted: false, data: { ...docs[2].data, amount: -1399, updatedAt: t0 + 5000 } }] } });
r = await call('/sync', { token: app, body: { docs: [{ kind: 'tx', id: 't1', updatedAt: t0 + 1000, deleted: false, data: { ...docs[2].data, amount: -1, updatedAt: t0 + 1000 } }] } });
r = await call(`/sync?since=${rev1}`, { token: app });
assert.equal(r.data.docs.length, 1);
assert.equal(r.data.docs[0].data.amount, -1399);
const rev2 = r.data.rev;
step('gana el cambio más reciente');

// claves limitadas
r = await call('/tokens', { token: app, body: { scope: 'ingest', label: 'Atajo de Apple Pay' } });
const pay = r.data.token;
assert.match(pay, /^hk_pago_/);
r = await call('/tokens', { token: app, body: { scope: 'read', label: 'Widget' } });
const widget = r.data.token;
r = await call('/sync?since=0', { token: pay });
assert.equal(r.status, 403);
r = await call('/summary', { token: pay });
assert.equal(r.status, 403);
r = await call('/ingest', { token: widget, body: { amount: '1 €', merchant: 'x' } });
assert.equal(r.status, 403);
step('la clave del atajo no lee datos y la del widget no escribe');

// Apple Pay: importe como texto con formato español, comercio en mayúsculas
r = await call('/ingest', { token: pay, body: { amount: '23,40 €', merchant: 'MERCADONA AV. DEL PUERTO', card: 'Trade Republic' } });
assert.equal(r.status, 200);
assert.equal(r.data.category, 'Supermercado');
assert.match(r.data.message, /Mercadona Av\. del Puerto: 23,40\s€ en Supermercado\. Llevas 37\s€ este mes\./);
const again = await call('/ingest', { token: pay, body: { amount: '23,40 €', merchant: 'MERCADONA AV. DEL PUERTO' } });
assert.equal(again.data.duplicate, true);
assert.equal(again.data.id, r.data.id);
step('un pago de Apple Pay se apunta, se clasifica y no se duplica si el atajo repite');

r = await call('/ingest', { token: pay, body: { amount: '€8.90', merchant: 'LS Tot Bo SCP' } });
assert.equal(r.data.category, 'Mascotas', 'las reglas propias también valen en el servidor');
// un pago nunca cae en una categoría de ingresos por una coincidencia de palabras
r = await call('/ingest', { token: pay, body: { amount: '5,46 €', merchant: 'ABONO TRANSPORTE CRTM' } });
assert.equal(r.data.category, 'Transporte público');
r = await call('/ingest', { token: pay, body: { amount: '3,00 €', merchant: 'Refund Desk Kiosk' } });
assert.equal(r.data.category, null);
r = await call('/ingest', { token: pay, body: { merchant: 'Sin importe' } });
assert.equal(r.status, 400);
r = await call(`/ingest?amount=${encodeURIComponent('5,00 €')}&merchant=Bar%20Pepe&key=${pay}`);
// así llama el atajo tal como lo explica la app: la clave en la dirección, sin cabeceras, y el pago en JSON
const viaUrl = await call(`/ingest?key=${pay}`, { body: { amount: '5,00 €', merchant: 'Bar Pepe' } });
assert.equal(viaUrl.status, 200);
assert.equal(viaUrl.data.duplicate, true, 'es el mismo pago de la línea anterior: no se apunta dos veces');
assert.equal((await call('/ingest?key=hk_pago_inventada', { body: { amount: '1,00', merchant: 'x' } })).status, 401);
assert.equal(r.data.category, 'Cafés y bares');
step('reglas propias, errores claros y llamada por dirección');

r = await call(`/sync?since=${rev2}`, { token: phone });
assert.equal(r.data.docs.length, 5);
assert.ok(r.data.docs.every((d) => d.data.source === 'applepay' && d.data.amount < 0 && d.data.card === true));
step('los pagos llegan a la app en la siguiente sincronización');

r = await call('/summary', { token: widget });
assert.equal(r.status, 200);
assert.equal(r.data.spent, 1399 + 2340 + 890 + 500 + 546 + 300);
assert.equal(r.data.groups[0].name, 'Comida');
assert.equal(r.data.budget, 5000);
assert.equal(r.data.recent.length, 5);
assert.equal(r.data.balance, null, 'sin saldo anotado no se inventa uno');
assert.ok(r.data.groups.every((g) => g.count >= 1), 'cada grupo dice cuántos pagos lleva');
step('el widget recibe el resumen del mes');

// en la app se anota cuánto había ayer en la cuenta: el widget da el saldo de hoy
const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
const t1 = Date.now();
r = await call('/sync', { token: app, body: { docs: [{ kind: 'setting', id: 'balanceAnchor', updatedAt: t1, deleted: false, data: { key: 'balanceAnchor', value: { date: yesterday, amount: 100000 }, updatedAt: t1 } }] } });
r = await call('/summary', { token: widget });
assert.equal(r.data.balance.now, 100000 - (1399 + 2340 + 890 + 500 + 546 + 300));
assert.equal(r.data.balance.monthStart <= 100000, true);
step('con el saldo anotado, el widget sabe cuánto queda en la cuenta');

// borrar una categoría de serie: el servidor deja de usarla al clasificar
r = await call('/sync', { token: app, body: { docs: [{ kind: 'cat', id: 'c-cafes', updatedAt: Date.now(), deleted: true, data: { id: 'c-cafes', deleted: true } }] } });
r = await call('/ingest', { token: pay, body: { amount: '2,00', merchant: 'Bar Manolo' } });
assert.equal(r.data.category, null);
step('una categoría borrada deja de asignarse');

// paginación: 1.200 registros en tres envíos se bajan enteros en varias páginas
const many = Array.from({ length: 1200 }, (_, i) => ({ kind: 'tx', id: `bulk-${i}`, updatedAt: t0, deleted: false, data: { id: `bulk-${i}`, date: '2025-01-15', amount: -100, merchant: 'Lote', categoryId: null, source: 'import', updatedAt: t0 } }));
for (let i = 0; i < many.length; i += 400) await call('/sync', { token: app, body: { docs: many.slice(i, i + 400) } });
let since = 0;
const seen = new Set();
for (let page = 0; page < 10; page++) {
  r = await call(`/sync?since=${since}`, { token: phone });
  for (const d of r.data.docs) seen.add(`${d.kind}:${d.id}`);
  since = r.data.rev;
  if (!r.data.more) break;
}
assert.equal([...seen].filter((k) => k.startsWith('tx:bulk-')).length, 1200);
r = await call('/sync', { token: app, body: { docs: Array.from({ length: 501 }, () => many[0]) } });
assert.equal(r.status, 413);
step('la descarga por páginas no pierde nada');

// anular claves y cerrar sesión
r = await call('/tokens', { token: app });
assert.equal(r.data.tokens.filter((t) => t.scope === 'full').some((t) => t.id === r.data.current), true, 'la lista dice cuál es la sesión de quien pregunta');
const payId = r.data.tokens.find((t) => t.scope === 'ingest').id;
assert.ok(r.data.tokens.every((t) => !('hash' in t)));
await call(`/tokens/${payId}`, { token: app, method: 'DELETE' });
r = await call('/ingest', { token: pay, body: { amount: '1', merchant: 'x' } });
assert.equal(r.status, 401);
await call('/logout', { token: phone, method: 'POST' });
r = await call('/sync?since=0', { token: phone });
assert.equal(r.status, 401);
step('una clave anulada deja de funcionar');

// contraseña olvidada: solo quien puede guardar una frase secreta en el Cloudflare del servidor pone otra
const RESET = process.env.RESET_CODE ?? 'frase-de-prueba-para-reset';
r = await call('/status');
if (r.data.reset) {
  r = await call('/reset', { body: { code: 'otra-frase-que-no-es-la-buena', password: 'contraseña-nueva-1' } });
  assert.equal(r.status, 401);
  r = await call('/reset', { body: { code: RESET, password: 'corta' } });
  assert.equal(r.status, 400);
  r = await call('/reset', { body: { code: RESET, password: 'contraseña-nueva-1' } });
  assert.equal(r.status, 200);
  const renewed = r.data.token;
  assert.equal((await call('/sync?since=0', { token: app })).status, 401, 'los dispositivos que estaban dentro tienen que volver a entrar');
  r = await call('/sync?since=0', { token: renewed });
  assert.ok(r.data.docs.length > 0, 'los datos siguen ahí');
  assert.equal((await call('/login', { body: { password } })).status, 401, 'la contraseña vieja deja de valer');
  assert.equal((await call('/login', { body: { password: 'contraseña-nueva-1' } })).status, 200);
  assert.equal((await call('/summary', { token: widget })).status, 200, 'el widget sigue funcionando');
  step('con la frase guardada en Cloudflare se pone una contraseña nueva sin perder nada');
} else {
  r = await call('/reset', { body: { code: 'una-frase-cualquiera-larga', password: 'contraseña-nueva-1' } });
  assert.equal(r.status, 403);
  step('sin frase guardada en Cloudflare, nadie puede cambiar la contraseña');
}

// freno a los intentos de adivinar la contraseña
let blocked = false;
for (let i = 0; i < 12; i++) {
  r = await call('/login', { body: { password: `intento-numero-${i}` } });
  if (r.status === 429) { blocked = true; break; }
}
assert.ok(blocked);
r = await call('/login', { body: { password } });
assert.equal(r.status, 429, 'durante el bloqueo ni la contraseña buena entra');
step('tras varios fallos seguidos, el acceso se bloquea un rato');

console.log('\nTodo en orden.');
