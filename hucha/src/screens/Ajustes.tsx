import { ChevronRight, Cloud, CloudOff, Copy, FileUp, KeyRound, RefreshCw, Smartphone, Tags, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Card, Field, IconButton, Segmented, inputClass } from '../components/ui.tsx';
import { APP_VERSION, IS_PREVIEW, useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { db } from '../lib/db.ts';
import { loadDemo } from '../lib/demo.ts';
import { dayShort, money, money0, monthLabel } from '../lib/format.ts';
import { parseStatement, type ParsedFile } from '../lib/importers.ts';
import { clearDemo, dryRun, ensureSeed, exportAll, importBackup, importTxs, type DryRunLine, type ImportResult } from '../lib/store.ts';
import { shortcutUrl, widgetProgram } from '../lib/setup.ts';
import { ApiError, authed, connect, disconnect, getSyncConfig, probeServer, syncNow, useSyncStatus } from '../lib/sync.ts';
import { applyTheme, readTheme, type Theme } from '../lib/theme.ts';

export function Ajustes() {
  const { go } = useApp();
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.02em]">Ajustes</h1>

      <button
        type="button" onClick={() => go('categorias')}
        className="card flex items-center gap-3 p-4 text-left hover:bg-well lg:hidden"
      >
        <span className="grid size-10 place-items-center rounded-full bg-well"><Tags size={19} aria-hidden="true" /></span>
        <span className="flex-1">
          <span className="block text-[15.5px] font-semibold">Categorías y reglas</span>
          <span className="block text-[13px] text-ink-2">Grupos, colores, presupuestos y clasificación automática</span>
        </span>
        <ChevronRight size={18} className="text-ink-3" aria-hidden="true" />
      </button>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <ImportCard />
          <DataCard />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <SyncCard />
          {!IS_PREVIEW && <ThemeCard />}
        </div>
      </div>
      <p className="label text-center">Hucha {APP_VERSION}</p>
    </div>
  );
}

// ---------------------------------------------------------------- importar

