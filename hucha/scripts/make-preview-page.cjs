// Convierte dist-preview/index.html (documento completo) en un fragmento sin <html>/<head>/<body>,
// que es lo que piden algunos visores que ya ponen su propio esqueleto de página.
// Uso: node scripts/make-preview-page.cjs [salida.html]
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'dist-preview', 'index.html'), 'utf8');
const out = process.argv[2] ?? path.join(__dirname, '..', 'dist-preview', 'fragmento.html');

const styles = [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => `<style>${m[1]}</style>`);
const scripts = [...src.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `<script type="module">${m[1]}</script>`);
if (styles.length === 0 || scripts.length === 0) throw new Error('No encuentro el CSS o el JS en dist-preview/index.html');

const page = [
  '<title>Hucha</title>',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  ...styles,
  '<div id="root"></div>',
  ...scripts,
  '',
].join('\n');
fs.writeFileSync(out, page);
console.log(`${out} · ${(page.length / 1024).toFixed(0)} kB`);
