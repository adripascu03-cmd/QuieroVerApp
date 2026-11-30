// Lectura de extractos. Reconoce tres formatos:
//  1. La «Exportación de transacciones» oficial de Trade Republic (CSV, desde abril de 2026).
//  2. El CSV que genera la herramienta no oficial pytr.
//  3. Cualquier otro CSV de banco con columnas de fecha, concepto e importe.
import Papa from 'papaparse';
import { parseAmount } from '../../shared/text.ts';
import type { ImportCandidate } from './store.ts';

export interface ParsedFile {
  format: 'traderepublic' | 'pytr' | 'generico';
  formatLabel: string;
  rows: ImportCandidate[];
  /** Filas que no se han podido leer o que no mueven dinero. */
  skipped: number;
  /** Motivo → cuántas filas se han dejado fuera por él. */
  skippedWhy: Record<string, number>;
  /** Cabeceras del archivo, tal como vienen. */
  columns: string[];
}

function tally(why: Record<string, number>, reason: string) {
  why[reason] = (why[reason] ?? 0) + 1;
}

type Row = Record<string, string>;

function parseCsv(text: string): { fields: string[]; rows: Row[] } {
  const clean = text.replace(/^﻿/, '');
  const res = Papa.parse<Row>(clean, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  return { fields: res.meta.fields ?? [], rows: res.data };
}

export function parseStatement(text: string): ParsedFile {
  const { fields, rows } = parseCsv(text);
  const has = (...names: string[]) => names.every((n) => fields.includes(n));
  const parsed = has('datetime', 'date', 'category', 'type', 'amount', 'transaction_id')
    ? parseTradeRepublic(rows)
    : has('isin', 'isin2') && fields.length >= 8
      ? parsePytr(fields, rows)
      : parseGeneric(fields, rows);
  return { ...parsed, columns: fields };
}

// ---------------------------------------------------------------- Trade Republic

/** Código de tipo de comercio de la tarjeta (MCC) → categoría. Solo se usa si el nombre no da pistas. */
const MCC: [codes: (number | [number, number])[], categoryId: string][] = [
  [[5411, 5422, 5441, 5451, 5462, 5499, 5921, 5300], 'c-super'],
  [[5812, 5814, 5811], 'c-restaurantes'],
  [[5813], 'c-cafes'],
  [[5541, 5542, 5983, 5552], 'c-gasolina'],
  [[7523, 4784, 7521], 'c-parking'],
  [[4111, 4112, 4131, 4789], 'c-publico'],
  [[4121], 'c-taxi'],
  [[7531, 7534, 7535, 7538, 7542, 7549, 5533, 5532, 6300, 5511, 5521], 'c-taller'],
  [[6513], 'c-alquiler'],
  [[4900], 'c-suministros'],
  [[4812, 4813, 4814, 4816, 4821], 'c-telefonia'],
  [[5200, 5211, 5231, 5251, 5261, 5712, 5713, 5714, 5718, 5719, 5722, 7210, 7211, 7216], 'c-casa'],
  [[5611, 5621, 5631, 5641, 5651, 5655, 5661, 5681, 5691, 5699, 5137, 5139, 5931, 5948], 'c-ropa'],
  [[5732, 5734, 5045, 5946, 4816], 'c-tecnologia'],
  [[5310, 5311, 5331, 5399, 5943, 5945, 5964, 5969, 5992, 5993, 5999, 5262], 'c-compras'],
  [[7832, 7922, 7929, 7933, 7991, 7996, 7998, 7999, 5813], 'c-salidas'],
  [[7941, 7997, 7032, 5941, 5940, 7911], 'c-deporte'],
  [[5942, 5192, 5994, 5816, 7993, 7994, 5735, 5733, 8699, 8641], 'c-cultura'],
  [[5912, 5122], 'c-farmacia'],
  [[8011, 8021, 8031, 8041, 8042, 8043, 8049, 8050, 8062, 8071, 8099, 5975, 5976, 742], 'c-medico'],
  [[7230, 7297, 7298, 5977], 'c-cuidado'],
  [[4899, 5815], 'c-streaming'],
  [[5817, 5818, 5968, 7372, 7379, 4816], 'c-apps'],
  [[[3000, 3350], 4511, 4411, 4722, 4723, [3351, 3500], 7512, 7513, 7519], 'c-vuelos'],
  [[[3501, 3999], 7011, 7012, 7033], 'c-alojamiento'],
  [[5947, 8398, 8641, 8661], 'c-regalos'],
  [[6010, 6011], 'c-efectivo'],
  [[9311, 9222, 9399, 9211], 'c-comisiones'],
  // pagar con la tarjeta a otra entidad financiera es mover dinero (recargar Revolut, un monedero), no gastarlo
  [[6012, 6051, 6540, 4829, 6211], 'g-traspasos'],
];

export function categoryFromMcc(code: string | undefined): string | null {
  const n = Number(code);
  if (!code || !Number.isFinite(n) || n <= 0) return null;
  for (const [codes, cat] of MCC) {
    for (const c of codes) {
      if (Array.isArray(c) ? n >= c[0] && n <= c[1] : n === c) return cat;
    }
  }
  return null;
}

/**
 * Entidades financieras y envíos de dinero. Cuando una de estas te abona dinero en la tarjeta no es
 * una devolución de una compra: es un cobro. Así paga Deel las nóminas, por ejemplo.
 */
const PAYOUT_MCC = new Set([4829, 6010, 6011, 6012, 6051, 6211, 6536, 6537, 6538, 6540]);

const TR_INVEST = new Set([
  'BUY', 'SELL', 'FINAL_MATURITY', 'TILG', 'PRIVATE_MARKET_BUY', 'PRIVATE_MARKET_SELL', 'SEC_ACCOUNT',
  'BENEFITS_SAVEBACK', 'BENEFITS_SPARE_CHANGE_EXECUTION', 'GIFT', 'REDEMPTION', 'WARRANT_EXERCISE',
  'SAVINGS_PLAN', 'ROUND_UP',
]);
const TR_YIELD: Record<string, string> = {
  INTEREST_PAYMENT: 'Intereses',
  DIVIDEND: 'Dividendo',
  DIVIDEND_EQUIVALENT_PAYMENT: 'Dividendo',
  DISTRIBUTION: 'Reparto',
  EARNINGS: 'Rendimiento',
};
const TR_TAX = new Set(['TAX_OPTIMIZATION', 'PRE_DETERMINED_TAX_BASE', 'TAX_REFUND', 'TAX_CORRECTION']);

function utcToLocal(datetime: string): string | undefined {
  // la revisión antigua del archivo siempre trae medianoche: ahí la hora no significa nada
  if (!datetime || /T00:00:00(\.0+)?Z$/.test(datetime)) return undefined;
  const d = new Date(datetime);
  if (Number.isNaN(d.getTime())) return undefined;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** «Incoming transfer from Ana García (ES12…)» → «Ana García» */
function transferParty(description: string): string {
  const m = description.match(/\b(?:from|for|to)\s+(.+?)(?:\s*\([A-Z]{2}\d{2}[A-Z0-9]+\))?\s*$/);
  return (m?.[1] ?? '').trim();
}

function parseTradeRepublic(rows: Row[]): Omit<ParsedFile, 'columns'> {
  const out: ImportCandidate[] = [];
  const skippedWhy: Record<string, number> = {};
  for (const r of rows) {
    // el archivo oficial usa punto decimal; si alguna variante trae coma, también se entiende
    const rawAmount = (r.amount ?? '').trim();
    const cents = /^-?\d+(\.\d+)?$/.test(rawAmount) ? Math.round(Number(rawAmount) * 100) : parseAmount(rawAmount);
    const date = parseDate(r.date ?? '') ?? parseDate(r.datetime ?? '');
    if (!date) {
      tally(skippedWhy, 'fecha que no entiendo');
      continue;
    }
    if (cents === null) {
      tally(skippedWhy, rawAmount ? 'importe que no entiendo' : 'sin importe');
      continue;
    }
    if (cents === 0) {
      tally(skippedWhy, 'importe cero');
      continue;
    }
    const amount = cents;
    const type = (r.type ?? '').toUpperCase();
    const name = (r.name ?? '').trim();
    const description = (r.description ?? '').trim();
    const base = {
      date, amount,
      time: utcToLocal(r.datetime ?? ''),
      externalId: r.transaction_id ? `tr:${r.transaction_id}` : undefined,
      type,
    };

    if (type.startsWith('CARD_')) {
      // el comercio viene en `name` (archivo nuevo) o en `description` (archivo antiguo)
      const merchant = name || description || 'Pago con tarjeta';
      if (amount > 0 && PAYOUT_MCC.has(Number(r.mcc_code))) {
        // dinero que te mandan a la tarjeta: es un ingreso, no una devolución
        out.push({ ...base, description: merchant, card: false });
      } else {
        out.push({ ...base, description: merchant, card: true, fallbackCategoryId: categoryFromMcc(r.mcc_code) });
      }
    } else if ((r.category ?? '').toUpperCase() === 'TRADING' || TR_INVEST.has(type)) {
      const verb = type === 'BUY' ? 'Compra' : type === 'SELL' ? 'Venta' : type === 'BENEFITS_SAVEBACK' ? 'Saveback' : 'Inversión';
      out.push({ ...base, description: description || name, merchant: name ? `${verb} ${name}` : verb, categoryId: 'g-inversion' });
    } else if (TR_YIELD[type]) {
      out.push({ ...base, description: description || type, merchant: name ? `${TR_YIELD[type]} ${name}` : TR_YIELD[type], categoryId: 'c-intereses' });
    } else if (TR_TAX.has(type)) {
      out.push({ ...base, description: description || type, merchant: 'Impuestos Trade Republic', categoryId: 'c-comisiones' });
    } else if (type === 'CUSTOMER_INPAYMENT') {
      // recarga de la cuenta con tu propia tarjeta: es dinero tuyo que cambia de sitio
      out.push({ ...base, description: description || 'Recarga de saldo', merchant: 'Recarga de saldo', categoryId: 'g-traspasos' });
    } else {
      // transferencias, Bizum, domiciliaciones: el nombre de la otra parte es lo que sirve para clasificar
      const text = /no sepa ?description provided/i.test(description) ? '' : description;
      const party = (r.counterparty_name ?? '').trim() || name || transferParty(text);
      const reference = (r.payment_reference ?? '').trim();
      const label = amount > 0 ? 'Transferencia recibida' : type.includes('DIRECT_DEBIT') ? 'Recibo domiciliado' : 'Transferencia enviada';
      out.push({
        ...base,
        description: [party, reference, text].filter(Boolean).join(' · ') || label,
        merchant: party || reference || label,
      });
    }
  }
  const skipped = Object.values(skippedWhy).reduce((a, b) => a + b, 0);
  return { format: 'traderepublic', formatLabel: 'Exportación de Trade Republic', rows: out, skipped, skippedWhy };
}

// ---------------------------------------------------------------- pytr

function parsePytr(fields: string[], rows: Row[]): Omit<ParsedFile, 'columns'> {
  const [dateCol, typeCol, valueCol, noteCol, isinCol] = fields;
  const out: ImportCandidate[] = [];
  const skippedWhy: Record<string, number> = {};
  for (const r of rows) {
    const date = (r[dateCol] ?? '').slice(0, 10);
    const amount = parseAmount(r[valueCol]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      tally(skippedWhy, 'fecha que no entiendo');
      continue;
    }
    if (!amount) {
      tally(skippedWhy, 'sin importe');
      continue;
    }
    const note = (r[noteCol] ?? '').trim();
    const type = (r[typeCol] ?? '').trim();
    const time = (r[dateCol] ?? '').slice(11, 16) || undefined;
    // «Transacción con tarjeta - REWE» → «REWE»
    const dash = note.indexOf(' - ');
    const merchant = dash > 0 ? note.slice(dash + 3).trim() : note;
    const invest = Boolean((r[isinCol] ?? '').trim());
    const card = dash > 0 && /card|tarjeta|karte|carte|carta/i.test(note.slice(0, dash));
    out.push({
      date, amount, time: time && time !== '00:00' ? time : undefined,
      description: note || type, merchant: merchant || type, type, card,
      categoryId: invest ? 'g-inversion' : undefined,
    });
  }
  const skipped = Object.values(skippedWhy).reduce((a, b) => a + b, 0);
  return { format: 'pytr', formatLabel: 'Exportación de pytr', rows: out, skipped, skippedWhy };
}

// ---------------------------------------------------------------- CSV genérico

const DATE_COLS = ['fecha', 'date', 'datum', 'fecha operacion', 'fecha operación', 'fecha de operacion', 'fecha de la operación', 'f. operacion', 'fecha valor', 'booking date', 'data'];
const DESC_COLS = ['concepto', 'descripcion', 'descripción', 'description', 'comercio', 'detalle', 'movimiento', 'nota', 'note', 'beneficiario', 'merchant', 'name', 'nombre', 'verwendungszweck', 'concepte'];
const AMOUNT_COLS = ['importe', 'amount', 'cantidad', 'valor', 'value', 'betrag', 'importe (eur)', 'importe eur', 'import'];
const IN_COLS = ['entrada', 'entrada de dinero', 'abono', 'haber', 'ingreso', 'ingresos', 'money in', 'credit'];
const OUT_COLS = ['salida', 'salida de dinero', 'cargo', 'debe', 'gasto', 'gastos', 'money out', 'debit'];

export function parseDate(value: string): string | null {
  const s = value.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${year}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return null;
}

function parseGeneric(fields: string[], rows: Row[]): Omit<ParsedFile, 'columns'> {
  const find = (names: string[]) => fields.find((f) => names.includes(f)) ?? fields.find((f) => names.some((n) => f.startsWith(n)));
  const dateCol = find(DATE_COLS);
  const descCol = find(DESC_COLS);
  const amountCol = find(AMOUNT_COLS);
  const inCol = find(IN_COLS);
  const outCol = find(OUT_COLS);
  if (!dateCol || !(amountCol || inCol || outCol)) {
    throw new Error(
      'No reconozco las columnas de este archivo. Necesito al menos una de fecha y una de importe. ' +
        `Las que trae son: ${fields.join(', ') || '(ninguna)'}.`,
    );
  }
  const out: ImportCandidate[] = [];
  const skippedWhy: Record<string, number> = {};
  for (const r of rows) {
    const date = parseDate(r[dateCol] ?? '');
    let amount: number | null = amountCol ? parseAmount(r[amountCol]) : null;
    if (amount === null || (!amountCol && (inCol || outCol))) {
      const inc = inCol ? parseAmount(r[inCol]) : null;
      const outc = outCol ? parseAmount(r[outCol]) : null;
      amount = (inc ? Math.abs(inc) : 0) - (outc ? Math.abs(outc) : 0);
    }
    if (!date) {
      tally(skippedWhy, 'fecha que no entiendo');
      continue;
    }
    if (!amount) {
      tally(skippedWhy, 'sin importe');
      continue;
    }
    const description = (descCol ? r[descCol] : '')?.trim() || 'Movimiento';
    out.push({ date, amount, description });
  }
  const skipped = Object.values(skippedWhy).reduce((a, b) => a + b, 0);
  return { format: 'generico', formatLabel: 'CSV de banco', rows: out, skipped, skippedWhy };
}