function ImportCard() {
  const { toast } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  const onFile = async (file: File | undefined) => {
    setError('');
    setResult(null);
    setParsed(null);
    if (!file) return;
    setFileName(file.name);
    if (/\.pdf$/i.test(file.name)) {
      setError('Ese archivo es un PDF. De momento se importa el CSV: en Trade Republic, Perfil → Extractos → Exportación de transacciones.');
      return;
    }
    try {
      const p = parseStatement(await file.text());
      if (p.rows.length === 0) setError('El archivo no trae ningún movimiento con importe.');
      else setParsed(p);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const run = async () => {
    if (!parsed) return;
    const r = await importTxs(parsed.rows);
    setResult(r);
    setParsed(null);
    toast(r.added > 0 ? `${r.added} movimientos importados` : r.updated > 0 ? `${r.updated} movimientos puestos al día` : 'No había nada nuevo');
    if (input.current) input.current.value = '';
  };

  const dates = parsed?.rows.map((r) => r.date).sort() ?? [];

  return (
    <Card title="Importar movimientos del banco" subtitle="Sube el extracto y la app clasifica cada movimiento. Puedes importar el mismo periodo dos veces: no duplica nada.">
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-[14px] text-ink-2">
        <li>En Trade Republic: <strong className="text-ink">Perfil → Extractos → Exportación de transacciones</strong>.</li>
        <li>Elige las fechas y pulsa Crear. Te llega un archivo CSV.</li>
        <li>Súbelo aquí.</li>
      </ol>
      <p className="text-[13px] text-ink-2">También vale el CSV de otros bancos si trae fecha, concepto e importe.</p>

      <div>
        <input
          ref={input} id="import-file" type="file" accept=".csv,text/csv,text/plain" className="sr-only"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <label
          htmlFor="import-file"
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-ctl bg-inverse px-4 font-medium text-on-inverse hover:opacity-90 focus-within:outline-2"
        >
          <FileUp size={18} aria-hidden="true" /> Elegir archivo CSV
        </label>
      </div>

      {error && <p role="alert" className="rounded-ctl bg-crit-wash px-3 py-2.5 text-[13.5px] text-crit-ink">{error}</p>}

      {parsed && (
        <div className="flex min-w-0 flex-col gap-3 rounded-ctl bg-well p-3.5">
          <p className="text-[14px]">
            <strong>{fileName}</strong> · {parsed.formatLabel}
            <br />
            {parsed.rows.length} movimientos, del {dayShort(dates[0])} {dates[0].slice(0, 4)} al {dayShort(dates[dates.length - 1])} {dates[dates.length - 1].slice(0, 4)}
            {parsed.skipped > 0 && ` (${parsed.skipped} filas sin importe se ignoran)`}.
          </p>
          <ul className="flex flex-col gap-1 text-[13px]">
            {parsed.rows.slice(0, 4).map((r, i) => (
              <li key={i} className="flex items-baseline gap-2">
                <span className="tnum shrink-0 text-ink-2">{dayShort(r.date)}</span>
                <span className="min-w-0 flex-1 truncate">{r.merchant ?? r.description}</span>
                <span className="tnum shrink-0 font-medium">{money(r.amount)}</span>
              </li>
            ))}
            {parsed.rows.length > 4 && <li className="text-ink-2">…y {parsed.rows.length - 4} más</li>}
          </ul>
          <FileReport parsed={parsed} />
          <div className="flex gap-2">
            <Button variant="primary" onClick={run}>Importar {parsed.rows.length}</Button>
            <Button onClick={() => { setParsed(null); if (input.current) input.current.value = ''; }}>Cancelar</Button>
          </div>
        </div>
      )}

      {result && (
        <p role="status" className="rounded-ctl bg-good-wash px-3 py-2.5 text-[13.5px] text-good-ink">
          {result.added} nuevos.
          {result.updated > 0 && ` ${result.updated} que ya tenías, con la clasificación puesta al día.`}
          {result.merged > 0 && ` ${result.merged} ya estaban apuntados (Apple Pay o a mano) y se han unido.`}
          {result.duplicates > 0 && ` ${result.duplicates} ya importados antes, sin cambios.`}
        </p>
      )}
    </Card>
  );
}

/** Nombre legible de los tipos de movimiento de Trade Republic. El código original va al lado. */
const TYPE_NAMES: Record<string, string> = {
  CARD_TRANSACTION: 'Pago con tarjeta',
  CARD_TRANSACTION_INTERNATIONAL: 'Pago con tarjeta en otra moneda',
  TRANSFER_INBOUND: 'Transferencia recibida',
  TRANSFER_INSTANT_INBOUND: 'Transferencia inmediata recibida',
  TRANSFER_IN: 'Transferencia recibida',
  CUSTOMER_INBOUND: 'Transferencia recibida',
  TRANSFER_OUT: 'Transferencia enviada',
  TRANSFER_OUTBOUND: 'Transferencia enviada',
  TRANSFER_INSTANT_OUTBOUND: 'Transferencia inmediata enviada',
  CUSTOMER_OUTBOUND_REQUEST: 'Retirada a otra cuenta',
  TRANSFER_DIRECT_DEBIT_INBOUND: 'Recibo domiciliado',
  CUSTOMER_INPAYMENT: 'Recarga con tarjeta',
  BUY: 'Compra de valores',
  SELL: 'Venta de valores',
  INTEREST_PAYMENT: 'Intereses',
  DIVIDEND: 'Dividendo',
  BENEFITS_SAVEBACK: 'Saveback',
};

/**
 * Informe del archivo antes de importarlo: qué trae y cómo lo va a contar la app.
 * No muestra nombres ni conceptos, solo totales: se puede enseñar para pedir ayuda.
 */
function FileReport({ parsed }: { parsed: ParsedFile }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ byMonth: DryRunLine[]; byType: DryRunLine[] } | null>(null);
  useEffect(() => {
    let alive = true;
    void dryRun(parsed.rows).then((d) => alive && setData(d));
    return () => { alive = false; };
  }, [parsed]);
  if (!data) return null;

  const why = Object.entries(parsed.skippedWhy);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <button
        type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="self-start text-left text-[13px] font-medium underline underline-offset-2"
      >
        {open ? 'Ocultar el detalle' : 'Ver qué trae el archivo y cómo se va a contar'}
      </button>
      {open && (
        <div className="flex min-w-0 flex-col gap-4 rounded-ctl bg-surface p-3">
          <ReportList title="Por meses" lines={data.byMonth.slice(0, 12)} label={(l) => monthLabel(l.key)} />
          <ReportList
            title="Por tipo de movimiento" lines={data.byType}
            label={(l) => TYPE_NAMES[l.key] ?? l.key} code={(l) => (TYPE_NAMES[l.key] ? l.key : null)}
          />
          <p className="text-[12.5px] text-ink-2">
            «Entra» y «sale» es lo que dice el archivo. «Cuenta» es lo que la app sumará en el balance del mes.
            Lo que no cuenta es inversión o dinero que mueves entre tus cuentas.
          </p>
          {why.length > 0 && (
            <p className="text-[12.5px] text-ink-2">
              Filas que se dejan fuera: {why.map(([reason, n]) => `${n} por ${reason}`).join(', ')}.
            </p>
          )}
          <p className="font-mono text-[11px] break-words text-ink-2">Columnas: {parsed.columns.join(', ')}</p>
        </div>
      )}
    </div>
  );
}

