// Datos de ejemplo: siete meses de una vida corriente, para ver la app en marcha antes de meter los tuyos.
// Se generan con una semilla fija (siempre salen iguales) y no se sincronizan nunca.
import { makeCategorizer } from '../../shared/categorize.ts';
import { defaultCategories } from '../../shared/defaults.ts';
import type { Tx } from '../../shared/types.ts';
import { db, type Row } from './db.ts';
import { addMonths, daysInMonth, monthOf, toISODate, today } from './dates.ts';

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Habit = { names: string[]; perMonth: [number, number]; amount: [number, number]; hours: [number, number]; weekendBias?: number };

const HABITS: Habit[] = [
  { names: ['Mercadona', 'Mercadona', 'Lidl', 'PAM Supermercados', 'Carrefour Express', 'Frutería La Huerta'], perMonth: [9, 13], amount: [8, 78], hours: [10, 21] },
  { names: ['Restaurante Casa Julián', 'La Tagliatella', 'Goiko', 'Sushi Kento', 'Pizzería Da Luca', 'Asador El Molino'], perMonth: [3, 6], amount: [14, 52], hours: [13, 23], weekendBias: 0.7 },
  { names: ['Bar La Plaza', 'Café Central', 'Starbucks', 'Cervecería Gambrinus', 'Granier'], perMonth: [6, 11], amount: [1.6, 14], hours: [8, 23] },
  { names: ['Glovo', 'Just Eat'], perMonth: [1, 3], amount: [14, 29], hours: [20, 23], weekendBias: 0.6 },
  { names: ['Repsol E.S.', 'Plenoil', 'Cepsa'], perMonth: [2, 3], amount: [35, 68], hours: [8, 20] },
  { names: ['Parking Saba', 'EasyPark', 'Telpark'], perMonth: [1, 4], amount: [1.8, 12], hours: [9, 22] },
  { names: ['Metro de Madrid', 'EMT'], perMonth: [2, 5], amount: [1.5, 12.2], hours: [7, 21] },
  { names: ['Cabify', 'Uber'], perMonth: [0, 2], amount: [7, 19], hours: [0, 4], weekendBias: 0.8 },
  { names: ['Zara', 'Pull&Bear', 'Decathlon', 'H&M', 'Nike', 'Vinted'], perMonth: [0, 3], amount: [15, 95], hours: [11, 21], weekendBias: 0.5 },
  { names: ['Amazon', 'Amazon', 'AliExpress', 'El Corte Inglés'], perMonth: [1, 4], amount: [7, 64], hours: [9, 23] },
  { names: ['Cinesa', 'Ticketmaster', 'Fever'], perMonth: [0, 2], amount: [9, 48], hours: [17, 22], weekendBias: 0.7 },
  { names: ['Farmacia Ldo. Ruiz'], perMonth: [0, 2], amount: [4, 23], hours: [9, 20] },
  { names: ['Peluquería Corte y Punto'], perMonth: [0, 1], amount: [16, 18], hours: [10, 19] },
  { names: ['Ikea', 'Leroy Merlin'], perMonth: [0, 1], amount: [18, 110], hours: [11, 20], weekendBias: 0.8 },
];

const FIXED: { name: string; day: number; amount: number; jitter?: number; raw?: string }[] = [
  { name: 'Alquiler piso', day: 1, amount: 720 },
  { name: 'Iberdrola', day: 6, amount: 52, jitter: 14 },
  { name: 'Digi', day: 8, amount: 35 },
  { name: 'Basic-Fit', day: 2, amount: 29.99 },
  { name: 'Netflix', day: 12, amount: 13.99 },
  { name: 'Spotify', day: 15, amount: 11.99 },
  { name: 'iCloud', day: 21, amount: 2.99, raw: 'APPLE.COM/BILL' },
  { name: 'Mapfre seguro coche', day: 18, amount: 41.5 },
];

/** Viajes y compras grandes puntuales: [meses atrás, día, comercio, importe] */
const ONE_OFFS: [number, number, string, number][] = [
  [5, 14, 'Ryanair', 86.4],
  [5, 16, 'Booking.com', 214],
  [4, 9, 'MediaMarkt', 329],
  [2, 22, 'Vueling', 121.3],
  [2, 23, 'Airbnb', 187],
  [1, 11, 'Taller Autos Marín', 245],
  [1, 27, 'Zara', 129.9],
  [0, 5, 'Renfe Viajeros', 64.8],
];

