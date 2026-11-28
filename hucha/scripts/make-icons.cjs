// Genera los iconos PNG de la app a partir del dibujo vectorial. Uso: node scripts/make-icons.cjs
const { chromium } = require('playwright');
const path = require('node:path');

const mark = (pad) => `
  <rect x="${18 * pad.s + pad.o}" y="${14 * pad.s + pad.o}" width="${28 * pad.s}" height="${5 * pad.s}" rx="${2.5 * pad.s}" fill="#fff"/>
  <path transform="translate(${pad.o} ${pad.o}) scale(${pad.s})" d="M20 26h24v22l-4-3-4 3-4-3-4 3-4-3-4 3z" fill="#fff"/>`;
// redondeado: para navegadores. a sangre: iOS y Android recortan ellos la forma.
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#14171c"/>${mark({ s: 1, o: 0 })}</svg>`;
const bleed = (s) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#14171c"/>${mark({ s, o: (64 - 64 * s) / 2 })}</svg>`;

const targets = [
  ['icon-192.png', 192, rounded],
  ['icon-512.png', 512, rounded],
  ['icon-maskable-512.png', 512, bleed(0.72)],
  ['apple-touch-icon.png', 180, bleed(0.86)],
];

(async () => {
  const browser = await chromium.launch();
  for (const [file, size, svg] of targets) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: path.join(__dirname, '..', 'public', file), omitBackground: true });
    await page.close();
  }
  await browser.close();
  console.log('Iconos generados en public/');
})();
