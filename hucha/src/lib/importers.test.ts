import { describe, expect, it } from 'vitest';
import { categoryFromMcc, parseDate, parseStatement } from './importers.ts';

// Mismas cabeceras que los archivos reales de Trade Republic (dos revisiones); las filas son inventadas.
const TR_NEW = `"datetime","date","account_type","category","type","asset_class","name","symbol","shares","price","amount","fee","tax","currency","original_amount","original_currency","fx_rate","description","transaction_id","counterparty_name","counterparty_iban","payment_reference","mcc_code"
"2026-11-03T18:44:05.987654Z","2026-11-03","DEFAULT","CASH","CARD_TRANSACTION","","MERCADONA AV. DEL PUERTO","","","","-42.350000","","","EUR","","","","Card payment, reservation 9f8e7d6c","id-1","","","","5411"
"2026-11-04T12:10:00.100000Z","2026-11-04","DEFAULT","CASH","CARD_TRANSACTION","","LS TOT BO SCP","","","","-8.900000","","","EUR","","","","Card payment, reservation aa11","id-2","","","","5812"
"2026-11-05T09:00:00.000Z","2026-11-05","DEFAULT","TRADING","BUY","FUND","Core MSCI World USD (Acc)","IE00B4L5Y983","1.5","100","-150.00","","","EUR","","","","Savings plan execution IE00B4L5Y983","id-3","","","",""
"2026-11-01T06:00:00.000000Z","2026-11-01","DEFAULT","CASH","INTEREST_PAYMENT","","","","","","5.120000","","-0.97","EUR","","","","Interest payment Booking","id-4","","","",""
"2026-11-28T07:02:11.000000Z","2026-11-28","DEFAULT","CASH","TRANSFER_INBOUND","","","","","","1890.000000","","","EUR","","","","Incoming transfer from INNOVA SISTEMAS SL (ES9121000418450200051332)","id-5","INNOVA SISTEMAS SL","ES9121000418450200051332","NOMINA NOVIEMBRE",""
"2026-11-10T10:00:00.000000Z","2026-11-10","DEFAULT","CASH","CARD_TRANSACTION","","ZARA","","","","29.950000","","","EUR","","","","Card refund","id-6","","","","5651"
"2026-02-15T00:00:00.000000Z","2026-02-15","DEFAULT","CASH","TAX_OPTIMIZATION","","","","","","0.000000","","-4.21","EUR","","","","Tax Optimisation","id-7","","","",""
`;

const TR_OLD = `datetime;date;account_type;category;type;asset_class;name;symbol;shares;price;amount;fee;tax;currency;original_amount;original_currency;fx_rate;description;transaction_id;value_date;counterparty_name;counterparty_iban;payment_reference
2026-03-05T00:00:00.000000Z;2026-03-05;DEFAULT;CASH;CARD_TRANSACTION;;;;;;-12.000000;;;EUR;;;;Bar La Plaza;uuid-a;2026-03-05;;;
2025-01-20T00:00:00.000000Z;2025-01-20;DEFAULT;CASH;TRANSFER_INSTANT_INBOUND;;;;;;600.000000;;;EUR;;;;Incoming transfer ;uuid-b;2025-01-20;;;
`;

describe('Trade Republic, archivo nuevo', () => {
  const f = parseStatement(TR_NEW);
  it('reconoce el formato y descarta las filas sin importe', () => {
    expect(f.format).toBe('traderepublic');
    expect(f.rows.length).toBe(6);
    expect(f.skipped).toBe(1);
  });
  it('lee pagos con tarjeta: comercio, céntimos e identificador', () => {
    expect(f.rows[0]).toMatchObject({ date: '2026-11-03', amount: -4235, description: 'MERCADONA AV. DEL PUERTO', externalId: 'tr:id-1', fallbackCategoryId: 'c-super', card: true });
    expect(f.rows[4].card).toBeUndefined(); // una transferencia no es un pago con tarjeta
    expect(f.rows[0].time).toMatch(/^\d{2}:\d{2}$/);
  });
  it('usa el tipo de comercio de la tarjeta cuando el nombre no dice nada', () => {
    expect(f.rows[1].fallbackCategoryId).toBe('c-restaurantes');
  });
  it('las compras de valores van a inversión', () => {
    expect(f.rows[2]).toMatchObject({ amount: -15000, categoryId: 'g-inversion', merchant: 'Compra Core MSCI World USD (Acc)' });
  });
  it('los intereses van a intereses', () => {
    expect(f.rows[3]).toMatchObject({ amount: 512, categoryId: 'c-intereses', merchant: 'Intereses' });
  });
  it('las transferencias llevan el nombre de quien paga y el concepto', () => {
    expect(f.rows[4].merchant).toBe('INNOVA SISTEMAS SL');
    expect(f.rows[4].description).toContain('NOMINA NOVIEMBRE');
  });
  it('una devolución con tarjeta entra en positivo', () => {
    expect(f.rows[5].amount).toBe(2995);
  });
});

describe('Trade Republic, archivo antiguo', () => {
  const f = parseStatement(TR_OLD);
  it('saca el comercio de la descripción y no inventa la hora', () => {
    expect(f.rows[0]).toMatchObject({ amount: -1200, description: 'Bar La Plaza', externalId: 'tr:uuid-a' });
    expect(f.rows[0].time).toBeUndefined();
  });
  it('una transferencia sin nombre queda con una etiqueta legible', () => {
    expect(f.rows[1].merchant).toBe('Transferencia recibida');
  });
});

