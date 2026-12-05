// Masaüstü kabuğu: uygulamayı kendi penceresinde açar. Veriler %APPDATA%\Atama Puanı altında saklanır.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
function create() {
  win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 940, minHeight: 620,
    backgroundColor: '#f4f2ec', title: 'Atama Puanı', icon: path.join(__dirname, 'icon.ico'),
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  // DOI gibi dış bağlantılar varsayılan tarayıcıda, ekli belgeler (blob:) uygulama penceresinde açılır.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, title: 'Belge', width: 1000, height: 860, webPreferences: { plugins: true, sandbox: true } } };
  });
  win.on('closed', () => { win = null; });
}

Menu.setApplicationMenu(null);
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
