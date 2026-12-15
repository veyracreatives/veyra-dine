// Veyra Academy HQ for Windows: the private Veyra admin. It is only an app, never on the website.
// It talks to the live server (https://academy.veyracreatives.com) with the HQ password.
// Settings and daily backups stay in %APPDATA%\Veyra Academy HQ and are never deleted on update or uninstall.
// The screens come from ../public (hq.html, hq.js, hq.css ...): `sh build-ui.sh` copies them into ui/.
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, net, Menu, screen } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULT_SERVER = 'https://academy.veyracreatives.com';
let win = null, token = '';
const cfgFile = () => path.join(app.getPath('userData'), 'config.json');
function cfg() { try { return Object.assign({ server: DEFAULT_SERVER }, JSON.parse(fs.readFileSync(cfgFile(), 'utf8'))); } catch { return { server: DEFAULT_SERVER }; } }
function saveCfg(c) { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(cfgFile(), JSON.stringify(c, null, 2)); }
const server = () => cfg().server.replace(/\/+$/, '');

async function call(method, p, body) {
  try {
    const r = await net.fetch(server() + p, { method, headers: Object.assign({ 'content-type': 'application/json', 'x-hq-token': token }), body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let json = {}; try { json = JSON.parse(text); } catch { json = { error: r.ok ? '' : 'Server error ' + r.status }; }
    if (p === '/api/hq/login' && r.ok && json.token) { token = json.token; autoBackup(); }
    if (p === '/api/hq/logout') token = '';
    return { status: r.status, json };
  } catch (e) { return { status: 0, json: { error: 'Cannot reach ' + server() + '. Check the internet.' } }; }
}
async function download() {
  const r = await net.fetch(server() + '/api/hq/backup', { headers: { 'x-hq-token': token } });
  if (!r.ok) throw new Error('Log in to HQ first');
  return Buffer.from(await r.arrayBuffer());
}
// One copy of all academy data per day in %APPDATA%\Veyra Academy HQ\backups, last 60 kept.
async function autoBackup() {
  try {
    const dir = path.join(app.getPath('userData'), 'backups'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `veyra-academy-${new Date().toISOString().slice(0, 10)}.json`);
    if (fs.existsSync(f)) return;
    fs.writeFileSync(f, await download());
    fs.readdirSync(dir).filter(x => x.endsWith('.json')).sort().slice(0, -60).forEach(x => fs.unlinkSync(path.join(dir, x)));
  } catch { /* try again next login */ }
}

ipcMain.handle('req', (_e, method, p, body) => call(method, p, body));
ipcMain.on('server', e => { e.returnValue = server(); });
ipcMain.handle('setServer', (_e, url) => { url = String(url || '').trim().replace(/\/+$/, ''); if (!/^https?:\/\/\S+$/.test(url)) url = DEFAULT_SERVER; saveCfg(Object.assign(cfg(), { server: url })); token = ''; return url; });
ipcMain.handle('backup', async () => {
  const data = await download();
  const r = await dialog.showSaveDialog(win, { title: 'Save backup', defaultPath: path.join(app.getPath('documents'), `veyra-academy-backup-${new Date().toISOString().slice(0, 10)}.json`), filters: [{ name: 'Backup', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return '';
  fs.writeFileSync(r.filePath, data); return r.filePath;
});

function open() {
  // 2.0: opens a little larger when the screen allows, dark from the first frame, and shows only once painted (no white flash)
  let w = 1320, h = 880; try { const a = screen.getPrimaryDisplay().workAreaSize; w = Math.max(980, Math.min(1480, a.width - 60)); h = Math.max(640, Math.min(940, a.height - 40)); } catch { /* keep defaults */ }
  win = new BrowserWindow({ width: w, height: h, minWidth: 380, minHeight: 600, title: 'Veyra Academy HQ', backgroundColor: '#06101a', show: false, icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^(https?|mailto):/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^(https?|mailto):/.test(url)) shell.openExternal(url); } });
  win.loadFile(path.join(__dirname, 'ui', 'hq.html'));
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { Menu.setApplicationMenu(null); open(); });
  app.on('window-all-closed', () => app.quit());
}
