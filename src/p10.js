/* ---------- Windows app: updates with one click (1.26.0) ----------
   window.VAWin is the small bridge of the Windows app 1.2 and newer (desktop/preload.js). Older apps have no bridge: they get a short hint instead. */
const WU = { st: null, hide: '', old: false };
/* attendance marked on screen but not saved */
const unsavedAtt = () => !!B && Object.entries(U.draft || {}).some(([k, m]) => { const [bid, iso] = k.split('|'); if (!iso || !m) return false; const s = (savedAtt(bid, iso) || {}).marks || {}; return Object.keys(m).some(p => m[p] !== s[p]); });
const winBridge = () => WINAPP && window.VAWin ? window.VAWin : null;
const winVer = () => (/VeyraAcademyWindows\/([\d.]+)/.exec(navigator.userAgent) || [])[1] || '';
const verNew = (a, b) => { const x = String(a || '').split('.').map(Number), y = String(b || '').split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const wuBar = n => `<div class="wu-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${n}" aria-label="Downloading update"><i style="width:${Math.max(3, n)}%"></i></div>`;
function wuCard() {
  const s = WU.st || {}, card = (icon, h, p, btn, x) => `<div class="wu-in"><span class="wu-ic">${ic(icon)}</span><div class="grow"><b>${h}</b>${p}</div>${x ? `<button class="icon-btn" type="button" data-wu="later" aria-label="Later">${ic('x')}</button>` : ''}</div>${btn}`;
  if (WU.going) return card('down', 'Updating…', '<p>The app closes and opens again by itself. This takes about a minute.</p>', '');
  if (s.s === 'downloading' && WU.hide !== 'd' + s.v) return card('down', 'Downloading update', `<p><span class="tnum">${s.pct || 0}%</span> · You can keep working.</p>`, wuBar(s.pct || 0), 1);
  if (s.s === 'ready' && WU.hide !== 'r' + s.v) return card('ok', 'Update ready', '<p>Restart to get the new version. You stay logged in.</p>', `<div class="wu-btns"><button class="btn btn-quiet btn-sm" type="button" data-wu="later">Later</button><button class="btn btn-primary btn-sm" type="button" data-wu="restart">Restart now</button></div>`);
  if (WU.old && WU.hide !== 'o') return card('down', 'A new version is coming', '<p>It downloads by itself. Close the app and open it again in a minute to get it.</p>', `<div class="wu-btns"><button class="btn btn-quiet btn-sm" type="button" data-wu="later">Later</button><button class="btn btn-primary btn-sm" type="button" data-wu="close">Close the app</button></div>`);
  return '';
}
function wuDraw() {
  let el = document.getElementById('winup'); if (!el) { el = document.createElement('div'); el.id = 'winup'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  const h = U.modal && U.modal.t === 'winapp' && !WU.going ? '' : wuCard(); if (el._h !== h) { el._h = h; el.innerHTML = h; if (h && i18nOn()) trDom(el); } el.hidden = !h;
  const box = document.getElementById('wu-box'); if (box) { const b = wuBox(); if (box._h !== b) { box._h = b; box.innerHTML = b; if (i18nOn()) trDom(box); } }
}
/* the App & updates window, from the normal menu */
function wuBox() {
  const s = WU.st || {}, row = (i, t, sub, btn) => `<div class="wu-in"><span class="wu-ic">${ic(i)}</span><div class="grow"><b>${t}</b><p>${sub}</p></div>${btn || ''}</div>`, chk = `<button class="btn btn-ghost btn-sm" type="button" data-wu="check">Check now</button>`;
  if (!winBridge()) return row('down', 'A new version is coming', 'It downloads by itself. Close the app and open it again in a minute to get it.', `<button class="btn btn-primary btn-sm" type="button" data-wu="close">Close the app</button>`);
  if (s.s === 'ready') return row('ok', 'Update ready', 'Restart to get the new version.', `<button class="btn btn-primary btn-sm" type="button" data-wu="restart">Restart now</button>`);
  if (s.s === 'downloading') return row('down', 'Downloading update', `<span class="tnum">${s.pct || 0}%</span> · You can keep working.`) + wuBar(s.pct || 0);
  if (s.s === 'checking') return row('down', 'Checking for updates…', 'One moment.');
  if (s.s === 'error') return row('x', 'Could not check for updates', 'Check the internet on this computer, then try again.', chk);
  return row('ok', 'You have the newest version', `Version ${esc(winVer())}. Updates download by themselves.`, chk);
}
function wuModal() {
  return { title: 'App & updates', h: `<div id="wu-box" class="wu-box">${wuBox()}</div>
    ${winBridge() ? `<div class="rule"><div class="grow"><b>Text size</b><small>Make everything in the app bigger or smaller</small></div><div class="hstack" style="flex-wrap:nowrap;gap:6px"><button class="btn btn-ghost btn-sm" type="button" data-wu="z-" aria-label="Smaller text" style="font-size:13px">A</button><span class="tnum" id="wu-z" style="min-width:48px;text-align:center">${WU.z ? Math.round(WU.z * 100) + '%' : ''}</span><button class="btn btn-ghost btn-sm" type="button" data-wu="z+" aria-label="Bigger text" style="font-size:18px">A</button></div></div>` : ''}
    <div class="rule"><div class="grow"><b>Refresh</b><small>If something looks stuck, load the newest data again</small></div><button class="btn btn-ghost btn-sm" type="button" data-wu="reload">Refresh</button></div>
    <div class="rule"><div class="grow"><b>Need help?</b><small>Simple steps for every part of the app</small></div><a class="btn btn-ghost btn-sm" href="/guide" target="_blank" rel="noopener">Help guide</a></div>`, foot: `<button class="btn btn-primary" type="button" data-act="close">Done</button>` };
}
async function wuZoom(d) { const b = winBridge(); if (!b) return; WU.z = await b.zoom(d); const e = document.getElementById('wu-z'); if (e && WU.z) e.textContent = Math.round(WU.z * 100) + '%'; }
async function wuClick(k) {
  const b = winBridge(), s = WU.st || {};
  if (k === 'later') { WU.hide = WU.old && !b ? 'o' : (s.s === 'ready' ? 'r' : 'd') + s.v; return wuDraw(); }
  if (k === 'close') return window.close();
  if (k === 'reload') return location.reload();
  if (k === 'z+' || k === 'z-') return wuZoom(k === 'z+' ? 1 : -1);
  if (k === 'check' && b) { WU.st = Object.assign({}, s, { s: 'checking' }); wuDraw(); const r = await b.check(); if (r) WU.st = r; return wuDraw(); }
  if (k === 'restart' && b) {
    if (U.modal && U.modal.t !== 'winapp' && document.querySelector('.modal input, .modal textarea')) return toast('Save or close the open window first, then restart.');
    if (unsavedAtt()) return toast('You have attendance that is not saved yet. Save it first, then restart.');
    WU.going = true; if (U.modal) closeModal(); wuDraw(); if (!(await b.restart())) { WU.going = false; wuDraw(); toast('Could not restart. Close the app and open it again.'); }
  }
}
function wuStart() {
  if (!WINAPP || !LIVE) return;
  document.addEventListener('click', e => { const x = e.target.closest('[data-wu]'); if (x) { e.preventDefault(); e.stopPropagation(); wuClick(x.dataset.wu).catch(fail); } }, true);
  const v = winVer(), b = winBridge();
  try { const was = localStorage.getItem('va_winver'); if (was && verNew(v, was)) setTimeout(() => toast('Veyra Academy is updated. You have the newest version.'), 1200); localStorage.setItem('va_winver', v); } catch (_) {}
  if (b) { b.onUpdate(x => { WU.st = x; wuDraw(); }); b.onOpen(() => openModal({ t: 'winapp' })); b.state().then(x => { WU.st = x; wuDraw(); }).catch(() => {}); wuZoom().catch(() => {}); }
  else if (verNew(CFG.winapp, v)) setTimeout(() => { WU.old = true; wuDraw(); }, 5 * 60e3);
}