describe('pytr', () => {
  const f = parseStatement(`Fecha;Tipo;Valor;Nota;ISIN;Cantidad;Comisiones;Impuestos;ISIN2;Cantidad2
2024-06-03T15:10:48;Retirada;-4.28;Transacción con tarjeta - REWE;;;;;;
2024-06-04T09:00:00;Compra;-50;Plan de inversión;IE00B4L5Y983;0.5;;;;
`);
  it('quita el prefijo y detecta inversión por el ISIN', () => {
    expect(f.format).toBe('pytr');
    expect(f.rows[0]).toMatchObject({ date: '2024-06-03', amount: -428, merchant: 'REWE', time: '15:10', card: true });
    expect(f.rows[1].categoryId).toBe('g-inversion');
  });
});

describe('CSV genérico', () => {
  it('lee fecha española, coma decimal y un solo importe', () => {
    const f = parseStatement('Fecha;Concepto;Importe\n03/11/2026;COMPRA MERCADONA;-42,35\n28/11/2026;NOMINA;1.890,00\n');
    expect(f.format).toBe('generico');
    expect(f.rows).toEqual([
      { date: '2026-11-03', amount: -4235, description: 'COMPRA MERCADONA' },
      { date: '2026-11-28', amount: 189000, description: 'NOMINA' },
    ]);
  });
  it('lee columnas separadas de entrada y salida', () => {
    const f = parseStatement('Date,Description,Money in,Money out\n2026-11-03,Coffee,,"3.20"\n2026-11-04,Refund,"10.00",\n');
    expect(f.rows.map((r) => r.amount)).toEqual([-320, 1000]);
  });
  it('explica qué falta si no hay columnas reconocibles', () => {
    expect(() => parseStatement('a,b\n1,2\n')).toThrow(/fecha/);
  });
});

describe('utilidades', () => {
  it('parseDate', () => {
    expect(parseDate('2026-11-03T10:00')).toBe('2026-11-03');
    expect(parseDate('3/1/26')).toBe('2026-01-03');
    expect(parseDate('03.11.2026')).toBe('2026-11-03');
    expect(parseDate('ayer')).toBeNull();
  });
  it('categoryFromMcc', () => {
    expect(categoryFromMcc('5411')).toBe('c-super');
    expect(categoryFromMcc('3058')).toBe('c-vuelos');
    expect(categoryFromMcc('')).toBeNull();
  });
});

describe('archivo de Trade Republic con formato local', () => {
  // por si alguna cuenta recibe el archivo con coma decimal o fechas día/mes/año
  const f = parseStatement(`datetime;date;account_type;category;type;asset_class;name;symbol;shares;price;amount;fee;tax;currency;original_amount;original_currency;fx_rate;description;transaction_id;value_date;counterparty_name;counterparty_iban;payment_reference
2026-11-05T00:00:00.000000Z;05/11/2026;DEFAULT;CASH;CARD_TRANSACTION;;;;;;-12,350000;;;EUR;;;;Bar La Plaza;u1;;;;
2026-11-28T00:00:00.000000Z;28/11/2026;DEFAULT;CASH;TRANSFER_INBOUND;;;;;;3.250,00;;;EUR;;;;Incoming transfer from LET'S DEEL LTD (GB29NWBK60161331926819);u2;;LET'S DEEL LTD;GB29NWBK60161331926819;Payroll
2026-11-29T00:00:00.000000Z;;DEFAULT;CASH;CARD_TRANSACTION;;;;;;;;;EUR;;;;Sin importe;u3;;;;
`);
  it('entiende la coma decimal y la fecha española', () => {
    expect(f.format).toBe('traderepublic');
    expect(f.rows.map((r) => [r.date, r.amount])).toEqual([['2026-11-05', -1235], ['2026-11-28', 325000]]);
    expect(f.rows[1].merchant).toBe("LET'S DEEL LTD");
  });
  it('dice por qué deja fuera cada fila y qué columnas ha visto', () => {
    expect(f.skippedWhy).toEqual({ 'sin importe': 1 });
    expect(f.columns).toContain('counterparty_name');
  });
});

describe('dinero que entra por la tarjeta', () => {
  // Así llega una nómina pagada por Deel: un «pago con tarjeta» en positivo, de una entidad financiera (6012).
  const head = '"datetime","date","account_type","category","type","asset_class","name","symbol","shares","price","amount","fee","tax","currency","original_amount","original_currency","fx_rate","description","transaction_id","counterparty_name","counterparty_iban","payment_reference","mcc_code"';
  const row = (id: string, name: string, amount: string, mcc: string) =>
    `"2026-11-05T07:24:43.059841Z","2026-11-05","DEFAULT","CASH","CARD_TRANSACTION","","${name}","","","","${amount}","","","EUR","","","","${name}","${id}","","","","${mcc}"`;
  const f = parseStatement([head, row('p1', 'Ltd, Lets Deel', '1500.000000', '6012'), row('p2', 'ZARA', '29.950000', '5651'), row('p3', 'Revolut**1234*', '-140.000000', '6012')].join('\n'));

  it('un abono de una entidad financiera es un cobro, no una devolución', () => {
    expect(f.rows[0]).toMatchObject({ amount: 150000, card: false });
    expect(f.rows[0].fallbackCategoryId).toBeUndefined();
  });
  it('un abono de una tienda sí es una devolución', () => {
    expect(f.rows[1]).toMatchObject({ amount: 2995, card: true, fallbackCategoryId: 'c-ropa' });
  });
  it('pagar con tarjeta a una entidad financiera es mover dinero', () => {
    expect(f.rows[2]).toMatchObject({ amount: -14000, card: true, fallbackCategoryId: 'g-traspasos' });
  });
});
