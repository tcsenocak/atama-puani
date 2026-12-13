// Masaüstü uygulamasını üretir: node paket.js  →  dist/AtamaPuani/AtamaPuani.exe
// (electron-packager bu Node sürümünde arşiv açarken sessizce çıktığı için Electron çalışma dosyaları doğrudan kopyalanır.)
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, 'node_modules', 'electron', 'dist');
const out = path.join(__dirname, 'dist', 'AtamaPuani');
if (!fs.existsSync(path.join(src, 'electron.exe'))) throw new Error('Electron bulunamadı; önce "npm install" çalıştırın.');

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });
fs.renameSync(path.join(out, 'electron.exe'), path.join(out, 'AtamaPuani.exe'));
fs.rmSync(path.join(out, 'resources', 'default_app.asar'), { force: true });

const app = path.join(out, 'resources', 'app');
fs.mkdirSync(app, { recursive: true });
for (const f of ['index.html', 'style.css', 'data.js', 'uak.js', 'app.js', 'import.js', 'dosya.js', 'cizelge.js', 'pdf-lib.min.js', 'main.js', 'icon.ico', 'kriterler.pdf', 'uak-muhendislik.pdf', 'uak-saglik.pdf']) fs.copyFileSync(path.join(__dirname, f), path.join(app, f));
const pkg = require('./package.json');
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, main: pkg.main }, null, 2));
console.log(path.join(out, 'AtamaPuani.exe'));
