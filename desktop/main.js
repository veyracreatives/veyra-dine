// Veyra Academy for Windows. It opens the live Academy website in its own window, so the login, data and features
// are always the same as on the web and on phones. Nothing about the academy is stored by this app itself.
'use strict';
const { app, BrowserWindow, Menu, dialog, shell, session, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const P = require('./policy');

const BASE = (!app.isPackaged && process.env.VA_SERVER_URL) || 'https://academy.veyracreatives.com';
const HOME = BASE + '/#app'; // the person's own app, or the login page when logged out
const ICON = path.join(__dirname, 'icon.png');
const BG = '#F4F6FA';
const PREFS = { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false };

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
      { label: 'Check for updates', click: () => checkUpdates(true) },
      { label: 'About', click: () => dialog.showMessageBox(win, { type: 'info', title: 'Veyra Academy', message: 'Veyra Academy for Windows ' + app.getVersion(), detail: 'Built by Veyra Creative & Digital Lab\nmarketing@veyracreatives.com' }) }] },
  ]));
}

function start() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((wc, perm, cb, d) => cb(P.allowPermission(perm, d.requestingUrl || wc.getURL(), BASE)));
  ses.setPermissionCheckHandler((_wc, perm, origin) => P.allowPermission(perm, origin, BASE));
  menu();
  const s = lastSize();
  win = new BrowserWindow({ width: s.width, height: s.height, x: s.x, y: s.y, minWidth: 420, minHeight: 560, title: 'Veyra Academy', icon: ICON, show: false, backgroundColor: BG, autoHideMenuBar: true, webPreferences: PREFS });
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
  setTimeout(() => checkUpdates(false), 15000);
  setInterval(() => checkUpdates(false), 6 * 3600e3);
}

// New versions download quietly and install when the app is closed. The website inside updates on its own, so this is rare.
let updater = null, asked = false;
function checkUpdates(byHand) {
  const tell = (message, detail) => win && dialog.showMessageBox(win, { type: 'info', title: 'Veyra Academy', message, detail });
  if (!app.isPackaged) return byHand && tell('Updates work in the installed app only.');
  if (byHand) asked = true;
  if (!updater) {
    updater = require('electron-updater').autoUpdater;
    updater.disableDifferentialDownload = true;
    updater.on('update-not-available', () => { if (asked) tell('You have the latest version.', 'Version ' + app.getVersion()); asked = false; });
    updater.on('update-available', i => { if (asked) tell('Version ' + i.version + ' is downloading.', 'It installs when you close Veyra Academy.'); asked = false; });
    updater.on('error', () => { if (asked) tell('Could not check for updates.', 'Check the internet and try again later.'); asked = false; });
  }
  updater.checkForUpdates().catch(() => {});
}
