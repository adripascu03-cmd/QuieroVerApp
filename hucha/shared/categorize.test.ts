import { describe, expect, it } from 'vitest';
import { fitsSign, makeCategorizer } from './categorize.ts';
import { defaultCategories } from './defaults.ts';
import { cleanMerchant, parseAmount } from './text.ts';

const ids = new Set(defaultCategories().map((c) => c.id));

describe('parseAmount', () => {
  it.each([
    ['12,50 €', 1250],
    ['€12.50', 1250],
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['-3,2', -320],
    ['EUR 7', 700],
    ['1.234', 123400],
    ['12.5', 1250],
    ['0,99', 99],
    ['−45,00 €', -4500],
    ['45,00 € -', -4500],
    ['2 150,00', 215000],
    ['1.000.000', 100000000],
  ])('%s → %i', (input, cents) => {
    expect(parseAmount(input)).toBe(cents);
  });
  it('acepta números', () => expect(parseAmount(12.5)).toBe(1250));
  it('devuelve null sin dígitos', () => expect(parseAmount('gratis')).toBeNull());
});

describe('categorizer', () => {
  const cat = makeCategorizer([], ids);
  it.each([
    ['MERCADONA AV. DEL PUERTO', 'c-super'],
    ['Pam Supermercati', 'c-super'],
    ['Pamplona Centro', null],
    ['Uber *Eats', 'c-domicilio'],
    ['UBER TRIP', 'c-taxi'],
    ['H&M Gran Vía', 'c-ropa'],
    ['Zara Home', 'c-casa'],
    ['ZARA', 'c-ropa'],
    ['Bar Manolo', 'c-cafes'],
    ['Barcelona Souvenirs', null],
    ['REPSOL E.S. 4521', 'c-gasolina'],
    ['Renfe Cercanías', 'c-publico'],
    ['RENFE VIAJEROS', 'c-vuelos'],
    ['Netflix.com', 'c-streaming'],
    ['Amazon Prime', 'c-apps'],
    ['AMZN Mktp ES', 'c-compras'],
    ['Farmacia Lda. Ruiz', 'c-farmacia'],
    ['Savings plan execution iShares Core MSCI World', 'g-inversion'],
  ])('%s → %s', (text, expected) => {
    expect(cat(text)).toBe(expected);
  });

  it('las reglas propias ganan al diccionario', () => {
    const mine = makeCategorizer(
      [{ id: 'r1', pattern: 'mercadona', categoryId: 'c-restaurantes', updatedAt: 1 }],
      ids,
    );
    expect(mine('Mercadona')).toBe('c-restaurantes');
  });

  it('ignora reglas de categorías borradas', () => {
    const fewer = new Set(ids);
    fewer.delete('c-super');
    expect(makeCategorizer([], fewer)('Mercadona')).toBeNull();
  });
});

describe('signo del importe', () => {
  it('fitsSign', () => {
    expect(fitsSign('expense', -100, false)).toBe(true);
    expect(fitsSign('expense', 100, false)).toBe(false);
    expect(fitsSign('expense', 100, true)).toBe(true); // devolución con tarjeta
    expect(fitsSign('income', 100, false)).toBe(true);
    expect(fitsSign('income', -100, true)).toBe(false);
    expect(fitsSign('neutral', -100, false)).toBe(true);
    expect(fitsSign(undefined, -100, false)).toBe(false);
  });
  it('si la mejor coincidencia no encaja, prueba la siguiente', () => {
    const cat = makeCategorizer([], ids);
    const onlyIncome = (id: string) => id === 'c-nomina' || id === 'c-bizum';
    expect(cat('BAR PEPE SL NOMINA NOVIEMBRE')).toBe('c-nomina');
    expect(cat('Bar Pepe devolucion', onlyIncome)).toBe('c-bizum');
    expect(cat('Bar Pepe', onlyIncome)).toBeNull();
  });
});

describe('cleanMerchant', () => {
  it('pasa de mayúsculas a formato título', () => {
    expect(cleanMerchant('MERCADONA AV. DEL PUERTO')).toBe('Mercadona Av. del Puerto');
  });
  it('quita pasarelas y referencias', () => {
    expect(cleanMerchant('SumUp *Bar La Plaza 0048213')).toBe('Bar La Plaza');
  });
  it('respeta nombres ya bien escritos', () => {
    expect(cleanMerchant('Zara Home')).toBe('Zara Home');
  });
});

describe('nombres tal como los escribe el banco', () => {
  const cat = makeCategorizer([], ids);
  it.each([
    ['Ltd, Lets Deel', 'c-nomina'],
    ['Revolut**1234*', 'g-traspasos'],
    ['DISTRIBUTORE GALOIL', 'c-gasolina'],
    ['VERY-RICARICA AUTOMATICA', 'c-telefonia'],
    ['vivaticket.com', 'c-salidas'],
    ['Bacaro Da Mario', 'c-restaurantes'],
    ['WWW.AMAZON* AB1C23DE4', 'c-compras'],
    ['Prime Video canales', 'c-streaming'],
    ['MOVISTAR PLUS', 'c-streaming'],
    ['ROCKY GYM', 'c-deporte'],
  ])('%s → %s', (text, expected) => {
    expect(cat(text)).toBe(expected);
  });
  it.each([
    ['Spotify A12B3C45DE', 'Spotify'],
    ['WWW.AMAZON', 'Amazon'],
    ['Revolut**1234*', 'Revolut'],
    ['SEPHORA  MILANO - VI..', 'Sephora Milano - Vi'],
    ['G&G SRL', 'G&G Srl'],
    ['ABC 123', 'Abc 123'],
  ])('nombre limpio: %s → %s', (raw, clean) => {
    expect(cleanMerchant(raw)).toBe(clean);
  });
});

describe('dominios en el nombre', () => {
  it('no pone mayúscula tras el punto', () => {
    expect(cleanMerchant('APPLE.COM/BILL')).toBe('Apple.com/bill');
    expect(cleanMerchant('BOOKING.COM HOTEL')).toBe('Booking.com Hotel');
  });
});
