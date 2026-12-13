// Tek dosyalık sürüm üretir: node build.js  →  Atama-Puani.html (CSS ve JS gömülü, sunucu gerektirmez)
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let html = read('index.html');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${read('style.css')}</style>`);
for (const f of ['data.js', 'uak.js', 'app.js', 'import.js', 'pdf-lib.min.js', 'dosya.js', 'cizelge.js']) {
  const js = read(f);
  if (/<\/script/i.test(js)) throw new Error(f + ' içinde </script> geçiyor; gömülemez');
  html = html.replace(`<script src="${f}"></script>`, () => `<script>\n${js}</script>`);
}
// Kriter belgeleri de dosyaya gömülür (app.js window.KRITER_PDFS içinde bulursa onu açar)
const pdfs = {};
for (const f of ['kriterler.pdf', 'uak-muhendislik.pdf', 'uak-saglik.pdf']) pdfs[f] = 'data:application/pdf;base64,' + fs.readFileSync(path.join(__dirname, f)).toString('base64');
html = html.replace('<script>\n', () => `<script>window.KRITER_PDFS = ${JSON.stringify(pdfs)};</script>\n<script>\n`);
if (/src="(data|uak|app|import|dosya|pdf-lib\.min)\.js"|href="style\.css"/.test(html)) throw new Error('gömülmeyen dosya kaldı');
const out = path.join(__dirname, 'Atama-Puani.html');
fs.writeFileSync(out, html);
console.log(out, Math.round(html.length / 1024) + ' KB');
