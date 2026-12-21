const { app, nativeTheme, BrowserWindow, protocol, net, Menu, ipcMain, shell, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const APP_DIR = path.join(__dirname, 'app');
const ENTRY = 'app://reader/reader.dc.html';
const MIN = { width: 760, height: 520 };

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

let win = null;
let rendererReady = false;
let forceClose = false;
const pending = [];

const pdfArgs = argv => argv.slice(app.isPackaged ? 1 : 2).filter(a => /\.pdf$/i.test(a) && fs.existsSync(a));

function sendFile(file) {
  try {
    const data = fs.readFileSync(file);
    win.webContents.send('open-file', { name: path.basename(file), path: path.resolve(file), data: new Uint8Array(data) });
  } catch (e) { /* unreadable file: nothing to open */ }
}
function openPaths(files) {
  if (!win) return;
  if (!rendererReady) pending.push(...files); else files.forEach(sendFile);
}

// window size/position survive restarts, and a saved position on a missing monitor is discarded
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const ok = screen.getAllDisplays().some(d => { const b = d.workArea; return s.x >= b.x - 40 && s.y >= b.y - 40 && s.x < b.x + b.width - 80 && s.y < b.y + b.height - 80; });
    return { width: Math.max(MIN.width, s.width), height: Math.max(MIN.height, s.height), ...(ok ? { x: s.x, y: s.y } : {}), max: !!s.max };
  } catch (e) {
    const wa = screen.getPrimaryDisplay().workAreaSize;
    return { width: Math.min(1440, Math.round(wa.width * 0.9)), height: Math.min(920, Math.round(wa.height * 0.9)) };
  }
}
function saveState() {
  if (!win || win.isDestroyed()) return;
  const b = win.isMaximized() || win.isFullScreen() ? win.getNormalBounds() : win.getBounds();
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...b, max: win.isMaximized() })); } catch (e) {}
}

function createWindow() {
  const st = loadState();
  win = new BrowserWindow({
    width: st.width, height: st.height, x: st.x, y: st.y,
    minWidth: MIN.width, minHeight: MIN.height,
    titleBarStyle: 'hidden', titleBarOverlay: { color: nativeTheme.shouldUseDarkColors ? '#1B1B24' : '#E8E8ED', symbolColor: nativeTheme.shouldUseDarkColors ? '#F2F2F7' : '#2B2A55', height: 39 },
    show: false, backgroundColor: nativeTheme.shouldUseDarkColors ? '#111118' : '#F0F0F3', title: 'Study Reader',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  if (st.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', e => {
    saveState();
    // let the reader ask about unsaved edits; it answers with confirm-close
    if (!forceClose && rendererReady) { e.preventDefault(); win.webContents.send('request-close'); }
  });
  win.on('closed', () => { win = null; rendererReady = false; forceClose = false; });
  // links and new windows never navigate the reader itself
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^(https?:|mailto:)/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  win.loadURL(ENTRY);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.on('second-instance', (e, argv) => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
    openPaths(pdfArgs(argv));
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', req => {
      const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
      const file = path.normalize(path.join(APP_DIR, rel));
      if (!file.startsWith(APP_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
      return net.fetch(pathToFileURL(file).toString());
    });
    // the reader's tab strip doubles as the title bar; keep the native min/max/close buttons in its colours
    ipcMain.on('title-bar', (_e, c) => { if (win && c && typeof c.color === 'string' && typeof c.symbolColor === 'string' && win.setTitleBarOverlay) win.setTitleBarOverlay({ color: c.color, symbolColor: c.symbolColor, height: 39 }); });
    // reopening from the homescreen: only absolute paths to PDFs
    ipcMain.handle('read-pdf', async (_e, file) => {
      if (typeof file !== 'string' || !path.isAbsolute(file) || !/\.pdf$/i.test(file)) return null;
      try { return new Uint8Array(await fs.promises.readFile(file)); } catch (e) { return null; }
    });
    ipcMain.on('confirm-close', () => { forceClose = true; if (win) win.close(); });
    ipcMain.on('renderer-ready', () => { rendererReady = true; pending.splice(0).forEach(sendFile); });
    createWindow();
    pending.push(...pdfArgs(process.argv));
  });

  app.on('open-file', (e, file) => { e.preventDefault(); openPaths([file]); });
  app.on('window-all-closed', () => app.quit());
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
}
