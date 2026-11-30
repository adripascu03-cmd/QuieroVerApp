// Utilidades de texto e importes compartidas por la app y el servidor.

/** minúsculas, sin acentos, y cualquier símbolo convertido en espacio */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** ¿aparece `pattern` como palabras completas dentro de `text`? (ambos ya normalizados) */
export function containsWords(text: string, pattern: string): boolean {
  if (!pattern) return false;
  return (' ' + text + ' ').includes(' ' + pattern + ' ');
}

/**
 * Convierte un importe escrito de cualquier manera en céntimos.
 * Acepta «12,50 €», «€12.50», «1.234,56», «1,234.56», «-3,2», «EUR 7».
 * Devuelve null si no hay ningún número.
 */
export function parseAmount(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input * 100) : null;
  let s = String(input).replace(/[  \s]/g, '');
  const negative = /^[-−–(]/.test(s.replace(/^[^\d\-−–(]+/, '')) || /-$/.test(s);
  s = s.replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  let decimalSep = '';
  if (lastComma >= 0 && lastDot >= 0) {
    decimalSep = lastComma > lastDot ? ',' : '.';
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? ',' : '.';
    const idx = Math.max(lastComma, lastDot);
    const decimals = s.length - idx - 1;
    const occurrences = s.split(sep).length - 1;
    // «1.234» o «1,234,567» son miles; «12,5» o «12.50» son decimales
    decimalSep = occurrences === 1 && decimals !== 3 ? sep : '';
  }
  let intPart = s;
  let decPart = '';
  if (decimalSep) {
    const idx = s.lastIndexOf(decimalSep);
    intPart = s.slice(0, idx);
    decPart = s.slice(idx + 1);
  }
  intPart = intPart.replace(/[.,]/g, '');
  const value = Number(`${intPart || '0'}.${decPart || '0'}`);
  if (!Number.isFinite(value)) return null;
  const cents = Math.round(value * 100);
  return negative ? -cents : cents;
}

/** Deja el nombre de un comercio presentable: sin códigos, sin ciudad repetida, en formato título. */
export function cleanMerchant(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').trim();
  // prefijos de pasarelas de pago
  s = s.replace(/^(sumup|sq|zettle|izettle|paypal|pp|lsp|mollie|stripe|adyen)\s*[*·:]\s*/i, '');
  // «WWW.AMAZON» → «AMAZON»; «Revolut**1234*» → «Revolut»
  s = s.replace(/^www\./i, '').replace(/\*+\d*\*?$/, '');
  // códigos de operación: números largos o mezclas de letras y cifras («A12B3C45DE»)
  s = s
    .split(' ')
    .filter((w, i) => i === 0 || !(w.length >= 7 && /\d.*\d/.test(w) && /[A-Za-z]/.test(w) && /^[A-Za-z0-9*]+$/.test(w)))
    .join(' ');
  s = s.replace(/\b\d{5,}\b/g, '').replace(/[\s.\-*]+$/, '').replace(/\s+/g, ' ').trim();
  if (!s) return raw.trim();
  const isShouting = s === s.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(s);
  if (isShouting) {
    s = s
      .toLowerCase()
      .replace(/(^|[\s\-/.'(&])([a-záéíóúñ])/g, (_m, pre: string, ch: string) => pre + ch.toUpperCase())
      .replace(/\b(De|Del|La|Las|El|Los|Y|En|Al)\b/g, (w) => w.toLowerCase())
      // «Apple.Com/Bill» → «Apple.com/bill»: lo que va tras el punto de un dominio no es un nombre
      .replace(/\.(Com|Es|It|Net|Org|De|Fr|Eu|Io)\b(\/\S*)?/g, (m) => m.toLowerCase())
      .replace(/^./, (c) => c.toUpperCase());
  }
  return s.slice(0, 80);
}

/** Huella corta y estable de un texto (para deduplicar importaciones). */
export function hashString(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