function ReportList({
  title, lines, label, code,
}: {
  title: string;
  lines: DryRunLine[];
  label: (l: DryRunLine) => string;
  code?: (l: DryRunLine) => string | null;
}) {
  return (
    <div className="min-w-0">
      <p className="label mb-1.5">{title}</p>
      <ul className="flex flex-col divide-y divide-line text-[13px]">
        {lines.map((l) => (
          <li key={l.key} className="flex flex-col gap-0.5 py-2">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold">{label(l)}</span>
              {code?.(l) && <span className="font-mono text-[10.5px] text-ink-2">{code(l)}</span>}
              <span className="ml-auto text-ink-2">{l.count} mov.</span>
            </p>
            <p className="tnum text-ink-2">
              Entra <span className="text-ink">{money0(l.inflow)}</span> · sale <span className="text-ink">{money0(l.outflow)}</span>
            </p>
            <p className="tnum text-ink-2">
              Cuenta: ingresos <span className="font-semibold text-ink">{money0(l.income)}</span> · gastos{' '}
              <span className="font-semibold text-ink">{money0(l.expense)}</span>
              {l.neutral > 0 && <> · {l.neutral} no {l.neutral === 1 ? 'cuenta' : 'cuentan'}</>}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- sincronización, Apple Pay y widget

interface TokenInfo {
  id: string;
  label: string;
  scope: 'full' | 'ingest' | 'read';
  createdAt: number;
  lastUsedAt: number | null;
}

function SyncCard() {
  const status = useSyncStatus();
  const [server, setServer] = useState<'checking' | 'none' | 'new' | 'claimed'>('checking');
  const [url, setUrl] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const connected = Boolean(getSyncConfig()) && status.state !== 'off';

  const probe = async (base: string) => {
    setServer('checking');
    const r = await probeServer(base);
    setServer(r ? (r.claimed ? 'claimed' : 'new') : 'none');
  };
  useEffect(() => {
    if (!IS_PREVIEW && !connected) void probe('');
  }, [connected]);

  if (IS_PREVIEW) {
    return (
      <Card title="Tus dispositivos, Apple Pay y widget">
        <p className="text-[14px] text-ink-2">
          Esto es una vista previa: todo lo que toques se guarda solo en este navegador. En la app instalada, este apartado conecta el iPhone y el
          ordenador, y te da la dirección para que cada pago con Apple Pay se apunte solo.
        </p>
      </Card>
    );
  }

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await connect(url.trim(), password, server === 'new');
      setPassword('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo conectar.');
    } finally {
      setBusy(false);
    }
  };

  if (!connected) {
    return (
      <Card
        title="Conectar tus dispositivos"
        subtitle="Con la sincronización activa ves lo mismo en el iPhone y en el ordenador, y Apple Pay puede apuntar los pagos por ti."
      >
        {status.error && <p role="alert" className="rounded-ctl bg-warn-wash px-3 py-2.5 text-[13.5px] text-warn-ink">{status.error}</p>}
        {server === 'checking' && <p className="text-[14px] text-ink-2">Buscando el servidor…</p>}
        {server === 'none' && (
          <div className="flex flex-col gap-3">
            <p className="flex items-start gap-2 text-[14px] text-ink-2">
              <CloudOff size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
              Ahora mismo la app guarda todo solo en este dispositivo. Si ya has desplegado tu servidor de Hucha, escribe su dirección.
            </p>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void probe(url.trim()); }}>
              <input
                id="sync-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)}
                placeholder="https://hucha.tu-cuenta.workers.dev" aria-label="Dirección del servidor" className={inputClass}
              />
              <Button onClick={() => void probe(url.trim())} disabled={!url.trim()}>Buscar</Button>
            </form>
          </div>
        )}
        {(server === 'new' || server === 'claimed') && (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <Field
              label={server === 'new' ? 'Crea tu contraseña' : 'Contraseña'}
              hint={server === 'new'
                ? 'Es la llave de tus datos: la usarás una vez en cada dispositivo. Mínimo 10 caracteres. No hay forma de recuperarla, apúntala.'
                : undefined}
            >
              {(id) => (
                <input
                  id={id} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  autoComplete={server === 'new' ? 'new-password' : 'current-password'} className={inputClass}
                />
              )}
            </Field>
            {error && <p role="alert" className="rounded-ctl bg-crit-wash px-3 py-2.5 text-[13.5px] text-crit-ink">{error}</p>}
            <Button variant="primary" disabled={busy || password.length < (server === 'new' ? 10 : 1)} onClick={submit}>
              <KeyRound size={17} aria-hidden="true" /> {server === 'new' ? 'Crear y conectar' : 'Conectar'}
            </Button>
          </form>
        )}
      </Card>
    );
  }

  return (
    <>
      <Card title="Sincronización">
        <p className="flex items-start gap-2 text-[14px]">
          <Cloud size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {status.state === 'error'
              ? <span className="text-crit-ink">{status.error} {status.pending > 0 && `${status.pending} cambios esperan para subir.`}</span>
              : status.state === 'syncing'
                ? 'Sincronizando…'
                : status.lastSyncAt
                  ? `Al día. Última sincronización a las ${new Date(status.lastSyncAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}.`
                  : 'Conectado.'}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void syncNow()} disabled={status.state === 'syncing'}>
            <RefreshCw size={15} aria-hidden="true" /> Sincronizar ahora
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void disconnect()}>Desconectar este dispositivo</Button>
        </div>
        <Devices />
      </Card>
      <ApplePayCard />
    </>
  );
}