export function buildDemo(now = today(), months = 7): Tx[] {
  const rand = rng(20261128);
  const between = (min: number, max: number) => min + rand() * (max - min);
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const categorize = makeCategorizer([], new Set(defaultCategories().map((c) => c.id)));
  const out: Tx[] = [];
  let n = 0;
  const thisMonth = monthOf(now);

  const add = (date: string, amount: number, merchant: string, time?: string, raw?: string) => {
    if (date > now) return;
    out.push({
      id: `demo-${n++}`, date, time, amount: Math.round(amount * 100), merchant,
      raw, categoryId: categorize(raw ?? merchant) ?? categorize(merchant), source: 'demo', updatedAt: 1,
    });
  };
  const pad = (v: number) => String(v).padStart(2, '0');

  for (let back = months - 1; back >= 0; back--) {
    const month = addMonths(thisMonth, -back);
    const days = daysInMonth(month);
    const iso = (day: number) => `${month}-${pad(Math.min(day, days))}`;

    add(iso(27), back === 3 ? 3180 : 2380, 'Nómina Innova Sistemas SL', '08:02');
    add(iso(1), between(4.1, 6.3), 'Intereses', '06:00', 'Pago de intereses');
    if (rand() > 0.45) add(iso(Math.ceil(between(3, 26))), between(8, 35), 'Bizum de Marta', '19:40');
    add(iso(2), -200, 'Plan de inversión MSCI World', '09:00', 'Savings plan execution iShares Core MSCI World');

    for (const f of FIXED) {
      const amount = f.amount + (f.jitter ? between(-f.jitter, f.jitter) : 0);
      add(iso(f.day), -amount, f.name, '07:30', f.raw);
    }

    for (const h of HABITS) {
      // diciembre y verano se gasta algo más; así los meses no salen calcados
      const season = [1, 0.95, 1, 1, 1.05, 1.1, 1.2, 1.15, 1, 1, 1.05, 1.25][Number(month.slice(5)) - 1];
      const times = Math.round(between(h.perMonth[0], h.perMonth[1]) * season);
      for (let i = 0; i < times; i++) {
        let day = Math.ceil(between(0.01, days));
        if (h.weekendBias && rand() < h.weekendBias) {
          const [y, m] = month.split('-').map(Number);
          for (let tries = 0; tries < 6; tries++) {
            const wd = new Date(y, m - 1, day).getDay();
            if (wd === 0 || wd === 5 || wd === 6) break;
            day = (day % days) + 1;
          }
        }
        const skew = rand() ** 1.6; // casi todos los pagos son pequeños, alguno grande
        const amount = h.amount[0] + skew * (h.amount[1] - h.amount[0]);
        const hour = Math.floor(between(h.hours[0], h.hours[1] + 0.99));
        add(iso(day), -amount, pick(h.names), `${pad(hour)}:${pad(Math.floor(rand() * 60))}`);
      }
    }

    for (const [monthsAgo, day, name, amount] of ONE_OFFS) {
      if (monthsAgo === back) add(iso(day), -amount, name, '12:15');
    }
    if (back === 1) add(iso(29), 129.9, 'Zara', '18:20', 'Devolución Zara');
  }

  // unos pocos sin clasificar, como pasa siempre con los comercios pequeños
  const [y, m, d] = now.split('-').map(Number);
  const recent = (daysAgo: number) => toISODate(new Date(y, m - 1, d - daysAgo));
  add(recent(1), -23.5, 'SumUp *Mireia Vidal', '13:10');
  add(recent(3), -8.9, 'LS Tot Bo SCP', '11:42');
  add(recent(6), -41, 'Pago TPV 4471', '20:05');

  return out.sort((a, b) => (a.date + (a.time ?? '') < b.date + (b.time ?? '') ? -1 : 1));
}

export async function loadDemo(): Promise<void> {
  const rows: Row<Tx>[] = buildDemo().map((t) => ({ ...t, dirty: 0 as const }));
  await db.txs.bulkPut(rows);
}
