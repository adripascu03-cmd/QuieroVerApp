import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

const always = { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions;
const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', ...always });
const eur0 = new Intl.NumberFormat('es-ES', {
  style: 'currency', currency: 'EUR', maximumFractionDigits: 0, ...always,
});
const num = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, ...always });

/** 123456 → «1.234,56 €» */
export function money(cents: number): string {
  return eur.format(cents / 100);
}

/** 123456 → «1.235 €» */
export function money0(cents: number): string {
  return eur0.format(Math.round(cents / 100));
}

/** Con signo explícito: «+12,00 €» / «−12,00 €» */
export function moneySigned(cents: number): string {
  const s = money(Math.abs(cents));
  if (cents > 0) return `+${s}`;
  if (cents < 0) return `−${s}`;
  return s;
}

/** Sin símbolo, para campos de texto: 123456 → «1234,56» */
export function plainAmount(cents: number): string {
  return num.format(cents / 100).replace(/\./g, '');
}

/** Eje de un gráfico: 0 · 500 · 1.000 · 10 mil */
export function axisMoney(cents: number, compact: boolean): string {
  const v = cents / 100;
  if (compact && Math.abs(v) >= 10000) return `${Math.round(v / 1000)} mil`;
  return int.format(Math.round(v));
}

export function pct(ratio: number, digits = 0): string {
  if (!Number.isFinite(ratio)) return '—';
  return `${(ratio * 100).toFixed(digits).replace('.', ',')} %`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** '2026-11' → «Noviembre 2026» */
export function monthLabel(month: string): string {
  return cap(format(parseISO(`${month}-01`), 'LLLL yyyy', { locale: es }));
}
/** '2026-11' → «noviembre» */
export function monthName(month: string): string {
  return format(parseISO(`${month}-01`), 'LLLL', { locale: es });
}
/** '2026-11' → «nov» */
export function monthShort(month: string): string {
  return format(parseISO(`${month}-01`), 'LLL', { locale: es }).replace('.', '');
}
/** '2026-11-28' → «Sábado 28 de noviembre» */
export function dayLabel(date: string): string {
  return cap(format(parseISO(date), "EEEE d 'de' LLLL", { locale: es }));
}
/** '2026-11-28' → «28 nov» */
export function dayShort(date: string): string {
  return format(parseISO(date), 'd LLL', { locale: es }).replace('.', '');
}