/** Los dispositivos con la sesión abierta. Si pierdes uno, desde aquí se le cierra. */
function Devices() {
  const [list, setList] = useState<{ current: string; tokens: TokenInfo[] } | null>(null);
  const load = () => authed<{ current: string; tokens: TokenInfo[] }>('/tokens').then(setList).catch(() => undefined);
  useEffect(() => { void load(); }, []);
  const devices = list?.tokens.filter((t) => t.scope === 'full') ?? [];
  if (devices.length < 2) return null;
  return (
    <div className="flex flex-col gap-1 border-t border-dashed border-line-strong pt-3">
      <h3 className="label">Dispositivos con la sesión abierta</h3>
      <ul className="flex flex-col divide-y divide-line text-[13.5px]">
        {devices.map((t) => (
          <li key={t.id} className="flex min-h-11 items-center gap-2 py-1.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{t.label}{t.id === list?.current ? ' · este' : ''}</span>
              <span className="block text-ink-2">
                {t.lastUsedAt ? `Usado por última vez el ${new Date(t.lastUsedAt).toLocaleDateString('es-ES')}` : `Conectado el ${new Date(t.createdAt).toLocaleDateString('es-ES')}`}
              </span>
            </span>
            {t.id !== list?.current && (
              <Button size="sm" variant="ghost" onClick={async () => { await authed(`/tokens/${t.id}`, { method: 'DELETE' }); void load(); }}>
                Cerrar su sesión
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Las claves del atajo y del widget: se crean, se muestran una vez y se anulan desde aquí. */
function useKeys() {
  const [tokens, setTokens] = useState<TokenInfo[]>([]);
  const [fresh, setFresh] = useState<{ scope: 'ingest' | 'read'; token: string } | null>(null);
  const [copied, setCopied] = useState('');
  const base = (getSyncConfig()?.url || window.location.origin).replace(/\/$/, '');
  const load = () => authed<{ tokens: TokenInfo[] }>('/tokens').then((r) => setTokens(r.tokens)).catch(() => undefined);
  useEffect(() => { void load(); }, []);
  const create = async (scope: 'ingest' | 'read') => {
    const r = await authed<{ token: string }>('/tokens', { body: { scope, label: scope === 'ingest' ? 'Atajo de Apple Pay' : 'Widget' } });
    setFresh({ scope, token: r.token });
    void load();
  };
  const revoke = async (id: string) => { await authed(`/tokens/${id}`, { method: 'DELETE' }); void load(); };
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      /* si el portapapeles no está disponible, el texto queda a la vista para copiarlo a mano */
    }
  };
  return { tokens, fresh, copied, base, create, revoke, copy };
}

type Keys = ReturnType<typeof useKeys>;

function ApplePayCard() {
  const keys = useKeys();
  return (
    <>
      <ShortcutCard keys={keys} />
      <WidgetCard keys={keys} />
    </>
  );
}

/** Un paso numerado de una guía: el número en un anillo y el texto al lado. */
function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="tnum mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-ink text-[12px] font-semibold" aria-hidden="true">{n}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-[14px] leading-snug">{children}</div>
    </li>
  );
}

/** Las claves ya creadas de un tipo, con su último uso: sirve para saber si el atajo o el widget están llamando. */
function KeyList({ keys, scope }: { keys: Keys; scope: 'ingest' | 'read' }) {
  const mine = keys.tokens.filter((t) => t.scope === scope);
  if (mine.length === 0) return null;
  return (
    <ul className="flex flex-col divide-y divide-line border-t border-dashed border-line-strong pt-1 text-[13.5px]">
      {mine.map((t) => (
        <li key={t.id} className="flex items-center gap-2 py-1.5">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{t.label}</span>
            <span className={`block ${t.lastUsedAt ? 'text-good-ink' : 'text-ink-2'}`}>
              {t.lastUsedAt
                ? `Funciona: usada por última vez el ${new Date(t.lastUsedAt).toLocaleDateString('es-ES')}`
                : scope === 'ingest' ? 'Aún no ha llegado ningún pago con esta clave' : 'El widget aún no ha pedido datos con esta clave'}
            </span>
          </span>
          <IconButton label={`Anular la clave ${t.label}`} onClick={() => void keys.revoke(t.id)}>
            <Trash2 size={16} />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>;
const K = ({ children }: { children: React.ReactNode }) => <code className="rounded-[6px] bg-well px-1.5 py-0.5 font-mono text-[12.5px] select-all">{children}</code>;

function ShortcutCard({ keys }: { keys: Keys }) {
  const fresh = keys.fresh?.scope === 'ingest' ? keys.fresh.token : null;
  return (
    <Card
      title="Apple Pay: que cada pago se apunte solo"
      subtitle="Se monta una vez en la app Atajos del iPhone (unos 5 minutos). Desde entonces, cada pago que hagas acercando el móvil entra aquí con su comercio y su categoría."
    >
      <ol className="flex flex-col gap-4">
        <Step n={1}>
          <p><B>Crea tu dirección.</B> Lleva una clave dentro que solo sirve para apuntar pagos: no deja ver tus datos.</p>
          {fresh ? (
            <>
              <CopyRow label="Dirección" value={shortcutUrl(keys.base, fresh)} copied={keys.copied} onCopy={keys.copy} />
              <p className="text-[13px] text-ink-2">Cópiala ahora: no se vuelve a mostrar. Si la pierdes, crea otra.</p>
            </>
          ) : (
            <Button size="sm" variant="primary" className="self-start" onClick={() => void keys.create('ingest')}>
              <Smartphone size={15} aria-hidden="true" /> Crear mi dirección
            </Button>
          )}
        </Step>
        <Step n={2}>
          <p>Abre la app <B>Atajos</B> → abajo, <B>Automatización</B> → <B>+</B> → busca <B>Transacción</B> (en iOS recientes puede llamarse <B>Cartera</B>).</p>
        </Step>
        <Step n={3}>
          <p>Elige tu tarjeta de Trade Republic, marca <B>Ejecutar inmediatamente</B> → <B>Siguiente</B> → <B>Nueva automatización en blanco</B>.</p>
        </Step>
        <Step n={4}>
          <p>Busca la acción <B>Obtener contenido de URL</B> y añádela. Donde pone «URL», pega la dirección del paso 1.</p>
        </Step>
        <Step n={5}>
          <p>Toca la flecha <B>›</B> de esa acción para abrirla y pon:</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li><B>Método</B>: POST.</li>
            <li><B>Cuerpo de la solicitud</B>: JSON.</li>
            <li><B>Añadir nuevo campo</B> → Texto. En «Clave» escribe <K>amount</K>. En «Texto» toca <B>Entrada del atajo</B> y elige <B>Importe</B>.</li>
            <li>Otro campo de Texto: <K>merchant</K> → <B>Entrada del atajo</B> → <B>Comercio</B>.</li>
          </ul>
        </Step>
        <Step n={6}>
          <p>Pulsa <B>OK</B>. Haz un pago pequeño con el iPhone y abre Hucha: debe salir en Movimientos con la marca «Apple Pay», y aquí abajo dirá «Funciona».</p>
        </Step>
      </ol>
      <p className="text-[13px] leading-snug text-ink-2">
        Solo ve los pagos que haces acercando el móvil. Las compras por internet, las transferencias (el alquiler) y la nómina entran al importar el extracto del mes; nada se duplica.
      </p>
      <KeyList keys={keys} scope="ingest" />
    </Card>
  );
}

function WidgetCard({ keys }: { keys: Keys }) {
  const fresh = keys.fresh?.scope === 'read' ? keys.fresh.token : null;
  const program = fresh ? widgetProgram(keys.base, fresh) : '';
  return (
    <Card
      title="Widget en la pantalla de inicio"
      subtitle="iOS no deja que una app instalada desde Safari tenga widget propio, así que no lo verás como «Hucha» en la lista de widgets. Se pone con Scriptable, una app gratuita que dibuja el widget con un programa que aquí te doy ya preparado."
    >
      <ol className="flex flex-col gap-4">
        <Step n={1}>
          <p>Instala <B>Scriptable</B> desde el App Store (gratis).</p>
        </Step>
        <Step n={2}>
          <p><B>Prepara el programa.</B> Sale con tu dirección y una clave que solo deja leer el resumen del mes.</p>
          {fresh ? (
            <>
              <Button size="sm" variant="primary" className="self-start" onClick={() => void keys.copy(program, 'Programa')}>
                <Copy size={15} aria-hidden="true" /> {keys.copied === 'Programa' ? 'Copiado' : 'Copiar el programa'}
              </Button>
              <details className="text-[13px] text-ink-2">
                <summary className="cursor-pointer underline underline-offset-2">Si el botón no copia, ábrelo y cópialo a mano</summary>
                <textarea
                  readOnly value={program} rows={6} aria-label="Programa del widget"
                  onFocus={(e) => e.currentTarget.select()}
                  className="mt-2 w-full rounded-ctl border border-line bg-surface p-2 font-mono text-[11.5px] text-ink"
                />
              </details>
              <p className="text-[13px] text-ink-2">Cópialo ahora: la clave no se vuelve a mostrar. Si la pierdes, prepara otro.</p>
            </>
          ) : (
            <Button size="sm" variant="primary" className="self-start" onClick={() => void keys.create('read')}>Preparar el programa</Button>
          )}
        </Step>
        <Step n={3}>
          <p>Abre Scriptable → <B>+</B> (arriba a la derecha) → pega. Toca el nombre de arriba y llámalo <B>Hucha</B>. Pulsa <B>▶</B>: debe salir una vista previa con tu mes.</p>
        </Step>
        <Step n={4}>
          <p>En la pantalla de inicio del iPhone: mantén pulsado un hueco → <B>Editar</B> → <B>Añadir widget</B> → busca <B>Scriptable</B> → elige tamaño (pequeño o mediano) → <B>Añadir widget</B>.</p>
        </Step>
        <Step n={5}>
          <p>Mantén pulsado el widget nuevo → <B>Editar widget</B> → en «Script» elige <B>Hucha</B>. Listo: iOS lo refresca solo cada 15 a 30 minutos.</p>
        </Step>
      </ol>
      <KeyList keys={keys} scope="read" />
    </Card>
  );
}

function CopyRow({ label, value, copied, onCopy }: { label: string; value: string; copied: string; onCopy: (v: string, what: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="label w-20 shrink-0">{label}</span>
      <code className="min-w-0 flex-1 overflow-x-auto rounded-[8px] bg-surface px-2 py-1.5 font-mono text-[12.5px] whitespace-nowrap select-all">{value}</code>
      <IconButton label={`Copiar ${label.toLowerCase()}`} onClick={() => onCopy(value, label)}>
        {copied === label ? <span className="text-[11px] font-semibold">OK</span> : <Copy size={15} />}
      </IconButton>
    </div>
  );
}

// ---------------------------------------------------------------- apariencia y datos

function ThemeCard() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  return (
    <Card title="Apariencia">
      <Segmented
        label="Tema" value={theme}
        onChange={(t) => { setTheme(t); applyTheme(t); }}
        options={[{ value: 'system', label: 'Como el sistema' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }]}
      />
    </Card>
  );
}

function DataCard() {
  const { txs } = useData();
  const { toast } = useApp();
  const [confirm, setConfirm] = useState(false);
  const backup = useRef<HTMLInputElement>(null);
  const demoCount = txs.filter((t) => t.source === 'demo').length;
  const realCount = txs.length - demoCount;

  const download = async () => {
    const blob = new Blob([JSON.stringify(await exportAll(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hucha-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const wipe = async () => {
    await db.transaction('rw', db.txs, db.categories, db.rules, db.settings, async () => {
      await Promise.all([db.txs.clear(), db.categories.clear(), db.rules.clear(), db.settings.clear()]);
    });
    await ensureSeed();
    setConfirm(false);
    toast('Datos de este dispositivo borrados');
  };

  return (
    <Card title="Tus datos" subtitle={`${realCount} movimientos tuyos${demoCount ? ` y ${demoCount} de ejemplo` : ''} en este dispositivo.`}>
      <div className="flex flex-wrap gap-2">
        {demoCount > 0 ? (
          <Button size="sm" onClick={async () => { await clearDemo(); toast('Datos de ejemplo quitados'); }}>Quitar los datos de ejemplo</Button>
        ) : (
          <Button size="sm" onClick={async () => { await loadDemo(); toast('Datos de ejemplo cargados'); }}>Cargar datos de ejemplo</Button>
        )}
        {!IS_PREVIEW && <Button size="sm" onClick={download}>Descargar copia de seguridad</Button>}
        <input
          ref={backup} id="backup-file" type="file" accept=".json,application/json" className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const n = await importBackup(JSON.parse(await file.text()));
              toast(`Copia restaurada: ${n} movimientos`);
            } catch (err) {
              toast((err as Error).message || 'No se pudo leer la copia');
            }
            e.target.value = '';
          }}
        />
        <label htmlFor="backup-file" className="inline-flex h-9 cursor-pointer items-center rounded-ctl bg-well px-3 text-[13px] font-medium hover:bg-line">
          Restaurar una copia
        </label>
      </div>

      <div className="border-t border-line pt-4">
        {confirm ? (
          <div className="flex flex-col gap-3 rounded-ctl bg-crit-wash p-3.5">
            <p className="text-[13.5px] text-crit-ink">
              Se borran todos los movimientos, categorías y reglas de este dispositivo. Lo que ya esté sincronizado en tu servidor no se toca.
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setConfirm(false)}>Cancelar</Button>
              <Button size="sm" variant="danger" className="bg-surface" onClick={wipe}>Sí, borrar todo</Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>
            <Trash2 size={15} aria-hidden="true" /> Borrar todo en este dispositivo
          </Button>
        )}
      </div>
    </Card>
  );
}
