// Veyra Academy for Windows. It opens the live Academy website in its own window, so the login, data and features
// are always the same as on the web and on phones. Nothing about the academy is stored by this app itself.
'use strict';
const { app, BrowserWindow, Menu, ipcMain, shell, session, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const P = require('./policy');

const BASE = (!app.isPackaged && process.env.VA_SERVER_URL) || 'https://academy.veyracreatives.com';
const HOME = BASE + '/#app'; // the person's own app, or the login page when logged out
const ICON = path.join(__dirname, 'icon.png');
const BG = '#F4F6FA';
const PREFS = { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false };
const MAIN_PREFS = Object.assign({}, PREFS, { preload: path.join(__dirname, 'preload.js'), additionalArguments: ['--va-base=' + BASE, '--va-version=' + app.getVersion()] });

app.setName('Veyra Academy');
app.setAppUserModelId('com.veyracreatives.academy');
if (app.isPackaged) app.setAsDefaultProtocolClient('veyra-academy'); // the browser opens the app with veyra-academy://login?code=... after a Google login
// The website reads this to hide "Install the app" and offer the right login. See WINAPP in src/p1.js.
app.userAgentFallback = app.userAgentFallback + ' VeyraAcademyWindows/' + app.getVersion();

let win = null;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv) => { openCode(argv); if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.whenReady().then(start);
}
app.on('window-all-closed', () => app.quit());

// One-time login code from the browser. The page checks it with the secret it kept (winClaim in src/p2.js), so a code from anywhere else does nothing.
const codeIn = argv => P.loginCode((argv || []).find(x => /^veyra-academy:/i.test(x)) || '');
function openCode(argv) { const c = codeIn(argv); if (c && win) win.loadURL(BASE + '/#appcode-' + c); }

const STATE = () => path.join(app.getPath('userData'), 'window.json');
function lastSize() {
  const d = { width: 1320, height: 840 };
  try {
    const s = JSON.parse(fs.readFileSync(STATE(), 'utf8'));
    const on = [s.x, s.y, s.width, s.height].every(Number.isFinite) && screen.getAllDisplays().some(({ workArea: w }) => s.x < w.x + w.width - 80 && s.x + s.width > w.x + 80 && s.y >= w.y - 10 && s.y < w.y + w.height - 80);
    return on ? s : Object.assign(d, { max: !!s.max });
  } catch (_) { return d; }
}
function saveSize() { try { fs.writeFileSync(STATE(), JSON.stringify(Object.assign(win.getNormalBounds(), { max: win.isMaximized() }))); } catch (_) {} }

const outside = url => { if (P.isOutside(url)) shell.openExternal(url).catch(() => {}); };
const payWindows = new WeakSet(); // Razorpay opens the bank's page in its own window; that one may go to any bank website

app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', e => e.preventDefault());
  wc.setWindowOpenHandler(({ url, referrer }) => {
    const kind = P.onNewWindow(url, (referrer && referrer.url) || '', BASE);
    if (kind === 'app' || kind === 'pay' || (url === 'about:blank' && payWindows.has(wc))) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: kind === 'app' ? 1100 : 900, height: 760, icon: ICON, autoHideMenuBar: true, backgroundColor: '#FFFFFF', webPreferences: PREFS } };
    }
    outside(url);
    return { action: 'deny' };
  });
  wc.on('did-create-window', (child, { url }) => { if (!P.isOurs(url, BASE)) payWindows.add(child.webContents); });
  const guard = e => {
    if (payWindows.has(wc) && /^(https:|about:blank)/.test(e.url)) return;
    const kind = P.onNavigate(e.url, BASE);
    if (kind === 'app') return;
    e.preventDefault();
    if (kind === 'browser') outside(e.url);
  };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', e => { if (e.isMainFrame) guard(e); });
  wc.on('context-menu', (_ev, p) => {
    const m = [];
    if (p.isEditable) m.push({ role: 'cut', enabled: p.editFlags.canCut }, { role: 'copy', enabled: p.editFlags.canCopy }, { role: 'paste', enabled: p.editFlags.canPaste }, { type: 'separator' }, { role: 'selectAll' });
    else if (p.selectionText.trim()) m.push({ role: 'copy' });
    if (m.length) Menu.buildFromTemplate(m).popup();
  });
});

