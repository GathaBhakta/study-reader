// Rasterizes build/icon.svg (the Notely logo) into build/icon.png (512) and build/icon.ico (256).
// Run with Electron so Chromium does the SVG rendering: `npm run icon`.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = path.join(__dirname, '..', 'build');
const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');

async function render(size) {
  const win = new BrowserWindow({ width: size, height: size, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  const html = `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`;
  const file = path.join(os.tmpdir(), `study-reader-icon-${size}.html`);
  fs.writeFileSync(file, html);
  await win.loadFile(file);
  fs.unlinkSync(file);
  await new Promise(r => setTimeout(r, 300));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: size, height: size });
  win.destroy();
  return img.toPNG();
}

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  const png512 = await render(512), png256 = await render(256);
  fs.writeFileSync(path.join(dir, 'icon.png'), png512);
  const hdr = Buffer.alloc(22); hdr.writeUInt16LE(1, 2); hdr.writeUInt16LE(1, 4); hdr[6] = 0; hdr[7] = 0; hdr.writeUInt16LE(1, 10); hdr.writeUInt16LE(32, 12); hdr.writeUInt32LE(png256.length, 14); hdr.writeUInt32LE(22, 18);
  fs.writeFileSync(path.join(dir, 'icon.ico'), Buffer.concat([hdr, png256]));
  app.quit();
});
