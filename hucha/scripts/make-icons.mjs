// Genera los iconos de la app a partir de la marca (shared/mark.ts). Uso: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markSvg } from '../shared/mark.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

// redondeado: para navegadores. a sangre: iOS y Android recortan ellos la forma.
const rounded = markSvg();
const big = markSvg({ scale: 1.08 });
const bleed = (scale) => markSvg({ radius: 0, scale });
const targets = [
  ['icon-192.png', 192, big],
  ['icon-512.png', 512, big],
  ['icon-maskable-512.png', 512, bleed(0.78)],
  ['apple-touch-icon.png', 180, bleed(0.96)],
];

writeFileSync(path.join(pub, 'icon.svg'), big + '\n');
const browser = await chromium.launch();
for (const [file, size, svg] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: path.join(pub, file), omitBackground: true });
  await page.close();
}
await browser.close();
console.log('Iconos generados en public/');