function menu() {
  const go = f => () => { const w = BrowserWindow.getFocusedWindow() || win; if (w) f(w.webContents); };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'App', submenu: [
      { label: 'Home', accelerator: 'Alt+Home', click: () => win.loadURL(HOME) },
      { label: 'Back', accelerator: 'Alt+Left', click: go(c => c.navigationHistory.canGoBack() && c.navigationHistory.goBack()) },
      { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: go(c => c.reload()) },
      { label: 'Print', accelerator: 'CmdOrCtrl+P', click: go(c => c.print()) },
      { type: 'separator' }, { role: 'quit', label: 'Quit' }] },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'zoomIn' }, { role: 'zoomIn', accelerator: 'CmdOrCtrl+=', visible: false }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { label: 'Help', submenu: [
      { label: 'Help guide', click: () => outside(BASE + '/guide') },
      { label: 'Email support', click: () => outside('mailto:marketing@veyracreatives.com') },
      { label: 'App and updates', click: () => { if (win) { win.show(); win.webContents.send('va:open-updates'); } } }] },
  ]));
}

function start() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((wc, perm, cb, d) => cb(P.allowPermission(perm, d.requestingUrl || wc.getURL(), BASE)));
  ses.setPermissionCheckHandler((_wc, perm, origin) => P.allowPermission(perm, origin, BASE));
  menu();
  const s = lastSize();
  win = new BrowserWindow({ width: s.width, height: s.height, x: s.x, y: s.y, minWidth: 420, minHeight: 560, title: 'Veyra Academy', icon: ICON, show: false, backgroundColor: BG, autoHideMenuBar: true, webPreferences: MAIN_PREFS });
  if (s.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', saveSize);
  win.on('closed', () => { win = null; app.quit(); });
  win.webContents.on('did-fail-load', (_e, code, _d, url, mainFrame) => {
    if (!mainFrame || code === -3 || url.startsWith('file:')) return; // -3 = the person clicked something else meanwhile
    win.loadFile(path.join(__dirname, 'offline.html'), { query: { to: P.isOurs(url, BASE) ? url : HOME } });
  });
  const first = codeIn(process.argv);
  win.loadURL(first ? BASE + '/#appcode-' + first : HOME);
  setTimeout(checkUpdates, 8000);
  setInterval(checkUpdates, 3 * 3600e3);
}

// Updates. A new version downloads quietly. The website then shows a card with one button, "Restart now" (src/p10.js).
// People who ignore it get the new version the next time they close the app. No menus and no pop-up windows.
let upd = { s: 'idle', v: '', pct: 0 }, updater = null;
const DEV = !app.isPackaged;
function setUpd(x) { upd = Object.assign({}, upd, x); if (win && !win.isDestroyed()) win.webContents.send('va:update', upd); }
function checkUpdates() {
  if (upd.s === 'ready' || upd.s === 'downloading' || upd.s === 'checking') return;
  if (DEV && !process.env.VA_SERVER_URL) return setUpd({ s: 'latest' });
  if (!updater) {
    const E = require('electron-updater');
    updater = DEV ? new E.NsisUpdater({ provider: 'generic', url: BASE + '/download' }) : E.autoUpdater;
    if (DEV) updater.forceDevUpdateConfig = true;
    updater.disableDifferentialDownload = false; /* only the changed parts are downloaded; the whole file if that fails */ updater.autoDownload = true; updater.autoInstallOnAppQuit = !DEV;
    updater.on('update-not-available', () => setUpd({ s: 'latest' }));
    updater.on('update-available', i => setUpd({ s: 'downloading', v: i.version, pct: 0 }));
    updater.on('download-progress', p => { const n = Math.floor(p.percent || 0); if (n >= upd.pct + 2 || n === 100) setUpd({ s: 'downloading', pct: n }); });
    updater.on('update-downloaded', i => setUpd({ s: 'ready', v: i.version, pct: 100 }));
    updater.on('error', () => setUpd({ s: 'error' }));
  }
  setUpd({ s: 'checking' }); updater.checkForUpdates().catch(() => setUpd({ s: 'error' }));
}
// The page may ask for these few things only, and only our own website in the main window.
const fromUs = e => !!(win && e.sender === win.webContents && e.senderFrame && e.senderFrame === win.webContents.mainFrame && P.isOurs(e.senderFrame.url, BASE));
ipcMain.handle('va:state', e => fromUs(e) ? upd : null);
ipcMain.handle('va:check', e => { if (fromUs(e)) checkUpdates(); return fromUs(e) ? upd : null; });
ipcMain.handle('va:restart', e => { if (!fromUs(e) || upd.s !== 'ready') return false; saveSize(); setImmediate(() => updater.quitAndInstall(true, true)); return true; });
const ZOOM = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
ipcMain.handle('va:zoom', (e, dir) => { if (!fromUs(e)) return null; const c = win.webContents, at = ZOOM.reduce((b, z, i) => Math.abs(z - c.getZoomFactor()) < Math.abs(ZOOM[b] - c.getZoomFactor()) ? i : b, 2); const to = dir === 1 || dir === -1 ? ZOOM[Math.max(0, Math.min(ZOOM.length - 1, at + dir))] : dir === 0 ? 1 : ZOOM[at]; if (dir === 1 || dir === -1 || dir === 0) c.setZoomFactor(to); return to; });
