/* Veyra Academy — academy apps (admin, manager, coach, parent). Built from src/p*.js */
(function(){
'use strict';
const { ic, logo } = IC, C = VFC, T = C.T;
const CFG = Object.assign({ mode: 'demo', plans: { monthly: 1450, yearly: 8500, trial: 10 }, googleClientId: '', razorpayKeyId: '', mail: false, demoBase: '' }, window.VF_CFG || {});
const LIVE = CFG.mode === 'live';
const WINAPP = /VeyraAcademyWindows\//.test(navigator.userAgent); // opened in the Windows app (desktop/)
const WINLINK = WINAPP && !/VeyraAcademyWindows\/1\.0\./.test(navigator.userAgent); // 1.1 and newer can log in through the browser
const ONWIN = /Windows NT/.test(navigator.userAgent) && !WINAPP; // a browser on a Windows computer: offer the .exe
if (!LIVE) { try { const d = JSON.parse(localStorage.getItem('vf-demo-v3')); if (d && d.hq && d.hq.plans) CFG.plans = d.hq.plans; } catch (_) {} }
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = n => { const v = Math.round(n || 0); return (v < 0 ? '−' : '') + '₹' + Math.abs(v).toLocaleString('en-IN'); };
const initials = n => String(n || '?').replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
const TINT = { blue: 'var(--blue)', green: 'var(--green)', red: 'var(--red)', lime: 'var(--brand)', slate: 'var(--slate)' };
const tintBg = t => ({ blue: '#3B57A8', green: '#1F7A55', red: '#A8493A', lime: '#B07A16', slate: '#5A6070' }[t] || '#5A6070');
const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
/* discount code from a share link (?code=DECASPORT20): kept so it is filled in at sign-up */
const linkCode = () => { let c = ''; try { c = (new URLSearchParams(location.search).get('code') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24); localStorage.removeItem('vf_code'); if (c) sessionStorage.setItem('vf_code', c); else c = sessionStorage.getItem('vf_code') || ''; } catch (_) {} return c; }; // share-link code is kept for this tab only, so it never sticks to a browser
linkCode(); // remember ?code= from the first page opened, even if signup comes later
const chk = id => { const el = document.getElementById(id); return !!(el && el.checked); };

let B = null;           // what the server (or demo) says this person can see
const U = {             // screen state only
  menu: false, modal: null, draft: {}, attBatch: '', attDay: 'today', attMode: 'players', feeFilter: 'all', feeMonth: '', pq: '', pb: 'all', aq: '',
  child: '', progP: '', prog: {}, planB: '', planEdit: null, tourn: '', ground: '', planSel: 'yearly', calM: '', busy: false, stale: false, sq: null, outbox: 0
};

/* ---------- lookups ---------- */
const batch = id => (B && B.batches.find(b => b.id === id)) || { id, name: 'No batch', days: [], time: '', fee: 0, tint: 'slate', coach: '' };
const staff = id => (B && B.staff.find(s => s.id === id)) || { id, name: 'No coach yet', role: 'coach', title: '' };
const player = id => (B && B.players.find(p => p.id === id)) || null;
const ground = id => (B && B.grounds.find(g => g.id === id)) || { name: '' };
const coachName = b => (n => n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || 'No coach yet')(C.coachIds(b).map(id => staff(id).name));
/* 1.28.0: on a computer, WhatsApp opens in ONE reused tab (WhatsApp Web, straight to the chat) instead of a new tab with the wa.me page every time */
const WA_DESK = !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') && !/VeyraAcademy|Electron/i.test(navigator.userAgent || '');
const WA_T = WA_DESK ? 'target="veyra-wa"' : 'target="_blank" rel="noopener"';
const waHref = (phone, text) => { const n = !LIVE ? '' : String(phone || '').replace(/\D/g, '').replace(/^(\d{10})$/, '91$1'); return WA_DESK && n ? `https://web.whatsapp.com/send?phone=${n}&text=${encodeURIComponent(text)}` : `https://wa.me/${n}?text=${encodeURIComponent(text)}`; };
const waOpen = url => window.open(url, WA_DESK ? 'veyra-wa' : '_blank', WA_DESK ? '' : 'noopener');
const waBtn = (phone, text, label) => phone ? `<a class="btn ${label ? 'btn-ghost' : 'btn-quiet'} btn-sm wa-btn" ${WA_T} href="${waHref(phone, text)}" aria-label="Send on WhatsApp">${ic('chat')}<span${label ? '' : ' class="hide-sm"'}>${label || 'WhatsApp'}</span></a>` : '';
/* missing details (1.18.0): the signed link comes from the server; the demo opens a sample form */
const dLink = p => p.dlink || (LIVE ? '' : location.origin + '/d/demo');
const missOf = p => (p && p.miss) || [];
const missPill = p => missOf(p).length ? '<span class="pill p-warn plain miss-pill">Details missing</span>' : '';
const askBtn = (p, label, cls) => dLink(p) ? `<a class="btn ${cls || 'btn-quiet'} btn-sm wa-btn" ${WA_T} href="${waHref(p.parentPhone, C.missMsg(B.academy.name, p, dLink(p)))}" data-act="dAsked" data-p="${p.id}" aria-label="Ask ${esc(p.name)}'s family on WhatsApp">${ic('chat')}<span>${label || 'Ask'}</span></a>` : '';
const askList = () => B.players.filter(p => missOf(p).length && (U.pb === 'all' || p.batch === U.pb));
const askQueue = () => askList().filter(p => !p.dreq || T.date(p.dreq) !== B.today);
const dAll = () => B.dall || (LIVE ? '' : location.origin + '/d/demo');
const askState = p => p.dfill && (!p.dreq || p.dfill > p.dreq) ? `Family added details ${when(p.dfill).toLowerCase()}` : p.dreq ? `Asked ${when(p.dreq).toLowerCase()}` : 'Not asked yet';
/* academy logo (1.19.0): falls back to initials */
const acLogo = cls => B && B.academy.logo ? `<img class="av ac-logo ${cls || ''}" src="${esc(B.academy.logo)}" alt="${esc(B.academy.name)} logo">` : av(B ? B.academy.name : '', cls);
/* brand colour (1.20.0): the strongest colour in the logo, for receipts and emails */
function canvasColor(c) { try { const t = document.createElement('canvas'); t.width = t.height = 48; const x = t.getContext('2d'); x.drawImage(c, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; const box = {};
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (d[i + 3] < 200) continue; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 40 || mx < 50) continue;
    const k = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5); const o = box[k] || (box[k] = { w: 0, c: 0, r: 0, g: 0, b: 0 }); o.w += 1 + (mx - mn) / 128; o.c++; o.r += r; o.g += g; o.b += b; }
  const top = Object.values(box).sort((p, q) => q.w - p.w)[0]; if (!top || top.c < 20) return '';
  return '#' + [top.r, top.g, top.b].map(v => Math.round(v / top.c).toString(16).padStart(2, '0')).join(''); } catch (_) { return ''; } }
const imgColor = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(canvasColor(im)); im.onerror = () => ok(''); im.src = src; });
const brandMark = () => B && B.academy.logo ? `<img class="ac-mark" src="${esc(B.academy.logo)}" alt="${esc(B.academy.name)} logo">` : logo();
const mapUrl = g => !g || !g.map ? '' : /^https?:\/\//i.test(g.map) ? g.map : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(g.map);
const ACX = () => ({ sport: B && B.academy.sport, otherName: (B && B.academy.otherName) || '', batches: (B && B.batches) || [] });
const SPK = bid => C.batchSport(ACX(), bid); // sport key of a batch (its own, or the academy's main sport)
const SPB = bid => C.sp(ACX(), SPK(bid));
const SPT = t => C.sp(ACX(), C.tournSport(ACX(), t));
const MULTI = () => !!B && C.sportsUsed(ACX()).length > 1;
const SP = () => B ? C.venueSport(ACX()) : C.sportOf(null); // venue words: neutral when the academy runs more than one sport
// batch form: what picking this sport does to the plan price
const sportNote = (k, b) => { const others = C.sportsUsed({ sport: B.academy.sport, batches: B.batches.filter(x => !b || x.id !== b.id) }); const pr = CFG.plans;
  if (others.includes(k)) return 'Each batch can have its own sport. Skills, drills and match words follow it.';
  return `${esc(k === 'other' ? 'This sport' : C.spName(ACX(), k))} is a new sport for your academy: +${inr(C.extraFee(pr, 'monthly'))}/month or +${inr(C.extraFee(pr, 'yearly'))}/year, added to your ${B.plan.type === 'trial' ? 'plan when you buy it' : 'next payment'}. Your first sport is included.`; };
const ASSISTS = k => /^(football|basketball|hockey)$/.test(k);
// 'Other' sport: a text box for its name, shown only while Other is picked
const otherBox = (id, sel, val) => `<label class="field" for="${id}" data-other-for="${sel}" ${sel === 'other' ? '' : 'hidden'}><span>Name of your sport</span><input class="input" id="${id}" maxlength="30" placeholder="e.g. Yoga, Dance, Cycling" value="${esc(val || '')}"></label>`;
const VN = (pl, low) => { const w = SP().vn + (pl ? 's' : ''); return low ? w.toLowerCase() : w; };
const navL = l => l === 'Grounds' ? VN(1) : l;
const jersey = (p, cls) => `<span class="jersey ${cls || ''}" style="background:${tintBg(batch(p.batch).tint)}">${p.no || initials(p.name)}</span>`;
const av = (name, cls) => { let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 360; return `<span class="av ${cls || ''}" style="background:hsl(${h} 30% 30%)">${initials(name)}</span>`; };
const feePill = s => ({ paid: '<span class="pill p-ok">Paid</span>', verify: '<span class="pill p-info">Check UPI</span>', due: '<span class="pill p-warn">Due</span>', overdue: '<span class="pill p-bad">Overdue</span>', waived: '<span class="pill p-mute">Waived</span>', break: '<span class="pill p-info plain">On break</span>', none: '<span class="pill p-mute plain">No bill</span>' }[s] || '');
const attPill = v => v == null ? '<span class="pill p-mute plain">New</span>' : v >= 85 ? `<span class="pill p-ok plain tnum">${v}%</span>` : v >= 70 ? `<span class="pill p-warn plain tnum">${v}%</span>` : `<span class="pill p-bad plain tnum">${v}%</span>`;
const chev = (n, of = 4) => `<span class="chev" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const empty = (icon, text, btn) => `<div class="empty-cta">${ic(icon)}<p>${text}</p>${btn || ''}</div>`;
const when = t => T.ago(t, Date.now());
const myStaff = () => B.staff.find(s => s.id === B.me.sid);
const hello = () => { const h = new Date(Date.now() + 19800000).getUTCHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const ord = n => n + ((n % 100 > 10 && n % 100 < 14) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
const first = n => String(n || '').split(' ')[0];
const tStatus = t => t.end < B.today ? 'done' : t.start <= B.today ? 'ongoing' : 'upcoming';

function toast(msg, link) {
  if (typeof i18nOn === 'function' && i18nOn()) msg = trS(String(msg));
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = ic('ok') + '<span>' + esc(msg) + '</span>' + (link ? ` <a href="${link.href}" style="color:inherit;font-weight:700;margin-left:6px">${esc(link.label)}</a>` : '');
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), link ? 5200 : 3000);
}
function fail(e) { toast(e && e.message ? e.message : String(e)); }
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
const csv = rows => rows.map(r => r.map(c => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n');

/* ---------- data: in-browser demo, or the live server ---------- */
const DemoAPI = (() => {
  const KEY = 'vf-demo-v7'; let db = null; let mem = null;
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} } };
  const env = () => ({
    url: location.href.split('#')[0],
    ensureUser({ email, name, pw }) { const ex = Object.values(db.users).find(u => u.email === email); if (ex) return { uid: ex.id }; const temp = pw || ('vf' + Math.random().toString(36).slice(2, 8)); const id = C.id('u'); db.users[id] = { id, email, name, pw: temp }; return { uid: id, temp: pw ? undefined : temp, created: true }; },
    link(uid, aid, role, sid) { if (!db.mem.some(m => m.uid === uid && m.aid === aid && m.role === role)) db.mem.push({ uid, aid, role, sid: sid || '' }); },
    unlink(uid, aid, role) { db.mem = db.mem.filter(m => !(m.uid === uid && m.aid === aid && m.role === role)); },
    resetPw(uid, pw) { const t = pw || ('vf' + Math.random().toString(36).slice(2, 8)); db.users[uid].pw = t; return t; },
    mail() { return false; }
  });
  function reset() {
    try { localStorage.removeItem('vf-demo-promo'); } catch (_) {}
    db = { users: {}, mem: [], ac: {}, ses: null, hq: { plans: { monthly: 1450, yearly: 8500, trial: 10 }, sales: [], keys: [], activity: [], seq: 41 } };
    const ac = C.demo(env(), Date.now()); db.ac[ac.id] = ac; db.demoAid = ac.id;
    const now = Date.now(), D = 864e5;
    db.hq.sales = [['Thane Tigers Cricket Nets', 'yearly', 8500, 'Razorpay', 2], ['Vashi United Juniors', 'monthly', 1450, 'Razorpay', 6], ['Belapur Ballers', 'yearly', 8500, 'Licence key', 12], ['Panvel Swim School', 'monthly', 1450, 'Razorpay', 27]].map(([academy, plan, amt, via, d], i) => ({ id: 'VFR-' + new Date().getFullYear() + '-00' + (38 + i), at: now - d * D, academy, plan, amt, via }));
    db.hq.others = [['Thane Tigers Cricket Nets', 'Ghodbunder Rd, Thane', 'yearly', 142, 300], ['Vashi United Juniors', 'Vashi, Navi Mumbai', 'monthly', 68, 24], ['Belapur Ballers', 'CBD Belapur', 'yearly', 91, 200], ['Panvel Swim School', 'New Panvel', 'monthly', 37, 3], ['Airoli Strikers Academy', 'Airoli', 'monthly', 44, -9]].map(([name, place, type, players, days]) => ({ name, place, type, players, until: now + days * D }));
    db.hq.activity = [['Thane Tigers Cricket Nets paid ₹8,500 for yearly (Razorpay)', 2], ['Vashi United Juniors paid ₹1,450 for monthly (Razorpay)', 6], ['Licence key made for Belapur Ballers (yearly)', 12], ['Airoli Strikers Academy plan ended', 16], ['Kickstart FC Academy started a trial', 1]].map(([text, d]) => ({ at: now - d * D, text })).sort((a, b) => b.at - a.at);
    save();
  }
  function save() { store.set(db); }
  function load() { db = store.get(); if (!db || !db.ac || !db.ac[db.demoAid]) reset(); }
  const ac = () => db.ac[db.ses.aid];
  function meOf(ses) { const u = db.users[ses.uid]; return { uid: u.id, role: ses.role, sid: ses.sid, name: u.name, email: u.email }; }
  function boot() {
    load(); if (!db.ses || !db.ac[db.ses.aid] || !db.mem.some(m => m.uid === db.ses.uid && m.aid === db.ses.aid && m.role === db.ses.role)) { db.ses = null; save(); return Promise.resolve(null); }
    const a = ac(); const m = db.mem.filter(x => x.uid === db.ses.uid).map(x => ({ aid: x.aid, role: x.role, name: (db.ac[x.aid] || {}).name }));
    const bt = C.boot(a, meOf(db.ses), Date.now(), { memberships: m, demo: a.id === db.demoAid }); if (bt.plan && meOf(db.ses).role === 'admin') bt.plan.autopay = C.apView(a, db.hq.plans); const pr = demoPromo(db.ses.role); if (pr) bt.promo = pr; return Promise.resolve(bt);
  }
  const ok = v => Promise.resolve(v);
  const no = m => Promise.reject(new Error(m));
  return {
    boot,
    receiptData(id) { load(); return ok(C.receiptData(ac(), id)); },
    act(type, p) { load(); if (!db.ses) return no('Please log in again'); try { const me = meOf(db.ses); const r = C.act(ac(), { ...me, now: Date.now() }, type, p, env()); save(); return ok(r); } catch (e) { return Promise.reject(e); } },
    login(email, pw) { load(); const u = Object.values(db.users).find(x => x.email === String(email).toLowerCase().trim()); if (!u || u.pw !== pw) return no('That email and password do not match'); const m = db.mem.find(x => x.uid === u.id); if (!m) return no('Your academy has not added you yet'); db.ses = { uid: u.id, aid: m.aid, role: m.role, sid: m.sid }; save(); return ok(); },
    loginAs(role) { load(); const want = { admin: 'owner@kickstart.demo', manager: 'priya@kickstart.demo', coach: 'arjun@kickstart.demo', parent: 'sneha.patil@parent.demo' }[role]; const u = Object.values(db.users).find(x => x.email === want); const m = u && db.mem.find(x => x.uid === u.id && x.aid === db.demoAid); if (!m) { reset(); return this.loginAs(role); } db.ses = { uid: u.id, aid: m.aid, role: m.role, sid: m.sid }; save(); return ok(); },
    switchTo(aid, role) { load(); const m = db.mem.find(x => x.uid === db.ses.uid && x.aid === aid && x.role === role); if (!m) return no('Not allowed'); db.ses = { uid: m.uid, aid, role, sid: m.sid }; save(); return ok(); },
    signup(f) { load(); if (Object.values(db.users).some(u => u.email === f.email)) return no('This email already has an account. Log in instead.'); const e = env(); const u = e.ensureUser({ email: f.email, name: f.name, pw: f.pw }); const a = C.newAcademy({ name: f.academy, place: f.city, sport: f.sport, otherName: f.otherName, now: Date.now(), trialDays: db.hq.plans.trial }); a.payee = f.academy; a.admins.push(u.uid); db.ac[a.id] = a; e.link(u.uid, a.id, 'admin'); db.ses = { uid: u.uid, aid: a.id, role: 'admin', sid: '' }; db.hq.activity.unshift({ at: Date.now(), text: `${f.academy} started a trial` }); save(); return ok(); },
    logout() { load(); db.ses = null; save(); return ok(); },
    google() { return no('Google sign-in works on the live site. In this preview, use the demo logins below.'); },
    forgot() { return ok({ msg: 'On the live site we email a reset link. In this preview, use the demo logins.' }); },
    resetPw() { return no('Reset links work on the live site'); },
    planCode() { return no('Discount codes work on the live site. In this preview, the price stays as shown.'); },
    changePw(oldPw, newPw) { load(); const u = db.users[db.ses.uid]; if (u.pw !== oldPw) return no('Your current password is wrong'); if (String(newPw).length < 8) return no('Use at least 8 characters'); u.pw = newPw; save(); return ok({ msg: 'Password changed' }); },
    activateKey(code) { load(); code = String(code).toUpperCase().trim(); const k = db.hq.keys.find(x => x.code === code); if (!k) return no('This key is not valid. Keys look like VFB-XXXX-XXXX-XXXX'); if (k.used) return no('This key was already used'); if (k.stopped) return no('This key was stopped by Veyra'); const a = ac(); C.applyPlan(a, k.plan, Date.now()); k.used = { aid: a.id, name: a.name, at: Date.now() }; db.hq.activity.unshift({ at: Date.now(), text: `${a.name} activated key ${code}` }); save(); return ok({ msg: 'Key activated. Your plan is on.' }); },
    buyPlan(type) { load(); const a = ac(); const amt = C.planPrice(a, type, db.hq.plans).total; C.applyPlan(a, type, Date.now()); db.hq.seq++; db.hq.sales.unshift({ id: `VFR-${new Date().getFullYear()}-${String(db.hq.seq).padStart(4, '0')}`, at: Date.now(), academy: a.name, aid: a.id, plan: type, amt, via: 'Razorpay (test)' }); db.hq.activity.unshift({ at: Date.now(), text: `${a.name} paid ${inr(amt)} for ${type}` }); save(); return ok({ msg: `Payment received. ${type === 'yearly' ? 'Yearly' : 'Monthly'} plan is on.` }); },
    autopayStart() { load(); const a = ac(); const amt = C.planPrice(a, 'monthly', db.hq.plans).total, first = C.planActive(a, Date.now()) ? a.plan.until : Date.now(); a.autopay = Object.assign(a.autopay && C.apOn(a) ? a.autopay : {}, { subId: 'sub_demo', status: 'authenticated', amount: amt, needAmount: null, chargeAt: first, activatedAt: Date.now(), offAt: null, offBy: null }); db.hq.activity.unshift({ at: Date.now(), text: `${a.name} turned on monthly auto-debit (${inr(amt)})` }); save(); return ok({ msg: `Preview: auto-debit is on (${inr(amt)} a month). On the live site this opens Razorpay to approve it.` }); },
    autopayOff() { load(); const a = ac(); if (!a.autopay) return no('Auto-debit is not on'); Object.assign(a.autopay, { status: 'cancelled', offAt: Date.now(), offBy: 'owner', chargeAt: null }); save(); return ok({ msg: 'Auto-debit is off. No more money will be taken.' }); },
    promo(path, b) { load(); if (!db.ses || !['admin', 'manager'].includes(db.ses.role)) return no('Only the academy owner or manager can do this'); let st = {}; try { st = JSON.parse(localStorage.getItem('vf-demo-promo') || '{}'); } catch (_) {}
      if (path === '/api/promo/pref') st.pushOff = !b.push; else { const n = Math.round(+b.players) || 0; if (n < 1 || n > 200) return no('How many players want to play?'); st[b.id] = { at: Date.now(), players: n }; }
      localStorage.setItem('vf-demo-promo', JSON.stringify(st)); return boot().then(bt => ({ boot: bt, msg: path === '/api/promo/pref' ? (b.push ? 'Tournament and offer notifications on' : 'Tournament and offer notifications off') : 'Sent to the organiser. On the live site they get it by email and reply to you.' })); },
    upload() { return ok({ id: '' }); },
    reset() { reset(); return ok(); },
    subscribe(cb) { window.addEventListener('storage', e => { if (e.key === KEY) cb(); }); }
  };
})();

const LiveAPI = (() => {
  async function req(path, body, method) {
    const r = await fetch(path, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
    let j = {}; try { j = await r.json(); } catch (_) {}
    if (!r.ok) { const e = new Error(j.error || 'Something went wrong. Try again.'); e.code = r.status; throw e; }
    return j;
  }
  return {
    req,
    boot: () => req('/api/boot').then(j => j.boot).catch(e => { if (e.code === 401) return null; throw e; }),
    act: (type, p) => req('/api/act', { type, p }),
    login: (email, pw) => req('/api/login', { email, pw, vid: (window.VA && VA.vid ? VA.vid() : '') }),
    switchTo: (aid, role) => req('/api/switch', { aid, role }),
    signup: f => req('/api/signup', Object.assign({ vid: (window.VA && VA.vid ? VA.vid() : '') }, f)),
    logout: () => req('/api/logout', {}),
    google: credential => req('/api/google', { credential, vid: (window.VA && VA.vid ? VA.vid() : ''), intent: location.hash.includes('signup') ? 'signup' : 'login' }),
    forgot: email => req('/api/forgot', { email }),
    resetPw: (token, pw) => req('/api/reset', { token, pw }),
    changePw: (oldPw, newPw) => req('/api/password', { oldPw, newPw }),
    activateKey: code => req('/api/plan/key', { code }),
    buyPlan: (type, code) => buyWithRazorpay(type, code),
    planCode: code => req('/api/plan/code', { code }),
    autopayStart: () => autopayWithRazorpay(),
    autopayOff: () => req('/api/plan/autopay/off', {}),
    promo: (path, b) => req(path, b),
    logo: b => req('/api/logo', b),
    upload: (file, pid, key) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => req('/api/upload', { pid, key, name: file.name, type: file.type, data: String(fr.result).split(',')[1] }).then(res, rej); fr.onerror = () => rej(new Error('Could not read the file')); fr.readAsDataURL(file); }),
    subscribe(cb) {
      let es, wait = 1000;
      const open = () => { if (!B) { setTimeout(open, 3000); return; } /* 1.20.2: live updates start once someone is logged in (no 401 loop on the website) */ try { es = new EventSource('/api/events'); es.onmessage = () => { wait = 1000; cb(); }; es.onerror = () => { es.close(); setTimeout(open, wait = Math.min(wait * 2, 30000)); }; } catch (_) {} };
      open();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) cb(); });
    }
  };
  function loadScript(src) { return new Promise((res, rej) => { if ([...document.scripts].some(s => s.src === src)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load Razorpay. Check your internet.')); document.head.appendChild(s); }); }
  async function autopayWithRazorpay() { // monthly auto-debit: Razorpay checkout for a subscription (UPI AutoPay or card)
    const o = await req('/api/plan/autopay/start', {});
    await loadScript('https://checkout.razorpay.com/v1/checkout.js');
    return new Promise((res, rej) => {
      const rz = new window.Razorpay({ key: o.keyId, subscription_id: o.subscriptionId, name: 'Veyra Academy', description: o.description, prefill: { name: o.name, email: o.email }, theme: { color: '#0B5EAA' },
        handler: r => req('/api/plan/autopay/verify', r).then(res, rej), modal: { ondismiss: () => rej(new Error('Auto-debit was not set up')) } });
      rz.on('payment.failed', r => rej(new Error((r.error && r.error.description) || 'Auto-debit was not set up. No money was taken.')));
      rz.open();
    });
  }
  async function buyWithRazorpay(type, code) {
    const o = await req('/api/plan/order', { plan: type, code: code || '' });
    await loadScript('https://checkout.razorpay.com/v1/checkout.js');
    return new Promise((res, rej) => {
      const rz = new window.Razorpay({ key: o.keyId, order_id: o.orderId, amount: o.amount, currency: 'INR', name: 'Veyra Academy', description: o.description, prefill: { name: o.name, email: o.email }, theme: { color: '#0B5EAA' },
        handler: r => req('/api/plan/verify', r).then(res, rej), modal: { ondismiss: () => rej(new Error('Payment cancelled')) } });
      rz.on('payment.failed', r => rej(new Error((r.error && r.error.description) || 'Payment failed')));
      rz.open();
    });
  }
})();
const API = LIVE ? LiveAPI : DemoAPI;

/* weak signal: attendance waits on the phone and goes when the network is back */
const OUTBOX = 'vf-outbox';
const outbox = { get() { try { return JSON.parse(localStorage.getItem(OUTBOX)) || []; } catch (_) { return []; } }, set(v) { try { localStorage.setItem(OUTBOX, JSON.stringify(v)); } catch (_) {} U.outbox = v.length; } };
async function flush() {
  if (!LIVE) return; const q = outbox.get(); if (!q.length || !navigator.onLine) return;
  const left = [];
  for (const x of q) { try { await API.act(x.type, x.p); } catch (e) { if (!e.code) left.push(x); } }
  outbox.set(left); if (left.length < q.length) { toast(`${q.length - left.length} saved mark${q.length - left.length === 1 ? '' : 's'} sent`); refresh(); }
}
window.addEventListener('online', flush); setInterval(flush, 30000);

async function act(type, p, opts) {
  opts = opts || {};
  try {
    const r = await API.act(type, p);
    if (r && r.boot) B = r.boot; else await refresh(true);
    if (opts.close !== false && U.modal && !opts.keep) U.modal = null;
    rerender();
    if (r && r.msg && !opts.quiet) toast(r.msg, opts.link);
    return r || {};
  } catch (e) {
    if (LIVE && !e.code && opts.offline) { const q = outbox.get(); q.push({ type, p, at: Date.now() }); outbox.set(q); if (U.modal) U.modal = null; rerender(); toast('No signal. Saved on this phone, it sends when you are back online.'); return { offline: true }; }
    fail(e); return null;
  }
}
async function refresh(silent) {
  try { const nb = await API.boot(); B = nb; } catch (e) { if (!silent) fail(e); }
}
async function liveUpdate() {
  const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (U.modal || typing || drag) { U.stale = true; return; }
  const key = () => B && [B.academy.id, B.v].concat((B.memberships || []).map(m => m.unread || 0)).join(); /* 1.29.0: new alerts in another academy redraw too */
  const v = key(); await refresh(true);
  if (!B || key() !== v) rerender();
}

/* ---------- routes ---------- */
const ROLES = {
  admin: { label: 'Admin', tabs: [
    ['home', 'Dashboard', 'home', 'Academy'], ['admissions', 'Admissions', 'board', 'Academy'], ['players', 'Players', 'players', 'Academy'], ['batches', 'Batches', 'batch', 'Academy'],
    ['attendance', 'Attendance', 'check', 'Daily'], ['fees', 'Fees & billing', 'rupee', 'Daily'], ['reminders', 'Fee reminders', 'bell', 'Daily'],
    ['tournaments', 'Tournaments', 'trophy', 'Coaching'], ['training', 'Training plan', 'whistle', 'Coaching'], ['sport', 'Sport records', 'star', 'Coaching'], ['health', 'Health & documents', 'shield', 'Coaching'], ['kit', 'Kit & equipment', 'gift', 'Coaching'],
    ['staff', 'Coaches & staff', 'players', 'People'], ['parents', 'Parents', 'parent', 'People'], ['notices', 'Notices', 'megaphone', 'People'], ['offers', 'Offers', 'gift', 'People'],
    ['money', 'Expenses & salaries', 'receipt', 'Money & setup'], ['grounds', 'Grounds', 'pin', 'Money & setup'], ['reports', 'Reports', 'chart', 'Money & setup'], ['setup', 'Settings & plan', 'gear', 'Money & setup']],
    bar: ['home', 'attendance', 'fees', 'players'] },
  manager: { label: 'Manager', tabs: [
    ['home', 'Today', 'home', 'Manage'], ['staffatt', 'Coach attendance', 'whistle', 'Manage'], ['attendance', 'Player attendance', 'check', 'Manage'], ['admissions', 'Admissions', 'board', 'Manage'], ['players', 'Players', 'players', 'Manage'], ['batches', 'Batches', 'batch', 'Manage'], ['notices', 'Notices', 'megaphone', 'Manage'], ['offers', 'Offers', 'gift', 'Manage'],
    ['tournaments', 'Tournaments', 'trophy', 'Coaching'], ['training', 'Training plan', 'whistle', 'Coaching'], ['sport', 'Sport records', 'star', 'Coaching'], ['health', 'Health & documents', 'shield', 'Coaching'], ['grounds', 'Grounds', 'pin', 'Coaching'], ['kit', 'Kit & equipment', 'gift', 'Coaching']],
    bar: ['home', 'staffatt', 'attendance', 'admissions'] },
  coach: { label: 'Coach', tabs: [['home', 'Today', 'home', 'Coach'], ['mark', 'Take attendance', 'check', 'Coach'], ['fees', 'Fees', 'rupee', 'Coach'], ['training', 'Training plan', 'whistle', 'Coach'], ['matches', 'Matches', 'trophy', 'Coach'], ['progress', 'Player progress', 'star', 'Coach'], ['sport', 'Sport records', 'trophy', 'Coach'], ['myatt', 'My attendance', 'clock', 'Coach'], ['notices', 'Notices', 'megaphone', 'Coach']],
    bar: ['home', 'mark', 'training', 'matches'] },
  parent: { label: 'Parent', tabs: [['home', 'Home', 'home', 'Parent'], ['attendance', 'Attendance', 'check', 'Parent'], ['fees', 'Fees', 'rupee', 'Parent'], ['matches', 'Matches', 'trophy', 'Parent'], ['progress', 'Progress & health', 'star', 'Parent'], ['notices', 'Notices', 'megaphone', 'Parent'], ['offers', 'Offers', 'gift', 'Parent']],
    bar: ['home', 'attendance', 'fees', 'matches'] }
};
const SHORT = { sport: 'Records', mark: 'Mark', myatt: 'My days', progress: 'Progress', staffatt: 'Coaches', training: 'Training', admissions: 'Admissions', home: 'Home' };
/* 1.21.0: the coach Fees tab shows only when the owner switches it on */
const tabsOf = r => ROLES[r].tabs.filter(t => !(r === 'coach' && t[0] === 'fees' && !(B && B.academy && B.academy.coachFees))).map(t => r === 'manager' && t[0] === 'admissions' ? [t[0], 'Leads & admissions', t[2], t[3]] : t[0] === 'grounds' && B && B.academy ? [t[0], VN(1), t[2], t[3]] : t); /* 1.30.0: menu and page use the same word (Grounds, Courts, Venues...) */
/* branches and "send to" choices, shared by reminders, notices, players and attendance */
const ACB = () => ({ batches: B.batches });
const BRS = () => C.branches(ACB());
const inTo = (p, to) => C.inTarget(ACB(), p, to);
const toLabel = to => !to || to === 'all' ? 'Everyone' : String(to).startsWith('br:') ? String(to).slice(3) + ' branch' : batch(to).name;
function toOptions(cur, allLabel, sfx) { const brs = BRS(); return `<option value="all">${esc(allLabel)}</option>${brs.length ? `<optgroup label="Branches">${brs.map(x => `<option value="br:${esc(x)}" ${cur === 'br:' + x ? 'selected' : ''}>${esc(x)} branch${sfx || ''}</option>`).join('')}</optgroup><optgroup label="Batches">` : ''}${B.batches.map(b => `<option value="${b.id}" ${cur === b.id ? 'selected' : ''}>${esc(b.name)}${b.branch ? ' (' + esc(b.branch) + ')' : ''}${sfx || ''}</option>`).join('')}${brs.length ? '</optgroup>' : ''}`; }
function route() {
  const h = decodeURIComponent((location.hash || '').replace('#', ''));
  if (h.startsWith('reset-')) return { view: 'reset', token: h.slice(6) };
  if (/^applogin-[\w-]{43}$/.test(h) && LIVE && !WINAPP) return { view: 'applogin', c: h.slice(9) };
  if (/^appcode-[\w-]{43}$/.test(h) && LIVE && WINAPP) return { view: 'appcode', code: h.slice(8) };
  const [r, t, aid] = h.split('-');
  if (ROLES[r]) return { view: 'app', role: r, aid, tab: ROLES[r].tabs.some(x => x[0] === t) ? t : 'home' };
  if (r === 'app') return { view: 'home' };
  if (['login', 'signup', 'forgot'].includes(r)) return { view: r };
  return { view: 'landing' };
}
const go = h => { if (location.hash === '#' + h) render(); else location.hash = h; };

/* ---------- auth ---------- */
function pitchSVG() { return `<svg class="pitch-lines" viewBox="0 0 600 400" fill="none" style="stroke:var(--brand)" stroke-opacity=".3" stroke-width="2" aria-hidden="true">${[0, 1, 2, 3].map(k => `<rect x="${20 + k * 26}" y="${20 + k * 26}" width="${560 - k * 52}" height="${360 - k * 52}" rx="${150 - k * 26}"/>`).join('')}<path d="M300 20v104M300 276v104"/></svg>`; }
function auth(kind, token) {
  const up = kind === 'signup', fg = kind === 'forgot', rs = kind === 'reset'; const gs = up && U.gsign;
  const head = gs ? ['Finish setting up', `Signed in with Google as ${U.gsign.email}. Tell us about your academy to start your ${CFG.plans.trial}-day free trial.`] : up ? ['Start your academy', `Free for ${CFG.plans.trial} days. Then ${inr(CFG.plans.monthly)} a month or ${inr(CFG.plans.yearly)} a year.`] : fg ? ['Forgot password', 'We email you a link to make a new one.'] : rs ? ['Make a new password', 'Use at least 8 characters.'] : ['Log in', 'Use the email your academy added, or Google.'];
  const google = !gs && !fg && !rs && !WINAPP && (LIVE ? CFG.googleClientId : true);
  return `<div class="auth">
  <aside class="auth-art"><a class="brand" href="#">${logo()}<div><b>VEYRA ACADEMY</b><small>Academy app</small></div></a>
    <div style="display:grid;gap:18px;position:relative"><h2 class="disp">${up ? `${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen'][CFG.plans.trial] || CFG.plans.trial} days free.<br><em>No card.</em>` : 'Back to<br><em>training</em>'}</h2><p class="muted" style="max-width:420px">${up ? 'Set up your batches, invite coaches and send parents the app link today.' : 'Admins, managers, coaches and parents all log in here. You land in your own app.'}</p></div>
    ${pitchSVG()}<a class="faint" href="mailto:marketing@veyracreatives.com" style="position:relative;font-size:13px">marketing@veyracreatives.com</a></aside>
  <main class="auth-form"><form class="auth-box" id="authForm" data-track-form="${kind}" data-kind="${kind}" data-token="${esc(token || '')}" novalidate>
    <a href="#" class="faint" style="font-size:14px;font-weight:600;text-decoration:none">← Back to home</a>
    <a class="brand auth-brand" href="#" style="padding:0">${logo()}<div><b>VEYRA ACADEMY</b><small>Academy app</small></div></a>
    <div><h1>${head[0]}</h1><p class="muted" style="margin-top:6px">${head[1]}${gs ? ' <a href="#signup" data-act="gReset" style="color:var(--brand);font-weight:600">Use another account</a>' : ''}</p></div>
    ${B && !up && !rs ? `<div class="banner">${ic('ok')}<span class="grow">You are logged in as <b>${esc(B.me.name)}</b>.</span><a class="btn btn-primary btn-sm" href="#${B.me.role}">Open my app</a></div>` : ''}
    ${!WINAPP && appLinkC() && !fg && !rs ? `<div class="banner">${ic('laptop')}<span class="grow">Log in here. Then Veyra Academy opens on your computer, already logged in.</span></div>` : ''}
    ${google ? `<div id="gbtn" class="gwrap"><button class="btn btn-google btn-lg btn-block" type="button" data-act="google">${ic('google')}Continue with Google</button>${LIVE ? '<div class="glayer" aria-hidden="false"></div>' : ''}</div><div class="or">or with email</div>` : ''}
    ${WINAPP && LIVE && CFG.googleClientId && !gs && !fg && !rs ? (WINLINK ? (U.appWait ? `<div class="banner app-wait"><span class="grow"><b>Finish logging in in your browser.</b><br>Then this app opens by itself.</span><button class="btn btn-quiet btn-sm" type="button" data-act="winGoogle">Open it again</button></div><details class="code-box"><summary>The app did not open?</summary><label class="field" for="f-acode" style="margin-top:10px"><span>Code from the browser page</span><input class="input mono" id="f-acode" autocomplete="off" spellcheck="false" placeholder="Paste the code here"></label><button class="btn btn-ghost btn-block" type="button" data-act="winCode" style="margin-top:8px">Log in with the code</button></details>` : `<button class="btn btn-google btn-lg btn-block" type="button" data-act="winGoogle">${ic('google')}Continue with Google</button><p class="faint" style="font-size:12.5px;text-align:center;margin:-8px 0 0">Opens your browser. Log in there and come back here.</p>`) + '<div class="or">or with email</div>' : `<div class="banner">${ic('google')}<span class="grow">To use Google here, get the newest Windows app from the website. You can log in with your email below.</span></div>`) : ''}
    ${up ? `<label class="field" for="f-ac"><span>Academy name</span><input class="input" id="f-ac" placeholder="e.g. Kickstart Sports Academy" autocomplete="organization" required></label>
    <label class="field" for="f-sport"><span>Sport</span><select class="select" id="f-sport" required><option value="" disabled ${new URLSearchParams(location.search).get('sport') ? '' : 'selected'}>Pick your sport</option>${C.sportList(null).map(([k, n]) => `<option value="${k}" ${k === (new URLSearchParams(location.search).get('sport') || '') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${otherBox('f-other', new URLSearchParams(location.search).get('sport') || '', '')}
    <div class="grid g2"><label class="field" for="f-nm"><span>Your name</span><input class="input" id="f-nm" autocomplete="name" value="${gs ? esc(U.gsign.name || '') : ''}" required></label><label class="field" for="f-city"><span>Area or city</span><input class="input" id="f-city" placeholder="Kharghar, Navi Mumbai"></label></div>
    <label class="field" for="f-ph"><span>Phone or WhatsApp <span class="faint" style="font-weight:500">(optional)</span></span><input class="input" id="f-ph" type="tel" inputmode="tel" autocomplete="tel" placeholder="So we can help you set up"></label>
    <details class="code-box"${linkCode() ? ' open' : ''}><summary>Have a discount code?</summary><label class="field" for="f-code" style="margin-top:10px"><input class="input mono" id="f-code" value="${esc(linkCode())}" placeholder="e.g. DECASPORT20" maxlength="30" autocomplete="off" spellcheck="false" autocapitalize="characters" aria-label="Discount code" style="text-transform:uppercase"><span class="faint" style="font-size:12.5px;font-weight:500">It is saved on your academy and taken off when you buy a plan.</span></label></details>` : ''}
    ${rs ? '' : `<label class="field" for="f-em"><span>Email</span><input class="input" id="f-em" type="email" autocomplete="email" placeholder="you@academy.in" ${gs ? `value="${esc(U.gsign.email)}" readonly style="opacity:.75"` : ''} required></label>`}
    ${fg || gs ? '' : `<label class="field" for="f-pw"><span class="between" style="width:100%"><span>${rs ? 'New password' : 'Password'}</span>${up || rs ? '' : '<a href="#forgot" class="faint" style="font-weight:500">Forgot password?</a>'}</span><input class="input" id="f-pw" type="password" autocomplete="${up || rs ? 'new-password' : 'current-password'}" placeholder="${up || rs ? 'At least 8 characters' : ''}" required></label>`}
    <p class="faint" id="authErr" role="alert" style="font-size:13.5px;color:var(--bad);min-height:0"></p>
    ${up ? `<p class="faint consent" style="font-size:12.5px;line-height:1.5">By creating an academy you agree that the player, parent and coach details you add are used only to run your academy in this app. Ask parents before you add a child's details. Veyra may use totals with no names (for example, how many cricket players are under 12 in Thane) to improve the product and for reports. Questions: marketing@veyracreatives.com</p>` : ''}
    <button class="btn btn-primary btn-lg btn-block" type="submit">${up ? 'Create academy' : fg ? 'Email me a link' : rs ? 'Save password' : 'Log in'}</button>
    <p class="muted" style="text-align:center;font-size:14px">${up ? 'Already have an account? <a href="#login" style="color:var(--brand);font-weight:600">Log in</a>' : 'New academy? <a href="#signup" style="color:var(--brand);font-weight:600">Start free trial</a>'}</p>
    ${!up && !LIVE ? `<div class="divider"></div><span class="label">Try the apps (demo logins)</span><div class="demo-roles">${[['admin', 'Admin', 'shield'], ['manager', 'Manager', 'whistle'], ['coach', 'Coach', 'check'], ['parent', 'Parent', 'parent']].map(([h, n, i]) => `<a href="#${h}">${ic(i)}${n}</a>`).join('')}</div><span class="faint" style="font-size:12.5px">Or log in with owner@kickstart.demo and demo1234.</span>` : ''}
    ${!up && LIVE && CFG.demoBase ? `<div class="divider"></div><a class="btn btn-ghost btn-lg btn-block" href="${CFG.demoBase}#admin">See the demo academy</a>` : ''}
  </form></main></div>`;
}
function mountGoogle() {
  if (!LIVE || !CFG.googleClientId || !$('#gbtn')) return;
  const draw = () => { if (!window.google || !google.accounts) return; google.accounts.id.initialize({ client_id: CFG.googleClientId, callback: r => API.google(r.credential).then(x => x && x.needSignup ? gFinish(x) : afterLogin(x)).catch(e => showAuthErr(e.message)) }); const L = $('#gbtn .glayer'); if (!L) return; L.innerHTML = ''; google.accounts.id.renderButton(L, { theme: 'outline', size: 'large', text: 'continue_with', width: 400 }); fitG(); setTimeout(fitG, 600); };
  if (!mountGoogle.rs) { mountGoogle.rs = 1; addEventListener('resize', fitG); }
  if (window.google && google.accounts) draw(); else { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = draw; document.head.appendChild(s); }
}
/* Google's own button can't be wider than 400px, so our full-width button shows and Google's sits on top, invisible, stretched to the same size */
function fitG() { const w = $('#gbtn'), L = w && w.querySelector('.glayer'); if (!L || !L.firstElementChild) return; L.style.transform = ''; const r = L.firstElementChild.getBoundingClientRect(); if (!r.width || !r.height) return; L.style.transform = `scale(${w.clientWidth / r.width},${w.clientHeight / r.height})`; w.classList.add('g-ready'); }
const showAuthErr = m => { const e = $('#authErr'); if (e) e.textContent = m; else toast(m); };
function gFinish(x) { U.gsign = { gtoken: x.gtoken, email: x.email, name: x.name }; showAuthErr(''); if (location.hash === '#signup') render(); else go('signup'); }
/* 1.25.0: log in on the website, then the Windows app opens logged in. See APPLINK in server.js */
const b64u = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const appLinkC = () => { try { const x = JSON.parse(sessionStorage.getItem('vf_applogin') || 'null'); return x && Date.now() - x.at < 15 * 60e3 ? x.c : ''; } catch (_) { return ''; } };
async function winGoogle() {
  const v = b64u(crypto.getRandomValues(new Uint8Array(32))), c = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  localStorage.setItem('vf_applink', JSON.stringify({ v, at: Date.now() })); U.appWait = true; window.open(location.origin + '/#applogin-' + c, '_blank', 'noopener'); render();
}
async function winClaim(code) {
  let v = ''; try { v = (JSON.parse(localStorage.getItem('vf_applink') || 'null') || {}).v || ''; } catch (_) {}
  history.replaceState(null, '', '#login'); render();
  try { if (!v) throw new Error('Click Continue with Google first.'); await LiveAPI.req('/api/applink/claim', { code, v, vid: window.VA && VA.vid ? VA.vid() : '' }); localStorage.removeItem('vf_applink'); U.appWait = false; await afterLogin(); }
  catch (e) { showAuthErr(e.message); }
}
async function openWinApp() {
  const c = route().c || appLinkC(); if (!c) return;
  try { const r = await LiveAPI.req('/api/applink', { c }); sessionStorage.removeItem('vf_applogin'); U.appCode = r.code; render(); location.href = 'veyra-academy://login?code=' + r.code; } catch (e) { toast(e.message); }
}
function appLoginView() {
  const box = h => `<div class="auth auth-one"><main class="auth-form"><div class="auth-box"><a class="brand auth-brand" href="#" style="padding:0">${logo()}<div><b>VEYRA ACADEMY</b><small>Academy app</small></div></a>${h}</div></main></div>`;
  if (U.appCode) return box(`<div><h1>Opening the app</h1><p class="muted" style="margin-top:6px">Your browser may ask. Choose <b>Open Veyra Academy</b>. Then you can close this tab.</p></div><button class="btn btn-primary btn-lg btn-block" type="button" data-act="winOpen">${ic('laptop')}Open Veyra Academy</button><div class="code-box"><b style="font-size:14px">The app did not open?</b><p class="muted" style="font-size:14px;margin:6px 0 10px">Copy this code. In the app, click "The app did not open?" and paste it. It works for 3 minutes.</p><div class="hstack" style="flex-wrap:nowrap"><span class="utr" style="overflow:hidden;text-overflow:ellipsis">${esc(U.appCode)}</span><button class="btn btn-ghost btn-sm" type="button" data-act="winCopy">${ic('copy')}Copy</button></div></div>`);
  return box(`<div><h1>Log in to the app</h1><p class="muted" style="margin-top:6px">Open Veyra Academy on this computer as <b>${esc(B.me.name)}</b> (${esc(B.me.email)}).</p></div><button class="btn btn-primary btn-lg btn-block" type="button" data-act="winOpen">${ic('laptop')}Open Veyra Academy</button><button class="btn btn-ghost btn-lg btn-block" type="button" data-act="winOther">Use another account</button><p class="faint" style="font-size:12.5px">Only continue if you just clicked Continue with Google in the Windows app.</p>`);
}
async function afterLogin(r) { await refresh(); if (!B) return showAuthErr('Could not open your academy. Try again.'); if (!WINAPP && appLinkC()) { location.hash = '#applogin-' + appLinkC(); return openWinApp(); } toast(r && r.msg ? r.msg : `Welcome, ${first(B.me.name)}`); go(B.me.role + (r && r.created ? '-home' : '')); }

/* ---------- app frame ---------- */
// demo only: a way back to the website and to the free trial, on every screen of every role
const SITE = () => CFG.hosted ? '/' : location.pathname;
const demoStrip = role => `<div class="demo-nav" role="note"><a class="demo-back" href="${SITE()}">${ic('arrow')}<span>Back to website</span></a><span class="demo-txt">Demo academy · viewing the ${ROLES[role].label.toLowerCase()} app. Nothing here is real.</span><a class="btn btn-primary btn-sm" href="${SITE()}#signup">Start free trial</a></div>`;
function shell(role, tab, body) {
  const R = ROLES[role], cur = R.tabs.find(t => t[0] === tab);
  const groups = [...new Set(R.tabs.map(t => t[3]))];
  const count = id => role === 'admin' && id === 'fees' && B.queue && B.queue.length ? `<span class="count">${B.queue.length}</span>` : role === 'admin' && id === 'admissions' && B.adm.filter(a => a.s === 'enquiry').length ? `<span class="count">${B.adm.filter(a => a.s === 'enquiry').length}</span>` : '';
  const navHTML = groups.map(g => `${groups.length > 1 ? `<div class="nav-g">${g}</div>` : ''}${tabsOf(role).filter(t => t[3] === g).map(([id, l, i]) => `<a href="#${role}-${id}" ${id === tab ? 'aria-current="page"' : ''}>${ic(i)}<span>${navL(l)}</span>${count(id)}</a>`).join('')}`).join('');
  const bar = R.bar.map(id => R.tabs.find(t => t[0] === id));
  const P = B.plan;
  const planBox = role === 'admin' ? `<div class="plan-box"><div class="between"><b>${P.type === 'trial' ? 'Free trial' : P.type === 'yearly' ? 'Yearly plan' : 'Monthly plan'}</b><span class="mono faint" style="font-size:11px">${P.active ? P.daysLeft + ' DAYS LEFT' : 'ENDED'}</span></div><div class="meter"><i style="width:${Math.max(4, Math.min(100, P.daysLeft / (P.type === 'yearly' ? 365 : P.type === 'monthly' ? 30 : CFG.plans.trial) * 100))}%"></i></div><small>${P.type === 'trial' ? `Then ${inr(CFG.plans.monthly)}/month or ${inr(CFG.plans.yearly)}/year.` : 'Paid until ' + T.full(T.date(P.until))}</small>${P.type === 'trial' || P.daysLeft < 8 ? `<a class="btn btn-primary btn-sm" href="#admin-setup">${P.type === 'trial' ? 'Choose a plan' : 'Renew'}</a>` : ''}</div>` : '';
  const ms = (B.memberships || []);
  const menuItems = !LIVE ? `${Object.entries(ROLES).map(([k, v]) => `<a href="#${k}" role="menuitem" ${k === role ? 'aria-current="true"' : ''}>${v.label} app<small>${{ admin: 'Nikhil (owner)', manager: 'Priya', coach: 'Arjun', parent: 'Sneha (parent)' }[k]}</small></a>`).join('')}${CFG.hosted ? '' : '<a href="hq.html" role="menuitem">Veyra HQ<small>Veyra only</small></a>'}<a href="${SITE()}" role="menuitem">Back to website</a><a href="${SITE()}#signup" role="menuitem">Start free trial</a><a role="menuitem" data-act="guide">${ic('spark')}Quick guide</a><a href="/guide" role="menuitem" target="_blank" rel="noopener">${ic('board')}Help guide</a><a role="menuitem" data-act="account">${ic('key')}My account</a><a role="menuitem" data-act="resetDemo">${ic('swap')}Reset demo data</a><a role="menuitem" data-act="logout">${ic('logout')}Log out</a>`
    : `${ms.length > 1 ? ms.map(m => `<a role="menuitem" data-act="switchTo" data-aid="${m.aid}" data-role="${m.role}" ${m.aid === B.academy.id && m.role === role ? 'aria-current="true"' : ''}>${esc(m.name)}${m.unread ? ` <span class="pill p-bad plain">${m.unread} new</span>` : ''}<small>${ROLES[m.role].label} app</small></a>`).join('') : ''}<a role="menuitem" data-act="guide">${ic('spark')}Quick guide</a><a href="/guide" role="menuitem" target="_blank" rel="noopener">${ic('board')}Help guide</a><a role="menuitem" data-act="account">${ic('key')}My account</a>${WINAPP ? `<a role="menuitem" data-act="winapp">${ic('laptop')}App & updates</a>` : `<a role="menuitem" data-act="install">${ic('phone')}Install the app</a>`}<a href="#" role="menuitem">Website</a><a role="menuitem" data-act="logout">${ic('logout')}Log out</a>`;
  return `<div class="shell">
  <aside class="side"><a class="brand" href="#${role}">${logo()}<div><b>VEYRA ACADEMY</b><small>${R.label} app</small></div></a>
    ${role === 'parent' && !B.academy.logo ? '' : `<div class="academy">${acLogo('sm')}<div><b>${esc(B.academy.name)}</b><small>${esc(B.academy.place)}</small></div></div>`}
    <nav class="nav" aria-label="${R.label}">${navHTML}</nav>
    <div class="side-foot">${planBox}<button class="who" type="button" data-act="account" style="padding:8px;border:0;background:none;text-align:left;width:100%;cursor:pointer;color:inherit">${av(B.me.name)}<div><b>${esc(B.me.name)}</b><small>${role === 'parent' ? 'Parent' : role === 'admin' ? 'Academy owner' : esc((myStaff() || {}).title || R.label)}</small></div></button></div>
  </aside>
  <div class="main">
    <header class="top">${B.academy.logo ? `<img class="m-brand ac-logo-m" src="${esc(B.academy.logo)}" alt="${esc(B.academy.name)} logo">` : logo('m-brand')}<h1>${navL(cur[1])}</h1>
      <div class="top-actions">
        <div class="role-switch"><button class="btn btn-ghost btn-sm" type="button" data-act="menu" aria-expanded="${U.menu}">${ic(LIVE ? 'players' : 'swap')}<span class="hide-sm">${LIVE ? esc(first(B.me.name)) : 'Preview as ' + R.label}</span><span class="sr">Menu</span>${ms.some(m => m.unread && m.aid !== B.academy.id) ? '<span class="dot-n" aria-hidden="true"></span>' : ''}</button>
        ${U.menu ? `<div class="menu" role="menu">${menuItems}</div>` : ''}</div>
        ${langPicker()}<button class="icon-btn guide-btn" type="button" data-act="guide" aria-label="Quick guide" title="Quick guide">?</button><button class="icon-btn" type="button" data-act="bell" aria-label="Notifications${B.unread ? ', ' + B.unread + ' new' : ''}">${ic('bell')}${B.unread ? `<span class="dot-n">${B.unread > 9 ? '9+' : B.unread}</span>` : ''}</button>
      </div>
    </header>
    <main class="content ${role === 'parent' || role === 'coach' ? 'narrow' : ''}">${!LIVE ? demoStrip(role) : ''}${banners(role)}${body}</main>
  </div>
  <nav class="tabbar" aria-label="${R.label} tabs">${bar.map(([id, l, i]) => `<a href="#${role}-${id}" ${id === tab ? 'aria-current="page"' : ''}>${ic(i)}<span>${role === 'manager' && id === 'admissions' ? 'Leads' : SHORT[id] || (role === 'manager' && id === 'attendance' ? 'Players' : navL(l).split(' ')[0])}</span></a>`).join('')}<a data-act="more" href="javascript:void 0" ${R.bar.includes(tab) ? '' : 'aria-current="page"'}>${ic('menu')}<span>More</span></a></nav>
  ${U.outbox ? `<div class="offline-pill">${U.outbox} waiting to send</div>` : ''}
  </div>`;
}
function banners(role) {
  const P = B.plan; let h = '';
  if (P.suspended) h += `<div class="banner bad">${ic('shield')}<span class="grow">This academy is paused by Veyra. Email marketing@veyracreatives.com.</span></div>`;
  else if (!P.active) h += role === 'admin' ? `<div class="banner bad">${ic('rupee')}<span class="grow"><b>Your ${P.type === 'trial' ? 'free trial' : 'plan'} has ended.</b> Everything is saved. Pick a plan to keep using the apps.</span><a class="btn btn-primary btn-sm" href="#admin-setup">Choose a plan</a></div>` : `<div class="banner bad">${ic('rupee')}<span class="grow">The academy's plan has ended, so changes are paused. Ask the academy to renew.</span></div>`;
  else if (role === 'admin' && P.type === 'trial' && P.daysLeft <= 3) h += `<div class="banner warn">${ic('clock')}<span class="grow">Your free trial ends in ${P.daysLeft} day${P.daysLeft === 1 ? '' : 's'}.</span><a class="btn btn-primary btn-sm" href="#admin-setup">Choose a plan</a></div>`;
  return h;
}

/* ---------- shared cards ---------- */
const todayMarks = bid => (B.att[B.today] || {})[bid];
function tally(bid, marks) {
  const list = B.players.filter(p => p.batch === bid && !p.brk); const m = marks || {};
  const v = list.map(p => m[p.id]); return { P: v.filter(x => x === 'P').length, L: v.filter(x => x === 'L').length, A: v.filter(x => x === 'A').length, n: list.length };
}
function sessionsCard(role) {
  const ids = role === 'coach' ? B.sessionsToday.filter(id => B.myBatches.includes(id)) : B.sessionsToday;
  return `<div class="card glow"><div class="card-h"><div><h3>${role === 'coach' ? 'My sessions today' : "Today's sessions"}</h3><div class="sub">${T.long(B.today)}</div></div><span class="pill p-mute plain mono">${ids.length} SESSION${ids.length === 1 ? '' : 'S'}</span></div>
  <div class="list">${ids.length ? ids.map(bid => { const b = batch(bid), r = todayMarks(bid), t = tally(bid, r && r.marks); const n = B.players.filter(p => p.batch === bid).length;
    return `<div class="session"><time>${T.t12(b.time)}</time><div style="min-width:0"><b>${esc(b.name)}</b><small>${esc(ground(b.ground).name)} · ${role === 'coach' ? C.plural(n, 'player') : esc(coachName(b))}</small></div>${r ? `<span class="pill p-ok">${t.P + t.L}/${t.n} present</span>` : n ? `<button class="btn ${role === 'coach' ? 'btn-primary' : 'btn-ghost'} btn-sm" type="button" data-act="openMark" data-b="${bid}">${role === 'coach' ? 'Take attendance' : 'Mark now'}</button>` : '<span class="pill p-mute plain">No players</span>'}</div>`; }).join('') : `<div class="empty">No sessions today${(B.batches.length ? '' : '. Add a batch to get started')}.</div>`}</div></div>`;
}
function queueCard(compact) {
  const q = B.queue || [];
  return `<div class="card ${compact ? '' : 'glow'}"><div class="card-h"><div><h3>UPI payments to check</h3><div class="sub">Match each ID in your bank app, then approve</div></div><span class="pill ${q.length ? 'p-info' : 'p-ok'}">${q.length ? q.length + ' waiting' : 'All clear'}</span></div>
  <div class="list">${q.length ? q.map(x => { const p = player(x.pid) || { name: 'Past player', batch: '', no: '' }; return `<div class="row qrow"><div class="who grow" style="min-width:180px">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(p.parentName || x.by)} · ${x.old ? 'Previous dues' : T.monthOnly(x.m)} · ${when(x.at)}</small></div></div><div class="end"><span class="hstack" style="flex-wrap:nowrap">${x.utr ? `<span class="utr">${esc(x.utr)}</span>` : x.shot && x.shot !== 'demo' ? `<a class="btn btn-ghost btn-sm" href="/api/file/${x.shot}" target="_blank" rel="noopener">${ic('eye')}Screenshot</a>` : '<span class="pill plain">Screenshot</span>'}<b class="tnum" style="min-width:60px;text-align:right">${inr(x.amt)}</b></span><span class="hstack" style="flex-wrap:nowrap"><button class="btn btn-quiet btn-sm" type="button" data-act="reject" data-id="${x.id}">Reject</button><button class="btn btn-primary btn-sm" type="button" data-act="approve" data-id="${x.id}">${ic('ok')}Approve</button></span></div></div>`; }).join('') : `<div class="empty">No payments waiting. New ones show here the moment a parent sends one.</div>`}</div>${!compact && (B.rejected || []).length ? `<details class="rej-undo"><summary>Rejected by mistake? (${B.rejected.length} in the last 30 days)</summary><div class="list">${B.rejected.map(x => { const p = player(x.pid) || { name: 'Past player' }; return `<div class="row"><div class="grow"><b>${esc(p.name)}</b><small class="faint" style="display:block;font-size:12.5px">${x.old ? 'Previous dues' : T.monthOnly(x.m)} · ${inr(x.amt)}${x.utr ? ' · ' + esc(x.utr) : ''} · rejected ${when(x.rejAt)}</small></div><button class="btn btn-ghost btn-sm" type="button" data-act="unreject" data-id="${x.id}">Undo reject</button></div>`; }).join('')}</div></details>` : ''}</div>`;
}
function staffTodayCard(link) {
  const list = B.staff;
  return `<div class="card"><div class="card-h"><div><h3>Coaches today</h3><div class="sub">Check-in times</div></div>${link ? `<a class="btn btn-quiet btn-sm" href="${link}">Open</a>` : ''}</div>
  <div class="list">${list.length ? list.map(s => { const a = s.today; return `<div class="row"><div class="who grow">${av(s.name, 'sm')}<div><b>${esc(s.name)}</b><small>${esc(s.title)}</small></div></div>${!a ? '<span class="pill p-mute plain">Not in yet</span>' : a.s === 'H' ? '<span class="pill p-info plain">On leave</span>' : a.s === 'off' ? '<span class="pill p-mute plain">Day off</span>' : a.s === 'A' ? '<span class="pill p-bad">Absent</span>' : `<span class="pill ${a.s === 'L' ? 'p-warn' : 'p-ok'} tnum">${a.s === 'L' ? 'Late · ' : ''}${a.t}</span>`}</div>`; }).join('') : `<div class="empty">No coaches added yet.</div>`}</div></div>`;
}
function lowCard() {
  const low = B.players.filter(p => p.att != null && p.attN >= 3 && p.att < 65);
  return `<div class="card"><div class="card-h"><div><h3>Low attendance</h3><div class="sub">Below 65% this month</div></div><span class="pill ${low.length ? 'p-bad' : 'p-ok'} plain">${low.length}</span></div>
  <div class="list">${low.length ? low.map(p => `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)}</small></div></div>${attPill(p.att)}</div>`).join('') : '<div class="empty">Nobody below 65%.</div>'}</div></div>`;
}
function birthdaysCard() {
  const soon = B.players.filter(p => p.dob).map(p => { for (let i = 0; i < 8; i++) { const d = T.add(B.today, i); if (d.slice(5) === p.dob.slice(5)) return { p, d, age: +d.slice(0, 4) - +p.dob.slice(0, 4) }; } return null; }).filter(Boolean);
  if (!soon.length) return '';
  return `<div class="card"><div class="card-h"><h3>Birthdays this week</h3>${ic('gift')}</div><div class="list">${soon.map(({ p, d, age }) => `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>Turns ${age} · ${d === B.today ? 'Today' : T.dayShort(d)}</small></div></div><button class="btn btn-quiet btn-sm" type="button" data-act="wish" data-p="${p.id}">Send wishes</button></div>`).join('')}</div></div>`;
}
function trendCard() {
  const vals = B.trend.filter(x => x[1] != null).map(x => x[1]); const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  return `<div class="card"><div class="card-h"><div><h3>Attendance, last 14 days</h3><div class="sub">All batches</div></div><span class="mono faint" style="font-size:12px">${avg == null ? 'NO DATA YET' : 'AVG ' + avg + '%'}</span></div>
  <div class="card-b"><div class="bars">${B.trend.map(([d, v]) => `<div class="b"><i class="${v != null && v < 80 ? 'lo' : ''}" style="height:${v != null ? Math.max(8, (v - 50) * 2) : 4}%;${v != null ? '' : 'background:var(--line)'}" title="${T.dayShort(d)}: ${v != null ? v + '%' : 'no sessions'}"></i><small>${+d.slice(8)}</small></div>`).join('')}</div></div></div>`;
}
/* 1.21.0: any earlier day for owner / manager */
function attIso(day) { if (day === 'yesterday') return B.yesterday || T.add(B.today, -1); if (/^\d{4}-\d\d-\d\d$/.test(day || '') && day <= B.today && day >= T.add(B.today, -(B.attBack || 30))) return day; return B.today; }
function savedAtt(bid, iso) { if (iso === B.today) return todayMarks(bid); if (iso === B.yesterday && (B.attYesterday || {})[bid]) return B.attYesterday[bid]; return ((B.attHistory || {})[iso] || {})[bid] || null; }
function attLog(s) { const log = (s && s.log) || []; if (log.length < 2) return ''; const fst = log[0], lst = log[log.length - 1]; return `<div class="card-b faint" style="font-size:12.5px;padding-top:0">${ic('clock')} Marked by ${esc(fst.by)} · ${T.dayShort(T.date(fst.at))} ${T.clock(fst.at)}. Last changed by ${esc(lst.by)} · ${T.dayShort(T.date(lst.at))} ${T.clock(lst.at)}${lst.q ? ' (parents not messaged)' : ''}.</div>`; }
function markCard(bid, role, day) {
  const b = batch(bid), list = B.players.filter(p => p.batch === bid && !p.brk);
  const iso = attIso(day);
  const saved = savedAtt(bid, iso);
  const key = bid + '|' + iso;
  if (!U.draft[key]) U.draft[key] = Object.assign({}, saved ? saved.marks : {});
  const m = U.draft[key], t = tally(bid, m);
  const dirty = !saved || list.some(p => m[p.id] !== saved.marks[p.id]);
  const off = !C.isOn(b, iso);
  const staffRole = role === 'admin' || role === 'manager'; U.notify = U.notify || {};
  const tell = staffRole ? (U.notify[key] != null ? U.notify[key] : iso === B.today) : true;
  return `<div class="card"><div class="card-h"><div><h3>${esc(b.name)} · ${T.t12(b.time)}</h3><div class="sub">${T.dayShort(iso)} · ${esc(ground(b.ground).name)} · ${esc(coachName(b))}</div></div>${saved ? `<span class="pill ${dirty ? 'p-warn' : 'p-ok'}">${dirty ? 'Changed, not saved' : 'Saved ' + T.clock(saved.at) + ' · ' + esc(first(saved.by))}</span>` : '<span class="pill p-warn">Not saved</span>'}</div>
  ${off ? `<div class="note" style="margin:12px 20px 0">${ic('calendar')}<span>${esc(b.name)} has no session on ${T.dayShort(iso)}. You can still mark it if you trained.</span></div>` : ''}
  ${iso !== B.today ? `<div class="note" style="margin:12px 20px 0">${ic('calendar')}<span>You are marking <b>${T.long(iso)}</b>, not today.</span></div>` : ''}${attLog(saved)}
  ${list.length ? `<div class="mark-list">${list.map(p => { const v = m[p.id]; return `<div class="mark"><div class="who">${jersey(p)}<div><b>${esc(p.name)}</b><small>${p.no ? '#' + p.no + ' · ' : ''}${p.att == null ? 'new this month' : p.att + '% this month'}</small></div></div><div class="pal" role="group" aria-label="${esc(p.name)}">${['P', 'L', 'A'].map(x => `<button type="button" data-act="mark" data-k="${key}" data-p="${p.id}" data-v="${x}" aria-pressed="${v === x}" ${v === x ? `data-on="${x}"` : ''} aria-label="${{ P: 'Present', L: 'Late', A: 'Absent' }[x]}">${x}</button>`).join('')}</div></div>`; }).join('')}</div>
  ${(() => { const away = B.players.filter(p => p.batch === bid && p.brk); return away.length ? `<div class="card-b faint" style="font-size:13px;padding-top:0">On break, not on this list: ${away.map(p => esc(p.name)).join(', ')}</div>` : ''; })()}
  ${(() => { if (!saved || !(role === 'admin' || role === 'manager')) return ''; const gone = list.filter(p => saved.marks[p.id] === 'A' && p.parentPhone); return gone.length ? `<div class="card-b miss-wa"><small class="faint">Missed this session. Tap to message the parent on WhatsApp:</small><div class="hstack" style="flex-wrap:wrap;margin-top:8px">${gone.map(p => waBtn(p.parentPhone, `Hi ${(p.parentName || 'there').split(' ')[0]}, ${p.name.split(' ')[0]} missed the ${b.name} session on ${T.dayShort(iso)} at ${B.academy.name}. All OK? Reply here if they need a make-up class.`, first(p.name) + "'s parent")).join('')}</div></div>` : ''; })()}
  <div class="sum-bar"><div class="tally"><span><span class="dot" style="background:var(--brand)"></span> Present <b>${t.P}</b></span><span><span class="dot" style="background:var(--warn)"></span> Late <b>${t.L}</b></span><span><span class="dot" style="background:var(--bad)"></span> Absent <b>${t.A}</b></span><span class="faint">of ${t.n}</span></div>
  <div class="hstack fill-sm"><button class="btn btn-ghost btn-sm" type="button" data-act="allP" data-k="${key}" data-b="${bid}">All present</button>${staffRole ? `<button class="btn btn-quiet btn-sm notify-t" type="button" data-act="attNotify" data-k="${key}" role="switch" aria-checked="${tell}" title="${tell ? 'Parents of absent or late players get a message' : 'Saves without messaging any parent'}">${ic(tell ? 'bell' : 'x')}${tell ? 'Message parents: On' : 'Message parents: Off'}</button>` : ''}<button class="btn btn-primary btn-sm" type="button" data-act="saveAtt" data-k="${key}" data-b="${bid}" data-d="${iso}" data-n="${tell ? 1 : 0}" ${B.plan.active ? '' : 'disabled'}>${ic('ok')}${tell ? 'Save and tell parents' : 'Save quietly'}</button></div></div>` : `<div class="card-b">${empty('players', 'No players in this batch yet.', role === 'admin' || role === 'manager' ? `<button class="btn btn-primary btn-sm" type="button" data-act="addPlayer" data-b="${bid}">${ic('plus')}Add player</button>` : '')}</div>`}</div>`;
}
function batchPicker(cur, ids, act) {
  if (!ids.length) return '';
  return `<div class="seg" role="group" aria-label="Batch" style="max-width:100%;overflow-x:auto">${ids.map(id => `<button type="button" data-act="${act || 'pickBatch'}" data-b="${id}" aria-pressed="${cur === id}">${esc(batch(id).name)}</button>`).join('')}</div>`;
}
function staffMark(canEdit) {
  const adm = B.me.role === 'admin'; const d = adm && U.sday && U.sday <= B.today && U.sday.slice(0, 7) === B.month ? U.sday : B.today; const past = d !== B.today;
  const rec = s => (past ? (s.cal || {})[d] : s.today) || {};
  return `<div class="card glow"><div class="card-h" style="flex-wrap:wrap"><div><h3>Coach & staff attendance</h3><div class="sub">${T.long(d)} · ${past ? 'changing an earlier day' : 'arrival time is saved with each mark'}</div></div>${adm ? `<input class="input" type="date" id="sday" aria-label="Day" value="${d}" min="${B.month}-01" max="${B.today}" style="width:auto">` : ''}</div>
  ${B.staff.length ? `<div class="mark-list">${B.staff.map(s => { const a = rec(s); return `<div class="mark"><div class="who">${av(s.name)}<div><b>${esc(s.name)}</b><small>${esc(s.title)} · ${a.s === 'H' ? 'On leave' + (a.paid ? ' (paid)' : '') : a.s === 'off' ? 'Day off' : a.t ? 'In at ' + a.t : a.s === 'P' || a.s === 'L' ? 'Present' : a.s === 'A' ? 'Absent' : past ? 'Not marked' : 'Not in yet'} · ${s.days}/${s.of} this month${s.leave ? ` · ${s.leave} leave` : ''}</small></div></div>${canEdit ? (a.s === 'H' ? `<span class="pill p-info plain">Leave</span>` : `<div class="pal pal4" role="group" aria-label="${esc(s.name)}">${['P', 'L', 'A'].map(x => `<button type="button" data-act="smark" data-s="${s.id}" data-d="${d}" data-v="${x}" aria-pressed="${a.s === x}" ${a.s === x ? `data-on="${x}"` : ''} aria-label="${{ P: 'Present', L: 'Late', A: 'Absent' }[x]}">${x}</button>`).join('')}<button type="button" data-act="smark" data-s="${s.id}" data-d="${d}" data-v="off" aria-pressed="${a.s === 'off'}" title="Day off" style="font-size:11px">Off</button></div>`) : ''}</div>`; }).join('')}</div>` : `<div class="card-b">${empty('whistle', 'Add your coaches and manager first.', B.me.role === 'admin' ? `<button class="btn btn-primary btn-sm" type="button" data-act="addStaff">${ic('plus')}Add coach or manager</button>` : '')}</div>`}
  <div class="sum-bar"><span class="faint" style="font-size:13px">Marks save as you tap.${B.academy.selfCheckin ? ' Coaches can also check in from their own app.' : ''}${adm ? ' For leave or holidays, open Manage on the coach.' : ''}</span></div></div>`;
}

/* ---------- admin ---------- */
function setupSteps() {
  const steps = [[!!B.batches.length, 'Add your batches', 'Days, time, ' + VN(0, 1) + ' and monthly fee', 'admin-batches', 'addBatch'], [!!B.staff.length, 'Add coaches and a manager', 'They get their own login', 'admin-staff', 'addStaff'], [!!B.players.length, 'Add players', 'Parents get the app by email', 'admin-players', 'addPlayer'], [!!B.academy.upi, 'Add your UPI ID', 'So parents can pay fees', 'admin-setup', 'goUpi']];
  if (steps.every(s => s[0])) return '';
  return `<div class="card glow setup-card"><div class="card-h"><div><h3>Set up ${esc(B.academy.name)}</h3><div class="sub">${steps.filter(s => s[0]).length} of 4 done</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="guide">Quick guide</button></div><div class="card-b steps">${steps.map(([done, t, s, href, a], i) => `<div class="step ${done ? 'done' : ''}"><span class="n">${done ? ic('ok') : i + 1}</span><div class="grow"><b>${t}</b><small>${s}</small></div>${done ? '' : a ? `<button class="btn btn-primary btn-sm" type="button" data-act="${a}">Start</button>` : `<a class="btn btn-primary btn-sm" href="#${href}">Start</a>`}</div>`).join('')}</div></div>`;
}
function money() {
  let paid = 0, ver = 0, due = 0, over = 0, nd = 0, no = 0;
  B.players.forEach(p => { const c = p.cur || {}; if (c.st === 'paid') paid += c.amt; else if (c.st === 'verify') ver += c.amt; else if (c.st === 'due') { due += c.amt; nd++; } else if (c.st === 'overdue') { over += c.amt; no++; } });
  B.players.forEach(p => (p.bills || []).forEach(b => { if (b.m < B.month && b.st === 'overdue') { over += b.amt; } }));
  return { paid, ver, due, over, nd, no, total: paid + ver + due + over };
}
function adminHome() {
  const m = money(); const marked = B.sessionsToday.filter(b => todayMarks(b)); let pres = 0, tot = 0; marked.forEach(b => { const t = tally(b, todayMarks(b).marks); pres += t.P + t.L; tot += t.n; });
  const owing = B.players.filter(p => p.owes > 0 && (p.bills || []).some(b => b.st === 'overdue')).length;
  const joined = B.players.filter(p => (p.joined || '').slice(0, 7) === B.month).length;
  return `<div class="page-head"><div><h2>${hello()}, ${esc(first(B.me.name))}</h2><p>${T.long(B.today)} · ${esc(B.academy.name)}</p></div><div class="hstack"><button class="btn btn-ghost" type="button" data-act="cash">${ic('rupee')}Record payment</button><button class="btn btn-primary" type="button" data-act="addPlayer">${ic('plus')}Add player</button></div></div>
  ${setupSteps()}
  <div class="kpis">
    <div class="card kpi"><span class="label">Active players</span><span class="v">${B.players.length}</span><span class="d">${joined ? `<span class="up">+${joined}</span> joined in ${T.monthOnly(B.month)}` : B.batches.length + ' batches'}${B.players.some(p => p.brk) ? ` · ${B.players.filter(p => p.brk).length} on break` : ''}</span></div>
    <div class="card kpi"><span class="label">Present today</span><span class="v">${tot ? Math.round(pres / tot * 100) : 0}%</span><span class="d">${tot ? `${pres} of ${tot} marked so far` : B.sessionsToday.length ? 'Nothing marked yet' : 'No sessions today'}</span><span class="bar"><i style="width:${tot ? pres / tot * 100 : 0}%"></i></span></div>
    <div class="card kpi"><span class="label">${T.monthOnly(B.month)} fees in</span><span class="v">${inr(m.paid)}</span><span class="d">of ${inr(m.paid + m.ver + m.due + (m.over))} · ${inr(m.ver)} to check</span><span class="bar"><i style="width:${m.total ? m.paid / m.total * 100 : 0}%"></i></span></div>
    <div class="card kpi"><span class="label">Overdue</span><span class="v" style="color:var(--bad)">${inr(m.over)}</span><span class="d">${owing} player${owing === 1 ? '' : 's'} · <a href="#admin-reminders" style="color:var(--brand);font-weight:600">Send reminder</a></span></div>
  </div>
  <div class="grid g-main"><div class="stack">${sessionsCard('admin')}${trendCard()}${feedCard()}</div><div class="stack">${queueCard(true)}${staffTodayCard('#admin-staff')}${lowCard()}${birthdaysCard()}</div></div>`;
}
function feedCard() {
  const f = B.feed.slice(0, 6);
  return `<div class="card"><div class="card-h"><div><h3>Live across your apps</h3><div class="sub">What coaches, the manager and parents just did</div></div><button class="btn btn-quiet btn-sm" type="button" data-act="bell">All</button></div><div class="list">${f.length ? f.map(feedRow).join('') : '<div class="empty">Nothing yet. Activity from every app shows here.</div>'}</div></div>`;
}
function feedRow(f) {
  const seen = U.modal && U.modal.t === 'bell' && U.seenBefore != null ? U.seenBefore : (B.feedSeenAt || 0);
  const tab = (f.href || {})[B.me.role];
  return `<button class="feed-row ${f.at > seen && f.by !== B.me.name ? 'new' : ''}" type="button" ${tab ? `data-act="goto" data-h="${B.me.role}-${tab}"` : ''}><span class="fi">${ic(f.ico || 'bell')}</span><span style="min-width:0"><b>${esc(f.title)}</b><small>${esc(f.sub)}${f.by && f.by !== 'Veyra' ? ' · ' + esc(f.by) : ''}</small></span><time>${when(f.at)}</time></button>`;
}
function playersView(role) {
  const canAsk = role === 'admin' || role === 'manager';
  if (U.pb !== 'all' && (U.pb.startsWith('br:') ? !BRS().includes(U.pb.slice(3)) : !B.batches.some(b => b.id === U.pb))) U.pb = 'all';
  const inB = B.players.filter(p => inTo(p, U.pb)), nMiss = canAsk ? inB.filter(p => missOf(p).length).length : 0;
  if (!nMiss && U.pm) U.pm = false;
  const list = inB.filter(p => (!U.pm || missOf(p).length) && (!U.pq || (p.name + ' ' + (p.parentName || '') + ' ' + (p.parentEmail || '')).toLowerCase().includes(U.pq.toLowerCase())));
  const adm = role === 'admin';
  return `<div class="page-head"><div><h2>Players</h2><p>${C.plural(B.players.length, 'active player')} in ${C.plural(B.batches.length, 'batch', 'batches')}.</p></div><div class="hstack">${adm ? `<button class="btn btn-ghost" type="button" data-act="importPlayers">${ic('up')}Import</button><button class="btn btn-ghost hide-sm" type="button" data-act="exportPlayers">${ic('down')}Export CSV</button>` : ''}<button class="btn btn-primary" type="button" data-act="addPlayer">${ic('plus')}Add player</button></div></div>
  <div class="card"><div class="card-h" style="flex-wrap:wrap"><div class="toolbar" style="flex:1"><label class="search" for="pq">${ic('search')}<input class="input input-sm" id="pq" type="search" placeholder="Search player or parent" value="${esc(U.pq)}"></label>
    <select class="select select-sm" id="pb" style="width:auto" aria-label="Batch or branch">${toOptions(U.pb, BRS().length ? 'All branches and batches' : 'All batches')}</select>${nMiss ? `<button class="btn btn-sm ${U.pm ? 'btn-primary' : 'btn-ghost'}" type="button" data-act="pMiss" aria-pressed="${!!U.pm}">${ic('filter')}Missing details <b class="tnum">${nMiss}</b></button>` : ''}</div><span class="faint mono hide-sm" style="font-size:12px">${list.length} SHOWN</span></div>
  ${nMiss ? `<div class="miss-bar"><div class="banner warn"><span class="grow"><b>${nMiss} player${nMiss === 1 ? ' is' : 's are'} missing details</b>${(() => { const c = {}; inB.forEach(p => missOf(p).forEach(k => { c[k] = (c[k] || 0) + 1; })); const top = Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 2); return top.length ? ' (' + esc(C.missText(top)) + ')' : ''; })()}${U.pb !== 'all' ? ' in ' + esc(toLabel(U.pb)) : ''}. Send each family a WhatsApp link. They fill it in, it saves here.</span><button class="btn btn-primary btn-sm" type="button" data-act="askAll">${ic('chat')}Ask on WhatsApp</button></div></div>` : ''}
  ${adm ? joinHint() : ''}
  ${B.players.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Player</th><th class="hide-sm">Batch</th><th class="hide-sm">Parent</th><th class="hide-xs">Attend.</th>${adm ? `<th>${T.monthShort(B.month)} fee</th><th class="r hide-sm">Fee/mo</th>` : '<th>App</th>'}<th class="hide-sm"></th></tr></thead><tbody>
  ${list.map(p => `<tr data-act="viewPlayer" data-p="${p.id}" style="cursor:pointer"><td><div class="who">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)}${p.no ? ' · #' + p.no : ''}${p.brk ? ' · <span style="color:var(--info);font-weight:600">On break</span>' : ''}${canAsk && missOf(p).length ? ' · <span style="color:var(--warn);font-weight:600">Details missing</span>' : ''}</small></div></div></td><td class="hide-sm">${esc(batch(p.batch).name)}</td><td class="hide-sm">${esc(p.parentName)}</td><td class="hide-xs">${attPill(p.att)}</td>${adm ? `<td>${feePill((p.cur || {}).st || 'none')}</td><td class="r hide-sm">${inr(p.fee)}</td>` : `<td>${p.hasApp ? '<span class="pill p-ok">Has login</span>' : '<span class="pill p-mute">No email</span>'}</td>`}<td class="r hide-sm"><button class="btn btn-quiet btn-sm" type="button" data-act="viewPlayer" data-p="${p.id}">View</button></td></tr>`).join('') || '<tr><td colspan="7"><div class="empty">No players match.</div></td></tr>'}
  </tbody></table></div>` : `<div class="card-b">${empty('players', B.batches.length ? 'No players yet. Add your first player and their parent gets the app.' : 'Add a batch first, then add players to it.', B.batches.length ? `<button class="btn btn-primary btn-sm" type="button" data-act="addPlayer">${ic('plus')}Add player</button>` : `<button class="btn btn-primary btn-sm" type="button" data-act="addBatch">${ic('plus')}Add batch</button>`)}</div>`}</div>
  ${adm && B.pastPlayers && B.pastPlayers.length ? `<details class="card" style="padding:0"><summary class="card-h" style="cursor:pointer"><h3>Past players</h3><span class="faint mono" style="font-size:12px">${B.pastPlayers.length}</span></summary><div class="list">${B.pastPlayers.map(p => `<div class="row"><div class="grow"><b>${esc(p.name)}</b><small class="faint" style="display:block;font-size:12.5px">Left ${T.full(p.left)}</small></div><button class="btn btn-ghost btn-sm" type="button" data-act="playerBack" data-p="${p.id}">Bring back</button></div>`).join('')}</div></details>` : ''}`;
}
function attendanceView(role) {
  const staffOk = role === 'admin'; const mode = staffOk ? U.attMode : 'players';
  const ids = B.batches.map(b => b.id);
  const dayIso = attIso(U.attDay); if (dayIso !== U.attDay && U.attDay !== 'today' && U.attDay !== 'yesterday') U.attDay = 'today';
  const brs = BRS(); if (U.attBr && !brs.includes(U.attBr)) U.attBr = '';
  const shown = B.batches.filter(b => !U.attBr || b.branch === U.attBr).map(b => b.id);
  if (!shown.includes(U.attBatch)) U.attBatch = (B.batches.filter(b => shown.includes(b.id) && C.isOn(b, dayIso)).find(b => !savedAtt(b.id, dayIso)) || B.batches.find(b => shown.includes(b.id) && C.isOn(b, dayIso)) || B.batches.find(b => shown.includes(b.id)) || {}).id || '';
  return `<div class="page-head"><div><h2>${role === 'manager' ? 'Player attendance' : 'Attendance'}</h2><p>${role === 'admin' ? 'You can mark or change any batch, today or an earlier day.' : 'Mark a batch, or fix a day a coach missed or got wrong.'}</p></div>
    <div class="hstack">${mode === 'players' ? `<div class="seg" role="group" aria-label="Day"><button type="button" data-act="attDay" data-v="today" aria-pressed="${U.attDay === 'today'}">Today</button><button type="button" data-act="attDay" data-v="yesterday" aria-pressed="${U.attDay === 'yesterday'}">Yesterday</button></div><label class="sr" for="attPick">Pick a day</label><input class="input input-sm" type="date" id="attPick" value="${dayIso}" min="${T.add(B.today, -(B.attBack || 30))}" max="${B.today}" style="width:auto" title="Pick an earlier day">` : ''}${staffOk ? `<div class="seg" role="group" aria-label="Who"><button type="button" data-act="attMode" data-v="players" aria-pressed="${mode === 'players'}">Players</button><button type="button" data-act="attMode" data-v="staff" aria-pressed="${mode === 'staff'}">Coaches & staff</button></div>` : ''}</div></div>
  ${mode === 'staff' ? staffMark(true) : B.batches.length ? `${brs.length ? `<label class="field" for="attBr" style="max-width:280px"><span class="sr">Branch</span><select class="select select-sm" id="attBr"><option value="">All branches</option>${brs.map(x => `<option value="${esc(x)}" ${U.attBr === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : ''}${batchPicker(U.attBatch, shown)}${markCard(U.attBatch, role, U.attDay)}` : `<div class="card"><div class="card-b">${empty('batch', 'Add a batch first.', role === 'admin' ? `<button class="btn btn-primary btn-sm" type="button" data-act="addBatch">${ic('plus')}Add batch</button>` : '')}</div></div>`}`;
}
/* 1.21.0: many players with the same joining date usually means nobody typed the real date */
function joinHint() { const c = {}; B.players.forEach(p => { if (p.joined) c[p.joined] = (c[p.joined] || 0) + 1; }); const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; if (!top || top[1] < 5 || top[1] < B.players.length * .5) return '';
  return `<div class="miss-bar"><div class="banner"><span class="grow"><b>${top[1]} players show "joined ${T.full(top[0])}"</b>. That is usually the day they were added here, not the real joining date. Set the real dates; no old fees are added.</span><button class="btn btn-ghost btn-sm" type="button" data-act="joinBulk">${ic('calendar')}Set joining dates</button></div></div>`; }
function feeMonths() { const s = new Set([B.month]); B.players.forEach(p => (p.bills || []).forEach(b => { if (!b.old) s.add(b.m); })); return [...s].sort().reverse().slice(0, 30); }
/* 1.28.0: search on the Fees page (player, parent, phone, batch) */
const feeHit = p => { const q = String(U.fq || '').trim().toLowerCase(); if (!q) return true; const qd = q.replace(/\D/g, ''); return (p.name + ' ' + (p.parentName || '') + ' ' + (p.parentEmail || '') + ' ' + ((batch(p.batch) || {}).name || '') + (p.no ? ' #' + p.no : '')).toLowerCase().includes(q) || (qd.length >= 4 && String(p.parentPhone || '').replace(/\D/g, '').includes(qd)); };
function feeOpenIds() { const M = U.feeMonth || B.month; return B.players.filter(p => { if (!feeHit(p)) return false; const b = (p.bills || []).find(x => x.m === M && !x.old); return b && (b.st === 'due' || b.st === 'overdue') && (U.feeFilter === 'all' || b.st === U.feeFilter); }).map(p => p.id); }
/* 1.24.0: what players owe from before, in one list */
function oldDuesCard() {
  const rows = B.players.map(p => ({ p, b: (p.bills || []).find(b => b.old) })).filter(x => x.b && x.b.st !== 'paid'); if (!rows.length) return '';
  const open = rows.filter(x => x.b.st === 'overdue');
  return `<div class="card"><div class="card-h"><div><h3>Previous dues</h3><div class="sub">${open.length ? `${C.plural(open.length, 'player')} · ${inr(open.reduce((t, x) => t + x.b.amt, 0))} from earlier months` : 'Nothing left to collect'}</div></div></div><div class="list">${rows.map(({ p, b }) => `<div class="row old-row"><div class="who grow" style="min-width:150px">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)} · ${esc(p.parentName || '')}</small></div></div><b class="tnum">${b.st === 'waived' ? '' : inr(b.amt)}</b>${b.st === 'overdue' ? `<span class="hstack" style="flex-wrap:nowrap">${waBtn(p.parentPhone, C.fillTpl(B.academy, p, b, b.amt))}<button class="btn btn-quiet btn-sm hide-sm" type="button" data-act="waive" data-p="${p.id}" data-m="${b.m}">Waive</button><button class="btn btn-ghost btn-sm" type="button" data-act="oldPay" data-p="${p.id}" data-m="${b.m}">Record<span class="hide-xs"> payment</span></button></span>` : b.st === 'verify' ? '<span class="pill p-info">Being checked</span>' : `<span class="pill p-mute plain">Waived</span><button class="btn btn-quiet btn-sm" type="button" data-act="waive" data-p="${p.id}" data-m="${b.m}">Undo</button>`}</div>`).join('')}</div></div>`;
}
function feesView() {
  const months = feeMonths(); if (!months.includes(U.feeMonth)) U.feeMonth = B.month;
  const M = U.feeMonth; const f = U.feeFilter;
  const rows = B.players.map(p => ({ p, b: (p.bills || []).find(b => b.m === M && !b.old) })).filter(x => x.b);
  const sum = s => rows.filter(x => x.b.st === s).reduce((t, x) => t + x.b.amt, 0);
  const tot = rows.reduce((t, x) => t + x.b.amt, 0) || 1;
  const list = rows.filter(x => (f === 'all' || x.b.st === f) && feeHit(x.p));
  const sel = U.feeSel = U.feeSel || {}; const openIds = feeOpenIds(); Object.keys(sel).forEach(k => { if (!openIds.includes(k)) delete sel[k]; }); const nSel = openIds.filter(k => sel[k]).length;
  const selAmt = rows.filter(x => sel[x.p.id]).reduce((t, x) => t + x.b.amt, 0);
  return `<div class="page-head"><div><h2>Fees & billing</h2><p>Due on the ${ord(B.academy.dueDay)} · late fee ${inr(B.academy.lateFee)} after the ${ord(B.academy.lateAfter)} · ${B.academy.upi ? 'UPI ' + esc(B.academy.upi) : '<a href="#admin-setup" style="color:var(--bad);font-weight:600">Add your UPI ID</a>'}</p></div><div class="hstack"><select class="select" id="feeMonth" aria-label="Month" style="width:auto">${months.map(m => `<option value="${m}" ${m === M ? 'selected' : ''}>${T.monthName(m)}</option>`).join('')}</select><button class="btn btn-ghost" type="button" data-act="payImport">${ic('up')}<span class="hide-sm">Import payments</span><span class="sr">Import past payments</span></button><button class="btn btn-primary" type="button" data-act="cash">${ic('rupee')}Record payment</button></div></div>
  <div class="kpis">${[['Collected', sum('paid'), 'var(--ok)'], ['To check (UPI)', sum('verify'), 'var(--info)'], ['Due', sum('due'), 'var(--warn)'], ['Overdue', sum('overdue'), 'var(--bad)']].map(([l, v, c]) => `<div class="card kpi"><span class="label">${l}</span><span class="v" style="color:${c}">${inr(v)}</span><span class="bar"><i style="width:${v / tot * 100}%;background:${c}"></i></span></div>`).join('')}</div>
  ${B.academy.feesFrom && B.academy.startMonth && B.academy.feesFrom < B.academy.startMonth && B.players.length && !months.some(m => m < B.academy.startMonth) ? `<div class="banner warn">${ic('calendar')}<span class="grow"><b>Fees start from ${T.monthName(B.academy.feesFrom)}, but every player joined in ${T.monthName(B.academy.startMonth)} or later.</b> Set their real joining dates and the older months show up here.</span><button class="btn btn-primary btn-sm" type="button" data-act="joinBulk">${ic('calendar')}Set joining dates</button></div>` : ''}
  ${queueCard()}
  ${oldDuesCard()}
  <div class="card"><div class="card-h" style="flex-wrap:wrap"><h3>${T.monthName(M)} bills</h3><label class="search" for="fq" style="flex:1 1 200px;max-width:320px">${ic('search')}<input class="input input-sm" id="fq" type="search" placeholder="Search player, parent or phone" value="${esc(U.fq || '')}"></label><div class="seg" role="group" aria-label="Filter" style="max-width:100%;overflow-x:auto">${[['all', 'All'], ['paid', 'Paid'], ['verify', 'To check'], ['due', 'Due'], ['overdue', 'Overdue']].map(([k, l]) => `<button type="button" data-act="feeFilter" data-v="${k}" aria-pressed="${f === k}">${l}</button>`).join('')}</div></div>
  ${nSel ? `<div class="bulk-bar"><b class="tnum">${nSel} ticked · ${inr(selAmt)}</b><label class="sr" for="fb-via">Paid by</label><select class="select select-sm" id="fb-via" style="width:auto"><option>Cash</option><option value="UPI">UPI</option><option>Bank transfer</option><option>Cheque</option></select><label class="hstack" style="gap:6px;font-size:13px;cursor:pointer"><input type="checkbox" id="fb-mail">Email receipts</label><span class="grow"></span>${nSel < openIds.length ? `<button class="btn btn-quiet btn-sm" type="button" data-act="feeSelAll">Tick all ${openIds.length}</button>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="feeSelClear">Clear</button><button class="btn btn-ghost btn-sm" type="button" data-act="feeBulk" data-mode="waive">Waive</button><button class="btn btn-primary btn-sm" type="button" data-act="feeBulk" data-mode="paid">${ic('ok')}Mark paid</button></div>` : openIds.length > 1 ? `<div class="between" style="padding:0 16px 10px;gap:8px"><span class="faint" style="font-size:12.5px">Tick players to mark many paid at once.</span><button class="btn btn-quiet btn-sm" type="button" data-act="feeSelAll">${ic('ok')}Tick all ${openIds.length}</button></div>` : ''}
  ${rows.length ? `<div class="table-wrap"><table class="t fee-t"><thead><tr><th style="width:34px">${openIds.length ? `<input type="checkbox" data-act="feeSelAll" aria-label="Tick everyone who owes" ${nSel && nSel === openIds.length ? 'checked' : ''}>` : ''}</th><th>Player</th><th class="hide-sm">Parent</th><th>Status</th><th class="r">Amount</th><th class="r"></th></tr></thead><tbody>
  ${list.map(({ p, b }) => `<tr${sel[p.id] ? ' class="sel"' : ''}><td>${b.st === 'due' || b.st === 'overdue' ? `<input type="checkbox" data-fsel="${p.id}" aria-label="Tick ${esc(p.name)}" ${sel[p.id] ? 'checked' : ''}>` : ''}</td><td><div class="who">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)}${b.receipt ? ' · ' + b.receipt : ''}</small></div></div></td><td class="hide-sm">${esc(p.parentName)}</td><td>${feePill(b.st)}</td><td class="r tnum">${inr(b.amt)}${b.late ? '<small class="faint" style="display:block;font-size:11px">incl. late fee</small>' : ''}</td><td class="r"><div class="hstack" style="justify-content:flex-end;flex-wrap:nowrap">${b.st === 'paid' ? `<button class="btn btn-quiet btn-sm" type="button" data-act="receipt" data-p="${p.id}" data-m="${M}">${ic('receipt')}<span class="hide-sm">Receipt</span></button>` : b.st === 'verify' ? `<span class="faint" style="font-size:13px">See above</span>` : b.st === 'break' ? `<span class="faint" style="font-size:13px">No fee</span>` : b.st === 'waived' ? `<button class="btn btn-quiet btn-sm" type="button" data-act="waive" data-p="${p.id}" data-m="${M}">Undo</button>` : `${waBtn(p.parentPhone, C.fillTpl(B.academy, p, b, b.amt))}<button class="btn btn-ghost btn-sm" type="button" data-act="markPaid" data-p="${p.id}" data-m="${M}">Mark paid</button><button class="btn btn-quiet btn-sm hide-sm" type="button" data-act="waive" data-p="${p.id}" data-m="${M}">Waive</button>`}</div></td></tr>`).join('') || `<tr><td colspan="6"><div class="empty">${U.fq ? 'Nobody matches “' + esc(U.fq) + '”.' : 'Nothing here.'}</div></td></tr>`}
  </tbody></table></div>` : `<div class="card-b">${empty('rupee', 'No bills yet. Bills appear for every player each month.')}</div>`}</div>`;
}
function remindersView() {
  const S = B.academy.settings;
  const to = U.remTo || 'all'; if (to !== 'all' && (to.startsWith('br:') ? !BRS().includes(to.slice(3)) : !B.batches.some(b => b.id === to))) U.remTo = 'all';
  const targets = B.players.filter(p => inTo(p, U.remTo || 'all') && (p.bills || []).some(b => b.st === 'due' || b.st === 'overdue'));
  const p = targets[0]; const b = p && p.bills.find(x => x.st === 'due' || x.st === 'overdue');
  const prev = p ? C.fillTpl({ settings: S, name: B.academy.name }, { name: p.name, parentName: p.parentName }, b, p.owes) : 'Nobody owes anything right now.';
  return `<div class="page-head"><div><h2>Fee reminders</h2><p>Reminders go out on their own at 9:00 AM to everyone who owes. You can also send them now, to everyone or one branch or batch.</p></div><div class="hstack" style="flex-wrap:wrap"><label class="field" for="remTo" style="min-width:200px"><span class="sr">Send to</span><select class="select" id="remTo" aria-label="Send to">${toOptions(U.remTo || 'all', 'Everyone who owes')}</select></label><button class="btn btn-primary" type="button" data-act="sendNow" ${targets.length ? '' : 'disabled'}>${ic('bell')}Remind ${targets.length} parent${targets.length === 1 ? '' : 's'} now</button></div></div>
  <div class="grid g2 g2-wide"><div class="stack">
    <div class="card"><div class="card-h"><h3>When to remind</h3></div>${[['before', '3 days before the due date', 'Gentle heads-up'], ['due', 'On the due date', '“Due today”'], ['after', '3 days after the due date', 'Mentions the late fee'], ['weekly', 'Every 7 days while overdue', 'Stops once paid']].map(([k, t, s]) => `<label class="rule" for="r-${k}"><div class="grow"><b>${t}</b><small>${s}</small></div><span class="switch"><input type="checkbox" id="r-${k}" data-rule="${k}" ${S.rules[k] ? 'checked' : ''}><i></i></span></label>`).join('')}</div>
    <div class="card"><div class="card-h"><h3>How to send</h3></div>${[['app', 'App notification', 'Shows in the parent app bell'], ['email', 'Email', LIVE && !CFG.mail ? 'Needs email set up by Veyra' : 'From Veyra Academy, in your academy name'], ['wa', 'WhatsApp message', 'Opens WhatsApp with the text ready, one parent at a time']].map(([k, t, s]) => `<label class="rule" for="c-${k}"><div class="grow"><b>${t}</b><small>${s}</small></div><span class="switch"><input type="checkbox" id="c-${k}" data-chan="${k}" ${S.chan[k] ? 'checked' : ''}><i></i></span></label>`).join('')}</div>
  </div><div class="stack">
    <div class="card"><div class="card-h"><h3>Message</h3><span class="faint" style="font-size:12.5px">{parent} {player} {month} {amount} {due}</span></div><div class="card-b" style="display:grid;gap:16px"><label class="field" for="tpl"><span class="sr">Message text</span><textarea class="textarea" id="tpl" rows="5">${esc(S.tpl)}</textarea></label><span class="label">Preview</span><div class="bubble-msg" id="tplPrev">${esc(prev)}</div></div><div class="card-f"><button class="btn btn-primary btn-sm" type="button" data-act="saveTpl">Save message</button></div></div>
    <div class="card"><div class="card-h"><h3>Who gets it now${(U.remTo || 'all') !== 'all' ? ' · ' + esc(toLabel(U.remTo)) : ''}</h3><span class="pill p-warn plain">${targets.length}</span></div><div class="list">${targets.length ? targets.map(p => `<div class="row"><div class="who grow">${av(p.parentName, 'sm')}<div><b>${esc(p.parentName)}</b><small>for ${esc(p.name)} · ${inr(p.owes)}</small></div></div>${feePill(p.bills.find(x => x.st === 'overdue') ? 'overdue' : 'due')}<button class="btn btn-quiet btn-sm" type="button" data-act="remindOne" data-p="${p.id}">Remind</button></div>`).join('') : `<div class="empty">${(U.remTo || 'all') === 'all' ? 'Everyone has paid.' : 'Everyone in ' + esc(toLabel(U.remTo)) + ' has paid.'}</div>`}</div></div>
  </div></div>`;
}
function staffView() {
  return `<div class="page-head"><div><h2>Coaches & staff</h2><p>Each person logs in with their own email or Google account.</p></div><button class="btn btn-primary" type="button" data-act="addStaff">${ic('plus')}Add coach or manager</button></div>
  <div class="card">${B.staff.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Name</th><th class="hide-sm hide-md">Role</th><th class="hide-sm">Batches</th><th>This month</th><th class="hide-sm">Today</th><th></th></tr></thead><tbody>
  ${B.staff.map(s => { const a = s.today; const tp = !a ? '<span class="pill p-mute plain">Not in</span>' : a.s === 'H' ? '<span class="pill p-info plain">On leave</span>' : a.s === 'off' ? '<span class="pill p-mute plain">Day off</span>' : a.s === 'A' ? '<span class="pill p-bad">Absent</span>' : `<span class="pill ${a.s === 'L' ? 'p-warn' : 'p-ok'} tnum">${a.t}</span>`; const bs = B.batches.filter(b => C.coaches(b, s.id)).map(b => b.name).join(', ') || (s.role === 'manager' ? 'All batches' : 'None yet'); return `<tr><td><div class="who">${av(s.name)}<div style="min-width:0"><b>${esc(s.name)}</b><small class="hide-sm">${esc(s.email || '')}</small><span class="show-md" style="margin-top:3px"><span class="pill ${s.role === 'manager' ? 'p-info' : 'p-brand'} plain">${esc(s.title)}</span></span><span class="show-sm" style="margin-top:3px">${tp}</span></div></div></td><td class="hide-sm hide-md"><span class="pill ${s.role === 'manager' ? 'p-info' : 'p-brand'} plain">${esc(s.title)}</span></td><td class="hide-sm wrap">${esc(bs)}</td><td class="tnum">${s.days}/${s.of} days</td><td class="hide-sm">${tp}</td><td class="r"><button class="btn btn-quiet btn-sm" type="button" data-act="editStaff" data-s="${s.id}">Manage</button></td></tr>`; }).join('')}
  </tbody></table></div>` : `<div class="card-b">${empty('whistle', 'No coaches yet. Add one and they get their own login.', `<button class="btn btn-primary btn-sm" type="button" data-act="addStaff">${ic('plus')}Add coach or manager</button>`)}</div>`}</div>${B.staff.length ? staffMark(true) : ''}${(B.staffGone || []).length ? `<details class="card" style="padding:0"><summary class="card-h" style="cursor:pointer"><h3>Removed staff</h3><span class="faint mono" style="font-size:12px">${B.staffGone.length}</span></summary><div class="list">${B.staffGone.map(s => `<div class="row"><div class="grow"><b>${esc(s.name)}</b><small class="faint" style="display:block;font-size:12.5px">${s.role === 'manager' ? 'Manager' : 'Coach'} · removed ${when(s.goneAt)}</small></div><button class="btn btn-ghost btn-sm" type="button" data-act="staffBack" data-s="${s.id}">Bring back</button></div>`).join('')}</div></details>` : ''}`;
}
function parentsView() {
  const map = {}; B.players.forEach(p => { const k = p.parentEmail || 'n:' + p.parentName; (map[k] = map[k] || { name: p.parentName, email: p.parentEmail, phone: p.parentPhone, app: p.hasApp, kids: [] }).kids.push(p); });
  const rows = Object.values(map);
  return `<div class="page-head"><div><h2>Parents</h2><p>${rows.length} families · ${rows.filter(r => r.app).length} have a login</p></div></div>
  <div class="card">${rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Parent</th><th class="hide-sm">Children</th><th class="hide-xs">Login</th><th>Owes</th><th></th></tr></thead><tbody>
  ${rows.map(r => { const owe = r.kids.reduce((t, k) => t + (k.owes || 0), 0); return `<tr><td><div class="who">${av(r.name)}<div><b>${esc(r.name)}</b><small>${esc(r.email || 'No email yet')}</small></div></div></td><td class="hide-sm">${r.kids.map(k => esc(first(k.name))).join(', ')}</td><td class="hide-xs">${r.app ? '<span class="pill p-ok">Has login</span>' : '<span class="pill p-mute">No email</span>'}</td><td class="tnum">${owe ? `<b style="color:var(--bad)">${inr(owe)}</b>` : '<span class="faint">Nothing</span>'}</td><td class="r"><div class="hstack" style="justify-content:flex-end;flex-wrap:nowrap">${owe ? `<button class="btn btn-quiet btn-sm" type="button" data-act="remindOne" data-p="${r.kids[0].id}">Remind</button>` : ''}${r.app ? `<button class="btn btn-quiet btn-sm" type="button" data-act="parentReset" data-p="${r.kids[0].id}">New password</button>` : `<button class="btn btn-quiet btn-sm" type="button" data-act="viewPlayer" data-p="${r.kids[0].id}">Add email</button>`}</div></td></tr>`; }).join('')}
  </tbody></table></div>` : `<div class="card-b">${empty('parent', 'Parents appear here when you add players with a parent email.')}</div>`}</div>`;
}

/* 1.21.0: coach sees fees of their own batches when the owner allows it (read only) */
function coachFeesView() {
  if (!B.academy.coachFees) return `<div class="card"><div class="card-b">${empty('rupee', 'The academy owner has not shared fees with coaches.')}</div></div>`;
  const mine = B.players.filter(p => B.myBatches.includes(p.batch) && p.bills);
  const months = [...new Set([B.month, ...mine.flatMap(p => p.bills.filter(b => !b.old).map(b => b.m))])].sort().reverse().slice(0, 6); if (!months.includes(U.cfMonth)) U.cfMonth = B.month; const M = U.cfMonth;
  const rows = mine.map(p => ({ p, b: p.bills.find(x => x.m === M && !x.old) })).filter(x => x.b);
  const owe = rows.filter(x => x.b.st === 'due' || x.b.st === 'overdue');
  /* 1.29.1: search and filter so a coach can quickly see who has paid */
  const cf = U.cff || 'all', q = String(U.cfq || '').trim().toLowerCase(), qd = q.replace(/\D/g, '');
  const show = x => (cf === 'all' || (cf === 'paid' ? x.b.st === 'paid' : cf === 'verify' ? x.b.st === 'verify' : (x.b.st === 'due' || x.b.st === 'overdue'))) && (!q || (x.p.name + ' ' + (x.p.parentName || '') + (x.p.no ? ' #' + x.p.no : '')).toLowerCase().includes(q) || (qd.length >= 4 && String(x.p.parentPhone || '').replace(/\D/g, '').includes(qd)));
  const shown = rows.filter(show);
  const tpl = { settings: { tpl: B.academy.settings.tpl || 'Hi {parent}, {player}\'s fee of {amount} for {month} is due on {due}. {academy}' }, name: B.academy.name };
  return `<div class="page-head"><div><h2>Batch fees</h2><p>Your batches only. Only the owner can mark a fee paid.</p></div><select class="select" id="cfMonth" aria-label="Month" style="width:auto">${months.map(m => `<option value="${m}" ${m === M ? 'selected' : ''}>${T.monthName(m)}</option>`).join('')}</select></div>
  <div class="kpis">${[['Paid', rows.filter(x => x.b.st === 'paid').length, 'var(--ok)'], ['Checking', rows.filter(x => x.b.st === 'verify').length, 'var(--info)'], ['To pay', owe.length, 'var(--bad)']].map(([l, v, c]) => `<div class="card kpi"><span class="label">${l}</span><span class="v" style="color:${c}">${v}</span><span class="d">players</span></div>`).join('')}</div>
  ${rows.length ? `<div class="card"><div class="card-h" style="flex-wrap:wrap;gap:10px"><label class="search" for="cfq" style="flex:1 1 200px">${ic('search')}<input class="input input-sm" id="cfq" type="search" placeholder="Search player, parent or phone" value="${esc(U.cfq || '')}"></label><div class="seg" role="group" aria-label="Show" style="max-width:100%;overflow-x:auto">${[['all', 'All'], ['paid', 'Paid'], ['verify', 'Checking'], ['owe', 'To pay']].map(([k, l]) => `<button type="button" data-act="cfFilter" data-v="${k}" aria-pressed="${cf === k}">${l}</button>`).join('')}</div></div></div>` : ''}
  ${rows.length && !shown.length ? `<div class="card"><div class="card-b">${empty('search', q ? `No player matches "${esc(U.cfq)}".` : 'No players here this month.')}</div></div>` : ''}
  ${B.myBatches.map(bid => { const r = shown.filter(x => x.p.batch === bid); if (!r.length) return ''; return `<div class="card"><div class="card-h"><h3>${esc(batch(bid).name)}</h3><span class="faint mono" style="font-size:12px">${r.length}</span></div><div class="list">${r.map(({ p, b }) => `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(p.parentName || '')} · ${inr(b.amt)}</small></div></div>${feePill(b.st)}${(b.st === 'due' || b.st === 'overdue') && p.parentPhone ? waBtn(p.parentPhone, C.fillTpl(tpl, p, b, b.amt), 'Remind') : ''}</div>`).join('')}</div></div>`; }).join('') || `<div class="card"><div class="card-b">${empty('rupee', B.myBatches.length ? 'No bills for this month yet.' : 'You have no batches yet. The academy admin gives you batches.')}</div></div>`}`;
}
function batchesView(role) {
  return `<div class="page-head"><div><h2>Batches</h2><p>${B.batches.length} batch${B.batches.length === 1 ? '' : 'es'} across ${C.plural(B.grounds.length, SP().sub || 'venue')}.</p></div>${role === 'admin' ? `<button class="btn btn-primary" type="button" data-act="addBatch">${ic('plus')}New batch</button>` : ''}</div>
  ${B.batches.length ? `<div class="grid g3">${B.batches.slice().sort((x, y) => (x.branch || '~').localeCompare(y.branch || '~')).map(b => { const n = B.players.filter(p => p.batch === b.id); const v = n.filter(p => p.att != null); const avg = v.length ? Math.round(v.reduce((t, p) => t + p.att, 0) / v.length) : null; return `<article class="card" style="overflow:hidden"><div style="height:6px;background:${TINT[b.tint]}"></div><div class="card-b" style="display:grid;gap:14px">
    <div class="between"><div><h3 style="font-size:20px">${esc(b.name)}</h3><span class="faint" style="font-size:13px">${b.branch ? `<b style="color:var(--brand)">${esc(b.branch)}</b>${MULTI() || b.age ? ' · ' : ''}` : ''}${MULTI() ? `${SPB(b.id).em} ${esc(SPB(b.id).name)}${b.age ? ' · ' : ''}` : ''}${esc(b.age || '')}</span></div><span class="pill p-mute plain tnum">${C.plural(n.length, 'player')}</span></div>
    <dl class="kv" style="font-size:13.5px"><dt>Days</dt><dd>${C.daysText(b.days)}</dd><dt>Time</dt><dd>${T.t12(b.time)} · ${b.mins || 60} min</dd><dt>${VN()}</dt><dd>${esc(ground(b.ground).name)}${mapUrl(ground(b.ground)) ? ` · <a href="${esc(mapUrl(ground(b.ground)))}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">Directions</a>` : ''}</dd><dt>${C.coachIds(b).length > 1 ? 'Coaches' : 'Coach'}</dt><dd>${esc(coachName(b))}</dd><dt>Fee</dt><dd>${inr(b.fee)}/mo</dd><dt>Attendance</dt><dd>${avg == null ? '—' : avg + '%'}</dd></dl>
    ${(b.off || []).filter(d => d >= B.today).length ? `<div class="note">${ic('calendar')}<span>No session on ${(b.off || []).filter(d => d >= B.today).map(T.dayShort).join(', ')}</span></div>` : ''}
    <div class="hstack"><a class="btn btn-ghost btn-sm" href="#${role}-attendance" data-act="pickBatchGo" data-b="${b.id}">${ic('check')}Attendance</a>${role === 'admin' ? `<button class="btn btn-quiet btn-sm" type="button" data-act="editBatch" data-b="${b.id}">Edit</button>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="cancelSession" data-b="${b.id}">Cancel a session</button></div></div></article>`; }).join('')}</div>` : `<div class="card"><div class="card-b">${empty('batch', 'No batches yet. A batch is a group that trains together, like U-10 on Mon, Wed and Fri at 7:30 AM.', role === 'admin' ? `<button class="btn btn-primary btn-sm" type="button" data-act="addBatch">${ic('plus')}Add your first batch</button>` : '')}</div></div>`}`;
}
const STAGES = [{ id: 'enquiry', name: 'Enquiry', t: 'blue' }, { id: 'trial', name: 'Trial booked', t: 'green' }, { id: 'fees', name: 'First fee pending', t: 'red' }, { id: 'enrolled', name: 'Joined', t: 'slate' }];
function admissionsView() {
  const c = s => B.adm.filter(a => a.s === s); const thisM = a => T.date(a.at).slice(0, 7) === B.month;
  return `<div class="page-head"><div><h2 class="disp" style="font-size:clamp(30px,4vw,44px)">From first call <em>to first class</em></h2><p>Every enquiry, trial and first fee on one board. Drag a card to move a player.</p></div>
    <div class="toolbar"><label class="search" for="aq">${ic('search')}<input class="input" id="aq" type="search" placeholder="Search" value="${esc(U.aq)}"></label><button class="btn btn-primary" type="button" data-act="addEnq">${ic('plus')}Add enquiry</button></div></div>
  <div class="kpis">${[['Enquiries', c('enquiry').length, 'Waiting for a trial'], ['Trials booked', c('trial').length, 'Coming up'], ['First fees pending', inr(c('fees').reduce((t, a) => t + a.fee, 0)), c('fees').length + ' players'], ['Joined this month', c('enrolled').filter(thisM).length, 'From this board']].map(([l, v, d]) => `<div class="card kpi"><span class="label">${l}</span><span class="v">${v}</span><span class="d">${d}</span></div>`).join('')}</div>
  <section class="card glow" style="padding:14px;border-radius:20px"><div class="between" style="padding:2px 4px 12px"><h3 style="font-size:17px">Admissions pipeline</h3><span class="faint" style="font-size:12.5px">Drag, or focus a card and press ← →. Tap a card to edit or enrol.</span></div><div class="board" id="board">${boardHTML()}</div></section>`;
}
function boardHTML(dropId) {
  return STAGES.map((st, k) => { const list = B.adm.filter(a => a.s === st.id && (!U.aq || (a.n + ' ' + a.parent).toLowerCase().includes(U.aq.toLowerCase())));
    return `<div class="col" data-stage="${st.id}" style="--c:${TINT[st.t]}"><div class="col-head"><span class="bar"></span><h3>${st.name}</h3><span class="n">${list.length}</span><span class="sum">${inr(list.reduce((t, a) => t + a.fee, 0))}</span></div>
    <div class="drop">${list.length ? list.map(a => `<article class="adm ${dropId === a.id ? 'dropped' : ''}" tabindex="0" data-id="${a.id}" style="--c:${TINT[st.t]}" aria-label="${esc(a.n)}, ${st.name}"><div class="top-r"><div class="who"><div><b>${esc(a.n)}</b><small>${esc(a.parent ? 'Parent: ' + a.parent : a.phone || '')}</small></div></div><span class="age">${esc(a.age)}</span></div><div class="meta"><span class="fee">${inr(a.fee)}<small>/mo</small></span>${chev(k + 1)}</div><div class="meta"><span>${esc(a.src)} · ${st.id === 'trial' && a.trial ? esc(a.trial) : when(a.at)}</span>${k < 3 ? `<button class="next" type="button" data-act="nextStage" data-id="${a.id}">Next ${ic('arrow')}</button>` : a.pid ? '' : `<button class="next" type="button" data-act="enrol" data-id="${a.id}">Add ${ic('plus')}</button>`}</div></article>`).join('') : `<div class="empty">${U.aq ? 'No match' : 'Drop a player here'}</div>`}</div></div>`; }).join('');
}
function noticesView(canPost) {
  const role = B.me.role;
  const opts = role === 'coach' ? B.batches.filter(b => B.myBatches.includes(b.id)) : B.batches;
  const upcoming = [];
  B.tournaments.forEach(t => t.matches.forEach(m => { if (m.date >= B.today && !m.score) upcoming.push({ t, m }); }));
  upcoming.sort((a, b) => (a.m.date + a.m.time).localeCompare(b.m.date + b.m.time));
  const toName = n => n.to === 'all' ? 'All parents' : n.to === 'coaches' ? 'Coaches' : String(n.to).startsWith('br:') ? String(n.to).slice(3) + ' branch' : batch(n.to).name;
  return `${canPost ? `<div class="card"><div class="card-h"><h3>Post a notice</h3></div><form class="card-b" id="noticeForm" style="display:grid;gap:14px">
    <div class="grid g2"><label class="field" for="n-title"><span>Title</span><input class="input" id="n-title" placeholder="e.g. Kit day on Saturday" required></label>
    <label class="field" for="n-to"><span>Send to</span><select class="select" id="n-to">${role === 'coach' ? '' : '<option value="all">All parents</option>'}${role === 'coach' ? '' : BRS().map(x => `<option value="br:${esc(x)}">${esc(x)} branch parents</option>`).join('')}${opts.map(b => `<option value="${b.id}">${esc(b.name)} parents</option>`).join('')}${role === 'coach' ? '' : '<option value="coaches">Coaches only</option>'}</select></label></div>
    <label class="field" for="n-body"><span>Message</span><textarea class="textarea" id="n-body" placeholder="What should they know?"></textarea></label>
    <div class="between"><span class="faint" style="font-size:13px">It shows in their app straight away${B.academy.settings.chan && B.academy.settings.chan.email ? ' and goes by email' : ''}.</span><button class="btn btn-primary" type="submit" ${B.plan.active ? '' : 'disabled'}>${ic('megaphone')}Post notice</button></div></form></div>` : ''}
  <div class="grid g-main"><div class="card"><div class="card-h"><h3>Notices</h3><span class="faint mono" style="font-size:12px">${B.notices.length}</span></div><div class="list">${B.notices.length ? B.notices.map(n => `<div class="notice"><div class="hstack"><span class="pill p-brand plain">${esc(n.tag)}</span><span>${when(n.at)} · ${esc(toName(n))} · ${esc(n.by)}</span>${(role === 'admin' || role === 'manager') ? `<button class="btn btn-quiet btn-sm" type="button" data-act="delNotice" data-id="${n.id}" style="margin-left:auto">Remove</button>` : ''}</div><b>${esc(n.title)}</b>${n.body ? `<p>${esc(n.body)}</p>` : ''}</div>`).join('') : '<div class="empty">No notices yet.</div>'}</div></div>
  <div class="card"><div class="card-h"><h3>Coming up</h3>${ic('trophy')}</div><div class="list">${upcoming.length ? upcoming.slice(0, 6).map(({ t, m }) => `<div class="session" style="grid-template-columns:76px minmax(0,1fr)"><time>${T.dayShort(m.date).replace(' ', '<br>')}</time><div style="min-width:0"><b>vs ${esc(m.vs)}</b><small>${esc(t.name)}${m.time ? ' · ' + T.t12(m.time) : ''} · ${esc(m.venue)}</small></div></div>`).join('') : '<div class="empty">No matches coming up.</div>'}</div></div></div>`;
}
function reportsView() {
  const max = Math.max(1, ...B.revenue.map(r => r[1]));
  const first_ = B.revenue.find(r => r[1] > 0), last = B.revenue[B.revenue.length - 1];
  const growth = first_ && first_ !== last && first_[1] ? Math.round((last[1] - first_[1]) / first_[1] * 100) : null;
  return `<div class="page-head"><div><h2>Reports</h2><p>${T.monthName(B.revenue[0][0])} to ${T.monthName(B.month)}</p></div><div class="hstack"><button class="btn btn-ghost" type="button" data-act="exportFees">${ic('down')}Fees CSV</button><button class="btn btn-ghost" type="button" data-act="exportAtt">${ic('down')}Attendance CSV</button></div></div>
  <div class="grid g2"><div class="card"><div class="card-h"><div><h3>Fees collected</h3><div class="sub">By the month the money came in</div></div>${growth != null ? `<span class="pill ${growth >= 0 ? 'p-ok' : 'p-bad'} plain">${growth >= 0 ? '+' : ''}${growth}% since ${T.monthShort(first_[0])}</span>` : ''}</div><div class="card-b"><div class="bars" style="height:200px">${B.revenue.map(([m, v], i) => `<div class="b"><i style="height:${Math.max(2, v / max * 100)}%;${i === B.revenue.length - 1 ? 'box-shadow:0 0 18px var(--brand)' : ''}" title="${inr(v)}"></i><small>${T.monthShort(m)} · ${v >= 100000 ? (v / 100000).toFixed(1) + 'L' : v >= 1000 ? Math.round(v / 1000) + 'k' : v}</small></div>`).join('')}</div></div></div>
  <div class="card"><div class="card-h"><div><h3>Attendance by batch</h3><div class="sub">${T.monthName(B.month)} average</div></div></div><div class="card-b" style="display:grid;gap:16px">${B.batches.length ? B.batches.map(b => { const n = B.players.filter(p => p.batch === b.id && p.att != null); const v = n.length ? Math.round(n.reduce((t, p) => t + p.att, 0) / n.length) : 0; return `<div class="hbar"><span>${esc(b.name)}</span><span class="track"><i style="width:${v}%;background:${TINT[b.tint]}"></i></span><b>${n.length ? v + '%' : '—'}</b></div>`; }).join('') : '<div class="empty">No batches yet.</div>'}</div></div></div>
  <div class="grid g3">${[['Paid on time', B.onTimeRate == null ? '—' : B.onTimeRate + '%', 'Last month, by the late-fee date'], ['Active players', B.players.length, (B.pastPlayers || []).length + ' have left'], ['Trial to joined', B.trialRate == null ? '—' : B.trialRate + '%', 'From the admissions board']].map(([l, v, d]) => `<div class="card kpi"><span class="label">${l}</span><span class="v">${v}</span><span class="d">${d}</span></div>`).join('')}</div>`;
}
/* monthly auto-debit box in Settings & plan */
function apBlock(pm) {
  const P = B.plan, ap = P.autopay;
  if (P.suspended) return '';
  const offBy = { owner: 'by you', 'email link': 'from the email link', 'Veyra HQ': 'by Veyra', razorpay: 'by Razorpay' };
  if (ap && ap.on) return `<div class="ap-box on"><div class="between"><b>${ic('ok')} Auto-debit is on</b><span class="pill p-ok plain">On</span></div>
    <p>${inr(ap.amount)} is taken every month by UPI AutoPay or card.${ap.chargeAt ? ` Next debit: <b>${T.full(T.date(ap.chargeAt))}</b>.` : ''} We email you ${ap.remindDays || 3} days before every debit.</p>
    ${ap.needApprove ? `<p class="ap-warn">You now run ${pm.sports} sports, so your monthly price is ${inr(ap.needAmount)} (${esc(pm.text)}). Approve the new amount once so it's taken from the next debit.</p>` : ap.need !== ap.amount ? `<p class="faint" style="font-size:13px">Your sports changed. From the next debit the amount is ${inr(ap.need)} (${esc(pm.text)}). We email you before.</p>` : ''}
    ${ap.status === 'pending' ? '<p class="ap-warn">The last debit did not go through. Razorpay will try again in the next few days.</p>' : ''}
    <div class="hstack" style="flex-wrap:wrap;gap:8px">${ap.needApprove ? `<button class="btn btn-primary btn-sm" type="button" data-act="apStart">Approve ${inr(ap.needAmount)}</button>` : ''}<button class="btn btn-ghost btn-sm" type="button" data-act="apOffAsk">Turn off auto-debit</button></div></div>`;
  const halted = ap && ap.status === 'halted';
  return `<div class="ap-box"><div class="between"><b>${ic('clock')} Pay monthly automatically</b><span class="pill plain">Off</span></div>
    ${halted ? '<p class="ap-warn">Auto-debit stopped because the monthly payment failed a few times. Turn it on again with another UPI app or card, or pay above.</p>' : ''}
    <p>Turn on auto-debit and ${inr(pm.total)} is taken every month by UPI AutoPay or card${pm.extra ? ` (${esc(pm.text)})` : ''}, so your academy never stops. We email you before every debit, and you can turn it off any time.${ap && ap.offAt && !halted ? ` <span class="faint">Turned off on ${T.full(T.date(ap.offAt))}${offBy[ap.offBy] ? ' ' + offBy[ap.offBy] : ''}.</span>` : ''}</p>
    <div><button class="btn btn-primary btn-sm" type="button" data-act="apAsk">${ic('clock')}Turn on auto-debit</button></div></div>`;
}
/* discount code from Veyra (e.g. DECASPORT20): lowers the one-time plan price. U.code = { code, label, prices: { monthly|yearly: { was, now } } } */
async function applyCode(code, quiet) {
  code = String(code || '').trim().toUpperCase(); if (!code) { if (!quiet) toast('Type the discount code'); return; }
  try { U.code = await API.planCode(code); rerender(); if (!quiet) toast(`Code ${U.code.code} applied: ${U.code.label}`); } catch (er) { if (!quiet) fail(er); }
}
const codeNow = (t, p) => U.code && U.code.prices[t] ? U.code.prices[t].now : p.total;
const codeAmt = (t, p) => U.code && U.code.prices[t] ? `<s class="was">${inr(p.total)}</s>${inr(codeNow(t, p))}` : inr(p.total);
function codeBlock() {
  if (U.code) return `<div class="note code-on">${ic('ok')}<span class="grow">Code <b>${esc(U.code.code)}</b> applied: ${esc(U.code.label)}.${U.code.prices[U.planSel] ? '' : ` It does not work on the ${U.planSel === 'yearly' ? 'Yearly' : 'Monthly'} plan.`}</span><button class="btn btn-ghost btn-sm" type="button" data-act="codeClear">Remove</button></div>`;
  return `<details class="code-box"><summary>Have a discount code?</summary><div class="hstack" style="gap:8px;flex-wrap:wrap;margin-top:10px"><input class="input mono" id="pcode" placeholder="e.g. DECASPORT20" autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="30" aria-label="Discount code" style="flex:1 1 200px;min-width:0;text-transform:uppercase"><button class="btn btn-ghost" type="button" data-act="codeApply">Apply</button></div></details>`;
}
function setupView() {
  const y = U.planSel === 'yearly', P = B.plan, pr = CFG.plans;
  if (LIVE && P.refCode && !U.code && !U.codeTried) { U.codeTried = true; setTimeout(() => applyCode(P.refCode, true)); } // signed up with a code: fill it in
  const pm = C.planPrice(ACX(), 'monthly', pr), py = C.planPrice(ACX(), 'yearly', pr), cur = y ? py : pm;
  const save = codeNow('monthly', pm) * 12 - codeNow('yearly', py); // with extra sports too, so the saving matches the two prices shown
  const sub = p => p.extra ? `<span class="faint" style="font-size:12.5px">${inr(p.base)} plan + ${p.extra} extra sport${p.extra > 1 ? 's' : ''} × ${inr(p.fee)}</span>` : '';
  const added = P.sportsPaid && pm.sports > P.sportsPaid ? pm.sports - P.sportsPaid : 0;
  return `<div class="page-head"><div><h2>Settings & plan</h2><p>${esc(B.academy.name)}</p></div></div>
  <section class="card glow"><div class="card-h"><div><h3>Your plan</h3><div class="sub">${P.type === 'trial' ? 'Free trial' : P.type === 'yearly' ? 'Yearly plan' : 'Monthly plan'} · ${P.active ? `${P.daysLeft} day${P.daysLeft === 1 ? '' : 's'} left · ends ${T.full(T.date(P.until))}` : 'ended ' + T.full(T.date(P.until))}</div></div><span class="pill ${!P.active ? 'p-bad' : P.type === 'trial' ? 'p-warn' : 'p-ok'}">${!P.active ? 'Ended' : P.type === 'trial' ? 'Trial' : 'Active'}</span></div>
  <div class="card-b" style="display:grid;gap:16px">${!LIVE ? `<div class="note" style="align-items:flex-start">${ic('spark')}<span><b>This demo academy runs all ${C.sportsUsed(ACX()).length} sports to show you everything, so its price below is high.</b> A real academy with one sport pays ${inr(CFG.plans.monthly)} a month or ${inr(CFG.plans.yearly)} a year. Each extra sport adds ${inr(C.extraFee(pr, 'monthly'))}/month.</span></div>` : ''}<div class="grid g2">
    <button class="plan-opt" type="button" data-act="plan" data-v="monthly" aria-pressed="${!y}"><span class="between"><span class="label">Monthly</span></span><span class="amt">${codeAmt('monthly', pm)}<small>/month</small></span>${sub(pm)}<span class="faint" style="font-size:13px">30 days, pay again when it ends</span></button>
    <button class="plan-opt" type="button" data-act="plan" data-v="yearly" aria-pressed="${y}"><span class="between"><span class="label">Yearly</span>${save > 0 ? `<span class="pill p-brand plain">Save ${inr(save)}</span>` : ''}</span><span class="amt">${codeAmt('yearly', py)}<small>/year</small></span>${sub(py)}<span class="faint" style="font-size:13px">${inr(Math.round(codeNow('yearly', py) / 12))} a month</span></button></div>
    <div class="note" style="align-items:flex-start">${ic('batch')}<span><b>Your sports: ${esc(C.sportsText(ACX()))}.</b> Your first sport is included. Each extra sport adds ${inr(C.extraFee(pr, 'monthly'))}/month or ${inr(C.extraFee(pr, 'yearly'))}/year.${added ? ` You added ${added} sport${added > 1 ? 's' : ''} since your last payment, so your next payment includes ${added > 1 ? 'them' : 'it'}.` : ''} Sports come from your batches.</span></div>
    <div class="between"><span class="faint" style="font-size:13px">${ic('shield', '')} Secure payment by Razorpay: UPI, cards, net banking. No GST added.${P.active && P.type !== 'trial' ? ' Days are added on top of what you have left.' : ''}</span><button class="btn btn-primary btn-lg" type="button" data-act="buyPlan">Pay ${inr(codeNow(U.planSel, cur))} with Razorpay</button></div>
    ${codeBlock()}
    ${apBlock(pm)}${U.code ? '<p class="faint" style="font-size:13px;margin:-6px 0 0">Discount codes work on one-time payments, so auto-debit is the full price.</p>' : ''}
    <div class="divider"></div><div class="between"><label class="field" for="lic" style="flex:1;min-width:220px"><span>Have a licence key from Veyra?</span><input class="input mono" id="lic" placeholder="VFB-XXXX-XXXX-XXXX" autocomplete="off"></label><button class="btn btn-ghost" type="button" data-act="lic" style="align-self:end">${ic('key')}Activate key</button></div></div></section>
  <div class="grid g2 g2-wide" style="align-items:start"><div class="card"><div class="card-h"><h3>Fee collection</h3></div><div class="card-b" style="display:grid;gap:14px">
    <label class="field" for="s-upi"><span>Academy UPI ID</span><input class="input mono" id="s-upi" value="${esc(B.academy.upi)}" placeholder="yourname@okaxis"></label>
    <label class="field" for="s-payee"><span>Name parents see</span><input class="input" id="s-payee" value="${esc(B.academy.payee)}"></label>
    <div class="grid g3"><label class="field" for="s-due"><span>Due on day</span><input class="input" id="s-due" inputmode="numeric" value="${B.academy.dueDay}"></label><label class="field" for="s-lateafter"><span>Late after day</span><input class="input" id="s-lateafter" inputmode="numeric" value="${B.academy.lateAfter}"></label><label class="field" for="s-late"><span>Late fee (₹)</span><input class="input" id="s-late" inputmode="numeric" value="${B.academy.lateFee}"></label></div>
    ${B.academy.feesFromOpts ? `<label class="field" for="s-from"><span>Fees start from</span><select class="select" id="s-from">${B.academy.feesFromOpts.map((m, i) => `<option value="${i ? m : ''}" ${m === B.academy.feesFrom ? 'selected' : ''}>${T.monthName(m)}${i ? '' : ' (when you joined Veyra)'}</option>`).join('')}</select><small class="faint" style="font-size:12.5px">Pick an earlier month to bring in fees from before you used the app. Players get bills from this month or the month they joined, whichever is later. Older months have no late fee and no automatic reminders. Then use <b>Fees › Import payments</b> or tick players and <b>Mark paid</b>.</small></label>` : ''}
    <div class="note">${ic('upi')}<span>Parents pay this UPI ID and paste the transaction ID. You approve it under Fees. Money never passes through Veyra.</span></div>
  </div><div class="card-f"><button class="btn btn-primary btn-sm" type="button" data-act="saveFees">Save</button></div></div>
  <div class="stack"><div class="card"><div class="card-h"><h3>Academy</h3></div><div class="card-b" style="display:grid;gap:14px"><div class="lg-row">${B.academy.logo ? `<img class="lg-prev" src="${esc(B.academy.logo)}" alt="Your logo">` : `<span class="lg-prev lg-none">${initials(B.academy.name)}</span>`}<div class="grow"><b>Logo</b><small>${B.academy.logo ? 'Shows in every app, on receipts, certificates and emails.' : 'PNG, JPG or SVG. Shows in every app, on receipts, certificates and emails.'}</small><div class="hstack"><label class="btn btn-ghost btn-sm" style="cursor:pointer">${ic('up')}${B.academy.logo ? 'Change' : 'Upload logo'}<input type="file" id="lg-file" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden></label>${B.academy.logo ? '<button class="btn btn-quiet btn-sm" type="button" data-act="lgClear">Remove</button>' : ''}</div></div></div><div class="lg-row"><input type="color" class="clr-in" id="s-color" value="${esc(B.academy.color || '#0b5eaa')}" aria-label="Brand colour"><div class="grow"><b>Colour</b><small>Used on receipts and emails. ${B.academy.colorSet ? 'You picked it.' : B.academy.color ? 'Picked from your logo.' : 'Veyra blue until you add a logo or pick one.'}</small><div class="hstack"><button class="btn btn-ghost btn-sm" type="button" data-act="saveColor">Save colour</button>${B.academy.colorSet ? '<button class="btn btn-quiet btn-sm" type="button" data-act="colorAuto">Use logo colour</button>' : ''}</div></div></div><label class="field" for="s-name"><span>Academy name</span><input class="input" id="s-name" value="${esc(B.academy.name)}"></label><label class="field" for="s-place"><span>Area</span><input class="input" id="s-place" value="${esc(B.academy.place)}"></label><label class="field" for="s-sport"><span>Main sport</span><select class="select" id="s-sport">${B.sports.map(([k, n]) => `<option value="${k}" ${k === B.academy.sport ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${otherBox('s-other', B.academy.sport, B.academy.otherName)}<small class="faint" style="font-size:12.5px">${MULTI() ? `You run ${esc(C.sportsText(ACX()))}. New batches start with the main sport; each batch keeps its own.` : 'Skills on progress cards and the drill library follow this. Run more than one sport? Pick a sport on each batch. Your plan covers all of them.'}</small></label><label class="check" style="display:flex;gap:10px;align-items:flex-start;font-size:14px"><input type="checkbox" id="s-self" ${B.academy.selfCheckin ? 'checked' : ''} style="margin-top:3px"><span>Coaches can check themselves in<small class="faint" style="display:block;font-size:12.5px">Off: only you (and the manager) mark coach attendance.</small></span></label><label class="check" style="display:flex;gap:10px;align-items:flex-start;font-size:14px"><input type="checkbox" id="s-cfees" ${B.academy.coachFees ? 'checked' : ''} style="margin-top:3px"><span>Coaches see fees for their own batches<small class="faint" style="display:block;font-size:12.5px">Read only. A coach sees who paid and who owes in the batches you gave them, and can send a WhatsApp reminder. They never see other batches, totals or your money pages.</small></span></label></div><div class="card-f"><button class="btn btn-primary btn-sm" type="button" data-act="saveAcademy">Save</button></div></div>
  <div class="card"><label class="rule" for="s-google"><div class="grow"><b>Sign in with Google</b><small>Coaches and parents can log in with their Google account</small></div><span class="switch"><input type="checkbox" id="s-google" ${B.academy.settings.google ? 'checked' : ''}><i></i></span></label>
  <div class="rule"><div class="grow"><b>${VN(1)}</b><small>${B.grounds.slice(0, 3).map(g => esc(g.name)).join(', ')}${B.grounds.length > 3 ? ` and ${B.grounds.length - 3} more` : ''}</small></div><a class="btn btn-ghost btn-sm" href="#admin-grounds">${ic('pin')}Manage</a></div>
  <div class="rule"><div class="grow"><b>Install on your phone</b><small>Works like an app on Android, iPhone and laptop</small></div><button class="btn btn-ghost btn-sm" type="button" data-act="install">${ic('phone')}Install</button></div>
  <div class="rule"><div class="grow"><b>Your data</b><small>${LIVE ? 'Backed up every night. Download a full copy any time.' : 'In this preview, data lives in this browser.'}</small></div><button class="btn btn-ghost btn-sm" type="button" data-act="exportAll">${ic('down')}Download all data</button></div></div></div></div>`;
}

/* ---------- manager ---------- */
function managerHome() {
  const notIn = B.staff.filter(s => !s.today && B.batches.some(b => C.coaches(b, s.id) && B.sessionsToday.includes(b.id))).length;
  const me = myStaff();
  return `<div class="page-head"><div><h2>${hello()}, ${esc(first(B.me.name))}</h2><p>${T.long(B.today)} · ${esc(B.academy.name)}</p></div><div class="hstack">${B.academy.selfCheckin && me && !(me.today && me.today.t) ? `<button class="btn btn-ghost" type="button" data-act="checkin">${ic('clock')}Check in</button>` : ''}<a class="btn btn-primary" href="#manager-staffatt">${ic('whistle')}Mark coaches</a></div></div>
  <div class="kpis">${[['Staff in today', B.staff.filter(s => s.today && s.today.t).length + ' of ' + B.staff.filter(s => !s.today || s.today.s !== 'off').length, notIn ? notIn + ' with a session not in yet' : 'Everyone needed is in'], ['Sessions today', B.sessionsToday.length, B.sessionsToday.filter(b => todayMarks(b)).length + ' marked'], ['New leads', B.adm.filter(a => (a.s === 'enquiry' || a.s === 'trial') && a.at >= B.now - 7 * 864e5).length, `<a href="#manager-admissions" style="color:var(--brand);font-weight:600">Open leads & admissions</a>`], ['Low attendance', B.players.filter(p => p.att != null && p.attN >= 3 && p.att < 65).length, 'players below 65%']].map(([l, v, d]) => `<div class="card kpi"><span class="label">${l}</span><span class="v">${v}</span><span class="d">${d}</span></div>`).join('')}</div>
  <div class="grid g-main"><div class="stack">${sessionsCard('manager')}${feedCard()}</div><div class="stack">${staffTodayCard('#manager-staffatt')}${lowCard()}${birthdaysCard()}</div></div>`;
}

/* ---------- coach ---------- */
function coachHome() {
  const me = myStaff() || { today: null }; const a = me.today;
  const mineToday = B.sessionsToday.filter(id => B.myBatches.includes(id));
  const out = B.injuries.filter(i => i.status !== 'fit' && B.myBatches.includes((player(i.pid) || {}).batch));
  const nxt = [];
  B.tournaments.filter(t => B.myBatches.includes(t.batch)).forEach(t => t.matches.forEach(m => { if (!m.score && m.date >= B.today) nxt.push({ t, m }); }));
  nxt.sort((x, y) => (x.m.date + x.m.time).localeCompare(y.m.date + y.m.time));
  return `<div class="hero-card glow"><div class="between"><div><span class="label">${T.long(B.today)}</span><h2 class="disp" style="font-size:40px;margin-top:8px">Hi <em>${esc(first(B.me.name))}</em></h2></div>${av(B.me.name, 'lg')}</div>
  ${B.academy.selfCheckin ? `<div class="checkin"><button class="big ${a && a.t ? 'done' : ''}" type="button" data-act="checkin" ${a && a.t ? 'disabled' : ''}>${a && a.t ? `In at<br>${a.t}` : 'Check in'}</button><span class="faint" style="font-size:13px">${a && a.t ? `The manager can see you are in${a.s === 'L' ? ' (late)' : ''}.` : mineToday.length ? `Tap when you reach ${esc(ground(batch(mineToday[0]).ground).name)}. The time is saved for the manager.` : 'No sessions for you today.'}</span></div>` : `<p class="faint" style="font-size:13px;margin-top:12px">${a && a.s === 'H' ? 'You are on leave today.' : a && (a.s === 'P' || a.s === 'L') ? `Marked present${a.t ? ' at ' + a.t : ''} by the academy.` : 'The academy marks your attendance.'}</p>`}</div>
  ${sessionsCard('coach')}
  ${out.length ? `<div class="card"><div class="card-h"><h3>Injured players</h3><span class="pill p-bad plain">${out.length}</span></div><div class="list">${out.map(i => { const p = player(i.pid); return `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(i.what)}${i.back ? ' · back ' + T.short(i.back) : ''}</small></div></div>${i.status === 'out' ? '<span class="pill p-bad">Out</span>' : '<span class="pill p-warn">Light only</span>'}</div>`; }).join('')}</div></div>` : ''}
  ${nxt.length ? `<div class="card"><div class="card-h"><h3>Next match</h3>${ic('trophy')}</div><div class="list"><div class="session" style="grid-template-columns:76px minmax(0,1fr) auto"><time>${T.dayShort(nxt[0].m.date).replace(' ', '<br>')}</time><div style="min-width:0"><b>vs ${esc(nxt[0].m.vs)}</b><small>${esc(nxt[0].t.name)} · ${esc(nxt[0].m.venue)}</small></div><a class="btn btn-quiet btn-sm" href="#coach-matches" data-act="tourn" data-v="${nxt[0].t.id}">Open</a></div></div></div>` : ''}
  <div class="card"><div class="card-h"><h3>Latest notice</h3><a class="btn btn-quiet btn-sm" href="#coach-notices">All</a></div><div class="list">${B.notices.slice(0, 1).map(n => `<div class="notice"><b>${esc(n.title)}</b><p>${esc(n.body)}</p></div>`).join('') || '<div class="empty">No notices.</div>'}</div></div>`;
}
function coachMark() {
  const mine = B.myBatches;
  if (!mine.includes(U.attBatch)) U.attBatch = mine.find(id => B.sessionsToday.includes(id) && !todayMarks(id)) || mine.find(id => B.sessionsToday.includes(id)) || mine[0];
  return `<div class="between"><div><h2 style="font-size:24px">Take attendance</h2><p class="muted" style="margin-top:4px">Tap All present, then change the few who missed.</p></div></div>${mine.length ? batchPicker(U.attBatch, mine) + markCard(U.attBatch, 'coach', 'today') : `<div class="card"><div class="card-b">${empty('batch', 'You have no batches yet. The academy admin gives you batches.')}</div></div>`}`;
}
function calendarHTML(m, cal, days, offs) {
  const [y, mo] = m.split('-').map(Number); const firstDow = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(); const off = (firstDow + 6) % 7; const cells = [];
  for (let i = 0; i < off; i++) cells.push('<span></span>');
  for (let d = 1; d <= T.days(m); d++) { const iso = `${m}-${String(d).padStart(2, '0')}`; const v = cal[iso]; const train = days.includes(T.dow(iso)) && !(offs || []).includes(iso);
    cells.push(`<span class="d ${v || (train ? (iso < B.today ? 'x' : '') : 'off')} ${iso === B.today ? 'today' : ''}" title="${T.dayShort(iso)}${v ? ': ' + { P: 'Present', L: 'Late', A: 'Absent' }[v] : train ? (iso < B.today ? ': not marked' : ': session') : ''}">${d}</span>`); }
  return `<div class="cal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span class="dow">${x}</span>`).join('')}${cells.join('')}</div>
  <div class="legend"><span><i class="dot" style="background:var(--brand)"></i>Present</span><span><i class="dot" style="background:var(--warn)"></i>Late</span><span><i class="dot" style="background:var(--bad)"></i>Absent</span><span><i class="dot" style="background:var(--surface-2)"></i>No session</span></div>`;
}
function coachMyAtt() {
  const st = B.myMonth || { worked: 0, expected: 0, cal: {}, list: [] };
  const me = myStaff(); const days = me && me.role === 'manager' ? [1, 2, 3, 4, 5, 6] : [...new Set(B.batches.filter(b => C.coaches(b, B.me.sid)).flatMap(b => b.days))];
  return `<div class="between"><div><h2 style="font-size:24px">My attendance</h2><p class="muted" style="margin-top:4px">${T.monthName(B.month)} · ${st.worked} of ${st.expected} days</p></div>${attPill(st.expected ? Math.round(st.worked / st.expected * 100) : null)}</div>
  <div class="card"><div class="card-b" style="display:grid;gap:16px">${calendarHTML(B.month, st.cal, days)}</div></div>
  <div class="card"><div class="card-h"><h3>Recent check-ins</h3></div><div class="list">${st.list.length ? st.list.slice(0, 10).map(([d, r]) => `<div class="row"><div class="grow"><b>${T.dayShort(d)}</b></div><span class="pill ${r.s === 'L' ? 'p-warn' : r.s === 'A' ? 'p-bad' : 'p-ok'} tnum">${r.s === 'A' ? 'Absent' : (r.s === 'L' ? 'Late · ' : '') + (r.t || '')}</span></div>`).join('') : '<div class="empty">No check-ins yet this month.</div>'}</div></div>`;
}
function coachProgress() {
  const mine = B.players.filter(p => B.me.role !== 'coach' || B.myBatches.includes(p.batch));
  if (!mine.length) return `<div class="card"><div class="card-b">${empty('star', 'No players in your batches yet.')}</div></div>`;
  if (!mine.some(p => p.id === U.progP)) U.progP = mine[0].id;
  const p = player(U.progP); const saved = B.progress[p.id];
  const sc = U.prog[p.id] || (U.prog[p.id] = { scores: saved ? [...saved.scores] : [3, 3, 3, 3, 3, 3], note: saved ? saved.note : '' });
  return `<div><h2 style="font-size:24px">Player progress</h2><p class="muted" style="margin-top:4px">Parents see these ratings and your note in their app.</p></div>
  <label class="field" for="progP"><span>Player</span><select class="select" id="progP">${mine.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)} · ${esc(batch(x.batch).name)}${B.progress[x.id] && B.progress[x.id].m === B.month ? ' ✓' : ''}</option>`).join('')}</select></label>
  <div class="card"><div class="card-h"><div class="who">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)} · ${p.att == null ? 'new' : p.att + '% attendance'}</small></div></div><span class="faint mono" style="font-size:12px">${saved ? 'SHARED ' + T.short(T.date(saved.at)).toUpperCase() : 'NOT SHARED YET'}</span></div>
  <div class="card-b" style="display:grid;gap:16px">${SPB(p.batch).skills.map((s, i) => `<div class="skill"><span>${s}</span><span class="pips edit" role="group" aria-label="${s}">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= sc.scores[i] ? 'on' : ''}" data-act="pip" data-k="${i}" data-n="${n}" role="button" tabindex="0" aria-label="${s} ${n} of 5"></i>`).join('')}</span><b class="tnum">${sc.scores[i]}/5</b></div>`).join('')}
  <label class="field" for="progNote"><span>Note for parents</span><textarea class="textarea" id="progNote" placeholder="What went well, what to work on next">${esc(sc.note)}</textarea></label></div>
  <div class="card-f"><button class="btn btn-primary" type="button" data-act="saveProg">${ic('ok')}Save and share</button></div></div>`;
}

/* ---------- parent ---------- */
function kids() { return B.players.filter(p => B.kids.includes(p.id)); }
function childTabs() {
  const k = kids(); if (!k.some(p => p.id === U.child)) U.child = (k[0] || {}).id;
  return k.length > 1 ? `<div class="child-tabs" role="group" aria-label="Child">${k.map(x => `<button type="button" data-act="child" data-p="${x.id}" aria-pressed="${U.child === x.id}">${jersey(x)}${esc(first(x.name))}</button>`).join('')}</div>` : '';
}
/* 1.29.0: a parent whose children are in different academies (one skates, one plays football) sees the other academy and its new alerts here */
function otherAcademies() {
  return (B.memberships || []).filter(m => m.role === 'parent' && m.aid !== B.academy.id).map(m => `<button type="button" class="ac-switch" data-act="switchTo" data-aid="${esc(m.aid)}" data-role="parent">${ic('swap')}<span class="grow"><b class="no-tr">${esc(m.name)}</b><small>Your other academy. Tap to open.</small></span>${m.unread ? `<span class="pill p-bad plain">${m.unread} new</span>` : ''}</button>`).join('');
}
function noKids() { return `${otherAcademies()}<div class="card"><div class="card-b">${empty('parent', 'Your academy has not linked a child to this email yet. Ask them to add your email to your child.')}</div></div>`; }
function nextSession(p) { const b = batch(p.batch); for (const [d, ids] of B.week) { if (!ids.includes(b.id)) continue; if (d === B.today && (todayMarks(b.id))) continue; return d; } return null; }
function openBills(p) { return (p.bills || []).filter(b => b.st === 'due' || b.st === 'overdue' || b.st === 'verify'); }
function feeCard(p, big) {
  const ob = openBills(p); const pay = ob.filter(b => b.st !== 'verify'); const ver = ob.filter(b => b.st === 'verify');
  if (!ob.length && p.brk) return `<div class="card"><div class="card-b" style="display:grid;gap:10px"><div class="between"><span class="label">Fees</span><span class="pill p-info">On break</span></div><span class="disp tnum" style="font-size:${big ? 48 : 40}px">${inr(0)}</span><p class="faint" style="font-size:13px">${esc(p.name)} is on a break${p.brk.to ? ' until ' + T.monthName(p.brk.to) : ''}. No fee for these months.</p></div></div>`;
  if (!ob.length) { const last = (B.payments || []).find(x => x.pid === p.id); return `<div class="card"><div class="card-b" style="display:grid;gap:10px"><div class="between"><span class="label">Fees</span><span class="pill p-ok">All paid</span></div><span class="disp tnum" style="font-size:${big ? 48 : 40}px">${inr(0)}</span><p class="faint" style="font-size:13px">${last ? `Last paid ${T.short(T.date(last.at))} · ${C.feeName(last)}` : 'Nothing due right now.'}</p></div></div>`; }
  const b = pay[0] || ver[0]; const total = pay.reduce((t, x) => t + x.amt, 0);
  return `<div class="card ${pay.length ? 'glow' : ''}"><div class="card-b" style="display:grid;gap:10px"><div class="between"><span class="label">${pay.length > 1 ? pay.length + (pay.some(x => x.old) ? ' bills due' : ' months due') : b.old ? 'Previous dues' : T.monthOnly(b.m) + ' fee'}</span>${b.st === 'verify' ? '<span class="pill p-info">Being checked</span>' : b.st === 'overdue' ? '<span class="pill p-bad">Overdue</span>' : `<span class="pill p-warn">Due ${T.short(b.due)}</span>`}</div><span class="disp tnum" style="font-size:${big ? 48 : 40}px">${inr(pay.length ? total : b.amt)}</span>${b.late ? `<span class="faint" style="font-size:13px">Includes ${inr(b.late)} late fee</span>` : ''}${pay.length ? `<button class="btn btn-primary ${big ? 'btn-lg' : ''} btn-block" type="button" data-act="pay" data-p="${p.id}" data-m="${pay[0].m}">${ic('upi')}Pay ${pay[0].old ? 'previous dues' : T.monthOnly(pay[0].m)} by UPI</button>` : '<p class="faint" style="font-size:13px">The academy is matching your transaction ID. You will get the receipt here.</p>'}</div></div>`;
}
function parentHome() {
  const k = kids(); if (!k.length) return noKids();
  const tabs = childTabs(); const p = player(U.child), b = batch(p.batch);
  const nx = nextSession(p); const tm = todayMarks(b.id); const mk = tm && tm.marks[p.id];
  const inj = B.injuries.find(i => i.pid === p.id && i.status !== 'fit');
  const ups = []; B.tournaments.forEach(t => t.matches.forEach(m => { if (!m.score && m.date >= B.today && (t.squad.includes(p.id) || t.batch === p.batch)) ups.push({ t, m }); })); ups.sort((x, y) => (x.m.date + x.m.time).localeCompare(y.m.date + y.m.time));
  const pm = missOf(p).filter(k => k !== 'email');
  return `${otherAcademies()}${tabs}
  ${pm.length ? `<div class="banner warn"><span class="grow"><b>${esc(B.academy.name)} needs a few details</b> for ${esc(first(p.name))}: ${esc(C.missText(pm))}.</span><button class="btn btn-primary btn-sm" type="button" data-act="myDetails" data-p="${p.id}">Add now</button></div>` : ''}
  <div class="hero-card glow"><div class="who">${jersey(p, 'lg')}<div><span class="label">${esc(b.name)}</span><h2 class="disp" style="font-size:36px;margin-top:6px">${esc(p.name)}</h2><small style="font-size:13px">${/^coach\b/i.test(coachName(b)) ? "" : "Coach "}${esc(coachName(b))} · ${esc(ground(b.ground).name)}</small>${mapUrl(ground(b.ground)) ? `<a class="dir-link" href="${esc(mapUrl(ground(b.ground)))}" target="_blank" rel="noopener">${ic('pin')}Directions</a>` : ''}</div></div>
  <div class="divider"></div><div class="between"><div><span class="label">Next session</span><b style="display:block;font-size:17px;margin-top:6px">${nx ? (nx === B.today ? 'Today' : T.dayShort(nx)) + ', ' + T.t12(b.time) : 'Not scheduled'}</b></div>${mk ? `<span class="pill ${mk === 'A' ? 'p-bad' : mk === 'L' ? 'p-warn' : 'p-ok'}">${{ P: 'Present today', L: 'Late today', A: 'Absent today' }[mk]}</span>` : ''}</div></div>
  ${inj ? `<div class="banner warn">${ic('shield')}<span class="grow"><b>${esc(inj.what)}.</b> ${inj.status === 'out' ? 'Resting from training' : 'Light training only'}${inj.back ? ', back around ' + T.short(inj.back) : ''}.</span></div>` : ''}
  <div class="grid g2"><div class="card"><div class="card-b" style="display:flex;align-items:center;gap:20px"><span class="ring" style="--v:${p.att || 0}"><b>${p.att == null ? '—' : p.att + '%'}</b></span><div><span class="label">${T.monthOnly(B.month)} attendance</span><p style="margin-top:8px;font-size:14px" class="muted">${p.attN ? `${Object.values(p.cal[B.month] || {}).filter(v => v !== 'A').length} of ${p.attN} sessions` : 'No sessions marked yet'}</p><a href="#parent-attendance" style="color:var(--brand);font-weight:600;font-size:14px;display:inline-block;margin-top:6px">See calendar</a></div></div></div>
  ${feeCard(p)}</div>
  ${parentOfferHome()}
  <div class="card"><div class="card-h"><h3>Coming up</h3>${ic('trophy')}</div><div class="list">${ups.length ? ups.slice(0, 3).map(({ t, m }) => `<div class="session" style="grid-template-columns:76px minmax(0,1fr)"><time>${T.dayShort(m.date).replace(' ', '<br>')}</time><div style="min-width:0"><b>vs ${esc(m.vs)}</b><small>${esc(t.name)}${m.time ? ' · ' + T.t12(m.time) : ''} · ${esc(m.venue)}${t.squad.includes(p.id) ? ' · in the squad' : ''}</small></div></div>`).join('') : '<div class="empty">No matches coming up.</div>'}</div></div>
  <div class="card"><div class="card-h"><h3>Latest notice</h3><a class="btn btn-quiet btn-sm" href="#parent-notices">All</a></div><div class="list">${B.notices.slice(0, 1).map(n => `<div class="notice"><b>${esc(n.title)}</b><p>${esc(n.body)}</p></div>`).join('') || '<div class="empty">No notices.</div>'}</div></div>`;
}
function parentAtt() {
  if (!kids().length) return noKids();
  const tabs = childTabs(); const p = player(U.child), b = batch(p.batch);
  const months = Object.keys(p.cal || {}).sort().reverse(); if (!months.includes(U.calM)) U.calM = B.month;
  const cal = (p.cal || {})[U.calM] || {}; const v = Object.values(cal); const pc = v.length ? Math.round(v.filter(x => x !== 'A').length / v.length * 100) : null;
  return `${tabs}<div class="between"><div><h2 style="font-size:24px">Attendance</h2><p class="muted" style="margin-top:4px">${esc(b.name)} · ${C.daysText(b.days)} · ${T.t12(b.time)}</p></div>${attPill(pc)}</div>
  <div class="card"><div class="card-h"><h3>${T.monthName(U.calM)}</h3><div class="seg" role="group" aria-label="Month">${months.slice().reverse().map(m => `<button type="button" data-act="calM" data-v="${m}" aria-pressed="${m === U.calM}">${T.monthShort(m)}</button>`).join('')}</div></div><div class="card-b" style="display:grid;gap:16px">${calendarHTML(U.calM, cal, b.days, b.off)}
  <div class="hstack" style="gap:16px;font-size:14px"><span>Present <b>${v.filter(x => x === 'P').length}</b></span><span>Late <b>${v.filter(x => x === 'L').length}</b></span><span>Absent <b>${v.filter(x => x === 'A').length}</b></span></div></div></div>
  <div class="note">${ic('bell')}<span>You get a notification in this app as soon as the coach marks ${esc(first(p.name))} absent or late.</span></div>`;
}
// more than one child: one line per child and the family total, so nothing is missed when switching tabs
function familyFees() {
  const k = kids(); if (k.length < 2) return '';
  const rows = k.map(x => { const ob = openBills(x), due = ob.filter(b => b.st !== 'verify').reduce((t, b) => t + b.amt, 0), chk = ob.some(b => b.st === 'verify'); return { x, due, chk }; }), tot = rows.reduce((t, r) => t + r.due, 0);
  return `<div class="card"><div class="card-h"><div><h3>All your children</h3><div class="sub">${tot ? inr(tot) + ' due in total' : 'Nothing due right now'}</div></div></div><div class="list">${rows.map(r => `<button type="button" class="row sx-row" data-act="child" data-p="${r.x.id}"><div class="who grow">${jersey(r.x)}<div><b>${esc(r.x.name)}</b><small>${esc(batch(r.x.batch).name)} · ${inr(r.x.fee)} a month</small></div></div>${r.due ? `<b class="tnum">${inr(r.due)}</b>` : r.chk ? '<span class="pill p-warn">Being checked</span>' : '<span class="pill p-ok">Paid</span>'}</button>`).join('')}</div></div>`;
}
function parentFees() {
  if (!kids().length) return noKids();
  const tabs = childTabs(); const p = player(U.child);
  const ob = openBills(p); const paid = (B.payments || []).filter(x => x.pid === p.id);
  return `${otherAcademies()}${tabs}<div><h2 style="font-size:24px">Fees</h2><p class="muted" style="margin-top:4px">${inr(p.fee)} a month · due on the ${ord(B.academy.dueDay)} · late fee ${inr(B.academy.lateFee)} after the ${ord(B.academy.lateAfter)}</p></div>
  ${feeCard(p, true)}
  ${familyFees()}
  <div class="note">${ic('rupee')}<span>Paid in cash to the coach or the office? That counts too. The academy marks it paid and you get a receipt here.</span></div>
  ${ob.length > 1 ? `<div class="card"><div class="card-h"><h3>Open bills</h3></div><div class="list">${ob.map(b => `<div class="row"><div class="grow"><b>${C.billName(b)}</b><small class="faint" style="display:block;font-size:12.5px">${b.st === 'verify' ? (b.utr ? 'Being checked · ID ' + esc(b.utr) : 'Being checked · screenshot sent') : b.old ? 'From earlier months' : b.st === 'overdue' ? 'Overdue' : 'Due ' + T.short(b.due)}</small></div><b class="tnum">${inr(b.amt)}</b>${b.st === 'verify' ? feePill('verify') : `<button class="btn btn-primary btn-sm" type="button" data-act="pay" data-p="${p.id}" data-m="${b.m}">Pay</button>`}</div>`).join('')}</div></div>` : ''}
  <div class="card"><div class="card-h"><h3>Past payments</h3></div><div class="list">${paid.length ? paid.map(x => `<div class="row"><div class="grow"><b>${C.billName(x)}</b><small class="faint" style="display:block;font-size:12.5px">Paid ${T.short(T.date(x.at))} · ${esc(x.via)} · ${x.receipt}</small></div><span class="tnum" style="font-weight:600">${inr(x.amt)}</span><button class="btn btn-quiet btn-sm" type="button" data-act="receipt" data-p="${p.id}" data-m="${x.m}" data-id="${esc(x.id || '')}" aria-label="Receipt ${x.receipt}">${ic('receipt')}</button></div>`).join('') : '<div class="empty">No payments yet.</div>'}</div></div>`;
}
function parentProgress() {
  if (!kids().length) return noKids();
  const tabs = childTabs(); const p = player(U.child), pr = B.progress[p.id];
  const st = statsFor(p.id);
  const badges = []; if (p.att === 100 && p.attN >= 4) badges.push('🏅 Full attendance this month'); if (st.g) badges.push(`${SPB(p.batch).em} ${st.g} ${SPB(p.batch).pt.toLowerCase()}`); if (st.potm) badges.push(`⭐ Player of the match ×${st.potm}`); if (pr && pr.scores[5] >= 5) badges.push('🤝 Team player');
  return `${tabs}<div><h2 style="font-size:24px">Progress card</h2><p class="muted" style="margin-top:4px">${pr ? `${T.monthName(pr.m || T.date(pr.at).slice(0, 7))} · by ${esc(pr.by)}` : 'The coach has not shared a card yet'}</p></div>
  ${pr ? `<div class="card glow"><div class="card-b" style="display:grid;gap:16px">${(pr.skills || SPB(p.batch).skills).map((s, i) => `<div class="skill"><span>${s}</span><span class="pips">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= pr.scores[i] ? 'on' : ''}"></i>`).join('')}</span><b class="tnum">${pr.scores[i]}/5</b></div>`).join('')}
  ${pr.note ? `<div class="divider"></div><div class="who" style="align-items:flex-start">${av(pr.by, 'sm')}<div><b>Coach's note</b><p class="muted" style="font-size:14px;margin-top:4px;white-space:normal">${esc(pr.note)}</p></div></div>` : ''}</div></div>` : `<div class="card"><div class="card-b">${empty('star', 'You get a notification when the coach shares the first progress card.')}</div></div>`}
  ${badges.length ? `<div class="card"><div class="card-h"><h3>Badges</h3></div><div class="card-b hstack" style="gap:10px">${badges.map(b => `<span class="pill p-brand plain" style="height:30px;font-size:13px">${b}</span>`).join('')}</div></div>` : ''}
  ${parentSport(p)}
  ${parentHealth(p)}`;
}
function parentHealth(p) {
  const m = p.med || {};
  return `<div class="card"><div class="card-h"><h3>Health & forms</h3><button class="btn btn-quiet btn-sm" type="button" data-act="editMed" data-p="${p.id}">Edit</button></div><div class="card-b" style="display:grid;gap:14px"><dl class="kv"><dt>Blood group</dt><dd>${esc(m.blood || 'Not added')}</dd><dt>Allergies</dt><dd>${esc(m.allergy || 'None')}</dd><dt>Note for coach</dt><dd>${esc(m.note || 'None')}</dd><dt>Emergency contact</dt><dd>${esc([m.ename, m.ephone].filter(Boolean).join(' · ') || 'Not added')}</dd></dl>
  <div class="divider"></div><span class="label">Forms</span><div class="list bleed-x">${B.docs.map(([k, l]) => { const d = (p.docs || {})[k]; return `<div class="row"><div class="grow"><b style="font-size:14px">${l}</b><small class="faint" style="display:block;font-size:12.5px">${d ? 'Added ' + T.short(T.date(d.at)) + (d.name ? ' · ' + esc(d.name) : '') : 'Not added yet'}</small></div>${d ? `<span class="pill p-ok">Added</span>${d.file ? `<a class="btn btn-quiet btn-sm" href="/api/file/${d.file}" target="_blank" rel="noopener">View</a>` : ''}` : `<label class="btn btn-ghost btn-sm" style="cursor:pointer">${ic('down')}Upload<input type="file" accept="image/*,application/pdf" data-up="${k}" data-p="${p.id}" style="position:absolute;width:1px;height:1px;opacity:0"></label>`}</div>`; }).join('')}</div></div></div>`;
}

/* ---------- offers (1.8.0): owner/manager send, parents see + get a phone notification ---------- */
const PUSH = {
  ios: () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  app: () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true,
  can: () => !WINAPP && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  key: k => { const s = atob(k.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((k.length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); },
  async check() {
    let st;
    if (!LIVE) st = 'demo';
    else if (!PUSH.can()) st = PUSH.ios() && !PUSH.app() ? 'ios' : 'unsupported';
    else if (Notification.permission === 'denied') st = 'denied';
    else { try { const r = await navigator.serviceWorker.getRegistration(); const s = r && await r.pushManager.getSubscription(); st = s ? 'on' : 'off'; } catch (_) { st = 'off'; } }
    if (U.push !== st) { U.push = st; if (B && B.me.role === 'parent') rerender(); }
    return st;
  },
  async on() {
    if (!LIVE) { await act('offer.mute', { off: false }, { quiet: true }); toast('Offer notifications are on. On the real app your phone also rings for each new offer.'); return; }
    if (!PUSH.can()) { await PUSH.check(); return toast(PUSH.ios() ? 'On iPhone, add the app to your Home Screen first, then open it from there.' : WINAPP ? 'Turn this on from your phone, so your phone rings for each new offer.' : 'This browser cannot show notifications. Try Chrome.'); }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { await PUSH.check(); return toast(perm === 'denied' ? 'Notifications are blocked. Allow them for this site in your browser settings.' : 'Notifications not turned on'); }
      const reg = await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready);
      let sub = await reg.pushManager.getSubscription();
      if (!sub) { try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH.key(B.pushKey) }); } catch (e) { const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH.key(B.pushKey) }); } }
      await LiveAPI.req('/api/push/sub', { sub: sub.toJSON() });
      await act('offer.mute', { off: false }, { quiet: true });
      await PUSH.check(); toast('Done. This phone gets a notification for every new offer.');
    } catch (e) { await PUSH.check(); fail(e); }
  },
  async off() {
    await act('offer.mute', { off: true }, { quiet: true });
    if (LIVE && PUSH.can()) { try { const r = await navigator.serviceWorker.getRegistration(); const s = r && await r.pushManager.getSubscription(); if (s) { await LiveAPI.req('/api/push/unsub', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } } catch (_) {} }
    await PUSH.check(); toast('Offer notifications are off. You still see offers on this page.');
  }
};
function offerPrice(o, big) {
  if (o.price == null) return '';
  return `<div class="hstack" style="gap:10px;align-items:baseline;flex-wrap:wrap"><span class="disp tnum" style="font-size:${big ? 34 : 26}px">${inr(o.price)}</span>${o.was != null ? `<s class="faint tnum" style="font-size:15px">${inr(o.was)}</s><span class="pill p-ok plain">Save ${inr(o.was - o.price)}</span>` : ''}</div>`;
}
const offerUntil = o => o.until ? (o.until === B.today ? 'Last day today' : 'Till ' + T.dayShort(o.until)) : 'No end date';
function offerNotif(compact) {
  if (U.push === undefined && !U.pushCk) { U.pushCk = true; PUSH.check(); }
  const st = U.push || 'off', muted = B.offerMuted;
  const on = !muted && (st === 'on' || st === 'demo');
  if (compact && (on || muted || st === 'unsupported' || localStorage.getItem('vf-offer-nudge'))) return '';
  let msg, btn = '';
  if (on) { msg = '<b>Offer notifications are on.</b> This phone gets a notification for every new offer.'; btn = `<button class="btn btn-ghost btn-sm" type="button" data-act="offerOff">Turn off</button>`; }
  else if (st === 'ios' && !muted) msg = '<b>Get offers on your iPhone:</b> tap Share, then <b>Add to Home Screen</b>. Open Veyra Academy from your home screen and turn on notifications here.';
  else if (st === 'unsupported' && !muted) { msg = 'This browser cannot show notifications. Open the app in Chrome to get offers on your phone. Offers still show on this page.'; btn = `<button class="btn btn-quiet btn-sm" type="button" data-act="offerOff">Hide offers from my bell</button>`; }
  else if (st === 'denied' && !muted) { msg = '<b>Notifications are blocked</b> for this site. Allow them in your browser settings (tap the lock next to the address), then tap Turn on.'; btn = `<button class="btn btn-primary btn-sm" type="button" data-act="offerOn">Turn on</button>`; }
  else if (muted) { msg = '<b>Offer notifications are off.</b> You still see offers on this page.'; btn = `<button class="btn btn-primary btn-sm" type="button" data-act="offerOn">Turn on</button>`; }
  else { msg = '<b>Get offers on your phone.</b> Camps, fee discounts and kit sales from the academy, as soon as they come out.'; btn = `${compact ? `<button class="btn btn-quiet btn-sm" type="button" data-act="offerNudge">Not now</button>` : ''}<button class="btn btn-primary btn-sm" type="button" data-act="offerOn">${ic('bell')}Turn on</button>`; }
  return `<div class="banner offer-notif ${on ? '' : 'warn'}">${ic('bell')}<span class="grow">${msg}</span>${btn ? `<span class="hstack" style="gap:8px">${btn}</span>` : ''}</div>`;
}
function offerCard(o) {
  return `<div class="card offer-card"><div class="card-b" style="display:grid;gap:12px"><div class="between" style="gap:8px;flex-wrap:wrap"><span class="pill p-brand plain">${ic('gift')}${esc(C.offerKind(o.kind))}</span><span class="faint" style="font-size:13px">${offerUntil(o)}</span></div>
  <b style="font-size:19px;line-height:1.3">${esc(o.title)}</b>${o.body ? `<p class="muted" style="font-size:14.5px;white-space:pre-line">${esc(o.body)}</p>` : ''}${offerPrice(o, true)}
  <div class="between" style="gap:10px;flex-wrap:wrap"><small class="faint" style="font-size:12.5px">From ${esc(o.by)} · ${when(o.at)}</small><button class="btn ${o.mine ? 'btn-ghost' : 'btn-primary'}" type="button" data-act="offerInt" data-id="${o.id}">${o.mine ? ic('ok') + 'Interested · undo' : 'I\'m interested'}</button></div>
  ${o.mine ? '<p class="faint" style="font-size:13px">The academy has your name and will get in touch.</p>' : ''}</div></div>`;
}
function parentOffers() {
  const L = B.offers || [];
  return `<div><h2 style="font-size:24px">Offers</h2><p class="muted" style="margin-top:4px">Camps, fee discounts and kit sales from ${esc(B.academy.name)}.</p></div>
  ${offerNotif(false)}
  ${L.length ? L.map(offerCard).join('') : `<div class="card"><div class="card-b">${empty('gift', 'No offers right now. When the academy sends one, it shows here' + (B.offerMuted ? '.' : ' and your phone gets a notification.'))}</div></div>`}`;
}
function parentOfferHome() {
  const L = B.offers || []; const nudge = offerNotif(true);
  if (!L.length) return nudge;
  const o = L[0];
  return `<div class="card offer-card"><div class="card-h"><h3 class="hstack" style="gap:8px">${ic('gift')}Offer from the academy</h3><a class="btn btn-quiet btn-sm" href="#parent-offers">${L.length > 1 ? 'All ' + L.length : 'Open'}</a></div><div class="card-b" style="display:grid;gap:10px"><b style="font-size:17px">${esc(o.title)}</b>${offerPrice(o)}<small class="faint" style="font-size:13px">${esc(C.offerKind(o.kind))} · ${offerUntil(o)}</small></div></div>${nudge}`;
}
function offersView() {
  const L = B.offers || []; const live = L.filter(o => o.live);
  const multi = MULTI(); const toOpts = [['all', 'All parents']].concat(multi ? C.sportsUsed(ACX()).map(k => ['sport:' + k, C.spName(ACX(), k) + ' parents (all ' + C.spName(ACX(), k).toLowerCase() + ' batches)']) : []).concat(B.batches.map(b => [b.id, b.name + ' parents']));
  const phones = B.offerPhones;
  const stat = (l, v, d) => `<div class="card kpi"><span class="label">${l}</span><span class="v">${v}</span><span class="d">${d}</span></div>`;
  return `<div class="page-head"><div><h2>Offers</h2><p>Send a fee discount, holiday camp or kit sale. Parents get a phone notification and see it in their app.</p></div></div>
  <div class="kpis">${stat('Live offers', live.length, L.length - live.length ? (L.length - live.length) + ' ended' : 'Nothing ended yet')}${stat('Interested parents', live.reduce((t, o) => t + o.int.length, 0), 'On live offers')}${stat('Phone alerts on', phones == null ? '—' : phones, phones == null ? 'Shows on the real app' : 'Parents who turned them on')}${stat('Alerts turned off', B.offerMutedN || 0, 'Still see offers in the app')}</div>
  <div class="card"><div class="card-h"><h3>New offer</h3>${ic('gift')}</div><form class="card-b" id="offerForm" style="display:grid;gap:14px">
    <div class="grid g2">${SEL('of-k', 'Type', C.OFFER_KINDS, 'camp')}${SEL('of-to', 'Send to', toOpts, 'all')}</div>
    <label class="field" for="of-t"><span>Title</span><input class="input" id="of-t" maxlength="80" placeholder="e.g. Christmas holiday camp, 5 days" required></label>
    <label class="field" for="of-b"><span>Details</span><textarea class="textarea" id="of-b" maxlength="1000" placeholder="Dates, timings, age group, what is included, how to pay"></textarea></label>
    <div class="grid g3">${F('of-p', 'Offer price ₹ (optional)', '', { im: 'numeric', ph: 'e.g. 3500' })}${F('of-w', 'Regular price ₹ (optional)', '', { im: 'numeric', ph: 'e.g. 4500' })}<label class="field" for="of-u"><span>Last day (optional)</span><input class="input" id="of-u" type="date" min="${B.today}"></label></div>
    <div class="between" style="gap:12px;flex-wrap:wrap"><span class="faint" style="font-size:13px;flex:1;min-width:220px">Parents see it in Offers straight away. Phones with offer alerts on get a notification. No email is sent.</span><button class="btn btn-primary" type="submit" ${B.plan.active ? '' : 'disabled'}>${ic('megaphone')}Send offer</button></div></form></div>
  <div class="card"><div class="card-h"><h3>Your offers</h3><span class="faint mono" style="font-size:12px">${L.length}</span></div><div class="list">${L.length ? L.map(o => `<div class="notice offer-row"><div class="hstack" style="gap:8px;flex-wrap:wrap"><span class="pill p-brand plain">${esc(C.offerKind(o.kind))}</span>${o.live ? '<span class="pill p-ok">Live</span>' : `<span class="pill p-mute">${o.ended ? 'Ended' : 'Expired'}</span>`}<span>${when(o.at)} · ${esc(o.toName)} · ${esc(o.by)}</span></div>
    <b>${esc(o.title)}</b>${o.body ? `<p style="white-space:pre-line">${esc(o.body)}</p>` : ''}${offerPrice(o)}
    <div class="hstack" style="gap:8px;flex-wrap:wrap;margin-top:4px"><span class="faint" style="font-size:13px">${o.until ? 'Till ' + T.dayShort(o.until) : 'No end date'} · ${o.reach} player${o.reach === 1 ? '' : 's'}</span><span style="margin-left:auto" class="hstack offer-btns"><button class="btn ${o.int.length ? 'btn-ghost' : 'btn-quiet'} btn-sm" type="button" data-act="offerWho" data-id="${o.id}">${ic('players')}${o.int.length} interested</button>${o.live ? `<button class="btn btn-quiet btn-sm" type="button" data-act="offerEnd" data-id="${o.id}">End now</button>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="offerDel" data-id="${o.id}">Remove</button></span></div></div>`).join('') : `<div class="card-b">${empty('gift', 'No offers yet. Your first one could be a holiday camp or a discount for paying 3 months together.')}</div>`}</div></div>`;
}

/* ---------- football modules ---------- */
const us = () => first(B.academy.name) + ' ' + (B.academy.name.split(' ')[1] || '');
const resPill = m => { if (!m.score) return '<span class="pill p-mute plain">Upcoming</span>'; const [a, b] = m.score; return a > b ? `<span class="pill p-ok plain tnum">W ${a}–${b}</span>` : a < b ? `<span class="pill p-bad plain tnum">L ${a}–${b}</span>` : `<span class="pill p-warn plain tnum">D ${a}–${b}</span>`; };
const tPill = t => ({ ongoing: '<span class="pill p-ok">On now</span>', upcoming: '<span class="pill p-info">Coming up</span>', done: '<span class="pill p-mute">Finished</span>' }[tStatus(t)]);
function statsFor(pid) { let g = 0, a = 0, mp = 0, potm = 0; B.tournaments.forEach(t => t.matches.forEach(m => { if (!m.score) return; if (t.squad.includes(pid)) mp++; (m.scorers || []).forEach(([p, n]) => { if (p === pid) g += n; }); (m.assists || []).forEach(([p, n]) => { if (p === pid) a += n; }); if (m.potm === pid) potm++; })); return { g, a, mp, potm }; }
function canEditT(t) { const r = B.me.role; return r === 'admin' || r === 'manager' || (r === 'coach' && B.myBatches.includes(t.batch)); }
function tournamentsView(role) {
  const list = role === 'coach' ? B.tournaments.filter(t => !t.batch || B.myBatches.includes(t.batch)) : B.tournaments;
  if (!list.some(t => t.id === U.tourn)) U.tourn = (list.find(t => tStatus(t) !== 'done') || list[0] || {}).id;
  const t = list.find(x => x.id === U.tourn);
  return `<div class="page-head"><div><h2>${role === 'coach' ? 'Matches' : 'Tournaments & matches'}</h2><p>Squads, fixtures, results, scorers and certificates.</p></div>${role === 'admin' || role === 'manager' ? `<button class="btn btn-primary" type="button" data-act="newTourn">${ic('plus')}New tournament</button>` : ''}</div>
  ${list.length ? `<div class="grid g3">${list.map(x => { const played = x.matches.filter(m => m.score); const w = played.filter(m => m.score[0] > m.score[1]).length;
    return `<button class="tcard ${U.tourn === x.id ? 'on' : ''}" type="button" data-act="tourn" data-v="${x.id}" aria-pressed="${U.tourn === x.id}"><div class="between"><span class="label">${esc(x.cat)}${x.batch ? ' · ' + esc(batch(x.batch).name) : MULTI() ? ' · ' + esc(SPT(x).name) : ''}</span>${tPill(x)}</div><b class="tname">${esc(x.name)}</b><small class="faint">${x.start === x.end ? T.full(x.start) : T.short(x.start) + ' to ' + T.full(x.end)}<br>${esc(x.venue)}</small>
      <div class="tmeta"><span><b class="tnum">${x.squad.length}</b> in squad</span><span><b class="tnum">${played.length}</b> played</span><span><b class="tnum">${w}</b> won</span>${x.result ? `<span class="pill p-brand plain">${ic('trophy')}${esc(x.result)}</span>` : ''}</div></button>`; }).join('')}</div>${t ? tournDetail(t) : ''}`
    : `<div class="card"><div class="card-b">${empty('trophy', role === 'coach' ? 'No tournaments for your batches yet.' : 'No tournaments yet. Add one to pick a squad and record results.', role === 'admin' || role === 'manager' ? `<button class="btn btn-primary btn-sm" type="button" data-act="newTourn">${ic('plus')}New tournament</button>` : '')}</div></div>`}`;
}
function tournDetail(t) {
  const ed = canEditT(t), am = B.me.role === 'admin' || B.me.role === 'manager';
  const sq = t.squad.map(pid => ({ p: player(pid), ...statsFor(pid) })).filter(x => x.p).sort((a, b) => b.g - a.g || b.a - a.a);
  const played = t.matches.filter(m => m.score); const gf = played.reduce((s, m) => s + m.score[0], 0), ga = played.reduce((s, m) => s + m.score[1], 0);
  return `<div class="grid g-main">
  <div class="stack"><div class="card glow"><div class="card-h"><div><h3>${esc(t.name)}</h3><div class="sub">${esc(t.format || t.cat)}${t.entry ? ' · entry ' + inr(t.entry) : ''}</div></div><div class="hstack">${am ? `<button class="btn btn-quiet btn-sm" type="button" data-act="editTourn" data-v="${t.id}">Edit</button><button class="btn btn-ghost btn-sm" type="button" data-act="addMatch">${ic('plus')}Add match</button>` : ''}</div></div>
    <div class="list">${t.matches.length ? t.matches.map(m => `<div class="fx"><div class="fx-d"><b>${T.short(m.date)}</b><small>${C.DOW[T.dow(m.date)]}${m.time ? ' · ' + T.t12(m.time) : ''}</small></div>
      <div class="fx-m"><div class="fx-teams"><span>${esc(us())}</span><span class="fx-score tnum">${m.score ? `${m.score[0]}<i>–</i>${m.score[1]}` : '<i>vs</i>'}</span><span>${esc(m.vs)}</span></div><small class="faint">${esc(m.venue)}${m.scorers && m.scorers.length ? ` · ${SPT(t).em} ${m.scorers.map(([p, n]) => esc(first((player(p) || { name: '?' }).name)) + (n > 1 ? ' ×' + n : '')).join(', ')}` : ''}</small></div>
      <div class="fx-r">${resPill(m)}${ed && t.squad.length ? `<button class="btn ${m.score ? 'btn-quiet' : 'btn-primary'} btn-sm" type="button" data-act="result" data-m="${m.id}">${m.score ? 'Edit' : 'Add result'}</button>` : ''}${ed && m.score && t.squad.length ? `<button class="btn btn-quiet btn-sm" type="button" data-act="sxStats" data-m="${m.id}" title="Player stats">${ic('chart')}<span class="hide-sm">Stats</span></button>` : ''}${m.potm && player(m.potm) ? `<button class="btn btn-quiet btn-sm" type="button" data-act="cert" data-p="${m.potm}" data-m="${m.id}" title="Player of the match certificate">${ic('star')}<span class="hide-sm">${esc(first(player(m.potm).name))}</span></button>` : ''}</div></div>`).join('') : '<div class="empty">No matches added yet.</div>'}</div>
    ${played.length ? `<div class="card-f" style="justify-content:flex-start;gap:8px 16px;font-size:14px;flex-wrap:wrap"><span>Won <b>${played.filter(m => m.score[0] > m.score[1]).length}</b></span><span>Drawn <b>${played.filter(m => m.score[0] === m.score[1]).length}</b></span><span>Lost <b>${played.filter(m => m.score[0] < m.score[1]).length}</b></span><span>${SPT(t).pt} <b>${gf}–${ga}</b></span>${am ? `<button class="btn btn-quiet btn-sm" type="button" data-act="tournResult" data-v="${t.id}" style="margin-left:auto">${t.result ? 'Final place: ' + esc(t.result) : 'Add final place'}</button>` : ''}</div>` : ''}</div></div>
  <div class="stack"><div class="card"><div class="card-h"><div><h3>Squad</h3><div class="sub">${t.squad.length} players picked</div></div>${ed ? `<button class="btn btn-ghost btn-sm" type="button" data-act="squad">${ic('players')}Pick squad</button>` : ''}</div>
    <div class="list">${sq.length ? sq.map(x => `<div class="row"><div class="who grow">${jersey(x.p)}<div><b>${esc(x.p.name)}</b><small>${x.mp} played${x.potm ? ` · ${x.potm}× player of the match` : ''}</small></div></div><span class="stat-chip" title="${SPT(t).pt}">${SPT(t).em} <b class="tnum">${x.g}</b></span>${ASSISTS(C.tournSport(ACX(), t)) ? `<span class="stat-chip" title="Assists">🅰 <b class="tnum">${x.a}</b></span>` : ''}</div>`).join('') : '<div class="empty">No squad picked yet.</div>'}</div></div></div></div>`;
}
function trainingView(role) {
  const ids = role === 'coach' ? B.myBatches : B.batches.map(b => b.id);
  if (!ids.length) return `<div class="page-head"><div><h2>Training plan</h2></div></div><div class="card"><div class="card-b">${empty('whistle', role === 'coach' ? 'You have no batches yet.' : 'Add a batch first.')}</div></div>`;
  if (!ids.includes(U.planB)) U.planB = ids[0];
  const b = batch(U.planB), saved = B.plans[U.planB] || { focus: '', note: '', drills: [] };
  const ed = U.planEdit && U.planEdit.b === U.planB ? U.planEdit : null; const pl = ed || saved;
  const dr = id => B.drills.find(d => d.id === id) || { name: 'Removed drill', cat: '', mins: 0 };
  let t = 0; const total = pl.drills.reduce((s, id) => s + (dr(id).mins || 0), 0) + 5;
  const can = role !== 'coach' || B.myBatches.includes(U.planB);
  return `<div class="page-head"><div><h2>Training plan</h2><p>${role === 'coach' ? 'Your plan for each batch. Change it any time.' : 'Coaches see this on their phone before the session.'}</p></div>${can ? (ed ? `<div class="hstack"><button class="btn btn-ghost" type="button" data-act="planCancel">Cancel</button><button class="btn btn-primary" type="button" data-act="planSave">${ic('ok')}Save and share</button></div>` : `<button class="btn btn-primary" type="button" data-act="planEdit">${ic('whistle')}Edit plan</button>`) : ''}</div>
  ${batchPicker(U.planB, ids, 'pickPlan')}
  <div class="grid g-main"><div class="card glow"><div class="card-h"><div>${ed ? `<label class="field" for="pl-focus"><span>Focus this week</span><input class="input" id="pl-focus" value="${esc(ed.focus)}" placeholder="e.g. Passing and moving"></label>` : `<h3>${esc(b.name)} · ${esc(pl.focus || 'No plan yet')}</h3><div class="sub">${C.daysText(b.days)} · ${T.t12(b.time)} · ${esc(coachName(b))}${saved.at ? ' · updated ' + when(saved.at) : ''}</div>`}</div><span class="pill p-brand plain mono">${total} MIN</span></div>
    <div class="list">${pl.drills.map((id, k) => { const d = dr(id); const st = t; t += d.mins || 0; return `<div class="drill"><span class="drill-t mono">${String(st).padStart(2, '0')}′</span><div class="grow" style="min-width:0"><b>${esc(d.name)}</b><small class="faint">${esc(d.cat)} · ${d.mins} min</small></div>${ed ? `<div class="hstack" style="flex-wrap:nowrap">${k ? `<button class="btn btn-quiet btn-sm" type="button" data-act="drillUp" data-i="${k}" aria-label="Move up">↑</button>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="drillDel" data-i="${k}" aria-label="Remove">${ic('x')}</button></div>` : `<span class="pill p-mute plain">${k + 1}</span>`}</div>`; }).join('')}
    <div class="drill"><span class="drill-t mono">${String(t).padStart(2, '0')}′</span><div class="grow"><b>Cool-down and team talk</b><small class="faint">5 min</small></div></div></div>
    <div class="card-f" style="justify-content:flex-start">${ed ? `<label class="field" for="pl-note" style="width:100%"><span>Note for the coach</span><input class="input" id="pl-note" value="${esc(ed.note)}"></label>` : pl.note ? `<span class="note" style="width:100%">${ic('whistle')}<span>${esc(pl.note)}</span></span>` : ''}</div></div>
  <div class="card"><div class="card-h"><div><h3>Drill library</h3>${MULTI() ? `<div class="sub">${SPB(U.planB).em} ${esc(SPB(U.planB).name)} drills for ${esc(b.name)}</div>` : ''}</div><button class="btn btn-quiet btn-sm" type="button" data-act="newDrill">${ic('plus')}New</button></div><div class="list">${C.drillsForBatch(ACX(), B.drills, U.planB).map(d => `<div class="row"><div class="grow" style="min-width:0"><b style="font-size:14px">${esc(d.name)}</b><small class="faint" style="display:block;font-size:12.5px">${esc(d.cat)} · ${d.mins} min</small></div>${can ? `<button class="btn btn-quiet btn-sm" type="button" data-act="addDrill" data-id="${d.id}" aria-label="Add ${esc(d.name)}">${ic('plus')}</button>` : ''}</div>`).join('')}</div></div></div>`;
}
function healthView() {
  const inj = B.injuries; const role = B.me.role;
  const missing = B.players.filter(p => B.docs.some(([k]) => !(p.docs || {})[k]));
  const med = B.players.filter(p => p.med && (p.med.blood || p.med.allergy || p.med.note));
  return `<div class="page-head"><div><h2>Health & documents</h2><p>Injuries, medical notes and the forms you need from each family.</p></div><button class="btn btn-primary" type="button" data-act="logInjury">${ic('plus')}Log an injury</button></div>
  <div class="kpis">${[['Out injured', inj.filter(i => i.status === 'out').length, 'Coach is told not to play them'], ['Light training', inj.filter(i => i.status === 'light').length, 'No contact drills'], ['Missing forms', missing.length, 'players'], ['Allergies on file', B.players.filter(p => p.med && p.med.allergy).length, 'Coaches see these']].map(([l, v, d]) => `<div class="card kpi"><span class="label">${l}</span><span class="v">${v}</span><span class="d">${d}</span></div>`).join('')}</div>
  <div class="grid g2 g2-wide"><div class="card glow"><div class="card-h"><h3>Injury list</h3></div><div class="list">${inj.length ? inj.map(i => { const p = player(i.pid); if (!p) return ''; return `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(i.what)} · since ${T.short(i.since)}</small></div></div><select class="select select-sm" data-inj="${i.id}" aria-label="Status for ${esc(p.name)}" style="width:auto"><option value="out" ${i.status === 'out' ? 'selected' : ''}>Out</option><option value="light" ${i.status === 'light' ? 'selected' : ''}>Light training</option><option value="fit" ${i.status === 'fit' ? 'selected' : ''}>Fit again</option></select></div>`; }).join('') : '<div class="empty">No injuries. Good news.</div>'}</div></div>
  <div class="card"><div class="card-h"><h3>Medical notes</h3><span class="faint" style="font-size:12.5px">Blood group · allergy</span></div><div class="list">${med.length ? med.map(p => `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(p.med.note || 'No notes')}</small></div></div>${p.med.blood ? `<span class="pill p-mute plain mono">${esc(p.med.blood)}</span>` : ''}${p.med.allergy ? `<span class="pill p-warn plain">${esc(p.med.allergy)}</span>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="editMed" data-p="${p.id}">Edit</button></div>`).join('') : '<div class="empty">Parents add these in their app.</div>'}</div></div></div>
  <div class="card"><div class="card-h"><div><h3>Documents</h3><div class="sub">Parents upload these in their app. Tap a cross to mark a paper copy as received.</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="askDocs" ${missing.length ? '' : 'disabled'}>${ic('mail')}Ask ${missing.length} parent${missing.length === 1 ? '' : 's'}</button></div>
  ${B.players.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Player</th>${B.docs.map(([, l]) => `<th class="c">${l}</th>`).join('')}</tr></thead><tbody>${B.players.map(p => `<tr><td><div class="who">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)}</small></div></div></td>${B.docs.map(([k, l]) => { const d = (p.docs || {})[k]; return `<td class="c">${d ? (d.file ? `<a class="tick ok" href="/api/file/${d.file}" target="_blank" rel="noopener" title="Open ${l}">${ic('ok')}</a>` : `<button class="tick ok" type="button" data-act="docToggle" data-p="${p.id}" data-k="${k}" data-on="1" title="${l}: received. Tap to undo." style="border:0;cursor:pointer">${ic('ok')}</button>`) : `<button class="tick no" type="button" data-act="docToggle" data-p="${p.id}" data-k="${k}" title="${l}: missing. Tap when you get a paper copy." style="border:0;cursor:pointer">${ic('x')}</button>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : `<div class="card-b">${empty('copy', 'No players yet.')}</div>`}</div>`;
}
function kitView() {
  const low = B.kit.filter(k => k.have < k.min);
  return `<div class="page-head"><div><h2>Kit & equipment</h2><p>Stock at all grounds. Low items turn red.</p></div><button class="btn btn-primary" type="button" data-act="addStock">${ic('plus')}Add item</button></div>
  ${low.length ? `<div class="note warn-note">${ic('bell')}<span><b>${low.length} item${low.length === 1 ? ' is' : 's are'} running low:</b> ${low.map(k => esc(k.name)).join(', ')}.</span></div>` : ''}
  <div class="grid g2 g2-wide"><div class="card"><div class="card-h"><h3>Stock</h3><span class="faint" style="font-size:12.5px">In stock / keep at least</span></div><div class="list">${B.kit.length ? B.kit.map(k => `<div class="row"><div class="grow" style="min-width:0"><button type="button" data-act="editStock" data-id="${k.id}" style="all:unset;cursor:pointer;font-weight:600;font-size:14px">${esc(k.name)}</button><span class="stock"><i style="width:${Math.min(100, k.have / Math.max(k.min * 2, 1) * 100)}%;background:${k.have < k.min ? 'var(--bad)' : 'var(--brand)'}"></i></span></div><b class="tnum" style="min-width:64px;text-align:right;${k.have < k.min ? 'color:var(--bad)' : ''}">${k.have}<span class="faint" style="font-weight:500"> / ${k.min}</span></b><div class="qty"><button type="button" data-act="qty" data-id="${k.id}" data-d="-1" aria-label="One less ${esc(k.name)}">−</button><button type="button" data-act="qty" data-id="${k.id}" data-d="1" aria-label="One more ${esc(k.name)}">+</button></div></div>`).join('') : `<div class="empty">No items yet. Add balls, cones, bibs and kit.</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>Kit given to players</h3><span class="faint" style="font-size:12.5px">${Object.keys(B.kitGiven).filter(id => player(id)).length} of ${B.players.length}</span></div><div class="list">${B.players.length ? B.players.map(p => { const g = B.kitGiven[p.id]; return `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${g ? 'Size ' + esc(g.size) + ' · given ' + T.short(T.date(g.at)) : 'Not given yet'}</small></div></div>${g ? `<button class="btn btn-quiet btn-sm" type="button" data-act="kitUndo" data-p="${p.id}">Undo</button><span class="pill p-ok">Given</span>` : `<button class="btn btn-ghost btn-sm" type="button" data-act="giveKit" data-p="${p.id}">Mark given</button>`}</div>`; }).join('') : '<div class="empty">No players yet.</div>'}</div></div></div>`;
}
function moneyView() {
  const M = B.month; const inM = x => T.date(x.at).slice(0, 7) === M;
  const received = (B.payments || []).filter(inM).reduce((s, x) => s + x.amt, 0);
  const exps = B.expenses.filter(x => x.date.slice(0, 7) === M); const exp = exps.reduce((s, x) => s + x.amt, 0);
  const sal = B.staff.reduce((s, x) => s + (x.sal ? x.sal.amt : 0), 0); const salPaid = B.staff.reduce((s, x) => s + (x.sal && x.sal.paid ? x.sal.paid.amt : 0), 0);
  return `<div class="page-head"><div><h2>Expenses & salaries</h2><p>${T.monthName(M)} · what came in and what went out.</p></div><button class="btn btn-primary" type="button" data-act="addExp">${ic('plus')}Add expense</button></div>
  <div class="kpis">${(() => { const left = received - salPaid - exp; return [['Fees received', inr(received), 'var(--ok)', 'so far this month'], ['Salaries paid', inr(salPaid), 'var(--ink)', `of ${inr(sal)} this month`], ['Expenses', inr(exp), 'var(--bad)', ''], ['Left over so far', inr(left), left >= 0 ? 'var(--brand)' : 'var(--bad)', 'fees in, minus what you paid out']]; })().map(([l, v, c, sub]) => `<div class="card kpi"><span class="label">${l}</span><span class="v" style="color:${c}">${v}</span>${sub ? `<span class="faint" style="font-size:12px">${sub}</span>` : ''}</div>`).join('')}</div>
  <div class="grid g2 g2-wide"><div class="card glow"><div class="card-h"><div><h3>Coach & staff salaries</h3><div class="sub">Per-day pay is worked out from attendance · ${inr(salPaid)} paid</div></div><span class="pill p-warn plain">${B.staff.filter(s => s.sal && !s.sal.paid && s.sal.amt).length} to pay</span></div><div class="list">${B.staff.length ? B.staff.map(s => `<div class="row"><div class="who grow">${av(s.name, 'sm')}<div><b>${esc(s.name)}</b><small${s.sal.by ? ' class="wrap-ok"' : ''}>${esc(s.sal.how)} · ${s.sal.days}/${s.sal.of} days${s.sal.leave ? ` · ${s.sal.leave} leave${s.sal.paidLeave ? ` (${s.sal.paidLeave} paid)` : ''}` : ''}${s.sal.cut ? ` · −${inr(s.sal.cut)} unpaid leave` : ''}${s.sal.paid && s.sal.paid.note ? ' · ' + esc(s.sal.paid.note) : ''}</small></div></div><b class="tnum">${inr(s.sal.paid ? s.sal.paid.amt : s.sal.amt)}</b>${s.sal.paid ? `<button class="pill p-ok" type="button" data-act="paySal" data-s="${s.id}" title="Tap to undo" style="border:0;cursor:pointer">Paid</button>` : `<button class="btn btn-primary btn-sm" type="button" data-act="salModal" data-s="${s.id}">Mark paid</button>`}</div>`).join('') : '<div class="empty">No staff yet.</div>'}</div></div>
  <div class="card"><div class="card-h"><h3>Expenses</h3><span class="faint mono" style="font-size:12px">${inr(exp)}</span></div><div class="list">${exps.length ? exps.map(x => `<div class="row"><div class="grow" style="min-width:0"><b style="font-size:14px">${esc(x.what)}</b><small class="faint" style="display:block;font-size:12.5px">${esc(x.cat)} · ${T.short(x.date)}</small></div><b class="tnum">${inr(x.amt)}</b><button class="btn btn-quiet btn-sm" type="button" data-act="delExp" data-id="${x.id}" aria-label="Remove ${esc(x.what)}">${ic('x')}</button></div>`).join('') : '<div class="empty">No expenses this month.</div>'}</div></div></div>`;
}
function groundsView() {
  const role = B.me.role;
  if (!B.grounds.some(g => g.id === U.ground)) U.ground = (B.grounds[0] || {}).id;
  const g = U.ground; const days = []; for (let i = 0; i < 7; i++) days.push(T.add(B.today, i));
  const times = [...new Set(['06:30', '07:30', '08:30', '17:30', '18:30', ...B.batches.filter(b => b.ground === g).map(b => b.time), ...B.bookings.filter(b => b.gid === g).map(b => b.time)])].sort();
  const cell = (d, s) => { const b = B.batches.find(b => b.ground === g && b.time === s && C.isOn(b, d)); if (b) return `<td><span class="slot" style="--c:${TINT[b.tint]}">${esc(b.name)}</span></td>`;
    const k = B.bookings.find(x => x.gid === g && x.date === d && x.time === s); if (k) return `<td><button class="slot" type="button" style="--c:var(--brand);cursor:pointer" data-act="unbook" data-id="${k.id}" title="${esc(k.what)} · tap to remove">${esc(k.what)}</button></td>`;
    return `<td><button class="slot free" type="button" data-act="book" data-d="${d}" data-t="${s}">Free</button></td>`; };
  return `<div class="page-head"><div><h2>${VN(1)}</h2><p>Which batch is on which ${VN(0, 1)} this week. Tap a free slot to book it.</p></div><div class="hstack">${B.grounds.length > 4 ? `<select class="select" id="groundSel" aria-label="${VN()}" style="max-width:320px">${B.grounds.map(x => `<option value="${x.id}" ${g === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : B.grounds.length > 1 ? `<div class="seg" role="group" aria-label="${VN()}">${B.grounds.map(x => `<button type="button" data-act="ground" data-v="${x.id}" aria-pressed="${g === x.id}">${esc(x.name.split(',')[0])}</button>`).join('')}</div>` : ''}${role === 'admin' ? `<button class="btn btn-ghost" type="button" data-act="addGround">${ic('plus')}${VN()}</button>` : ''}</div></div>
  ${B.grounds.length ? `<div class="card glow"><div class="card-h"><div><h3>${esc(ground(g).name)}</h3><div class="sub">Next 7 days</div></div>${role === 'admin' ? `<button class="btn btn-quiet btn-sm" type="button" data-act="editGround" data-v="${g}">Edit</button>` : ''}</div><div class="table-wrap"><table class="t grid-t"><thead><tr><th>Time</th>${days.map(d => `<th class="c">${d === B.today ? 'Today' : C.DOW[T.dow(d)] + ' ' + +d.slice(8)}</th>`).join('')}</tr></thead><tbody>${times.map(s => `<tr><td class="mono" style="font-size:12.5px">${T.t12(s)}</td>${days.map(d => cell(d, s)).join('')}</tr>`).join('')}</tbody></table></div></div>` : ''}
  <div class="note">${ic('pin')}<span>Bookings show up for coaches and the manager straight away.</span></div>`;
}

/* ---------- screens per app ---------- */
const VIEWS = {
  admin: { sport: () => sportView('admin'), offers: offersView, home: adminHome, admissions: admissionsView, players: () => playersView('admin'), batches: () => batchesView('admin'), attendance: () => attendanceView('admin'), fees: feesView, reminders: remindersView, staff: staffView, parents: parentsView, notices: () => `<div class="page-head"><div><h2>Notices</h2><p>Post to all parents, one batch, or coaches.</p></div></div>${noticesView(true)}`, reports: reportsView, setup: setupView, tournaments: () => tournamentsView('admin'), training: () => trainingView('admin'), health: healthView, kit: kitView, money: moneyView, grounds: groundsView },
  manager: { sport: () => sportView('manager'), offers: offersView, home: managerHome, staffatt: () => `<div class="page-head"><div><h2>Coach attendance</h2><p>Mark each coach as they arrive. The time is saved.</p></div></div>${staffMark(true)}`, attendance: () => attendanceView('manager'), admissions: admissionsView, players: () => playersView('manager'), batches: () => batchesView('manager'), notices: () => `<div class="page-head"><div><h2>Notices</h2></div></div>${noticesView(true)}`, tournaments: () => tournamentsView('manager'), training: () => trainingView('manager'), health: healthView, grounds: groundsView, kit: kitView },
  coach: { sport: () => sportView('coach'), home: coachHome, mark: coachMark, fees: coachFeesView, training: () => trainingView('coach'), matches: () => tournamentsView('coach'), progress: coachProgress, myatt: coachMyAtt, notices: () => `<div><h2 style="font-size:24px">Notices</h2></div>${noticesView(B.myBatches.length > 0)}` },
  parent: { offers: parentOffers, home: parentHome, attendance: parentAtt, fees: parentFees, matches: parentMatches, progress: parentProgress, notices: () => `${childTabs()}<div><h2 style="font-size:24px">Notices</h2></div>${noticesView(false)}` }
};
function parentMatches() {
  if (!kids().length) return noKids();
  const tabs = childTabs(); const p = player(U.child); const st = statsFor(p.id);
  const ts = B.tournaments.filter(t => t.squad.includes(p.id) || t.batch === p.batch);
  return `${tabs}<div><h2 style="font-size:24px">Matches</h2><p class="muted" style="margin-top:4px">${esc(first(p.name))}'s tournaments and stats</p></div>
  <div class="kpis">${[['Matches', st.mp], [SPB(p.batch).pt, st.g]].concat(ASSISTS(SPK(p.batch)) ? [['Assists', st.a]] : []).concat([['Player of the match', st.potm]]).map(([l, v]) => `<div class="card kpi"><span class="label">${l}</span><span class="v">${v}</span></div>`).join('')}</div>
  ${ts.length ? ts.map(t => `<div class="card ${tStatus(t) !== 'done' ? 'glow' : ''}"><div class="card-h"><div><h3>${esc(t.name)}</h3><div class="sub">${t.start === t.end ? T.full(t.start) : T.short(t.start) + ' to ' + T.full(t.end)} · ${esc(t.venue)}</div></div>${t.squad.includes(p.id) ? '<span class="pill p-ok">In the squad</span>' : '<span class="pill p-mute plain">Not picked</span>'}</div><div class="list">${t.matches.map(m => `<div class="fx"><div class="fx-d"><b>${T.short(m.date)}</b><small>${m.time ? T.t12(m.time) : C.DOW[T.dow(m.date)]}</small></div><div class="fx-m"><div class="fx-teams"><span>${esc(us())}</span><span class="fx-score tnum">${m.score ? `${m.score[0]}<i>–</i>${m.score[1]}` : '<i>vs</i>'}</span><span>${esc(m.vs)}</span></div><small class="faint">${esc(m.venue)}</small></div><div class="fx-r">${resPill(m)}${m.potm === p.id ? `<button class="btn btn-quiet btn-sm" type="button" data-act="cert" data-p="${p.id}" data-m="${m.id}">${ic('star')}Certificate</button>` : ''}</div></div>`).join('') || '<div class="empty">Fixtures not added yet.</div>'}</div>${t.result ? `<div class="card-f" style="justify-content:flex-start"><span class="pill p-brand plain">${ic('trophy')}${esc(t.result)}</span></div>` : ''}</div>`).join('') : `<div class="card"><div class="card-b">${empty('trophy', `No tournaments yet for ${esc(batch(p.batch).name)}. They show here as soon as the academy enters one.`)}</div></div>`}`;
}

/* ---------- draw ---------- */
let lastView = '';
function render() {
  const r = route(); let html = '';
  if (r.view === 'home') return go(B ? B.me.role : 'login');
  if (r.view === 'app') {
    if (!B) { if (!LIVE) { DemoAPI.loginAs(r.role).then(() => refresh()).then(() => { render(); countUp(); }); return; } return go('login'); }
    if (r.aid) { /* a phone alert from another of this person's academies opens that academy */
      const to = LIVE && r.aid !== B.academy.id && (B.memberships || []).find(x => x.aid === r.aid && x.role === r.role);
      history.replaceState(null, '', `#${r.role}-${r.tab}`);
      if (to) { API.switchTo(to.aid, to.role).then(() => refresh()).catch(() => {}).then(() => { render(); countUp(); }); return; }
    }
    if (B.me.role !== r.role) {
      if (!LIVE) { DemoAPI.loginAs(r.role).then(() => refresh()).then(() => { U.draft = {}; U.prog = {}; render(); countUp(); }); return; }
      const m = (B.memberships || []).find(x => x.aid === B.academy.id && x.role === r.role);
      if (m) { API.switchTo(m.aid, m.role).then(() => refresh()).then(() => { render(); countUp(); }); return; }
      return go(B.me.role);
    }
    const tab = B.plan.active || r.role !== 'admin' || ['setup', 'home'].includes(r.tab) ? r.tab : 'setup';
    html = shell(r.role, tab, VIEWS[r.role][tab]());
  } else if (r.view === 'applogin') {
    if (!B) { try { sessionStorage.setItem('vf_applogin', JSON.stringify({ c: r.c, at: Date.now() })); } catch (_) {} return go('login'); }
    html = appLoginView();
  } else if (r.view === 'appcode') { html = auth('login'); setTimeout(() => winClaim(r.code), 0);
  } else if (['login', 'signup', 'forgot', 'reset'].includes(r.view)) html = auth(r.view, r.token);
  else html = VFL.render(CFG, IC);
  $('#app').innerHTML = html + modal(); $('#app').toggleAttribute('data-notrack', r.view === 'app');
  const tr = i18nOn(); $('#app').classList.toggle('tr', tr); if (tr) trDom($('#app'));
  document.title = r.view === 'landing' ? 'Sports Academy Management App India | Veyra Academy' : r.view === 'app' ? `${navL(ROLES[r.role].tabs.find(t => t[0] === r.tab)[1])} · ${B.academy.name}` : 'Veyra Academy';
  if (location.hash !== lastView) { lastView = location.hash; if (r.view === 'login' || r.view === 'signup') mountGoogle(); }
  if (r.view === 'app' && B) { findMount(); setTimeout(maybeGuide, 700); }
}
/* ---------- quick guide: first open, one per role, replay from the ? button or the menu ---------- */
const gKey = () => B ? `acad_${B.me.role}_${B.academy.id}_${B.me.uid || B.me.email || B.me.name}` : '';
const navEl = (role, id) => [`.tabbar a[href="#${role}-${id}"]`, `.side .nav a[href="#${role}-${id}"]`, '.tabbar [data-act="more"]'];
const setupDone = () => !!(B.batches.length && B.staff.length && B.players.length && B.academy.upi);
function guideSteps(role) {
  const sp = SP(), vn = VN(0, 1), tb = document.querySelector('.tabbar'), more = tb && getComputedStyle(tb).display !== 'none' ? ' Find it under More at the bottom.' : '';
  const hi = `Welcome to Veyra Academy`;
  if (role === 'admin') return [
    { title: hi, text: `In 1 minute, see how to set up ${B.academy.name} and run it from this app: batches, coaches, players and fees.` },
    { el: navEl('admin', 'batches'), title: '1. Add your batches', text: `A batch is a group that trains together: days, time, ${vn} and the monthly fee. Add one for each age group or level.${more}` },
    { el: navEl('admin', 'staff'), title: '2. Add coaches and a manager', text: 'Each coach gets their own login to take attendance at training, plan sessions and record matches. No paper registers.' + more },
    { el: navEl('admin', 'players'), title: '3. Add players', text: 'Add players one by one or import a list. Parents get the parent app by email to see attendance, fees and notices.' },
    { el: navEl('admin', 'fees'), title: '4. Fees come to your UPI', text: 'Bills are made every month. Parents pay to your UPI ID and paste the transaction ID, then you approve it here. Fee reminders go out by themselves.' },
    setupDone() ? { el: '.guide-btn', title: '5. Help any time', text: 'Tap this ? button to open this guide again. Your dashboard shows today\'s sessions, fees to check and who is overdue.' } : { go: () => go('admin-home'), el: ['.setup-card', '.guide-btn'], title: '5. Your setup checklist', text: 'Each step ticks off as you finish it. Open this guide again any time with the ? button at the top.' }
  ];
  if (role === 'manager') return [
    { title: hi, text: `You help run ${B.academy.name} day to day. 4 quick tips to get started.` },
    { el: navEl('manager', 'staffatt'), title: '1. Coach attendance', text: 'Mark which coaches came today. Salaries use these days.' },
    { el: navEl('manager', 'attendance'), title: '2. Player attendance', text: 'Pick a batch and mark present or absent in a tap. Parents see it at once.' },
    { el: navEl('manager', 'admissions'), title: '3. Admissions', text: 'New enquiries and trial players land here. Move them along until they join.' },
    { el: navEl('manager', 'notices'), title: '4. Notices and offers', text: 'Send a notice to all parents or one batch: holidays, ground changes, match days. Camps, kit sales and fee discounts go out from Offers the same way. Open this guide again with the ? button at the top.' + more }
  ];
  if (role === 'coach') return [
    { title: hi, text: `This is your coaching app for ${B.academy.name}. 4 quick tips and you are ready for your next session.` },
    { el: navEl('coach', 'mark'), title: '1. Take attendance', text: 'Open your batch and tap each player present or absent. Works without internet and sends when you are back online.' },
    { el: navEl('coach', 'training'), title: '2. Training plan', text: `See today's drills for ${MULTI() ? 'each batch' : sp.name || 'your sport'} and plan the week.` },
    { el: navEl('coach', 'matches'), title: '3. Matches', text: 'Add matches and tournaments with results. Parents see them in their app.' },
    { el: navEl('coach', 'progress'), title: '4. Player progress', text: 'Rate skills every few weeks so parents see how their child is improving. Open this guide again with the ? button at the top.' + more }
  ];
  return [
    { title: hi, text: `${B.academy.name} uses this app to keep you updated about your child. 4 quick tips.` },
    { el: navEl('parent', 'attendance'), title: '1. Attendance', text: 'See every day your child trained or missed, marked by the coach at training.' },
    { el: navEl('parent', 'fees'), title: '2. Pay fees', text: 'Pay the monthly fee to the academy by UPI, then paste the 12-digit transaction ID so they can approve it. Your receipt shows here.' },
    { el: navEl('parent', 'matches'), title: '3. Matches and progress', text: 'Match days, results and the coach\'s notes on your child\'s skills.' },
    { el: navEl('parent', 'notices'), title: '4. Notices and offers', text: 'Holidays, ground changes and match days from the academy. Camps, kit sales and fee discounts show in Offers. Open this guide again with the ? button at the top.' + more }
  ];
}
function startGuide() {
  if (!window.VTour || !B) return;
  U.menu = false; if (U.modal) { U.modal = null; rerender(); }
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#0B5EAA';
  VTour.start(guideSteps(B.me.role), { key: gKey(), accent: brand, stopIf: () => !!U.modal || !!document.querySelector('.scrim .modal') });
}
function maybeGuide() {
  if (!window.VTour || !B || VTour.running || VTour.seen(gKey()) || U.modal || document.querySelector('.scrim') || route().view !== 'app') return;
  if (B.me.role === 'admin' && LIVE && setupDone()) { VTour.mark(gKey()); return; } // set-up academies are not interrupted
  startGuide();
}
function rerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }
/* 1.28.0: search on every page and every long pop-up list. Any page (or pop-up) with 6+ rows gets a search box that
   filters its rows as you type: players, staff, parents, attendance, batches, notices, health, kit, salaries, offers...
   Pages with their own search (Players, Fees, Admissions) keep theirs. Press / to jump to the search box. */
const FIND_ROWS = '.list > .row, .list > .session, .list > .notice, .mark-list > .mark, .grid > .tcard, .grid > .card:not(.kpi):not(:has(.list)):not(:has(table)):not(:has(.grid)), table tbody > tr, .find-item';
const findKey = sc => location.hash + (sc.closest('.modal') && U.modal ? ':' + U.modal.t : '');
function findApply(sc) {
  const box = sc.querySelector('.gfind'), q = String((U.gq || {})[findKey(sc)] || '').trim().toLowerCase(); if (!box) return;
  const words = q.split(/\s+/).filter(Boolean), digits = q.replace(/\D/g, '');
  let n = 0, shown = 0;
  sc.querySelectorAll(FIND_ROWS).forEach(r => {
    if (r.querySelector('.empty') || r.closest('.gfind')) return; n++;
    const t = (r.textContent + ' ' + (r.dataset.find || '')).toLowerCase(), td = t.replace(/\D/g, '');
    const ok = !words.length || words.every(w => t.includes(w)) || (digits.length >= 4 && td.includes(digits));
    r.classList.toggle('find-hide', !ok); if (ok) shown++;
  });
  const st = box.querySelector('.gfind-n'); if (st) st.textContent = words.length ? (shown ? `${shown} of ${n}` : 'Nothing matches') : '';
}
function findMount() {
  const scopes = [];
  const c = $('.content'); if (c && !/-home$|^#(admin|manager|coach|parent)$/.test(location.hash) && !c.querySelector('#pq, #fq, #aq')) scopes.push([c, c.querySelector('.page-head')]);
  const mb = $('.modal .card-b'); if (mb && !mb.querySelector('#pq, #fq, #aq')) scopes.push([mb, null]);
  scopes.forEach(([sc, after]) => {
    const rows = [...sc.querySelectorAll(FIND_ROWS)].filter(r => !r.querySelector('.empty'));
    if (rows.length < 6) return;
    const key = findKey(sc), v = (U.gq = U.gq || {})[key] || '';
    const el = document.createElement('div'); el.className = 'gfind';
    el.innerHTML = `<label class="search" for="${sc.closest('.modal') ? 'gq-m' : 'gq-p'}">${ic('search')}<input class="input" id="${sc.closest('.modal') ? 'gq-m' : 'gq-p'}" type="search" data-gfind autocomplete="off" placeholder="Search name, parent, phone…" value="${esc(v)}" aria-label="Search"></label><span class="gfind-n faint" aria-live="polite"></span>`;
    if (after) after.after(el); else { const l = rows[0].closest('.list, table, .mark-list, .grid'); if (l && l.parentElement === sc) l.before(el); else sc.prepend(el); }
    findApply(sc);
  });
}
document.addEventListener('input', e => { const t = e.target; if (!t.matches || !t.matches('[data-gfind]')) return; const sc = t.closest('.modal .card-b') || t.closest('.content'); (U.gq = U.gq || {})[findKey(sc)] = t.value; findApply(sc); });
document.addEventListener('keydown', e => { if (e.key !== '/' || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) || e.target.isContentEditable) return; const i = $('.modal [data-gfind]') || $('[data-gfind], #pq, #fq, #aq'); if (i) { e.preventDefault(); i.focus(); i.select(); } });
function countUp() {
  const c = $('.content'); if (!c) return; c.classList.add('enter');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  c.querySelectorAll('.kpi .v, .ring b').forEach(el => {
    const txt = el.textContent, m = txt.match(/[\d,]+/); if (!m) return;
    const end = +m[0].replace(/,/g, ''); if (!end) return; const t0 = performance.now(), dur = 900;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = Math.round(end * e); el.textContent = txt.replace(m[0], m[0].includes(',') ? v.toLocaleString('en-IN') : String(v)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}

/* ---------- pop-ups ---------- */
const F = (id, label, v, o) => { o = o || {}; return `<label class="field" for="${id}"><span>${label}</span><input class="input ${o.cls || ''}" id="${id}" value="${esc(v == null ? '' : v)}" ${o.type ? `type="${o.type}"` : ''} ${o.im ? `inputmode="${o.im}"` : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.ac ? `autocomplete="${o.ac}"` : ''} ${o.max ? `max="${o.max}"` : ''}>${o.help ? `<small class="faint" style="font-size:12.5px">${o.help}</small>` : ''}</label>`; };
const SEL = (id, label, opts, cur) => `<label class="field" for="${id}"><span>${label}</span><select class="select" id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
const btns = (cancel, main, act, icon) => `<button class="btn btn-ghost" type="button" data-act="close">${cancel}</button><button class="btn btn-primary" type="button" data-act="${act}">${icon ? ic(icon) : ''}${main}</button>`;
function upiQR(text) {
  if (window.qrcode) { try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return `<div class="qrimg" role="img" aria-label="UPI QR code">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>`; } catch (_) {} }
  return `<div class="qrimg" style="display:grid;place-items:center;text-align:center;font-size:12px;color:#444">Open your UPI app and pay the ID shown</div>`;
}
function modal() {
  const m = U.modal; if (!m) return '';
  let h = '', title = '', foot = '', wide = false;
  const role = B && B.me.role;
  if (m.t === 'pay') { const p = player(m.p), b = (p.bills || []).find(x => x.m === m.m) || {}; const A = B.academy;
    title = b.old ? 'Pay previous dues' : `Pay ${T.monthOnly(m.m)} fee`;
    const link = `upi://pay?pa=${encodeURIComponent(A.upi)}&pn=${encodeURIComponent(A.payee)}&am=${b.amt}&cu=INR&tn=${encodeURIComponent(p.name + ' ' + C.feeName(Object.assign({ m: m.m }, b)))}`;
    const amt = `<div><span class="label">Amount</span><div class="disp tnum" style="font-size:44px;margin-top:6px">${inr(b.amt)}</div><small class="faint">${esc(p.name)} · ${esc(batch(p.batch).name)}${b.late ? ' · incl. ' + inr(b.late) + ' late fee' : ''}</small></div>`;
    if (!A.upi) { h = amt + `<div class="banner warn">${ic('upi')}<span class="grow">The academy has not added its UPI ID yet. Please pay them directly for now.</span></div>`; foot = `<button class="btn btn-ghost" type="button" data-act="close">Close</button>`; }
    else if (!m.step2) { h = amt + `<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">${upiQR(link)}<div style="display:grid;gap:10px;min-width:0;flex:1"><span class="label">Pay to</span><b>${esc(A.payee)}</b><div class="hstack"><span class="utr">${esc(A.upi)}</span><button class="btn btn-quiet btn-sm" type="button" data-act="copyUpi">${ic('copy')}Copy</button></div><a class="btn btn-primary" href="${link}">${ic('upi')}Open UPI app</a></div></div>
      <div class="note">${ic('phone')}<span>On a phone, tap Open UPI app. On a laptop, scan the code with GPay, PhonePe or Paytm. Then come back and paste the transaction ID.</span></div>`;
      foot = `<button class="btn btn-primary" type="button" data-act="payNext">I have paid ${ic('arrow')}</button>`; }
    else { h = `<label class="field" for="utr"><span>UPI transaction ID (12 digits)</span><input class="input mono" id="utr" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="e.g. 434512908761" style="font-size:18px;letter-spacing:.08em;height:52px"></label><span class="faint" id="utrErr" style="font-size:13px">In your UPI app, open the payment and look for “UPI transaction ID” or “UTR”.</span>
      <div class="or">or</div>${m.shot ? `<div class="banner">${ic('ok')}<span class="grow">Screenshot added: <b>${esc(m.shot.name)}</b></span><label class="btn btn-quiet btn-sm" style="cursor:pointer">Change<input type="file" accept="image/*" data-shot="1" hidden></label></div>` : `<label class="btn btn-ghost btn-lg btn-block" style="cursor:pointer">${ic('up')}Upload payment screenshot<input type="file" accept="image/*" data-shot="1" hidden></label>`}`;
      foot = `<button class="btn btn-ghost" type="button" data-act="payBack">Back</button><button class="btn btn-primary" type="button" data-act="paySubmit">${ic('ok')}Send to academy</button>`; } }
  if (m.t === 'player') { const p = player(m.p); if (!p) { U.modal = null; return ''; } const b = batch(p.batch); title = p.name; const am = role === 'admin';
    h = `<div class="who">${jersey(p, 'lg')}<div><b style="font-size:18px">${esc(p.name)}</b><small>${esc(b.name)}${p.no ? ' · #' + p.no : ''}${p.dob ? ' · born ' + T.full(p.dob) : ''}</small></div></div><dl class="kv"><dt>Parent</dt><dd>${esc(p.parentName)}</dd><dt>Email</dt><dd>${esc(p.parentEmail || 'Not added')}</dd><dt>Phone</dt><dd>${p.parentPhone ? `<a href="tel:${esc(p.parentPhone)}">${esc(p.parentPhone)}</a>` : 'Not added'}</dd><dt>Batch</dt><dd>${esc(b.name)}, ${C.daysText(b.days)} ${T.t12(b.time)}</dd><dt>Coach</dt><dd>${esc(coachName(b))}</dd><dt>Attendance</dt><dd>${p.att == null ? 'New' : p.att + '% this month'}</dd>${am ? `<dt>Monthly fee</dt><dd>${inr(p.fee)}${p.feeCustom ? ' (own fee)' : ''}</dd><dt>Owes</dt><dd>${p.owes ? inr(p.owes) : 'Nothing'}</dd>` : ''}${p.brk ? `<dt>Break</dt><dd>${T.monthOnly(p.brk.from)}${p.brk.to ? ' to ' + T.monthOnly(p.brk.to) : ' onwards'}${p.brk.why ? ' · ' + esc(p.brk.why) : ''}</dd>` : ''}<dt>Joined</dt><dd>${p.joined ? T.full(p.joined) : ''}</dd>${p.addr ? `<dt>Address</dt><dd>${esc(p.addr)}</dd>` : ''}${p.med && p.med.allergy ? `<dt>Allergy</dt><dd style="color:var(--bad)">${esc(p.med.allergy)}</dd>` : ''}</dl>${missOf(p).length && (role === 'admin' || role === 'manager') ? `<div class="miss-box"><div><b>Missing ${esc(C.missText(p.miss))}</b><small>${esc(askState(p))}. The family fills it in from a WhatsApp link, no login needed.</small></div><div class="hstack">${askBtn(p, 'Ask on WhatsApp', 'btn-primary')}<button class="btn btn-ghost btn-sm" type="button" data-act="dCopy" data-p="${p.id}">${ic('copy')}Copy message</button>${p.dreq && T.date(p.dreq) === B.today ? '' : `<button class="btn btn-quiet btn-sm" type="button" data-act="dAsked" data-p="${p.id}">${ic('ok')}Mark asked</button>`}${p.dreq ? `<button class="btn btn-quiet btn-sm" type="button" data-act="dNewLink" data-p="${p.id}" title="Stops the old link">New link</button>` : ''}</div></div>` : ''}${am ? `<button class="btn btn-ghost btn-block" type="button" data-act="breakModal" data-p="${p.id}">${ic('calendar')}${p.brk ? 'Manage break' : 'Break / holiday (no fee)'}</button>` : ''}`;
    foot = am ? `<button class="btn btn-quiet" type="button" data-act="leave" data-p="${p.id}">Left academy</button>${p.hasApp ? `<button class="btn btn-ghost" type="button" data-act="parentReset" data-p="${p.id}">New parent password</button>` : ''}<button class="btn btn-primary" type="button" data-act="editPlayer" data-p="${p.id}">Edit</button>` : `<button class="btn btn-ghost" type="button" data-act="close">Close</button>`; }
  if (m.t === 'askAll') { const all = askList(), q = askQueue(); title = 'Ask families for missing details';
    const wn = all.filter(p => p.parentPhone), nn = all.length - wn.length;
    h = `${all.length && dAll() ? `<div class="card" style="padding:14px 16px;display:grid;gap:10px;box-shadow:none;border:1.5px solid var(--line)"><div><b>Send to everyone at once</b><p class="muted" style="font-size:13.5px;margin:4px 0 0">One message with one link for all families. Each family types their WhatsApp number and child's first name, then fills only what is missing.${nn ? ` <b>${nn} player${nn === 1 ? ' has' : 's have'} no WhatsApp number here</b>, so send those families their own link below.` : ''}</p>
    <ol class="send-steps"><li>Tap <b>Send to parents' group</b>.</li><li>WhatsApp asks <b>where to send</b>. Pick your <b>parents' group</b> or <b>broadcast list</b>, not each parent.</li><li>Tap send. That's it.</li></ol>
    <p class="faint" style="font-size:12.5px;margin:0">No parents' group yet? Use <b>Send next</b> below. It opens each parent's own chat, one at a time.</p></div>
    <div class="hstack" style="flex-wrap:wrap"><button class="btn btn-ghost btn-sm" type="button" data-act="dAllCopy">${ic('copy')}Copy message</button><a class="btn btn-primary btn-sm wa-btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(C.missAllMsg(B.academy.name, dAll()))}">${ic('chat')}Send to parents' group</a>${wn.length ? `<button class="btn btn-quiet btn-sm" type="button" data-act="dAllAsked">${ic('ok')}Mark ${wn.length} as asked</button>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="dAllNew" title="Stops the old group link">New group link</button></div></div>` : ''}
    <p class="muted" style="font-size:14px;margin:0">Or send each family their own private link. They fill in only what is missing, with no login. Links work for 30 days.</p>
    <div class="banner"><span class="grow"><b>${q.length} to send</b>${all.length - q.length ? ` · ${all.length - q.length} already asked today` : ''}</span><button class="btn btn-primary btn-sm" type="button" data-act="askNext" ${q.length ? '' : 'disabled'}>${ic('chat')}Send next</button></div>
    <p class="faint" style="font-size:12.5px;margin:0">${WA_DESK ? 'On a computer WhatsApp opens in one tab: tap Send next, press Enter in WhatsApp, come back and tap again.' : 'WhatsApp sends one chat at a time. Tap Send next, send it in WhatsApp, come back and tap again.'} Sent it another way? Tap <b>Mark asked</b>.</p>
    <div class="list ask-list" style="margin:0 -16px">${all.map(p => `<div class="row"><div class="who grow">${jersey(p)}<div style="min-width:0"><b>${esc(p.name)}</b><small>Missing ${esc(C.missText(p.miss))}</small><small class="faint">${esc(askState(p))}${p.parentPhone ? '' : ' · no number, pick the chat in WhatsApp'}</small></div></div><div class="hstack" style="flex-wrap:nowrap">${askBtn(p, p.dreq ? 'Again' : 'Ask', p.dreq ? 'btn-quiet' : 'btn-ghost')}<button class="btn btn-quiet btn-sm hide-xs" type="button" data-act="dCopy" data-p="${p.id}" aria-label="Copy message for ${esc(p.name)}">${ic('copy')}</button>${p.dreq && T.date(p.dreq) === B.today ? '' : `<button class="btn btn-quiet btn-sm" type="button" data-act="dAsked" data-p="${p.id}" aria-label="Mark ${esc(p.name)}'s family as asked">${ic('ok')}<span class="hide-sm">Mark asked</span></button>`}</div></div>`).join('') || '<div class="empty">Everyone\'s details are in.</div>'}</div>`;
    foot = `<button class="btn btn-ghost" type="button" data-act="close">Done</button>`; }
  if (m.t === 'myDetails') { const p = player(m.p); const mi = missOf(p); title = 'Details for ' + first(p.name);
    h = `<p class="muted" style="font-size:14px">${esc(B.academy.name)} needs these for ${esc(first(p.name))}.</p>${mi.includes('parent') ? F('dm-name', 'Your full name', '', { ph: 'e.g. Priya Sharma' }) : ''}${mi.includes('phone') ? F('dm-phone', 'Your WhatsApp number', '', { type: 'tel', ph: 'e.g. 98200 12345' }) : ''}${mi.includes('dob') ? F('dm-dob', 'Date of birth', '', { type: 'date', max: B.today }) : ''}${mi.includes('emerg') ? `<label class="chk-row" for="dm-same"><input type="checkbox" id="dm-same"> Emergency contact is me</label><div class="grid g2">${F('dm-en', 'Emergency contact name', '')}${F('dm-ep', 'Emergency phone', '', { type: 'tel' })}</div>` : ''}`;
    foot = btns('Later', 'Save', 'saveMyDetails', 'ok'); }
  if (m.t === 'logo') { title = 'Your academy logo'; const L = U.lg || {};
    h = `<p class="muted" style="font-size:14px">Drag to move it, slide to zoom. It shows as a square in the apps, on receipts and in emails.</p>
    <div class="lg-wrap"><canvas id="lgc" width="512" height="512" aria-label="Logo preview"></canvas></div>
    <label class="field" for="lg-z"><span>Zoom</span><input type="range" id="lg-z" min="1" max="4" step="0.01" value="${L.z || 1}"></label>
    <div class="seg" role="group" aria-label="Background"><button type="button" data-act="lgBg" data-v="none" aria-pressed="${L.bg !== 'white'}">See-through</button><button type="button" data-act="lgBg" data-v="white" aria-pressed="${L.bg === 'white'}">White</button></div>`;
    foot = btns('Cancel', 'Save logo', 'lgSave', 'ok'); }
  if (m.t === 'break') { const p = player(m.p); title = 'Break for ' + p.name;
    h = `<p class="muted" style="font-size:14px">While on a break there is no fee for those months, and ${esc(first(p.name))} is not on the attendance list. Months already paid are not changed.</p>
    ${(p.breaks || []).length ? `<div class="list" style="margin:0 -16px">${p.breaks.map((b, i) => `<div class="row"><div class="grow"><b>${T.monthName(b.from)}${b.to ? (b.to !== b.from ? ' to ' + T.monthName(b.to) : '') : ' onwards'}</b><small class="faint" style="display:block;font-size:12.5px">${esc(b.why || 'No reason added')}</small></div><button class="btn btn-quiet btn-sm" type="button" data-act="unbreak" data-p="${p.id}" data-i="${i}">Remove</button></div>`).join('')}</div>` : ''}
    <div class="grid g2">${F('br-f', 'First month', B.month, { type: 'month' })}${F('br-t', 'Last month (optional)', '', { type: 'month', help: 'Empty = until you remove the break.' })}</div>${F('br-w', 'Reason (optional)', '', { ph: 'e.g. Exams, family trip' })}`;
    foot = btns('Cancel', 'Add break', 'saveBreak', 'ok'); }
  if (m.t === 'sleave') { const s = B.staff.find(x => x.id === m.s); title = 'Leave for ' + s.name;
    h = `<div class="grid g2">${F('lv-f', 'First day', B.today, { type: 'date' })}${F('lv-t', 'Last day', B.today, { type: 'date' })}</div>${SEL('lv-p', 'Pay for these days', [['0', 'Unpaid leave (salary is cut)'], ['1', 'Paid leave (no cut)']], '0')}${F('lv-w', 'Reason (optional)', '', { ph: 'e.g. Diwali holiday' })}
    <div class="note">${ic('rupee')}<span>Monthly pay: each unpaid leave day cuts one day's pay. Per-day pay: paid leave days are paid like days worked.</span></div>`;
    foot = `<button class="btn btn-quiet" type="button" data-act="clearLeave" data-s="${s.id}">Remove leave on these days</button><button class="btn btn-primary" type="button" data-act="saveLeave" data-s="${s.id}">${ic('ok')}Save leave</button>`; }
  if (m.t === 'sal') { const s = B.staff.find(x => x.id === m.s); title = 'Pay ' + s.name;
    h = `<dl class="kv"><dt>Worked out</dt><dd>${inr(s.sal.amt)}${s.sal.by ? ' · per day, by place' : ' · ' + esc(s.sal.how)}</dd><dt>Days</dt><dd>${s.sal.days}/${s.sal.of} worked${s.sal.leave ? ` · ${s.sal.leave} leave` : ''}</dd>${(s.sal.by || []).map(y => `<dt>${esc(y.name)}</dt><dd>${y.n} day${y.n === 1 ? '' : 's'} × ${inr(y.rate)} = ${inr(y.n * y.rate)}</dd>`).join('')}${s.sal.cut ? `<dt>Unpaid leave</dt><dd>−${inr(s.sal.cut)}</dd>` : ''}</dl>${F('sal-a', 'Amount paid (₹)', s.sal.amt, { im: 'numeric', help: 'Change it for an advance, bonus or cut.' })}${F('sal-n', 'Note (optional)', '', { ph: 'e.g. ₹2,000 advance taken' })}`;
    foot = btns('Cancel', 'Mark paid', 'paySal', 'ok'); }
  if (m.t === 'addPlayer') { const p = m.p ? player(m.p) : null; const pre = m.pre || {}; title = p ? 'Edit ' + p.name : 'Add player';
    if (!B.batches.length) { h = empty('batch', 'Add a batch first. Players join a batch.'); foot = `<button class="btn btn-primary" type="button" data-act="addBatch">${ic('plus')}Add batch</button>`; }
    else { h = `<div class="grid g2">${F('ap-n', 'Player name', p ? p.name : pre.n)}${F('ap-dob', 'Date of birth', p ? p.dob : '', { type: 'date', max: B.today })}</div>
    <div class="grid g2">${SEL('ap-b', 'Batch', B.batches.map(b => [b.id, `${b.name} · ${inr(b.fee)}/mo`]), p ? p.batch : (m.b || pre.batch || B.batches[0].id))}${F('ap-no', 'Player number (jersey or bib)', p ? p.no : '', { im: 'numeric' })}</div>
    <div class="grid g2">${F('ap-p', 'Parent name', p ? p.parentName : pre.parent)}${F('ap-ph', 'Parent phone', p ? p.parentPhone : pre.phone, { type: 'tel', ph: 'For WhatsApp reminders' })}</div>
    ${F('ap-e', 'Parent email (their login)', p ? p.parentEmail : '', { type: 'email', ph: 'parent@gmail.com' })}
    ${F('ap-ad', 'Home address (optional)', p ? p.addr : '', { ph: 'Flat, building, area' })}
    ${role === 'admin' ? `<div class="grid g2">${F('ap-fee', 'Own monthly fee (optional)', p && p.feeCustom ? p.fee : '', { im: 'numeric', ph: 'Same as batch', help: 'Only for a special fee. Empty = batch fee.' })}${F('ap-j', 'Joined on', p ? p.joined : B.today, { type: 'date', max: B.today, help: p ? 'Changing this never adds fees for earlier months.' : '' })}</div>${oldField(p)}` : ''}
    <div class="note">${ic('mail')}<span>The parent gets a login for the parent app. They can also sign in with Google using this email.</span></div>`;
    foot = btns('Cancel', p ? 'Save' : 'Add player', 'savePlayer', p ? 'ok' : 'plus'); } }
  if (m.t === 'staff') { const s = m.s ? B.staff.find(x => x.id === m.s) : null; title = s ? s.name : 'Add coach or manager';
    h = `${F('st-n', 'Name', s ? s.name : '')}${s ? `<dl class="kv"><dt>Email</dt><dd>${esc(s.email)}</dd><dt>Batches</dt><dd>${esc(B.batches.filter(b => C.coaches(b, s.id)).map(b => b.name).join(', ') || 'None')}</dd></dl>` : F('st-e', 'Email (their login)', '', { type: 'email' })}
    <div class="grid g2">${s ? '' : SEL('st-r', 'Role', [['coach', 'Coach: marks players, training, results'], ['manager', 'Manager: marks coaches, runs the day']], 'coach')}${F('st-t', 'Title', s ? s.title : '', { ph: 'e.g. Head coach' })}${F('st-ph', 'Phone', s ? s.phone : '', { type: 'tel' })}</div>
    ${s ? '' : F('st-pw', 'Password (optional)', '', { ph: 'Leave empty and we make one', ac: 'new-password', help: 'At least 8 characters, easy for them to remember but not easy to guess, like nikhil@ryan25. They can change it later.' })}
    <div class="grid g2">${SEL('st-pt', 'Pay', [['month', 'Fixed per month'], ['session', 'Per day worked'], ['place', 'Per day, by place']], s && s.pay ? s.pay.type : 'month')}${F('st-pa', s && s.pay && s.pay.type === 'place' ? 'Usual amount per day (₹)' : 'Amount (₹)', s && s.pay ? s.pay.amt : '', { im: 'numeric' })}</div>
    <div class="pay-places" id="st-places" ${s && s.pay && s.pay.type === 'place' ? '' : 'hidden'}><span class="label">Pay for one day at each place</span>${(B.places || []).length ? `<div class="grid g2">${B.places.map(([k, n]) => `<label class="field"><span>${esc(n)}</span><input class="input" data-rate="${esc(k)}" inputmode="numeric" value="${s && s.pay && s.pay.rates && s.pay.rates[k] != null ? s.pay.rates[k] : ''}" placeholder="Usual amount"></label>`).join('')}</div><small class="faint" style="font-size:12.5px">Places are your branches, or ${VN(1, 1)} when a batch has no branch. Empty = the usual amount. A day at two places pays both. Salary adds up by itself when you mark the coach present.</small>` : '<small class="faint" style="font-size:12.5px">No places yet. Give your batches a branch name (like Vibgyor), then set a rate for each one here.</small>'}</div>${s && s.hist ? `<div><span class="label">Salary, last months</span><div class="list" style="margin:6px -16px 0">${s.hist.length ? s.hist.map(x => `<div class="row"><div class="grow"><b style="font-size:14px">${T.monthName(x.m)}</b><small class="faint" style="display:block;font-size:12.5px">${x.days} days worked${x.leave ? ` · ${x.leave} leave` : ''}${x.paid && x.paid.note ? ' · ' + esc(x.paid.note) : ''}</small></div><b class="tnum">${inr(x.paid ? x.paid.amt : x.amt)}</b>${x.paid ? '<span class="pill p-ok">Paid</span>' : '<span class="pill p-warn">Not paid</span>'}</div>`).join('') : '<div class="empty">No earlier months yet.</div>'}</div></div>` : ''}${s ? `<button class="btn btn-ghost btn-block" type="button" data-act="leaveModal" data-s="${s.id}">${ic('calendar')}Leave / holiday</button>` : ''}`;
    foot = s ? `<button class="btn btn-quiet" type="button" data-act="removeStaff" data-s="${s.id}">Remove</button><button class="btn btn-ghost" type="button" data-act="staffReset" data-s="${s.id}">New password</button><button class="btn btn-primary" type="button" data-act="saveStaff" data-s="${s.id}">${ic('ok')}Save</button>` : btns('Cancel', 'Add and make login', 'saveStaff', 'mail'); }
  if (m.t === 'pw') { const s = m.s ? B.staff.find(x => x.id === m.s) : null, p = m.p ? player(m.p) : null; const who = s ? s.name : p ? p.parentName : ''; title = 'New password for ' + who;
    h = `<p class="muted" style="font-size:14px">Type a password they can remember, or let us make one. Their old password stops working and they are logged out of other phones.</p>${F('pw-v', 'New password', '', { ac: 'new-password', ph: 'At least 8 characters' })}${F('pw-v2', 'Type it again', '', { ac: 'new-password' })}<p class="faint" style="font-size:12.5px;margin:0">Good: a name plus a few numbers, like ${esc((first(who) || 'name').toLowerCase().replace(/[^a-z]/g, '') || 'name')}@2025. Not allowed: 12345678, password, or fewer than 8 characters.</p>`;
    foot = `<button class="btn btn-ghost" type="button" data-act="autoPw">Make one for me</button><button class="btn btn-primary" type="button" data-act="setOtherPw">${ic('key')}Save password</button>`; }
  if (m.t === 'joinBulk') { const to = m.to || 'all'; const list = B.players.filter(p => inTo(p, to)); const pk = m.pick || {}; title = 'Set joining dates';
    h = `<p class="muted" style="font-size:14px">Pick the players who joined on the same day and set the date. Do it once per group. ${B.academy.feesFrom && B.academy.startMonth && B.academy.feesFrom < B.academy.startMonth ? `Fees start from <b>${T.monthName(B.academy.feesFrom)}</b> (Settings), so bills from that month or the joining month are added.` : 'This never adds fees for earlier months.'}</p><div class="grid g2"><label class="field" for="jb-to"><span>Players in</span><select class="select" id="jb-to">${toOptions(to, 'All players')}</select></label>${F('jb-d', 'Joined on', '', { type: 'date', max: B.today })}</div>
    <div class="list" style="margin:0 -16px;max-height:320px;overflow:auto">${list.map(p => `<label class="row" style="cursor:pointer"><input type="checkbox" data-jb="${p.id}" ${pk[p.id] === false ? '' : 'checked'}><div class="grow"><b style="font-size:14px">${esc(p.name)}</b><small class="faint" style="display:block;font-size:12.5px">${esc(batch(p.batch).name)} · now ${p.joined ? T.full(p.joined) : 'no date'}</small></div></label>`).join('') || '<div class="empty">No players here.</div>'}</div>`;
    foot = btns('Cancel', 'Save dates', 'saveJoinBulk', 'calendar'); }
  if (m.t === 'creds') { title = 'Login for ' + m.name; const msg = `Hi ${first(m.name)}, here is your Veyra Academy login for ${B.academy.name}.\nOpen: ${location.href.split('#')[0]}#login\nEmail: ${m.login.email}${m.login.temp ? '\nPassword: ' + m.login.temp : ''}\nYou can also tap Continue with Google.`;
    h = `<div class="creds"><span class="label">Email</span><code>${esc(m.login.email)}</code>${m.login.temp ? `<span class="label">Password</span><code>${esc(m.login.temp)}</code>` : '<span class="faint">They already have an account. They use their own password or Google.</span>'}</div><p class="muted" style="font-size:14px">${LIVE && CFG.mail ? 'We also emailed this to them.' : 'Send this to them on WhatsApp. They can change the password after logging in.'}</p>`;
    foot = `<button class="btn btn-ghost" type="button" data-act="copyText" data-t="${esc(msg)}">${ic('copy')}Copy</button><a class="btn btn-primary" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${ic('chat')}Send on WhatsApp</a>`; }
  if (m.t === 'import') { title = 'Import players'; wide = true;
    if (m.done) { const d = m.done; h = `<div class="banner">${ic('ok')}<span class="grow"><b>${d.added} player${d.added === 1 ? '' : 's'} added.</b> ${d.parents ? `${d.parents} parent${d.parents === 1 ? '' : 's'} got their login by email.` : ''}</span></div>${d.bad.length ? `<span class="label">Skipped rows</span><div class="list">${d.bad.map(x => `<div class="row"><div class="grow"><b>Row ${x.row}${x.name ? ' · ' + esc(x.name) : ''}</b><small class="faint" style="display:block">${esc(x.why)}</small></div></div>`).join('')}</div>` : ''}`; foot = `<button class="btn btn-primary" type="button" data-act="close">Done</button>`; }
    else if (m.rows) { const rs = m.rows; h = `<p class="muted">${rs.length} player${rs.length === 1 ? '' : 's'} found in <b>${esc(m.file)}</b>. Check the first few:</p><div class="table-wrap"><table class="t"><thead><tr><th>Player</th><th>Batch</th><th class="hide-sm">Parent</th><th class="hide-sm">Parent email</th></tr></thead><tbody>${rs.slice(0, 6).map(r => `<tr><td><b>${esc(r.name || '—')}</b></td><td>${esc(r.batch || '—')}</td><td class="hide-sm">${esc(r.parentName || '—')}</td><td class="hide-sm">${esc(r.parentEmail || '—')}</td></tr>`).join('')}</tbody></table></div>${rs.length > 6 ? `<p class="faint" style="font-size:13px">and ${rs.length - 6} more</p>` : ''}${(() => { const miss = [...new Set(rs.map(r => r.batch || ''))].filter(n => !impBatch(n)); return miss.length ? `<div class="banner warn">${ic('bell')}<span class="grow"><b>Pick a batch for ${miss.length === 1 ? 'this name' : 'these names'}.</b> ${B.batches.length ? 'Your file uses a batch name the app does not have.' : 'Add a batch first in Batches.'}</span></div><div class="grid g2">${miss.map((n, i) => `<label class="field"><span>${n ? `File says "<b>${esc(n)}</b>"` : 'No batch in the file'} · ${rs.filter(r => (r.batch || '') === n).length} players</span><select class="select imp-map" data-from="${esc(n)}"><option value="">Choose a batch…</option>${B.batches.map(b => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join('')}</select></label>`).join('')}</div>` : ''; })()}<div class="note">${ic('mail')}<span>Parents with an email get their app login by email, the same as adding them one by one.</span></div>`;
      foot = `<button class="btn btn-ghost" type="button" data-act="importReset">Pick another file</button><button class="btn btn-primary" type="button" data-act="importGo">${ic('ok')}Add ${rs.length} player${rs.length === 1 ? '' : 's'}</button>`; }
    else { h = `<p class="muted">Bring all your players in at once from Excel or Google Sheets.</p><ol class="steps-ol"><li>Download the template and fill one row per player. Use your batch names exactly: ${B.batches.map(b => `<b>${esc(b.name)}</b>`).join(', ') || 'add a batch first'}.</li><li>In Excel: File › Save as › <b>CSV</b>. In Google Sheets: File › Download › <b>CSV</b>.</li><li>Pick the file below. You'll see a preview before anything is added.</li></ol>${m.err ? `<div class="banner bad">${ic('x')}<span class="grow">${esc(m.err)}</span></div>` : ''}<div class="grid g2"><button class="btn btn-ghost btn-lg btn-block" type="button" data-act="importTpl">${ic('down')}Download template</button><label class="btn btn-primary btn-lg btn-block" style="cursor:pointer">${ic('up')}Pick CSV file<input type="file" accept=".csv,text/csv" data-import="1" hidden></label></div>`; } }
  if (m.t === 'payImp') { title = 'Import past payments'; wide = true; const from = B.academy.feesFrom || B.month;
    if (m.done) { const d = m.done; h = `<div class="banner">${ic('ok')}<span class="grow"><b>${d.added} payment${d.added === 1 ? '' : 's'} added · ${inr(d.sum)}.</b> Each one has a receipt. Parents were not emailed.</span></div>${payBad(d.bad)}`; foot = `<button class="btn btn-primary" type="button" data-act="close">Done</button>`; }
    else if (m.busy) { h = `<p class="muted">Checking <b>${esc(m.file)}</b>…</p>`; foot = ''; }
    else if (m.check) { const c = m.check; h = `<p class="muted"><b>${m.rows.length}</b> row${m.rows.length === 1 ? '' : 's'} in <b>${esc(m.file)}</b>. <b>${c.n}</b> can be added · <b>${inr(c.sum)}</b>${c.bad.length ? `, <b style="color:var(--bad)">${c.bad.length}</b> can't` : ''}.</p>${c.prev.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Player</th><th>Month</th><th class="r">Amount</th><th class="hide-sm">Paid by</th><th class="hide-sm">Paid on</th></tr></thead><tbody>${c.prev.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${T.monthName(r.m)}</td><td class="r tnum">${inr(r.amt)}</td><td class="hide-sm">${esc(r.via)}</td><td class="hide-sm">${r.at ? T.full(r.at) : 'Today'}</td></tr>`).join('')}</tbody></table></div>${c.n > c.prev.length ? `<p class="faint" style="font-size:13px">and ${c.n - c.prev.length} more</p>` : ''}` : ''}${payBad(c.bad)}<div class="note">${ic('receipt')}<span>Each payment gets a receipt in the app. Parents are not emailed or notified for these.</span></div>`;
      foot = `<button class="btn btn-ghost" type="button" data-act="payImpReset">Pick another file</button>${c.n ? `<button class="btn btn-primary" type="button" data-act="payImpGo">${ic('ok')}Add ${c.n} payment${c.n === 1 ? '' : 's'}</button>` : ''}`; }
    else { h = `<p class="muted">Bring in fees that were paid before, from Excel or Google Sheets. One row per player per month.</p><ol class="steps-ol"><li>Fees now start from <b>${T.monthName(from)}</b>. For earlier months, change <b>Fees start from</b> in <a href="#admin-setup" data-act="close">Settings</a> first. Players only get bills from the month they joined, so set real joining dates in Players too.</li><li>Download the template. Columns: <b>Player name, Batch, Month, Amount, Paid by, Paid on</b>. Leave Amount empty for the normal fee. Batch is only needed when two players share a name.</li><li>Save as <b>CSV</b> (Excel: File › Save as · Google Sheets: File › Download), then pick it below. You'll see a check before anything is added.</li></ol>${m.err ? `<div class="banner bad">${ic('x')}<span class="grow">${esc(m.err)}</span></div>` : ''}<div class="grid g2"><button class="btn btn-ghost btn-lg btn-block" type="button" data-act="payImpTpl">${ic('down')}Download template</button><label class="btn btn-primary btn-lg btn-block" style="cursor:pointer">${ic('up')}Pick CSV file<input type="file" accept=".csv,text/csv" data-payimp="1" hidden></label></div>`; } }
  if (m.t === 'cash') { title = 'Record a payment'; const owe = B.players.filter(p => p.owes > 0 || openBills(p).length);
    h = owe.length ? `${SEL('c-p', 'Player', owe.map(p => [p.id, `${p.name} · owes ${inr(p.owes)}`]), m.p || owe[0].id)}<div id="c-months">${cashMonths(m.p || owe[0].id, m.m)}</div><div class="grid g2">${SEL('c-how', 'Paid by', [['Cash', 'Cash'], ['UPI', 'UPI (already checked)'], ['Bank transfer', 'Bank transfer'], ['Cheque', 'Cheque']], 'Cash')}${F('c-amt', 'Amount (₹)', '', { im: 'numeric', ph: 'Leave empty for the full bill', help: 'For previous dues you can type a part payment. The rest stays pending.' })}</div>` : empty('ok', 'Nobody owes anything right now.');
    foot = owe.length ? btns('Cancel', 'Save and send receipt', 'saveCash', 'ok') : ''; }
  if (m.t === 'receipt') { const p = player(m.p); const x = (B.payments || []).find(y => m.id ? y.id === m.id : y.pid === m.p && y.m === m.m) || {}; const b = (p.bills || []).find(y => y.m === m.m) || {}; title = 'Receipt';
    h = `<div class="printable" style="display:grid;gap:14px"><div class="between"><span class="brand" style="padding:0">${brandMark()}<div><b>${esc(B.academy.name)}</b><small>${esc(B.academy.place)}</small></div></span></div><dl class="kv"><dt>Receipt</dt><dd class="mono">${esc(x.receipt || b.receipt || '')}</dd><dt>Player</dt><dd>${esc(p.name)}</dd><dt>Parent</dt><dd>${esc(p.parentName)}</dd><dt>For</dt><dd>${x.old || b.old ? 'Previous dues' : T.monthName(m.m) + ' fee'}</dd><dt>Paid on</dt><dd>${x.at || b.at ? T.full(T.date(x.at || b.at)) : ''}</dd><dt>Paid by</dt><dd>${esc(x.via || b.via || '')}${x.utr ? ' · ' + esc(x.utr) : ''}</dd><dt>Amount</dt><dd><b>${inr(x.amt || b.amt)}</b></dd></dl><p class="faint" style="font-size:12.5px">No GST charged. Made with Veyra Academy.</p></div>`;
    foot = `<button class="btn btn-ghost" type="button" data-act="close">Close</button>${B.me.role !== 'parent' ? waBtn(p.parentPhone, `Hi ${first(p.parentName) || 'there'}, we received ${inr(x.amt || b.amt)} for ${first(p.name)}'s ${x.old || b.old ? 'previous dues' : T.monthName(m.m) + ' fee'}. Receipt ${x.receipt || b.receipt || ''}. Thank you! ${B.academy.name}`, 'Send on WhatsApp') : ''}<button class="btn btn-ghost" type="button" data-act="print"${x.id ? ` data-id="${esc(x.id)}"` : ''}>Print</button>${x.id ? `<button class="btn btn-primary" type="button" data-act="rcptPdf" data-id="${esc(x.id)}">${ic('down')}Download PDF</button>` : ''}`;
    if (x.id && B.me.role === 'admin') h += `<div class="undo-pay"><div><b>Marked paid by mistake?</b><small>Removes this payment and cancels receipt ${esc(x.receipt)}. The fee is due again and the parent sees it in their app.</small></div><button class="btn btn-danger-ghost btn-sm" type="button" data-act="undoPay" data-id="${esc(x.id)}">Undo this payment</button></div>`; }
  if (m.t === 'squad') { const t = B.tournaments.find(x => x.id === U.tourn); title = 'Pick squad · ' + t.name; const pool = B.players.filter(p => !t.batch || p.batch === t.batch);
    h = `<p class="muted" style="font-size:14px">${t.batch ? esc(batch(t.batch).name) + ' players.' : 'All players.'} Injured players are marked.</p><div class="sq-grid">${pool.map(p => { const on = U.sq.includes(p.id); const inj = B.injuries.find(i => i.pid === p.id && i.status === 'out'); return `<button type="button" class="sq ${on ? 'on' : ''}" data-act="sq" data-p="${p.id}" aria-pressed="${on}">${jersey(p)}<span><b>${esc(p.name)}</b><small>${p.att == null ? 'New' : p.att + '% attendance'}${inj ? ' · <span style="color:var(--bad)">injured</span>' : ''}</small></span>${on ? ic('ok') : ''}</button>`; }).join('')}</div>`;
    foot = `<span class="faint" style="font-size:13px;margin-right:auto">${U.sq.length} picked</span><button class="btn btn-primary" type="button" data-act="saveSquad">${ic('ok')}Save and tell parents</button>`; }
  if (m.t === 'result') { const t = B.tournaments.find(x => x.matches.some(y => y.id === m.m)), mt = t.matches.find(y => y.id === m.m); title = 'Result vs ' + mt.vs;
    const opts = [['', 'Nobody']].concat(t.squad.map(pid => [pid, (player(pid) || { name: '?' }).name]));
    const sc = m.sc || (mt.scorers && mt.scorers.length ? mt.scorers.map(x => [...x]) : [['', 1]]);
    U.modal.sc = sc;
    h = `<div class="score-in"><label class="field" for="r-us"><span>${esc(us())}</span><input class="input tnum" id="r-us" inputmode="numeric" value="${mt.score ? mt.score[0] : ''}"></label><span class="disp" style="font-size:28px;padding-top:22px">–</span><label class="field" for="r-them"><span>${esc(mt.vs)}</span><input class="input tnum" id="r-them" inputmode="numeric" value="${mt.score ? mt.score[1] : ''}"></label></div>
    <span class="label">Who scored</span>${sc.map((s, i) => `<div class="sc-row"><select class="select" data-sc="${i}" aria-label="Scorer ${i + 1}">${opts.map(([v, l]) => `<option value="${v}" ${v === s[0] ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><input class="input tnum" data-scn="${i}" inputmode="numeric" value="${s[1]}" aria-label="${SPT(t).pt}"><button class="btn btn-quiet btn-sm" type="button" data-act="scDel" data-i="${i}" aria-label="Remove">${ic('x')}</button></div>`).join('')}<button class="btn btn-quiet btn-sm" type="button" data-act="scAdd" style="justify-self:start">${ic('plus')}Another scorer</button>
    ${SEL('r-potm', 'Player of the match', opts, mt.potm || '')}<div class="note">${ic('bell')}<span>Parents of the squad get the score, and the player of the match gets a certificate in their app.</span></div>`;
    foot = btns('Cancel', 'Save result', 'saveResult', 'ok'); }
  if (m.t === 'cert') { const p = player(m.p); let t, mt; B.tournaments.forEach(x => x.matches.forEach(y => { if (y.id === m.m) { t = x; mt = y; } })); title = 'Certificate'; wide = true;
    h = `<div class="cert printable"><div class="hstack" style="justify-content:center">${brandMark()}<b class="mono" style="font-size:11px;letter-spacing:.14em">${esc(B.academy.name.toUpperCase())}</b></div><span class="label">Player of the match</span><h2 class="disp" style="font-size:38px">${esc(p.name)}</h2><p class="muted">${esc(t.name)} · vs ${esc(mt.vs)} · ${T.full(mt.date)}</p><div class="cert-score tnum">${mt.score ? mt.score.join(' – ') : ''}</div><div class="cert-sign"><span>${esc(coachName(batch(p.batch)))}<small>Coach</small></span><span>${esc(B.academy.name)}<small>Academy</small></span></div></div>`;
    foot = `<button class="btn btn-ghost" type="button" data-act="close">Close</button><button class="btn btn-ghost" type="button" data-act="print">Print</button>`; }
  if (m.t === 'injury') { title = 'Log an injury'; const pool = role === 'coach' ? B.players.filter(p => B.myBatches.includes(p.batch)) : B.players;
    h = `${SEL('i-p', 'Player', pool.map(p => [p.id, `${p.name} · ${batch(p.batch).name}`]), m.p || (pool[0] || {}).id)}${F('i-w', 'What happened', '', { ph: 'e.g. Twisted right ankle in a tackle' })}
    <div class="grid g2">${SEL('i-s', 'Can they train?', [['out', 'No, out'], ['light', 'Light training only']], 'out')}${F('i-b', 'Expected back', '', { type: 'date' })}</div>`;
    foot = btns('Cancel', 'Save and tell parent', 'saveInjury', 'ok'); }
  if (m.t === 'med') { const p = player(m.p), d = p.med || {}; title = 'Medical details · ' + p.name;
    h = `<div class="grid g2">${SEL('md-b', 'Blood group', [['', 'Not sure'], ...['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(x => [x, x])], d.blood || '')}${F('md-a', 'Allergies', d.allergy, { ph: 'e.g. Peanuts' })}</div>${F('md-n', 'Note for the coach', d.note, { ph: 'e.g. Carries an inhaler' })}<div class="grid g2">${F('md-en', 'Emergency contact name', d.ename)}${F('md-ep', 'Emergency phone', d.ephone, { type: 'tel' })}</div>`;
    foot = btns('Cancel', 'Save', 'saveMed', 'ok'); }
  if (m.t === 'exp') { title = 'Add expense'; h = `${F('e-n', 'What was it for', '', { ph: 'e.g. New bibs' })}<div class="grid g3">${F('e-a', 'Amount (₹)', '', { im: 'numeric' })}${SEL('e-c', 'Type', ['Equipment', 'Rent', 'Tournament', 'Travel', 'Medical', 'Marketing', 'Other'].map(x => [x, x]), 'Equipment')}${F('e-d', 'Date', B.today, { type: 'date', max: B.today })}</div>`; foot = btns('Cancel', 'Add expense', 'saveExp', 'plus'); }
  if (m.t === 'stock') { const k = m.id ? B.kit.find(x => x.id === m.id) : null; title = k ? 'Edit item' : 'Add item'; h = `${F('k-n', 'Item', k ? k.name : '', { ph: 'e.g. ' + ((B.sportInfo || {}).ball || 'Training cones') })}<div class="grid g2">${F('k-h', 'In stock', k ? k.have : '', { im: 'numeric' })}${F('k-m', 'Keep at least', k ? k.min : '', { im: 'numeric' })}</div>`; foot = (k ? `<button class="btn btn-quiet" type="button" data-act="delStock" data-id="${k.id}">Remove</button>` : '') + btns('Cancel', 'Save', 'saveStock', 'ok'); }
  if (m.t === 'kitGive') { const p = player(m.p); title = 'Kit for ' + p.name; h = `${SEL('kg-s', 'Size', ['XS', 'S', 'M', 'L', 'XL'].map(x => [x, x]), 'M')}<p class="faint" style="font-size:13px">Number ${p.no} and name printed on the kit.</p>`; foot = btns('Cancel', 'Mark given', 'saveKit', 'ok'); }
  if (m.t === 'batch') { const b = m.b ? batch(m.b) : null; title = b ? 'Edit ' + b.name : 'New batch'; const days = b ? b.days : [1, 3, 5];
    h = `<div class="grid g2">${F('b-n', 'Batch name', b ? b.name : '', { ph: 'e.g. U-10 Morning' })}${F('b-a', 'Ages', b ? b.age : '', { ph: 'e.g. 8 to 10 yrs' })}</div>
    ${(() => { const cur = b ? SPK(b.id) : B.academy.sport || 'football'; const mine = [...new Set([B.academy.sport || 'football', ...C.sportsUsed(ACX()), cur])]; const nm = k => (B.sports.find(x => x[0] === k) || [k, k])[1];
      return `<label class="field" for="b-sp"><span>Sport</span><select class="select" id="b-sp">${mine.map(k => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(nm(k))}</option>`).join('')}<option value="__add">+ Add another sport…</option></select><small class="faint" style="font-size:12.5px" id="b-sp-note">${sportNote(cur, b)}</small></label>
      <div class="sp-add" id="b-sp-add" hidden><label class="field" for="b-sp-new"><span>New sport</span><select class="select" id="b-sp-new"><option value="">Pick a sport</option>${B.sports.filter(([k]) => !mine.includes(k)).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select></label><div class="sp-warn" id="b-sp-warn">${ic('rupee')}<span>A new sport costs <b>+${inr(C.extraFee(CFG.plans, 'monthly'))}/month</b> or <b>+${inr(C.extraFee(CFG.plans, 'yearly'))}/year</b>, added to your ${B.plan.type === 'trial' ? 'plan when you buy it' : 'next payment'}. Your first sport is included. Pick the sport, then save the batch to add it.</span></div><button class="btn btn-quiet btn-sm" type="button" data-act="spAddCancel">Keep ${esc(nm(cur))}</button></div>${otherBox('b-other', cur, B.academy.otherName)}`; })()}
    <div class="field"><span>Training days</span><div class="daypick">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" data-day="${d}" ${days.includes(d) ? 'checked' : ''} aria-label="${C.DOW[d]}"><span>${C.DOW[d]}</span></label>`).join('')}</div></div>
    <div class="grid g3">${F('b-t', 'Start time', b ? b.time : '07:00', { type: 'time' })}${F('b-m', 'Minutes', b ? b.mins : 60, { im: 'numeric' })}${F('b-f', 'Monthly fee (₹)', b ? b.fee : '', { im: 'numeric' })}</div>
    ${SEL('b-g', VN(), B.grounds.map(g => [g.id, g.name]), b ? b.ground : (B.grounds[0] || {}).id)}
    ${coachPick(b)}
    <div class="grid g2"><label class="field" for="b-br"><span>Branch / centre (optional)</span><input class="input" id="b-br" list="b-br-list" value="${esc(b ? b.branch || '' : '')}" placeholder="e.g. Ryan, Kharghar" autocomplete="off"><datalist id="b-br-list">${BRS().map(x => `<option value="${esc(x)}">`).join('')}</datalist><small class="faint" style="font-size:12.5px">Only if you run more than one place. Batches with the same branch name are grouped, and you can send fee reminders and notices to one branch.</small></label>${SEL('b-tint', 'Colour', [['blue', 'Blue'], ['green', 'Green'], ['red', 'Red'], ['lime', 'Gold'], ['slate', 'Slate']], b ? b.tint : C.TINTS[B.batches.length % 5])}</div>`;
    foot = (b ? `<button class="btn btn-quiet" type="button" data-act="delBatch" data-b="${b.id}">Remove</button>` : '') + btns('Cancel', b ? 'Save' : 'Add batch', 'saveBatch', 'ok'); }
  if (m.t === 'cancel') { const b = batch(m.b); title = 'Cancel a session · ' + b.name; const next = B.week.filter(([d, ids]) => ids.includes(b.id)).map(([d]) => d); const offs = (b.off || []).filter(d => d >= B.today);
    h = `${next.length ? SEL('cx-d', 'Which day', next.map(d => [d, T.long(d)]), next[0]) + F('cx-w', 'Reason (parents see this)', '', { ph: 'e.g. ' + VN() + ' under maintenance' }) : '<p class="muted">No sessions in the next 7 days.</p>'}${offs.length ? `<span class="label">Already cancelled</span>${offs.map(d => `<div class="between"><span>${T.long(d)}</span><button class="btn btn-quiet btn-sm" type="button" data-act="undoOff" data-b="${b.id}" data-d="${d}">Put back on</button></div>`).join('')}` : ''}`;
    foot = next.length ? btns('Close', 'Cancel session and tell parents', 'saveCancel', 'bell') : ''; }
  if (m.t === 'tourn') { const t = m.id ? B.tournaments.find(x => x.id === m.id) : null; title = t ? 'Edit tournament' : 'New tournament';
    h = `${F('t-n', 'Name', t ? t.name : '', { ph: 'e.g. Navi Mumbai Youth Cup' })}<div class="grid g2">${SEL('t-c', 'Type', ['League', 'Cup', 'Friendly', 'Festival'].map(x => [x, x]), t ? t.cat : 'Cup')}${SEL('t-b', 'Batch', [['', 'Any batch'], ...B.batches.map(b => [b.id, b.name + (MULTI() ? ' · ' + SPB(b.id).name : '')])], t ? t.batch : '')}</div>${MULTI() ? SEL('t-sp', 'Sport (when it is for any batch)', C.sportsUsed(ACX()).map(k => [k, C.spName(ACX(), k)]), t ? C.tournSport(ACX(), t) : B.academy.sport || 'football') : ''}
    <div class="grid g2">${F('t-s', 'Starts', t ? t.start : '', { type: 'date' })}${F('t-e', 'Ends', t ? t.end : '', { type: 'date' })}</div>${F('t-v', 'Venue', t ? t.venue : '')}<div class="grid g2">${F('t-f', 'Format', t ? t.format : '', { ph: 'e.g. Groups, then knockouts' })}${F('t-x', 'Entry fee (₹)', t ? t.entry : '', { im: 'numeric', ph: 'Added to expenses' })}</div>`;
    foot = (t && role === 'admin' ? `<button class="btn btn-quiet" type="button" data-act="delTourn" data-v="${t.id}">Remove</button>` : '') + btns('Cancel', 'Save', 'saveTourn', 'ok'); }
  if (m.t === 'match') { const t = B.tournaments.find(x => x.id === U.tourn); title = 'Add match · ' + t.name; h = `${F('mt-vs', 'Against', '', { ph: 'Other team' })}<div class="grid g2">${F('mt-d', 'Date', t.start >= B.today ? t.start : B.today, { type: 'date' })}${F('mt-t', SPT(t).start, '08:00', { type: 'time' })}</div>${F('mt-v', 'Venue', t.venue)}`; foot = btns('Cancel', 'Add match', 'saveMatch', 'plus'); }
  if (m.t === 'tournResult') { const t = B.tournaments.find(x => x.id === m.id); title = 'Final place'; h = F('tr-r', 'How did the team finish?', t.result, { ph: 'e.g. Winners, Runners-up, Semi-final' }); foot = btns('Cancel', 'Save', 'saveTournResult', 'ok'); }
  if (m.t === 'enq') { const a = m.id ? B.adm.find(x => x.id === m.id) : null; title = a ? a.n : 'Add enquiry';
    h = `<div class="grid g2">${F('q-n', "Child's name", a ? a.n : '')}${SEL('q-a', 'Age group', [['', 'Not sure'], ...B.batches.map(b => [b.name, b.name])], a ? a.age : '')}</div><div class="grid g2">${F('q-p', 'Parent name', a ? a.parent : '')}${F('q-ph', 'Phone', a ? a.phone : '', { type: 'tel' })}</div>
    <div class="grid g2">${SEL('q-s', 'Came from', ['Walk-in', 'Instagram', 'Google', 'Referral', 'School camp', 'Facebook', 'Other'].map(x => [x, x]), a ? a.src : 'Walk-in')}${F('q-f', 'Monthly fee (₹)', a ? a.fee : '', { im: 'numeric' })}</div>${a && a.s === 'trial' ? F('q-t', 'Trial on', a.trial, { ph: 'e.g. Sat 6:30 AM' }) : ''}${F('q-no', 'Note', a ? a.note : '')}`;
    foot = a ? `<button class="btn btn-quiet" type="button" data-act="delEnq" data-id="${a.id}">Remove</button>${a.phone ? `<a class="btn btn-ghost" href="https://wa.me/${a.phone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}" target="_blank" rel="noopener">${ic('chat')}WhatsApp</a>` : ''}${a.pid ? '' : `<button class="btn btn-ghost" type="button" data-act="enrol" data-id="${a.id}">${ic('plus')}Add as player</button>`}<button class="btn btn-primary" type="button" data-act="saveEnq">${ic('ok')}Save</button>` : btns('Cancel', 'Add to Enquiry', 'saveEnq', 'plus'); }
  if (m.t === 'book') { title = 'Book ' + ground(U.ground).name; h = `<p class="muted">${T.long(m.d)}, ${T.t12(m.time)}</p>${F('bk-w', 'What for', '', { ph: 'e.g. Extra session U-12, rental' })}`; foot = btns('Cancel', 'Book slot', 'saveBook', 'ok'); }
  if (m.t === 'ground') { const g = m.id ? ground(m.id) : null; title = (g ? 'Edit ' : 'Add ') + VN(0, 1); h = F('g-n', VN() + ' name', g ? g.name : '', { ph: 'e.g. ' + SP().ven }) + F('g-m', 'Address or Google Maps link (optional)', g ? g.map || '' : '', { ph: 'Parents and coaches get directions' }) + `<p class="faint" style="font-size:13px">${SP().sub ? `More than one ${SP().sub} at the same place? Add each as its own ${VN(0, 1)}, like "${SP().subEg}".` : ''} Two batches can never be on the same ${VN(0, 1)} at the same time, and a coach can't have two batches at once.</p>`; foot = (g && B.grounds.length > 1 ? `<button class="btn btn-quiet" type="button" data-act="delGround" data-v="${g.id}">Remove</button>` : '') + btns('Cancel', 'Save', 'saveGround', 'ok'); }
  if (m.t === 'drill') { title = 'New drill'; h = `${F('dr-n', 'Drill name', '')}<div class="grid g2">${SEL('dr-c', 'Type', ['Warm-up', 'Passing', 'Dribbling', 'Shooting', 'Attacking', 'Defending', 'Fitness', 'Goalkeeping', 'Game', 'Other'].map(x => [x, x]), 'Passing')}${F('dr-m', 'Minutes', 10, { im: 'numeric' })}</div>`; foot = btns('Cancel', 'Add drill', 'saveDrill', 'plus'); }
  if (m.t === 'reject') { title = 'Reject payment'; h = `${F('rj-w', 'Tell the parent why', 'We could not find this ID in our bank. Please check it and send again.')}`; foot = btns('Cancel', 'Reject', 'saveReject', 'x'); }
  if (m.t === 'wa') { title = 'Send on WhatsApp'; h = `<p class="muted" style="font-size:14px">The reminder is in their app${B.academy.settings.chan.email ? ' and email' : ''}. Tap each parent to send it on WhatsApp too.</p><div class="list bleed-x">${m.list.map(x => `<div class="row"><div class="grow"><b style="font-size:14px">${esc(x.name)}</b><small class="faint" style="display:block;font-size:12.5px">${esc(x.phone || 'No phone saved')}</small></div><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${waHref(x.phone, x.text)}">${ic('chat')}Send</a></div>`).join('')}</div>`; foot = `<button class="btn btn-primary" type="button" data-act="close">Done</button>`; }
  if (m.t === 'buy') { title = 'Razorpay checkout (preview)'; const bp = C.planPrice(ACX(), m.plan, CFG.plans), amt = bp.total; h = `<div class="banner">${ic('shield')}<span class="grow">This is the preview, so no money moves. On the live site this opens Razorpay for UPI, cards and net banking.</span></div><dl class="kv"><dt>Plan</dt><dd>${m.plan === 'yearly' ? 'Yearly' : 'Monthly'}</dd><dt>Academy</dt><dd>${esc(B.academy.name)}</dd>${bp.extra ? `<dt>Plan price</dt><dd>${inr(bp.base)}</dd><dt>Extra sports</dt><dd>${bp.extra} × ${inr(bp.fee)} = ${inr(bp.extraAmt)}</dd>` : ''}<dt>Amount</dt><dd><b>${inr(amt)}</b> · no GST</dd></dl>`; foot = btns('Cancel', 'Pay ' + inr(amt) + ' (test)', 'buyTest', 'shield'); }
  if (m.t === 'apOn') { const pm = C.planPrice(ACX(), 'monthly', CFG.plans), P = B.plan, ap = P.autopay, repl = !!(ap && ap.needApprove); const first = repl ? ap.chargeAt : P.active && P.until > Date.now() + 864e5 ? P.until : 0;
    title = repl ? 'Approve the new amount' : 'Turn on auto-debit'; h = `<p class="muted" style="margin:0 0 14px">Pay the Monthly plan automatically with UPI AutoPay or a card. You approve it once in your UPI app or bank.</p><dl class="kv"><dt>Amount</dt><dd><b>${inr(pm.total)}</b> every month</dd>${pm.extra ? `<dt>Made of</dt><dd>${esc(pm.text)}</dd>` : ''}<dt>First debit</dt><dd>${first ? T.full(T.date(first)) + (repl ? '' : P.type === 'trial' ? ' (when your trial ends)' : ' (when your plan ends)') : 'Today'}</dd><dt>Reminder</dt><dd>Email ${3} days before every debit</dd><dt>Turn off</dt><dd>Any time, here or from the email</dd></dl>${first ? '<p class="faint" style="font-size:13px;margin:12px 0 0">Razorpay may take a small check amount now to confirm the mandate. It is refunded at once.</p>' : ''}<div class="note" style="margin-top:12px">${ic('shield')}<span>No GST. Yearly stays a one-time payment. If you add a sport later, the amount follows it and we email you first. By setting it up you agree to the <a href="/terms#auto-debit" target="_blank" rel="noopener">auto-debit terms</a>.</span></div>`;
    foot = btns('Cancel', repl ? 'Approve ' + inr(pm.total) : 'Set up auto-debit', 'apStart', 'ok'); }
  if (m.t === 'apOff') { const P = B.plan; title = 'Turn off auto-debit?'; h = `<p class="muted" style="margin:0">No more money will be taken. Your plan stays active until <b>${T.full(T.date(P.until))}</b>. After that, you can pay from Settings &amp; plan when you want, or turn auto-debit on again.</p>`; foot = `<button class="btn btn-ghost" type="button" data-act="close">Keep it on</button><button class="btn btn-primary" type="button" data-act="apOff">Turn off auto-debit</button>`; }
  if (m.t === 'more') { const r = route(); const R = ROLES[r.role]; title = 'Menu'; h = `<nav class="nav" style="display:grid;gap:2px">${tabsOf(r.role).map(([id, l, i]) => `<a href="#${r.role}-${id}" ${id === r.tab ? 'aria-current="page"' : ''}>${ic(i)}<span>${l}</span></a>`).join('')}<a href="javascript:void 0" data-act="guide">${ic('spark')}<span>Quick guide</span></a></nav>`; }
  if (m.t === 'offerWho') { const o = (B.offers || []).find(x => x.id === m.id) || { int: [], title: '' }; title = 'Interested parents'; h = `<p class="muted" style="font-size:14px">${esc(o.title)}</p><div class="list bleed-x">${o.int.length ? o.int.map(x => `<div class="row"><div class="grow"><b>${esc(x.name)}</b><small class="faint" style="display:block;font-size:12.5px">Parent of ${esc(x.kids.join(', ') || '-')} · ${when(x.at)}${x.phone ? ' · ' + esc(x.phone) : ''}</small></div>${x.phone ? `<a class="btn btn-quiet btn-sm" href="tel:${esc(x.phone.replace(/[^\d+]/g, ''))}" aria-label="Call ${esc(x.name)}">${ic('phone')}</a>` : ''}${waBtn(x.phone, `Hi ${first(x.name)}, thank you for your interest in "${o.title}" at ${B.academy.name}. `, '')}</div>`).join('') : '<div class="empty">No one yet. Parents tap I\'m interested on the offer.</div>'}</div>`; }
  if (m.t === 'bell') { title = 'Notifications'; h = `<div class="list bleed">${B.feed.length ? B.feed.map(feedRow).join('') : '<div class="empty">Nothing yet.</div>'}</div>`; }
  if (m.t === 'account') { title = 'My account'; h = `<div class="who">${av(B.me.name, 'lg')}<div><b style="font-size:18px">${esc(B.me.name)}</b><small>${esc(B.me.email)} · ${ROLES[B.me.role].label} at ${esc(B.academy.name)}</small></div></div>
    ${role === 'parent' ? F('ac-ph', 'Your phone (for the academy)', (kids()[0] || {}).parentPhone, { type: 'tel' }) : ''}
    <div class="divider"></div><span class="label">Change password</span>${F('ac-old', 'Current password', '', { type: 'password', ac: 'current-password' })}${F('ac-new', 'New password', '', { type: 'password', ac: 'new-password', ph: 'At least 8 characters' })}`;
    foot = `<button class="btn btn-quiet" type="button" data-act="logout">${ic('logout')}Log out</button>${role === 'parent' ? `<button class="btn btn-ghost" type="button" data-act="savePhone">Save phone</button>` : ''}<button class="btn btn-primary" type="button" data-act="savePw">${ic('key')}Change password</button>`; }
  if (m.t === 'install') { title = 'Install Veyra Academy'; const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); const safari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(navigator.userAgent);
    const st = (n, b, t) => `<div class="step"><span class="n">${n}</span><div class="grow"><b>${b}</b><small>${t}</small></div></div>`;
    if (WINAPP || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) h = `<div class="banner">${ic('ok')}<span class="grow">Veyra Academy is already installed on this device. It updates on its own.</span></div>`;
    else if (ios) h = (safari ? '' : `<div class="banner warn">${ic('phone')}<span class="grow">On iPhone, apps install from Safari. Open this page in Safari first.</span></div>`) + `<div class="steps">${st(1, 'Tap Share', 'The square with an arrow, at the bottom of Safari (top right on iPad).')}${st(2, 'Tap Add to Home Screen', 'Scroll the list down if you do not see it.')}${st(3, 'Tap Add', 'Veyra Academy appears on your home screen and opens full screen.')}</div>`;
    else h = `<div class="steps">${st(1, 'Android (Chrome)', 'Tap the ⋮ menu, then Install app or Add to Home screen.')}${st(2, 'iPhone and iPad (Safari)', 'Tap Share, then Add to Home Screen.')}${st(3, 'Laptop (Chrome or Edge)', 'Click the install icon at the right end of the address bar.')}</div>`;
    if (ONWIN) h = `<a class="btn btn-primary btn-lg btn-block" href="/download/Veyra-Academy-Setup.exe" download data-act="winDl">${ic('laptop')}Download for Windows</a><div class="steps">${st(1, 'Open the downloaded file', 'Veyra-Academy-Setup.exe, in your Downloads folder.')}${st(2, 'If Windows shows a blue warning', 'Click More info, then Run anyway. Windows shows this for new apps.')}${st(3, 'Open Veyra Academy and log in', 'Same email and password as the website. Your data is already there.')}</div>`;
    h += `<p class="faint" style="font-size:13px">The app always opens the latest version. There is nothing to update by hand.</p>`;
    foot = `<button class="btn btn-primary" type="button" data-act="close">Got it</button>`; }
  if (m.t === 'winapp') ({ title, h, foot } = wuModal());
  { const sx = B && sxModal(m); if (sx) ({ title, h, foot, wide } = Object.assign({ foot: '', wide: false }, sx)); }
  { const mk = B && mkModal(m); if (mk) ({ title, h, foot, wide } = Object.assign({ foot: '', wide: false }, mk)); }
  return `<div class="scrim" data-act="scrim"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="card-h"><h3>${esc(title)}</h3><button class="icon-btn" type="button" data-act="close" aria-label="Close" style="width:34px;height:34px">${ic('x')}</button></div><div class="card-b">${h}</div>${foot ? `<div class="card-f">${foot}</div>` : ''}</div></div>`;
}
function payBad(bad) { return bad && bad.length ? `<span class="label">Rows that can't be added (${bad.length})</span><div class="list" style="max-height:240px;overflow:auto">${bad.slice(0, 200).map(x => `<div class="row"><div class="grow"><b>Row ${x.row}${x.name ? ' · ' + esc(x.name) : ''}</b><small class="faint" style="display:block">${esc(x.why)}</small></div></div>`).join('')}</div>` : ''; }
/* 1.27.0: tick every coach who takes this batch. The main coach stays first, the rest follow in the order they were added */
function coachPick(b) {
  const all = B.staff.filter(s => s.role === 'coach'), on = C.coachIds(b).filter(id => all.some(s => s.id === id)), list = on.map(id => staff(id)).concat(all.filter(s => !on.includes(s.id)));
  if (!all.length) return `<div class="field"><span>Coaches</span><small class="faint" style="font-size:13px">No coaches yet. Add them in Coaches &amp; staff, then come back and tick them here.</small></div>`;
  return `<div class="field" role="group" aria-label="Coaches"><span>Coaches</span><div class="daypick coachpick">${list.map(s => `<label><input type="checkbox" data-coach="${s.id}" ${on.includes(s.id) ? 'checked' : ''}><span>${ic('ok')}${esc(s.name)}</span></label>`).join('')}</div><small class="faint" style="font-size:12.5px">Tick everyone who takes this batch, as many as you need. Each one sees the batch, takes attendance and gets its alerts. Parents see all the names.</small></div>`;
}
/* 1.24.0: what the player still owes from before */
function oldField(p) {
  const o = p && p.old;
  if (o && (o.st === 'paid' || o.st === 'verify')) return `<div class="note">${ic('rupee')}<span><b>Previous dues:</b> ${o.st === 'paid' ? 'paid.' : `a payment of ${inr(o.amt)} is being checked in Fees & billing.`}</span></div>`;
  if (o && o.st !== 'waived') return F('ap-old', 'Previous fees pending (₹)', o.amt, { im: 'numeric', help: 'Still to be paid. Set it to 0 to remove it.' });
  return `<button class="btn btn-ghost btn-block" type="button" data-act="oldShow" id="ap-old-btn">${ic('rupee')}Add previous fees pending</button><div id="ap-old-box" hidden>${F('ap-old', 'Previous fees pending (₹)', '', { im: 'numeric', ph: 'e.g. 4500', help: 'The total they owe from earlier months. The parent sees it as "Previous dues" and can pay it. No late fee is added.' })}</div>`;
}
function cashMonths(pid, sel) { const p = player(pid); const ob = (p.bills || []).filter(b => b.st === 'due' || b.st === 'overdue' || b.st === 'verify'); if (!ob.length) return '<p class="faint">Nothing open for this player.</p>'; return SEL('c-m', 'For which bill', ob.map(b => [b.m, `${C.billName(b)} · ${inr(b.amt)}${b.st === 'verify' ? ' · UPI being checked' : ''}`]), sel || ob[0].m); }

/* ---------- taps ---------- */
function openModal(m) { U.modal = m; U.menu = false; rerender(); if (WINAPP) setTimeout(wuDraw, 0); setTimeout(() => { const f = document.querySelector('.modal input:not([type=checkbox]):not([type=file]), .modal select, .modal textarea'); if (f && !('ontouchstart' in window)) f.focus(); }, 30); }
function closeModal() { U.modal = null; if (U.stale) { U.stale = false; refresh(true).then(rerender); } else rerender(); }
function armed(a, label) { if (a.dataset.armed) return true; a.dataset.armed = '1'; const old = a.innerHTML; a.innerHTML = label || 'Tap again to confirm'; setTimeout(() => { if (a.isConnected) { a.innerHTML = old; delete a.dataset.armed; } }, 3500); return false; }
const showCreds = r => { if (r && r.data && r.data.login && r.data.login.temp) openModal({ t: 'creds', login: r.data.login, name: r.data.name }); };
function copy(text, msg) { try { navigator.clipboard.writeText(text).then(() => toast(msg || 'Copied'), () => toast(text)); } catch (_) { toast(text); } }
let installEvt = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act]');
  if (!a) { if (U.menu && !e.target.closest('.menu')) { U.menu = false; rerender(); } return; }
  const d = a.dataset, act_ = d.act, M = U.modal || {};
  if (act_ === 'scrim' && e.target !== a) return;
  const role = B && B.me.role;
  const H = {
    menu: () => { U.menu = !U.menu; rerender(); },
    close: closeModal, scrim: closeModal,
    more: () => { e.preventDefault(); openModal({ t: 'more' }); },
    guide: () => { e.preventDefault(); startGuide(); },
    bell: () => { U.seenBefore = B.feedSeenAt; openModal({ t: 'bell' }); act('feed.seen', {}, { quiet: true, keep: true }); },
    goto: () => { U.modal = null; go(d.h); },
    account: () => openModal({ t: 'account' }),
    logout: async () => { await API.logout(); B = null; U.modal = null; U.menu = false; U.draft = {}; toast('Logged out'); go('login'); },
    resetDemo: async () => { if (!armed(a, 'Tap again to reset')) return; await DemoAPI.reset(); U.draft = {}; U.prog = {}; await DemoAPI.loginAs(role || 'admin'); await refresh(); U.menu = false; rerender(); toast('Demo data reset'); },
    switchTo: async () => { try { await API.switchTo(d.aid, d.role); await refresh(); U.menu = false; go(d.role); } catch (er) { fail(er); } },
    winGoogle: () => winGoogle().catch(e => showAuthErr(e.message)),
    winCode: () => { const m = /[\w-]{43}/.exec(val('f-acode')); if (!m) return showAuthErr('Paste the whole code from the browser page.'); winClaim(m[0]); },
    winOpen: () => { openWinApp(); },
    winOther: async () => { const c = route().c; await API.logout(); B = null; try { sessionStorage.setItem('vf_applogin', JSON.stringify({ c, at: Date.now() })); } catch (_) {} go('login'); },
    winCopy: () => copy(U.appCode, 'Code copied. Paste it in the app.'),
    winDl: () => { if (!U.modal) setTimeout(() => openModal({ t: 'install' }), 400); }, // the link itself starts the download; this shows what to click next
    winapp: () => { openModal({ t: 'winapp' }); wuZoom(); wuDraw(); },
    install: async () => { U.menu = false; if (installEvt && !ONWIN) { installEvt.prompt(); installEvt = null; rerender(); } else openModal({ t: 'install' }); },
    google: () => LIVE ? showAuthErr('Google sign-in is still loading. Try again in a moment, or use your email.') : API.google().catch(er => showAuthErr(er.message)),
    openMark: () => { U.attBatch = d.b; U.attDay = 'today'; U.attMode = 'players'; go(role === 'coach' ? 'coach-mark' : role + '-attendance'); },
    pickBatch: () => { U.attBatch = d.b; rerender(); },
    pickBatchGo: () => { U.attBatch = d.b; U.attMode = 'players'; U.attDay = 'today'; },
    attDay: () => { U.attDay = d.v; rerender(); }, attMode: () => { U.attMode = d.v; rerender(); },
    mark: () => { (U.draft[d.k] = U.draft[d.k] || {})[d.p] = d.v; rerender(); },
    allP: () => { const m = U.draft[d.k] = U.draft[d.k] || {}; B.players.filter(p => p.batch === d.b).forEach(p => m[p.id] = 'P'); rerender(); },
    saveAtt: async () => { const r = await act('att.save', { bid: d.b, marks: U.draft[d.k] || {}, date: d.d, notify: d.n !== '0' }, { offline: true, link: role === 'coach' ? null : null }); if (r) delete U.draft[d.k]; rerender(); },
    attNotify: () => { U.notify = U.notify || {}; const cur = a.getAttribute('aria-checked') === 'true'; U.notify[d.k] = !cur; rerender(); toast(!cur ? 'Parents will get a message' : 'Saves quietly. No parent gets a message'); },
    joinBulk: () => openModal({ t: 'joinBulk', to: 'all' }),
    saveJoinBulk: () => { const pk = M.pick || {}; const ids = B.players.filter(p => inTo(p, M.to || 'all')).filter(p => pk[p.id] !== false).map(p => p.id); act('player.joined', { pids: ids, date: val('jb-d') }); },
    pwModal: () => openModal({ t: 'pw', s: d.s, p: d.p }),
    setOtherPw: async () => { const pw = val('pw-v'); if (pw && pw !== val('pw-v2')) return toast('The two passwords are not the same'); showCreds(await act(M.s ? 'staff.reset' : 'parent.reset', { id: M.s || M.p, pw })); },
    autoPw: async () => showCreds(await act(M.s ? 'staff.reset' : 'parent.reset', { id: M.s || M.p })),
    smark: () => act('staff.mark', { sid: d.s, s: d.v, d: d.d }, { quiet: true }),
    breakModal: () => openModal({ t: 'break', p: d.p }),
    saveBreak: () => act('player.break', { id: U.modal.p, from: val('br-f'), to: val('br-t'), why: val('br-w') }),
    unbreak: () => act('player.break', { id: d.p, remove: +d.i }, { keep: true }),
    leaveModal: () => openModal({ t: 'sleave', s: d.s }),
    saveLeave: () => act('staff.leave', { sid: U.modal.s, from: val('lv-f'), to: val('lv-t'), paid: val('lv-p') === '1', why: val('lv-w') }),
    clearLeave: () => act('staff.leave', { sid: U.modal.s, from: val('lv-f'), to: val('lv-t'), clear: true }),
    salModal: () => openModal({ t: 'sal', s: d.s }),
    checkin: () => act('coach.checkin', {}),
    gReset: () => { U.gsign = null; render(); },
    approve: () => { if (armed(a, 'Tap again: approve')) act('fee.approve', { id: d.id }); },
    unreject: () => act('fee.unreject', { id: d.id }),
    undoPay: () => { if (armed(a, 'Tap again: remove payment')) act('fee.undo', { id: d.id }); },
    playerBack: () => { if (armed(a, 'Tap again: bring back')) act('player.back', { id: d.p }); },
    staffBack: () => { if (armed(a, 'Tap again: bring back')) act('staff.back', { id: d.s }); },
    reject: () => openModal({ t: 'reject', id: d.id }),
    saveReject: () => act('fee.reject', { id: M.id, why: val('rj-w') }),
    feeFilter: () => { U.feeFilter = d.v; rerender(); },
    cfFilter: () => { U.cff = d.v; rerender(); },
    markPaid: () => openModal({ t: 'cash', p: d.p, m: d.m }),
    cash: () => openModal({ t: 'cash' }),
    saveCash: () => act('fee.record', { pid: val('c-p'), m: val('c-m'), via: val('c-how'), amt: val('c-amt') }),
    waive: () => act('fee.waive', { pid: d.p, m: d.m }),
    receipt: () => openModal({ t: 'receipt', p: d.p, m: d.m, id: d.id }),
    print: () => { // 1.30.1: a receipt opens as a PDF in its own tab, printed from there. The browser's print window over a pop-up could leave the screen dimmed and stuck.
      if (LIVE && d.id) { const w = window.open('/api/receipt/' + encodeURIComponent(d.id) + '.pdf?view=1', '_blank'); if (!w) location.href = '/api/receipt/' + encodeURIComponent(d.id) + '.pdf'; return; }
      window.print(); },
    spAddCancel: () => { const sel = $('#b-sp'); if (!sel) return; sel.selectedIndex = 0; sel.dispatchEvent(new Event('change', { bubbles: true })); },
    saveColor: () => act('brand.color', { color: val('s-color') }),
    colorAuto: async () => { const color = B.academy.logo ? await imgColor(B.academy.logo) : ''; act('brand.color', { auto: true, color }); },
    rcptPdf: async () => { const id = d.id; if (!id) return;
      if (LIVE) { const a = document.createElement('a'); a.href = '/api/receipt/' + encodeURIComponent(id) + '.pdf'; a.download = ''; document.body.appendChild(a); a.click(); a.remove(); return; }
      try { const r = await API.receiptData(id); if (!r || !window.RPDF) return toast('Could not make the PDF'); let img = null; const src = B.academy.logo;
        if (src) img = await new Promise(ok => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.drawImage(im, 0, 0, 256, 256); const bin = atob(c.toDataURL('image/jpeg', .9).split(',')[1]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); ok({ type: 'jpeg', w: 256, h: 256, bytes: u }); }; im.onerror = () => ok(null); im.src = src; });
        const blob = new Blob([RPDF.build(r, img)], { type: 'application/pdf' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Receipt-' + r.no + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } catch (er) { fail(er); } },
    sendNow: async () => { const r = await act('fee.remind', { to: U.remTo || 'all' }); if (r && r.data && r.data.wa && r.data.wa.length) openModal({ t: 'wa', list: r.data.wa }); },
    remindOne: async () => { const r = await act('fee.remind', { pid: d.p }); if (r && r.data && r.data.wa && r.data.wa.length) openModal({ t: 'wa', list: r.data.wa }); },
    saveTpl: () => act('reminders.save', { tpl: val('tpl') }),
    parentReset: () => openModal({ t: 'pw', p: d.p }),
    addPlayer: () => openModal({ t: 'addPlayer', b: d.b }),
    editPlayer: () => openModal({ t: 'addPlayer', p: d.p }),
    viewPlayer: () => openModal({ t: 'player', p: d.p }),
    pMiss: () => { U.pm = !U.pm; rerender(); },
    lgBg: () => { U.lg.bg = d.v; rerender(); setTimeout(lgDraw); },
    lgClear: async () => { if (!confirm('Remove your academy logo? Your initials show instead.')) return; try { const r = LIVE ? await API.logo({ clear: true }) : await API.act('logo.set', { clear: true }); if (r && r.boot) B = r.boot; else await refresh(true); rerender(); toast('Logo removed'); } catch (er) { fail(er); } },
    lgSave: async () => { const c = $('#lgc'); if (!c) return; let data = c.toDataURL('image/png'); if (data.length > 650000) { U.lg.bg = 'white'; lgDraw(); data = c.toDataURL('image/jpeg', .9); }
      const color = canvasColor(c); try { const r = LIVE ? await API.logo({ data, color }) : await API.act('logo.set', { data, color }); if (r && r.boot) B = r.boot; else await refresh(true); U.modal = null; U.lg = null; rerender(); toast((r && r.msg) || 'Logo saved'); } catch (er) { fail(er); } },
    askAll: () => openModal({ t: 'askAll' }),
    dAsked: () => { const ids = [d.p]; act('details.asked', { pids: ids }, { keep: true, quiet: !!(e && e.target && e.target.closest && e.target.closest('a')) }); },
    askNext: () => { const p = askQueue()[0]; if (!p) return toast('Everyone in this list was asked today'); waOpen(waHref(p.parentPhone, C.missMsg(B.academy.name, p, dLink(p)))); act('details.asked', { pids: [p.id] }, { keep: true, quiet: true }); },
    dAllCopy: () => copy(C.missAllMsg(B.academy.name, dAll()), 'Message copied. Paste it in your WhatsApp group or broadcast list'),
    dAllAsked: () => { const ids = askList().filter(p => p.parentPhone).map(p => p.id); if (ids.length) act('details.asked', { pids: ids }, { keep: true }); },
    dAllNew: () => { if (confirm('Stop the old group link and make a new one? Families who open the old link will be asked to get a new one.')) act('details.newall', {}, { keep: true }); },
    dCopy: () => { const p = player(d.p); if (p) copy(C.missMsg(B.academy.name, p, dLink(p)), 'Message with link copied'); },
    dNewLink: () => act('details.newlink', { pid: d.p }, { keep: true }),
    myDetails: () => openModal({ t: 'myDetails', p: d.p }),
    saveMyDetails: () => act('details.fill', { pid: M.p, name: val('dm-name'), phone: val('dm-phone'), dob: val('dm-dob'), same: !!(document.getElementById('dm-same') || {}).checked, ename: val('dm-en'), ephone: val('dm-ep') }),
    oldShow: () => { const b = $('#ap-old-box'); if (b) { b.hidden = false; a.remove(); const i = $('#ap-old'); if (i) i.focus(); } },
    oldPay: () => openModal({ t: 'cash', p: d.p, m: d.m }),
    savePlayer: async () => { const f = { name: val('ap-n'), dob: val('ap-dob'), batch: val('ap-b'), no: val('ap-no'), parentName: val('ap-p'), parentPhone: val('ap-ph'), parentEmail: val('ap-e'), addr: val('ap-ad'), fee: role === 'admin' ? val('ap-fee') : null, joined: val('ap-j') }; if (role === 'admin' && $('#ap-old')) f.old = val('ap-old');
      if (M.p) f.id = M.p; if (M.pre && M.pre.admId) f.admId = M.pre.admId;
      const r = await act(M.p ? 'player.update' : 'player.add', f); showCreds(r); },
    leave: () => { if (armed(a, 'Tap again: move to past players')) act('player.leave', { id: d.p }); },
    importPlayers: () => openModal({ t: 'import' }),
    /* 1.22.0: payments import and bulk mark paid */
    payImport: () => openModal({ t: 'payImp' }),
    payImpReset: () => { U.modal = { t: 'payImp' }; rerender(); },
    payImpTpl: () => { const ps = B.players.slice(0, 2), m0 = T.addMonth(B.month, -1); download('veyra-academy-past-payments.csv', '\ufeff' + csv([PAY_COLS.map(c => c[0]), ...(ps.length ? ps : [{ name: 'Aarav Patil', fee: 1500 }]).map((p, i) => [p.name, (batch(p.batch) || {}).name || '', T.monthName(i ? B.month : m0).replace(/(\w{3})\w* /, '$1 '), p.fee || '', i ? 'UPI' : 'Cash', ''])])); },
    payImpGo: async () => { const r = await act('fee.import', { rows: M.rows }, { quiet: true, keep: true }); if (r && r.data) { U.modal = { t: 'payImp', done: r.data }; U.feeSel = {}; rerender(); } },
    feeSelAll: () => { const ids = feeOpenIds(); const all = ids.length && ids.every(id => (U.feeSel || {})[id]); U.feeSel = {}; if (!all) ids.forEach(id => { U.feeSel[id] = true; }); rerender(); },
    feeSelClear: () => { U.feeSel = {}; rerender(); },
    feeBulk: async () => { const ids = Object.keys(U.feeSel || {}).filter(k => U.feeSel[k]); if (!ids.length) return toast('Tick some players first'); const w = d.mode === 'waive';
      if (!armed(a, w ? `Tap again: waive ${ids.length}` : `Tap again: mark ${ids.length} paid`)) return;
      const r = await act('fee.bulk', { m: U.feeMonth || B.month, pids: ids, mode: w ? 'waive' : 'paid', via: val('fb-via') || 'Cash', notify: !!(document.getElementById('fb-mail') || {}).checked }); if (r && r.data) U.feeSel = {}; rerender(); },
    importReset: () => { U.modal = { t: 'import' }; rerender(); },
    importTpl: () => download('veyra-academy-players.csv', '\ufeff' + csv([IMPORT_COLS.map(c => c[0]), ['Aarav Patil', (B.batches[0] || { name: 'U-10' }).name, '7', '14/03/2016', 'Sneha Patil', 'sneha@example.com', '9876543210', '', '', '', '']])),
    importGo: async () => { const M = U.modal; const map = {}; let gap = false; document.querySelectorAll('.imp-map').forEach(x => { if (!x.value) gap = true; map[x.dataset.from] = x.value; }); if (gap) return toast('Pick a batch for every name first');
      const rows = M.rows.map(r => Object.prototype.hasOwnProperty.call(map, r.batch || '') ? Object.assign({}, r, { batch: map[r.batch || ''] }) : Object.assign({}, r, { batch: (impBatch(r.batch) || {}).name || r.batch }));
      const r = await act('player.import', { rows }, { quiet: true }); if (r && r.data) { U.modal = { t: 'import', done: r.data }; rerender(); } },
    exportPlayers: () => download('players.csv', csv([['Name', 'Jersey', 'Batch', 'Date of birth', 'Parent', 'Parent email', 'Parent phone', 'Attendance %', 'Monthly fee', 'Owes', 'Joined'], ...B.players.map(p => [p.name, p.no, batch(p.batch).name, p.dob, p.parentName, p.parentEmail, p.parentPhone, p.att == null ? '' : p.att, p.fee, p.owes || 0, p.joined])])),
    exportFees: () => download('fees.csv', csv([['Receipt', 'Paid on', 'Player', 'For month', 'Amount', 'Paid by', 'UPI ID'], ...(B.payments || []).map(x => [x.receipt, T.date(x.at), (player(x.pid) || { name: 'Past player' }).name, x.old ? 'Previous dues' : x.m, x.amt, x.via, x.utr])])),
    exportAtt: () => { const rows = [['Date', 'Batch', 'Player', 'Mark', 'Marked by']]; Object.keys(B.attHistory || {}).sort().forEach(dt => Object.entries(B.attHistory[dt]).forEach(([bid, r]) => Object.entries(r.marks).forEach(([pid, v]) => rows.push([dt, batch(bid).name, (player(pid) || { name: 'Past player' }).name, { P: 'Present', L: 'Late', A: 'Absent' }[v], r.by])))); download('attendance.csv', csv(rows)); },
    exportAll: async () => { if (LIVE) { location.href = '/api/export'; return; } download('veyra-academy-data.json', JSON.stringify(B, null, 2), 'application/json'); },
    addStaff: () => openModal({ t: 'staff' }),
    editStaff: () => openModal({ t: 'staff', s: d.s }),
    saveStaff: async () => { const f = { name: val('st-n'), title: val('st-t'), phone: val('st-ph'), payType: val('st-pt'), payAmt: val('st-pa'), rates: Object.fromEntries($$('[data-rate]').map(x => [x.dataset.rate, x.value.trim()])) }; if (d.s) { f.id = d.s; act('staff.update', f); } else { f.email = val('st-e'); f.role = val('st-r'); f.pw = val('st-pw'); showCreds(await act('staff.add', f)); } },
    removeStaff: () => { if (armed(a, 'Tap again: remove')) act('staff.remove', { id: d.s }); },
    staffReset: () => openModal({ t: 'pw', s: d.s }),
    addBatch: () => { if (role !== 'admin') return; openModal({ t: 'batch' }); },
    goUpi: () => { go('admin-setup'); const t0 = Date.now(), find = () => { const i = $('#s-upi'); if (i) { i.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => i.focus({ preventScroll: true }), 350); } else if (Date.now() - t0 < 2000) setTimeout(find, 100); }; setTimeout(find, 120); }, // 1.20.2: checklist 'Add your UPI ID' goes straight to the UPI box
    editBatch: () => openModal({ t: 'batch', b: d.b }),
    saveBatch: () => (val('b-sp') === '__add' && !val('b-sp-new')) ? toast('Pick the new sport, or keep your sport') : act('batch.save', { id: M.b, name: val('b-n'), age: val('b-a'), days: $$('[data-day]').filter(x => x.checked).map(x => +x.dataset.day), time: val('b-t'), mins: val('b-m'), fee: val('b-f'), ground: val('b-g'), coaches: $$('[data-coach]').filter(x => x.checked).map(x => x.dataset.coach), branch: val('b-br'), tint: val('b-tint'), sport: val('b-sp') === '__add' ? (val('b-sp-new') || '') : val('b-sp'), otherName: val('b-other') }),
    delBatch: () => { if (armed(a, 'Tap again: remove')) act('batch.delete', { id: d.b }); },
    cancelSession: () => openModal({ t: 'cancel', b: d.b }),
    saveCancel: () => act('batch.off', { id: M.b, date: val('cx-d'), why: val('cx-w') }),
    undoOff: () => act('batch.off', { id: d.b, date: d.d }),
    addEnq: () => openModal({ t: 'enq' }),
    saveEnq: () => { const f = { n: val('q-n'), age: val('q-a'), parent: val('q-p'), phone: val('q-ph'), src: val('q-s'), fee: val('q-f'), note: val('q-no'), trial: val('q-t') }; if (M.id) act('adm.update', { id: M.id, ...f }); else act('adm.add', f); },
    delEnq: () => { if (armed(a, 'Tap again: remove')) act('adm.delete', { id: d.id }); },
    nextStage: e2 => { const x = B.adm.find(y => y.id === d.id); const k = STAGES.findIndex(s => s.id === x.s); moveTo(d.id, STAGES[k + 1].id); },
    enrol: () => { const x = B.adm.find(y => y.id === d.id); const bb = B.batches.find(b => b.name === x.age) || B.batches.find(b => x.age && b.name.toLowerCase().includes(x.age.toLowerCase())); openModal({ t: 'addPlayer', pre: { n: x.n, parent: x.parent, phone: x.phone, batch: bb && bb.id, admId: x.id } }); },
    offerOn: () => PUSH.on(),
    offerOff: () => PUSH.off(),
    offerNudge: () => { try { localStorage.setItem('vf-offer-nudge', '1'); } catch (_) {} rerender(); },
    offerInt: () => act('offer.interest', { id: d.id }),
    offerWho: () => openModal({ t: 'offerWho', id: d.id }),
    offerEnd: () => { if (armed(a, 'Tap again to end')) act('offer.end', { id: d.id }); },
    offerDel: () => { if (armed(a, 'Tap again to remove')) act('offer.delete', { id: d.id }); },
    delNotice: () => { if (armed(a, 'Tap again')) act('notice.delete', { id: d.id }); },
    newTourn: () => openModal({ t: 'tourn' }),
    editTourn: () => openModal({ t: 'tourn', id: d.v }),
    saveTourn: () => act('tourn.save', { id: M.id, name: val('t-n'), cat: val('t-c'), batch: val('t-b'), start: val('t-s'), end: val('t-e'), venue: val('t-v'), format: val('t-f'), entry: val('t-x'), sport: MULTI() ? val('t-sp') : '' }),
    delTourn: () => { if (armed(a, 'Tap again: remove')) act('tourn.delete', { id: d.v }); },
    tourn: () => { U.tourn = d.v; if (a.tagName !== 'A') rerender(); },
    addMatch: () => openModal({ t: 'match' }),
    saveMatch: () => act('match.save', { tid: U.tourn, vs: val('mt-vs'), date: val('mt-d'), time: val('mt-t'), venue: val('mt-v') }),
    squad: () => { const t = B.tournaments.find(x => x.id === U.tourn); U.sq = [...t.squad]; openModal({ t: 'squad' }); },
    sq: () => { const i = U.sq.indexOf(d.p); if (i > -1) U.sq.splice(i, 1); else U.sq.push(d.p); rerender(); },
    saveSquad: () => act('tourn.squad', { id: U.tourn, squad: U.sq }),
    result: () => openModal({ t: 'result', m: d.m }),
    scAdd: () => { readSc(); U.modal.sc.push(['', 1]); rerender(); },
    scDel: () => { readSc(); U.modal.sc.splice(+d.i, 1); if (!U.modal.sc.length) U.modal.sc.push(['', 1]); rerender(); },
    saveResult: () => { readSc(); const t = B.tournaments.find(x => x.matches.some(y => y.id === M.m)); if (val('r-us') === '' || val('r-them') === '') return toast('Add both scores'); act('match.result', { tid: t.id, mid: M.m, us: val('r-us'), them: val('r-them'), scorers: U.modal.sc.filter(s => s[0]), potm: val('r-potm') }); },
    cert: () => openModal({ t: 'cert', p: d.p, m: d.m }),
    tournResult: () => openModal({ t: 'tournResult', id: d.v }),
    saveTournResult: () => act('tourn.result', { id: M.id, result: val('tr-r') }),
    pickPlan: () => { U.planB = d.b; U.planEdit = null; rerender(); },
    planEdit: () => { const s = B.plans[U.planB] || { focus: '', note: '', drills: [] }; U.planEdit = { b: U.planB, focus: s.focus, note: s.note, drills: [...s.drills] }; rerender(); },
    planCancel: () => { U.planEdit = null; rerender(); },
    planSave: async () => { readPlan(); const r = await act('plan.save', { bid: U.planB, focus: U.planEdit.focus, note: U.planEdit.note, drills: U.planEdit.drills }); if (r) { U.planEdit = null; rerender(); } },
    addDrill: () => { if (!U.planEdit || U.planEdit.b !== U.planB) H.planEdit(); readPlan(); U.planEdit.drills.push(d.id); rerender(); },
    drillDel: () => { readPlan(); U.planEdit.drills.splice(+d.i, 1); rerender(); },
    drillUp: () => { readPlan(); const x = U.planEdit.drills, i = +d.i; [x[i - 1], x[i]] = [x[i], x[i - 1]]; rerender(); },
    newDrill: () => { readPlan(); openModal({ t: 'drill' }); },
    saveDrill: () => act('drill.add', { name: val('dr-n'), cat: val('dr-c'), mins: val('dr-m'), sport: MULTI() ? SPK(U.planB) : '' }),
    logInjury: () => openModal({ t: 'injury', p: d.p }),
    saveInjury: () => act('injury.add', { pid: val('i-p'), what: val('i-w'), status: val('i-s'), back: val('i-b') }),
    editMed: () => openModal({ t: 'med', p: d.p }),
    saveMed: () => act('medical.save', { pid: M.p, blood: val('md-b'), allergy: val('md-a'), note: val('md-n'), ename: val('md-en'), ephone: val('md-ep') }),
    docToggle: () => act('doc.set', { pid: d.p, key: d.k, clear: !!d.on }, { quiet: true }),
    askDocs: () => act('docs.ask', {}),
    addStock: () => openModal({ t: 'stock' }), editStock: () => openModal({ t: 'stock', id: d.id }),
    saveStock: () => act('kit.save', { id: M.id, name: val('k-n'), have: val('k-h'), min: val('k-m') }),
    delStock: () => { if (armed(a, 'Tap again: remove')) act('kit.delete', { id: d.id }); },
    qty: () => act('kit.qty', { id: d.id, d: +d.d }, { quiet: true }),
    giveKit: () => openModal({ t: 'kitGive', p: d.p }),
    saveKit: () => act('kit.give', { pid: M.p, size: val('kg-s') }),
    kitUndo: () => act('kit.give', { pid: d.p }),
    addExp: () => openModal({ t: 'exp' }),
    saveExp: () => act('expense.add', { what: val('e-n'), amt: val('e-a'), cat: val('e-c'), date: val('e-d') }),
    delExp: () => { if (armed(a, '×?')) act('expense.delete', { id: d.id }); },
    paySal: () => U.modal && U.modal.t === 'sal' ? act('salary.paid', { sid: U.modal.s, amt: val('sal-a'), note: val('sal-n') }) : act('salary.paid', { sid: d.s }),
    ground: () => { U.ground = d.v; rerender(); },
    addGround: () => openModal({ t: 'ground' }), editGround: () => openModal({ t: 'ground', id: d.v }),
    saveGround: () => act('ground.save', { id: M.id, name: val('g-n'), map: val('g-m') }),
    delGround: () => { if (armed(a, 'Tap again: remove')) act('ground.delete', { id: d.v }); },
    book: () => openModal({ t: 'book', d: d.d, time: d.t }),
    saveBook: () => act('booking.add', { gid: U.ground, date: M.d, time: M.time, what: val('bk-w') }),
    unbook: () => { if (armed(a, 'Remove?')) act('booking.delete', { id: d.id }); },
    wish: () => act('wish', { pid: d.p }),
    child: () => { U.child = d.p; rerender(); },
    calM: () => { U.calM = d.v; rerender(); },
    pay: () => openModal({ t: 'pay', p: d.p, m: d.m }),
    payNext: () => { U.modal.step2 = true; rerender(); setTimeout(() => $('#utr') && $('#utr').focus(), 30); },
    payBack: () => { U.modal.step2 = false; rerender(); },
    paySubmit: async () => { const v = val('utr').replace(/\s/g, ''); if (!v && M.shot) return act('fee.pay', { pid: M.p, m: M.m, shot: M.shot.id }); if (!/^\d{12}$/.test(v)) { const er = $('#utrErr'); er.textContent = 'The ID has 12 digits. You typed ' + v.length + '.'; er.style.color = 'var(--bad)'; return; } act('fee.pay', { pid: M.p, m: M.m, utr: v }); },
    copyUpi: () => copy(B.academy.upi, 'UPI ID copied'),
    copyText: () => copy(d.t, 'Copied'),
    pip: () => { readProg(); U.prog[U.progP].scores[+d.k] = +d.n; rerender(); },
    saveProg: async () => { readProg(); const s = U.prog[U.progP]; const r = await act('progress.save', { pid: U.progP, scores: s.scores, note: s.note }); if (r) delete U.prog[U.progP]; rerender(); },
    plan: () => { U.planSel = d.v; rerender(); },
    codeApply: () => applyCode(val('pcode')),
    codeClear: () => { U.code = null; rerender(); },
    buyPlan: async () => { if (!LIVE) return openModal({ t: 'buy', plan: U.planSel }); a.disabled = true; try { const r = await API.buyPlan(U.planSel, U.code && U.code.prices[U.planSel] ? U.code.code : ''); await refresh(); rerender(); toast(r.msg || 'Payment received. Your plan is on.'); } catch (er) { fail(er); } a.disabled = false; },
    apAsk: () => openModal({ t: 'apOn' }),
    apOffAsk: () => openModal({ t: 'apOff' }),
    apStart: async () => { a.disabled = true; try { const r = await API.autopayStart(); U.modal = null; await refresh(); rerender(); toast(r.msg || 'Auto-debit is on'); } catch (er) { fail(er); } a.disabled = false; },
    apOff: async () => { a.disabled = true; try { const r = await API.autopayOff(); U.modal = null; await refresh(); rerender(); toast(r.msg || 'Auto-debit is off'); } catch (er) { fail(er); } a.disabled = false; },
    buyTest: async () => { const r = await DemoAPI.buyPlan(M.plan); await refresh(); U.modal = null; rerender(); toast(r.msg, CFG.hosted ? undefined : { href: 'hq.html', label: 'See it in HQ' }); },
    lic: async () => { const code = val('lic'); if (!/^VFB-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(code)) return toast('Keys look like VFB-XXXX-XXXX-XXXX'); try { const r = await API.activateKey(code); await refresh(); rerender(); toast(r.msg || 'Key activated'); } catch (er) { fail(er); } },
    saveFees: () => act('academy.save', Object.assign({ upi: val('s-upi'), payee: val('s-payee'), dueDay: val('s-due'), lateAfter: val('s-lateafter'), lateFee: val('s-late') }, document.getElementById('s-from') ? { feesFrom: val('s-from') } : {})),
    saveAcademy: () => act('academy.save', { name: val('s-name'), place: val('s-place'), sport: val('s-sport'), otherName: val('s-other'), selfCheckin: !!($('#s-self') || {}).checked, coachFees: !!($('#s-cfees') || {}).checked }),
    savePw: async () => { try { const r = await API.changePw(val('ac-old'), val('ac-new')); closeModal(); toast(r.msg || 'Password changed'); } catch (er) { fail(er); } },
    savePhone: () => act('parent.phone', { phone: val('ac-ph') })
  };
  if (!H[act_] && SXH[act_]) { await SXH[act_](d, a); return; }
  if (!H[act_] && MKH[act_]) { await MKH[act_](d, a); return; }
  if (H[act_]) { if (a.tagName === 'BUTTON' && a.closest('form') && a.type === 'submit') return; await H[act_](); }
});
function readSc() { if (!U.modal || !U.modal.sc) return; U.modal.sc = U.modal.sc.map((s, i) => { const sel = document.querySelector(`[data-sc="${i}"]`), n = document.querySelector(`[data-scn="${i}"]`); return [sel ? sel.value : s[0], n ? Math.max(1, +n.value || 1) : s[1]]; }); }
function readPlan() { if (!U.planEdit) return; const f = $('#pl-focus'), n = $('#pl-note'); if (f) U.planEdit.focus = f.value; if (n) U.planEdit.note = n.value; }
function readProg() { const n = $('#progNote'); if (n && U.prog[U.progP]) U.prog[U.progP].note = n.value; }

/* logo cropper: zoom with the slider, drag to move */
function lgDraw() { const c = $('#lgc'), L = U.lg; if (!c || !L || !L.img) return; const g = c.getContext('2d'), S = 512; g.clearRect(0, 0, S, S); if (L.bg === 'white') { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); }
  const w = L.img.naturalWidth || 512, h = L.img.naturalHeight || 512, k = Math.min(S / w, S / h) * L.z, dw = w * k, dh = h * k; g.drawImage(L.img, (S - dw) / 2 + L.x, (S - dh) / 2 + L.y, dw, dh); }
function lgLoad(file) { if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(file.type)) return toast('Pick a PNG, JPG or SVG file'); if (file.size > 8 * 1024 * 1024) return toast('Pick a file under 8 MB');
  const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { U.lg = { img, z: 1, x: 0, y: 0, bg: file.type === 'image/jpeg' ? 'white' : 'none' }; openModal({ t: 'logo' }); setTimeout(lgDraw, 30); }; img.onerror = () => toast('Could not open this picture. Try a PNG or JPG.'); img.src = url; }
let lgDrag = null;
document.addEventListener('pointerdown', e => { if (e.target.id !== 'lgc' || !U.lg) return; const r = e.target.getBoundingClientRect(); lgDrag = { sx: e.clientX, sy: e.clientY, x: U.lg.x, y: U.lg.y, k: 512 / r.width }; e.target.setPointerCapture(e.pointerId); });
document.addEventListener('pointermove', e => { if (!lgDrag || !U.lg) return; U.lg.x = lgDrag.x + (e.clientX - lgDrag.sx) * lgDrag.k; U.lg.y = lgDrag.y + (e.clientY - lgDrag.sy) * lgDrag.k; lgDraw(); });
document.addEventListener('pointerup', () => { lgDrag = null; });
document.addEventListener('input', e => { if (e.target.id === 'lg-z' && U.lg) { U.lg.z = +e.target.value; lgDraw(); } });
document.addEventListener('change', e => { if (e.target.id === 'lg-file' && e.target.files[0]) { lgLoad(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'cfq') { U.cfq = t.value; const pos = t.selectionStart; rerender(); const n = $('#cfq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (t.id === 'fq') { U.fq = t.value; const pos = t.selectionStart; rerender(); const n = $('#fq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
  if (t.id === 'pq') { U.pq = t.value; const pos = t.selectionStart; rerender(); const n = $('#pq'); n.focus(); n.setSelectionRange(pos, pos); }
  if (t.id === 'aq') { U.aq = t.value; $('#board').innerHTML = boardHTML(); }
  if (t.id === 'tpl') { const p = B.players.find(x => (x.bills || []).some(b => b.st === 'due' || b.st === 'overdue')); if (p) { const b = p.bills.find(x => x.st === 'due' || x.st === 'overdue'); $('#tplPrev').textContent = C.fillTpl({ settings: { tpl: t.value }, name: B.academy.name }, p, b, p.owes); } }
  if (t.id === 'utr') { t.value = t.value.replace(/\D/g, '').slice(0, 12); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'pb') { U.pb = t.value; rerender(); }
  if (t.id === 'groundSel') { U.ground = t.value; rerender(); }
  if (t.id === 'feeMonth') { U.feeMonth = t.value; U.feeSel = {}; rerender(); }
  if (t.dataset.fsel) { U.feeSel = U.feeSel || {}; U.feeSel[t.dataset.fsel] = t.checked; rerender(); }
  if (t.id === 'sday') { U.sday = t.value; rerender(); }
  if (t.id === 'attPick') { U.attDay = t.value === B.today ? 'today' : t.value === B.yesterday ? 'yesterday' : t.value; rerender(); }
  if (t.id === 'attBr') { U.attBr = t.value; U.attBatch = ''; rerender(); }
  if (t.id === 'remTo') { U.remTo = t.value; rerender(); }
  if (t.id === 'cfMonth') { U.cfMonth = t.value; rerender(); }
  if (t.id === 'jb-to') { U.modal.to = t.value; U.modal.pick = null; rerender(); }
  if (t.dataset.jb) { const pk = U.modal.pick = U.modal.pick || {}; pk[t.dataset.jb] = t.checked; }
  if (t.id === 'progP') { readProg(); U.progP = t.value; rerender(); }
  if (['f-sport', 's-sport', 'b-sp'].includes(t.id)) { const i = $('#' + t.id.replace(/-(sport|sp)$/, '-other')); const box = i && i.closest('[data-other-for]'); if (box) { box.hidden = t.value !== 'other'; if (t.value === 'other' && !i.value) i.focus(); } }
  if (t.id === 'b-sp') { const add = t.value === '__add', box = $('#b-sp-add'), n = $('#b-sp-note'); if (box) box.hidden = !add; if (n) { n.hidden = add; if (!add) n.innerHTML = sportNote(t.value, U.modal && U.modal.b ? batch(U.modal.b) : null); } if (add) { const nw = $('#b-sp-new'); if (nw) { nw.value = ''; nw.focus(); } } const ob = $('#b-other'), obx = ob && ob.closest('[data-other-for]'); if (obx) obx.hidden = true; }
  if (t.id === 'b-sp-new') { const ob = $('#b-other'), obx = ob && ob.closest('[data-other-for]'); if (obx) { obx.hidden = t.value !== 'other'; if (t.value === 'other' && !ob.value) ob.focus(); } }
  if (t.id === 'st-pt') { const pl = t.value === 'place', bx = $('#st-places'); if (bx) bx.hidden = !pl; const lb = document.querySelector('label[for="st-pa"] > span'); if (lb) lb.textContent = pl ? 'Usual amount per day (₹)' : t.value === 'session' ? 'Amount per day (₹)' : 'Amount (₹)'; }
  if (t.id === 'c-p') { $('#c-months').innerHTML = cashMonths(t.value); }
  if (t.dataset.rule) act('reminders.save', { rules: { [t.dataset.rule]: t.checked } }, { quiet: true }).then(() => toast(t.checked ? 'Reminder on' : 'Reminder off'));
  if (t.dataset.chan) act('reminders.save', { chan: { [t.dataset.chan]: t.checked } }, { quiet: true });
  if (t.id === 's-google') act('academy.save', { google: t.checked }, { quiet: true }).then(() => toast(t.checked ? 'Google sign-in on' : 'Google sign-in off'));
  if (t.dataset.inj) act('injury.status', { id: t.dataset.inj, status: t.value });
  if (t.dataset.import && t.files && t.files[0]) { const f = t.files[0];
    if (/\.xlsx?$/i.test(f.name)) { U.modal = { t: 'import', err: 'This is an Excel file. In Excel, use File › Save as › CSV, then pick that file.' }; return rerender(); }
    const r = readImport(await f.text(), f.name); U.modal = Object.assign({ t: 'import' }, r); rerender(); }
  if (t.dataset.payimp && t.files && t.files[0]) { const f = t.files[0];
    if (/\.xlsx?$/i.test(f.name)) { U.modal = { t: 'payImp', err: 'This is an Excel file. In Excel, use File › Save as › CSV, then pick that file.' }; return rerender(); }
    const r = readPayImport(await f.text(), f.name); if (r.err) { U.modal = { t: 'payImp', err: r.err }; return rerender(); }
    U.modal = { t: 'payImp', busy: true, file: r.file }; rerender();
    const c = await act('fee.import', { rows: r.rows, check: true }, { quiet: true, keep: true }); U.modal = c && c.data ? { t: 'payImp', rows: r.rows, file: r.file, check: c.data } : { t: 'payImp' }; rerender(); }
  if (t.dataset.shot && t.files && t.files[0] && U.modal) {
    const M = U.modal; try { const f = await shrinkImg(t.files[0]); const r = await API.upload(f, M.p, 'payshot'); M.shot = { id: r.id || 'demo', name: t.files[0].name }; rerender(); } catch (er) { fail(er); }
  }
  if (t.dataset.up && t.files && t.files[0]) {
    const f = t.files[0]; if (f.size > 4 * 1024 * 1024) return toast('Please pick a file under 4 MB');
    try { const r = await API.upload(f, t.dataset.p, t.dataset.up); await act('doc.set', { pid: t.dataset.p, key: t.dataset.up, file: r.id || '', name: f.name }); } catch (er) { fail(er); }
  }
});
/* player import: CSV from Excel or Google Sheets */
const IMPORT_COLS = [['Player name', 'name', /^(player\s*)?name$|^player$|^child/], ['Batch', 'batch', /^batch|^group|^team/], ['Jersey no', 'no', /jersey|^no\.?$|^number/], ['Date of birth', 'dob', /birth|dob/], ['Parent name', 'parentName', /parent.*name|father|mother|guardian/], ['Parent email', 'parentEmail', /e-?mail/], ['Parent phone', 'parentPhone', /phone|mobile|whatsapp|contact/], ['Monthly fee', 'fee', /^(?!.*(regist|admission|pending|due)).*fee/], ['Joined on', 'joined', /join/], ['Previous pending', 'old', /pending|previous|old (due|fee|bal)|balance|^due/], ['Address', 'addr', /address|^area$|locality/]];
function parseCSV(text) {
  text = text.replace(/^\ufeff/, ''); const rows = []; let row = [], f = '', q = false;
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(f); f = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(c => c.trim())) rows.push(row); row = []; } else f += ch; }
  row.push(f); if (row.some(c => c.trim())) rows.push(row); return rows;
}
function isoDate(s) { s = String(s || '').trim(); if (!s) return ''; let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/); if (m) { const y = m[3].length === 2 ? (+m[3] > 40 ? '19' : '20') + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; } return ''; }
// batch names from a sheet: exact match first, then ignoring case, spaces and dashes ("girls-vibgyor" = "Girls Vibgyor")
function impBatch(n) { const k = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); const x = k(n); if (!x) return B.batches.length === 1 ? B.batches[0] : null; return B.batches.find(b => b.name === n) || B.batches.find(b => k(b.name) === x) || null; }
function readImport(text, name) {
  const rows = parseCSV(text); if (rows.length < 2) return { err: 'This file has no player rows. Use the template and save it as CSV.' };
  while (rows.length > 1 && rows[0].filter(c => c.trim()).length < 2) rows.shift(); // a title line above the headings
  const head = rows[0].map(h => h.trim().toLowerCase()); const map = {}; IMPORT_COLS.forEach(([, k, re]) => { const i = head.findIndex((h, j) => re.test(h) && !Object.values(map).includes(j)); if (i >= 0) map[k] = i; });
  if (map.name == null) return { err: 'Could not find a "Player name" column. Use the template headings.' };
  const out = rows.slice(1).map(r => { const o = {}; Object.entries(map).forEach(([k, i]) => { o[k] = String(r[i] || '').trim(); }); o.dob = isoDate(o.dob); o.joined = isoDate(o.joined); o.fee = String(o.fee || '').replace(/[^\d]/g, ''); if (o.old != null) o.old = String(o.old).replace(/[^\d.]/g, ''); o.no = String(o.no || '').replace(/[^\d]/g, ''); o.parentPhone = String(o.parentPhone || '').replace(/[^\d+]/g, ''); return o; }).filter(o => o.name);
  if (!out.length) return { err: 'No player names found in the file.' };
  if (out.length > 500) return { err: 'Please import up to 500 players at a time.' };
  return { rows: out, file: name };
}
/* 1.22.0: past payments from Excel or Google Sheets: one row per player per month */
const PAY_COLS = [['Player name', 'name', /^(player\s*)?name$|^player$|^child|^student/], ['Batch', 'batch', /^batch|^group|^team/], ['Month', 'month', /month|^for$|period/], ['Amount', 'amt', /amount|^amt|^fee|paid ?\(?₹|^rs|^inr/], ['Paid by', 'via', /paid ?by|mode|method|via|^how/], ['Paid on', 'date', /paid ?on|^date|^on$|when/]];
function readPayImport(text, name) {
  const rows = parseCSV(text); if (rows.length < 2) return { err: 'This file has no payment rows. Use the template and save it as CSV.' };
  while (rows.length > 1 && rows[0].filter(c => c.trim()).length < 2) rows.shift();
  const head = rows[0].map(h => h.trim().toLowerCase()); const map = {}; PAY_COLS.forEach(([, k, re]) => { const i = head.findIndex((h, j) => re.test(h) && !Object.values(map).includes(j)); if (i >= 0) map[k] = i; });
  if (map.name == null) return { err: 'Could not find a "Player name" column. Use the template headings.' };
  if (map.month == null) return { err: 'Could not find a "Month" column. Add one, like Nov 2026.' };
  const out = rows.slice(1).map(r => { const o = {}; Object.entries(map).forEach(([k, i]) => { o[k] = String(r[i] || '').trim(); }); o.amt = String(o.amt || '').replace(/[^\d.]/g, ''); o.date = isoDate(o.date); return o; }).filter(o => o.name);
  if (!out.length) return { err: 'No player names found in the file.' };
  if (out.length > 3000) return { err: 'Please import up to 3,000 payments at a time.' };
  return { rows: out, file: name };
}
/* phone screenshots can be big: shrink to a 1600px JPEG before sending */
function shrinkImg(file) {
  return new Promise(res => { if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return res(file); const url = URL.createObjectURL(file); const im = new Image();
    im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(b => res(b ? new File([b], (file.name || 'screenshot').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file), 'image/jpeg', 0.82); };
    im.onerror = () => { URL.revokeObjectURL(url); res(file); }; im.src = url; });
}
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'enqForm') {
    const m = $('#eq-msg'), body = { name: val('eq-n'), academy: val('eq-a'), phone: val('eq-p'), email: val('eq-e'), website: val('eq-w'), vid: (window.VA && VA.vid ? VA.vid() : '') };
    m.className = 'bad'; if (!body.name) { m.textContent = 'Add your name'; return; }
    if (!/^\S+@\S+\.\S+$/.test(body.email) && body.phone.replace(/\D/g, '').length < 10) { m.textContent = 'Add a phone number or email so we can reach you'; return; }
    const btn = f.querySelector('[type=submit]'); btn.disabled = true;
    try { if (LIVE) await LiveAPI.req('/api/enquiry', body); f.reset(); m.className = 'ok'; m.textContent = 'Thanks! We will get back to you within a day.'; } catch (err) { m.textContent = err.message; }
    btn.disabled = false; return;
  }
  if (f.id === 'authForm') {
    const kind = f.dataset.kind, em = val('f-em').toLowerCase(), pw = $('#f-pw') ? $('#f-pw').value : '';
    const btn = f.querySelector('[type=submit]'); showAuthErr('');
    // 1.20.2: check the sign-up boxes in the order people see them, and put the cursor in the first empty one
    if (kind === 'signup') { if (!val('f-ac')) { showAuthErr('Add your academy name'); $('#f-ac').focus(); return; } if ($('#f-sport') && !val('f-sport')) { showAuthErr('Pick your sport'); $('#f-sport').focus(); return; } if (val('f-sport') === 'other' && $('#f-other') && !val('f-other')) { showAuthErr('Type the name of your sport'); $('#f-other').focus(); return; } if (!val('f-nm')) { showAuthErr('Add your name'); $('#f-nm').focus(); return; } }
    if (kind !== 'reset' && !/^\S+@\S+\.\S+$/.test(em)) { showAuthErr('Enter your email'); $('#f-em').focus(); return; }
    if (((kind === 'signup' && !U.gsign) || kind === 'reset') && pw.length < 8) { showAuthErr('Use at least 8 characters for the password'); if ($('#f-pw')) $('#f-pw').focus(); return; }
    if (kind === 'signup' && (!val('f-ac') || !val('f-nm'))) { showAuthErr('Add the academy name and your name'); return; }
    btn.disabled = true;
    try {
      if (kind === 'login') { const r = await API.login(em, pw); await afterLogin(r); }
      else if (kind === 'signup') { const r = await API.signup({ academy: val('f-ac'), sport: val('f-sport'), otherName: val('f-other'), name: val('f-nm'), city: val('f-city'), phone: val('f-ph'), code: val('f-code'), email: em, pw, gtoken: U.gsign ? U.gsign.gtoken : undefined }); U.gsign = null; await afterLogin(Object.assign({ created: true, msg: `Welcome, ${first(val('f-nm'))}. Your ${CFG.plans.trial}-day free trial has started.` }, r)) /* 1.20.2: one message, not two stacked */; }
      else if (kind === 'forgot') { const r = await API.forgot(em); showAuthErr(''); toast(r.msg || 'If this email has an account, a link is on its way.'); }
      else if (kind === 'reset') { await API.resetPw(f.dataset.token, pw); toast('Password saved. Log in now.'); go('login'); }
    } catch (er) { showAuthErr(er.message); }
    btn.disabled = false;
  }
  if (f.id === 'offerForm') { const t = val('of-t'); if (!t) { $('#of-t').focus(); return; } const btn = f.querySelector('[type=submit]'); btn.disabled = true; const r = await act('offer.post', { kind: val('of-k'), to: val('of-to'), title: t, body: val('of-b'), price: val('of-p'), was: val('of-w'), until: val('of-u') }); const nf = document.getElementById('offerForm'); if (r && nf) nf.reset(); if (nf) nf.querySelector('[type=submit]').disabled = false; }
  if (f.id === 'noticeForm') { const t = val('n-title'); if (!t) { $('#n-title').focus(); return; } const r = await act('notice.post', { title: t, body: val('n-body'), to: val('n-to') }); if (r) f.reset(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && (U.modal || U.menu)) { U.menu = false; closeModal(); }
  const c = e.target.closest && e.target.closest('.adm'); if (c && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const x = B.adm.find(y => y.id === c.dataset.id), k = STAGES.findIndex(s => s.id === x.s);
    if (e.key === 'ArrowRight' && k < 3) { e.preventDefault(); moveTo(x.id, STAGES[k + 1].id); } if (e.key === 'ArrowLeft' && k > 0) { e.preventDefault(); moveTo(x.id, STAGES[k - 1].id); } }
  if (c && e.key === 'Enter' && e.target === c) openModal({ t: 'enq', id: c.dataset.id });
  if (e.target.dataset && e.target.dataset.act === 'pip' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('click', e => { const s = e.target.closest('[data-scroll]'); if (s) { e.preventDefault(); const el = document.getElementById(s.dataset.scroll); if (el) el.scrollIntoView({ behavior: 'smooth' }); } });

/* ---------- admissions drag (mouse at once, touch after a short hold so the board still scrolls) ---------- */
function moveTo(id, stage) {
  const x = B.adm.find(y => y.id === id); if (!x) return; const was = x.s; x.s = stage; x.at = Date.now();
  const b = $('#board'); if (b) { b.innerHTML = boardHTML(id); const c = b.querySelector(`.adm[data-id="${id}"]`); c && c.focus({ preventScroll: true }); }
  if (was !== stage) { toast(`${first(x.n)} moved to ${STAGES.find(s => s.id === stage).name}`); API.act('adm.move', { id, s: stage }).catch(er => { fail(er); refresh(true).then(rerender); }); }
}
let drag = null, holdT = null, moved = false;
document.addEventListener('pointerdown', e => {
  const card = e.target.closest('.adm'); if (!card || e.target.closest('.next') || e.button > 0) return;
  const start = { x: e.clientX, y: e.clientY }; moved = false;
  const begin = () => { const r = card.getBoundingClientRect(); const g = card.cloneNode(true); g.classList.add('ghost'); g.style.width = r.width + 'px';
    const st = STAGES.find(s => s.id === B.adm.find(y => y.id === card.dataset.id).s); g.insertAdjacentHTML('afterbegin', `<span class="stagetag">${st.name}</span>`); document.body.appendChild(g);
    drag = { card, g, id: card.dataset.id, dx: start.x - r.left, dy: start.y - r.top, lx: start.x, rot: 0, over: null, sx: start.x, sy: start.y }; card.classList.add('lift'); place(start.x, start.y); };
  if (e.pointerType === 'touch') { holdT = setTimeout(() => { holdT = null; begin(); }, 260);
    const cancel = ev => { if (holdT && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 8) { clearTimeout(holdT); holdT = null; moved = true; } };
    card.addEventListener('pointermove', cancel); card.addEventListener('pointerup', () => { const tap = !!holdT && !moved; clearTimeout(holdT); holdT = null; card.removeEventListener('pointermove', cancel); if (tap) openModal({ t: 'enq', id: card.dataset.id }); }, { once: true });
  } else { e.preventDefault(); begin(); }
});
function place(x, y) { const d = drag, v = x - d.lx; d.lx = x; d.rot += (Math.max(-8, Math.min(8, v * .6)) - d.rot) * .3; if (Math.hypot(x - d.sx, y - d.sy) > 6) moved = true;
  d.g.style.transform = `translate(${x - d.dx}px,${y - d.dy}px) rotate(${-4 + d.rot}deg) scale(1.03)`;
  const el = document.elementFromPoint(x, y), col = el && el.closest('.col');
  $$('.col').forEach(c => c.classList.toggle('over', c === col));
  if (col) { const st = STAGES.find(s => s.id === col.dataset.stage); d.g.style.setProperty('--c', TINT[st.t]); d.g.querySelector('.stagetag').textContent = st.name; }
  d.over = col; const b = $('#board'); if (b && b.scrollWidth > b.clientWidth) { const r = b.getBoundingClientRect(); if (x > r.right - 36) b.scrollLeft += 10; else if (x < r.left + 36) b.scrollLeft -= 10; } }
window.addEventListener('pointermove', e => { if (drag) { e.preventDefault(); place(e.clientX, e.clientY); } }, { passive: false });
window.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
const end = () => { if (!drag) return; const d = drag; drag = null; d.g.remove(); $$('.col').forEach(c => c.classList.remove('over'));
  if (!moved) { d.card.classList.remove('lift'); openModal({ t: 'enq', id: d.id }); return; }
  if (d.over) moveTo(d.id, d.over.dataset.stage); else d.card.classList.remove('lift'); if (U.stale) { U.stale = false; liveUpdate(); } };
window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);

function reveal() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('pre'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.rv').forEach(el => { if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('pre'); io.observe(el); } });
}

/* ---------- start ---------- */
(async function init() {
  U.outbox = outbox.get().length;
  window.addEventListener('hashchange', () => { U.menu = false; U.modal = null; U.planEdit = null; render(); window.scrollTo(0, 0); countUp(); reveal(); });
  await refresh(true);
  render(); countUp(); reveal();
  API.subscribe(liveUpdate);
  if (LIVE) { flush(); if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); }
  /* installed app opens the user's own app, not the website */
  if ((window.matchMedia('(display-mode: standalone)').matches || navigator.standalone || WINAPP) && !location.hash) location.hash = '#app';
  wuStart();
  try { if (sessionStorage.getItem('va_fresh')) { sessionStorage.removeItem('va_fresh'); setTimeout(() => toast('Updated. You have the newest version.'), 900); } } catch (_) {}
  /* new version on the server: reload by itself when the person is not in the middle of something */
  if (LIVE && CFG.version) { const check = () => fetch('/healthz', { cache: 'no-store' }).then(r => r.json()).then(j => { if (j.version && j.version !== CFG.version) { const busy = U.modal || unsavedAtt() || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)); if (busy) U.newVersion = true; else { try { sessionStorage.setItem('va_fresh', j.version); } catch (_) {} location.reload(); } } }).catch(() => {}); setInterval(check, 10 * 60e3); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); }); }
  setInterval(() => { if (B && !U.modal && !drag && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { const t = B.today; refresh(true).then(() => { if (B && B.today !== t) { U.draft = {}; rerender(); } }); } }, 5 * 60 * 1000);
})();

/* ---------- Hindi and Marathi for the parent and coach apps ----------
   Buttons, labels and messages are translated. Names, notices, drills and anything the academy types stay as typed. */
const LANGS = [['en', 'English'], ['hi', 'हिंदी'], ['mr', 'मराठी']];
let LANG = (() => { try { const v = localStorage.getItem('vf-lang'); return ['hi', 'mr'].includes(v) ? v : 'en'; } catch (_) { return 'en'; } })();
function setLang(v) { LANG = ['hi', 'mr'].includes(v) ? v : 'en'; try { localStorage.setItem('vf-lang', LANG); } catch (_) {} document.documentElement.lang = LANG === 'en' ? 'en-IN' : LANG; rerender(); }
const i18nRole = () => !!(B && B.me && (B.me.role === 'parent' || B.me.role === 'coach'));
const i18nOn = () => LANG !== 'en' && i18nRole() && route().view === 'app';
function langPicker() { return i18nRole() ? `<label class="lang-pick" title="Language"><span class="sr">Language</span>${ic('globe')}<select data-lang aria-label="Language">${LANGS.map(([k, l]) => `<option value="${k}" ${k === LANG ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''; }

// English | Hindi | Marathi
const I18 = `Today|आज|आज
Update ready|अपडेट तैयार है|अपडेट तयार आहे
Restart now|अभी रीस्टार्ट करें|आता रीस्टार्ट करा
Later|बाद में|नंतर
Downloading update|अपडेट डाउनलोड हो रहा है|अपडेट डाउनलोड होत आहे
Updating…|अपडेट हो रहा है…|अपडेट होत आहे…
App & updates|ऐप और अपडेट|अॅप आणि अपडेट
Restart to get the new version. You stay logged in.|नया वर्शन पाने के लिए रीस्टार्ट करें। आप लॉग इन रहेंगे।|नवीन व्हर्जनसाठी रीस्टार्ट करा. तुम्ही लॉग इन राहाल.
Updated. You have the newest version.|अपडेट हो गया। अब आपके पास नया वर्शन है।|अपडेट झाले. आता तुमच्याकडे नवीन व्हर्जन आहे.
Previous dues|पिछला बकाया|मागील थकबाकी
Pay previous dues|पिछला बकाया भरें|मागील थकबाकी भरा
Pay previous dues by UPI|पिछला बकाया UPI से भरें|मागील थकबाकी UPI ने भरा
Open bills|बाकी बिल|बाकी बिले
From earlier months|पिछले महीनों का|मागील महिन्यांची
Batch fees|बैच की फ़ीस|बॅचची फी
Your batches only. Only the owner can mark a fee paid.|सिर्फ़ आपके बैच। फ़ीस भरी हुई सिर्फ़ मालिक मार्क कर सकते हैं।|फक्त तुमच्या बॅच. फी भरली असे फक्त मालक नोंदवू शकतात.
Due|देना है|भरायची
Checking|जाँच में|तपासणीत
To pay|बाकी|बाकी
players|खिलाड़ी|खेळाडू
Remind|याद दिलाएँ|आठवण करा
No bills for this month yet.|इस महीने का कोई बिल अभी नहीं।|या महिन्याचे बिल अजून नाही.
The academy owner has not shared fees with coaches.|अकादमी मालिक ने कोच के साथ फ़ीस शेयर नहीं की है।|अकादमी मालकाने कोचसोबत फी शेअर केलेली नाही.
Take attendance|हाज़िरी लें|हजेरी घ्या
Training plan|ट्रेनिंग प्लान|ट्रेनिंग प्लॅन
Matches|मैच|सामने
Player progress|खिलाड़ी की प्रगति|खेळाडूची प्रगती
My attendance|मेरी हाज़िरी|माझी हजेरी
Notices|सूचनाएँ|सूचना
Home|होम|होम
Mark|हाज़िरी|हजेरी
Training|ट्रेनिंग|ट्रेनिंग
More|और|अधिक
Menu|मेन्यू|मेन्यू
Attendance|हाज़िरी|हजेरी
Fees|फ़ीस|फी
Progress & health|प्रगति और सेहत|प्रगती आणि आरोग्य
Progress|प्रगति|प्रगती
Coach app|कोच ऐप|कोच ॲप
Parent app|पेरेंट ऐप|पालक ॲप
Coach|कोच|कोच
Parent|पेरेंट|पालक
Head coach|मुख्य कोच|मुख्य कोच
Hi|नमस्ते|नमस्कार
Check in|चेक इन|चेक इन
On break|ब्रेक पर|ब्रेकवर
The academy marks your attendance.|आपकी हाज़िरी अकादमी लगाती है।|तुमची हजेरी अकॅडमी लावते.
You are on leave today.|आज आप छुट्टी पर हैं।|आज तुम्ही रजेवर आहात.
On leave|छुट्टी पर|रजेवर
Checked in|चेक इन हो गया|चेक इन झाले
My sessions today|आज के मेरे सेशन|आजचे माझे सेशन
Injured players|घायल खिलाड़ी|जखमी खेळाडू
Out|बाहर|बाहेर
Next match|अगला मैच|पुढचा सामना
Open|खोलें|उघडा
Latest notice|ताज़ा सूचना|नवीन सूचना
Tap All present, then change the few who missed.|पहले "सब मौजूद" दबाएँ, फिर जो नहीं आए उन्हें बदलें।|आधी "सगळे हजर" दाबा, मग जे आले नाहीत त्यांना बदला.
Not saved|सेव नहीं हुआ|सेव्ह झाले नाही
Saved|सेव हो गया|सेव्ह झाले
Present|मौजूद|हजर
Late|देर से|उशिरा
Absent|ग़ैरहाज़िर|गैरहजर
All present|सब मौजूद|सगळे हजर
Save and tell parents|सेव करें और पेरेंट्स को बताएँ|सेव्ह करा आणि पालकांना कळवा
Batch|बैच|बॅच
Your plan for each batch. Change it any time.|हर बैच का प्लान। कभी भी बदलें।|प्रत्येक बॅचचा प्लॅन. कधीही बदला.
Edit plan|प्लान बदलें|प्लॅन बदला
Drill library|ड्रिल लाइब्रेरी|ड्रिल लायब्ररी
New|नया|नवीन
Squads, fixtures, results, scorers and certificates.|टीम, मैच, नतीजे, गोल करने वाले और सर्टिफ़िकेट।|संघ, सामने, निकाल, गोल करणारे आणि प्रमाणपत्रे.
Coming up|आने वाले|येणारे
in squad|टीम में|संघात
played|खेले|खेळले
won|जीते|जिंकले
Upcoming|आने वाला|येणारा
Add result|नतीजा जोड़ें|निकाल जोडा
Squad|टीम|संघ
Pick squad|टीम चुनें|संघ निवडा
Goals|गोल|गोल
Assists|असिस्ट|असिस्ट
Parents see these ratings and your note in their app.|पेरेंट्स ऐप में ये रेटिंग और आपका नोट देखते हैं।|पालक ॲपमध्ये हे रेटिंग आणि तुमची नोंद पाहतात.
Player|खिलाड़ी|खेळाडू
NOT SHARED YET|अभी भेजा नहीं|अजून पाठवले नाही
Passing|पासिंग|पासिंग
Dribbling|ड्रिब्लिंग|ड्रिब्लिंग
Shooting|शूटिंग|शूटिंग
First touch|फ़र्स्ट टच|फर्स्ट टच
Fitness|फ़िटनेस|फिटनेस
Teamwork|टीमवर्क|टीमवर्क
Note for parents|पेरेंट्स के लिए नोट|पालकांसाठी नोंद
Save and share|सेव करें और भेजें|सेव्ह करा आणि पाठवा
What went well, what to work on next|क्या अच्छा रहा, आगे किस पर काम करना है|काय चांगले झाले, पुढे कशावर काम करायचे
No session|सेशन नहीं|सेशन नाही
Recent check-ins|हाल के चेक-इन|अलीकडचे चेक-इन
Post a notice|सूचना भेजें|सूचना पाठवा
Title|शीर्षक|शीर्षक
Send to|किसे भेजें|कोणाला पाठवायचे
Message|संदेश|संदेश
It shows in their app straight away.|यह तुरंत उनके ऐप में दिखेगा।|हे लगेच त्यांच्या ॲपमध्ये दिसेल.
Post notice|सूचना भेजें|सूचना पाठवा
All parents|सभी पेरेंट्स|सर्व पालक
e.g. Kit day on Saturday|जैसे: शनिवार को किट डे|उदा. शनिवारी किट डे
What should they know?|उन्हें क्या जानना चाहिए?|त्यांना काय कळायला हवे?
Next session|अगला सेशन|पुढचे सेशन
Your other academy. Tap to open.|आपकी दूसरी अकादमी। खोलने के लिए टैप करें।|तुमची दुसरी अकादमी. उघडण्यासाठी टॅप करा.
See calendar|कैलेंडर देखें|कॅलेंडर पाहा
No matches coming up.|अभी कोई मैच नहीं है।|सध्या कोणताही सामना नाही.
Child|बच्चा|मूल
Month|महीना|महिना
Past payments|पिछले भुगतान|मागील पेमेंट
Paid in cash to the coach or the office? That counts too. The academy marks it paid and you get a receipt here.|कोच या ऑफ़िस में नकद दिया? वह भी गिना जाएगा। अकादमी उसे भरा हुआ मार्क करेगी और आपको यहाँ रसीद मिलेगी।|कोच किंवा ऑफिसमध्ये रोख दिले? तेही चालते. अकादमी ते भरले म्हणून नोंदवेल आणि तुम्हाला इथे पावती मिळेल.
Player of the match|मैन ऑफ़ द मैच|सामनावीर
In the squad|टीम में|संघात
Certificate|सर्टिफ़िकेट|प्रमाणपत्र
Runners-up|उपविजेता|उपविजेता
Winners|विजेता|विजेता
Progress card|प्रगति कार्ड|प्रगती कार्ड
Coach's note|कोच का नोट|कोचची नोंद
Badges|बैज|बॅज
Health & forms|सेहत और फ़ॉर्म|आरोग्य आणि फॉर्म
Edit|बदलें|बदला
Blood group|ब्लड ग्रुप|रक्तगट
Allergies|एलर्जी|ॲलर्जी
None|कोई नहीं|काही नाही
Note for coach|कोच के लिए नोट|कोचसाठी नोंद
Emergency contact|इमरजेंसी संपर्क|आपत्कालीन संपर्क
Forms|फ़ॉर्म|फॉर्म
Birth certificate|जन्म प्रमाणपत्र|जन्म दाखला
Not added yet|अभी नहीं जोड़ा|अजून जोडले नाही
Upload|अपलोड करें|अपलोड करा
Photo|फ़ोटो|फोटो
Added|जोड़ा गया|जोडले
View|देखें|पाहा
Medical form|मेडिकल फ़ॉर्म|मेडिकल फॉर्म
Parent consent|पेरेंट की सहमति|पालकांची संमती
Amount|रकम|रक्कम
Pay to|किसे भरें|कोणाला भरायचे
Copy|कॉपी करें|कॉपी करा
Copied|कॉपी हो गया|कॉपी झाले
Open UPI app|UPI ऐप खोलें|UPI ॲप उघडा
On a phone, tap Open UPI app. On a laptop, scan the code with GPay, PhonePe or Paytm. Then come back and paste the transaction ID.|फ़ोन पर "UPI ऐप खोलें" दबाएँ। लैपटॉप पर GPay, PhonePe या Paytm से कोड स्कैन करें। फिर वापस आकर ट्रांज़ैक्शन ID डालें।|फोनवर "UPI ॲप उघडा" दाबा. लॅपटॉपवर GPay, PhonePe किंवा Paytm ने कोड स्कॅन करा. मग परत येऊन ट्रान्झॅक्शन ID टाका.
I have paid|मैंने भर दिया|मी भरले आहे
UPI transaction ID (12 digits)|UPI ट्रांज़ैक्शन ID (12 अंक)|UPI ट्रान्झॅक्शन ID (12 अंक)
In your UPI app, open the payment and look for “UPI transaction ID” or “UTR”.|अपने UPI ऐप में पेमेंट खोलें और “UPI transaction ID” या “UTR” देखें।|तुमच्या UPI ॲपमध्ये पेमेंट उघडा आणि “UPI transaction ID” किंवा “UTR” पाहा.
or|या|किंवा
Upload payment screenshot|पेमेंट का स्क्रीनशॉट भेजें|पेमेंटचा स्क्रीनशॉट पाठवा
Change|बदलें|बदला
Back|पीछे|मागे
Send to academy|अकादमी को भेजें|अकादमीला पाठवा
Close|बंद करें|बंद करा
Cancel|रद्द करें|रद्द करा
Save|सेव करें|सेव्ह करा
Done|हो गया|झाले
Notifications|सूचनाएँ|सूचना
Offers|ऑफ़र|ऑफर
Offer from the academy|अकादमी का ऑफ़र|अकादमीची ऑफर
I'm interested|मुझे रुचि है|मला रस आहे
Interested · undo|रुचि दिखाई · वापस लें|रस दाखवला · रद्द करा
Turn on|चालू करें|चालू करा
Turn off|बंद करें|बंद करा
Not now|अभी नहीं|आता नाही
Holiday camp|छुट्टी कैंप|सुट्टी कॅम्प
Fee discount|फीस में छूट|फीमध्ये सूट
Kit sale|किट सेल|किट सेल
Bring a friend|दोस्त को लाएँ|मित्राला आणा
Clinic or event|क्लिनिक या इवेंट|क्लिनिक किंवा इव्हेंट
Other offer|दूसरा ऑफ़र|इतर ऑफर
No end date|कोई आख़िरी तारीख नहीं|शेवटची तारीख नाही
Last day today|आज आख़िरी दिन|आज शेवटचा दिवस
Mark all read|सब पढ़ा हुआ करें|सगळे वाचले
No notifications yet|अभी कोई सूचना नहीं|अजून सूचना नाहीत
Paid|भरा हुआ|भरले
Overdue|बकाया|थकीत
To check|जाँच बाकी|तपासणी बाकी
Being checked|जाँच हो रही है|तपासणी सुरू आहे
Receipt|रसीद|पावती
Language|भाषा|भाषा
My account|मेरा अकाउंट|माझे खाते
Log out|लॉग आउट|लॉग आउट
Install the app|ऐप इंस्टॉल करें|ॲप इंस्टॉल करा
Sent. The academy will confirm soon.|भेज दिया। अकादमी जल्द ही पुष्टि करेगी।|पाठवले. अकादमी लवकरच खात्री करेल.
Checked in. Have a good session.|चेक इन हो गया। अच्छा सेशन हो।|चेक इन झाले. सेशन छान होवो.
Notice posted|सूचना भेज दी|सूचना पाठवली
Progress card shared with the parent|प्रगति कार्ड पेरेंट को भेज दिया|प्रगती कार्ड पालकांना पाठवले
Pick a batch|बैच चुनें|बॅच निवडा
Some marks are waiting. They send when the network is back.|कुछ हाज़िरी रुकी है। नेटवर्क आते ही भेजी जाएगी।|काही हजेरी थांबली आहे. नेटवर्क आल्यावर पाठवली जाईल.
Cash|नकद|रोख
Schedule|शेड्यूल|वेळापत्रक
Fixture|मैच|सामना
General|सामान्य|सामान्य
Kit|किट|किट
Holiday|छुट्टी|सुट्टी
Cup|कप|कप
League|लीग|लीग
Friendly|फ़्रेंडली|मैत्री सामना
🤝 Team player|🤝 टीम प्लेयर|🤝 टीम प्लेयर
Batting|बल्लेबाज़ी|फलंदाजी
Bowling|गेंदबाज़ी|गोलंदाजी
Fielding|फ़ील्डिंग|क्षेत्ररक्षण
Catching|कैच|झेल
Footwork|फ़ुटवर्क|फूटवर्क
Serve|सर्व|सर्व्ह
Smash|स्मैश|स्मॅश
Net play|नेट प्ले|नेट प्ले
Game sense|खेल की समझ|खेळाची समज
Forehand|फ़ोरहैंड|फोरहँड
Backhand|बैकहैंड|बॅकहँड
Volley|वॉली|व्हॉली
Defence|डिफ़ेंस|डिफेन्स
Freestyle|फ़्रीस्टाइल|फ्रीस्टाइल
Backstroke|बैकस्ट्रोक|बॅकस्ट्रोक
Breaststroke|ब्रेस्टस्ट्रोक|ब्रेस्टस्ट्रोक
Butterfly|बटरफ़्लाई|बटरफ्लाय
Starts and turns|स्टार्ट और टर्न|स्टार्ट आणि टर्न
Endurance|सहनशक्ति|सहनशक्ती
Balance|संतुलन|तोल
Stride|स्ट्राइड|स्ट्राइड
Turns|टर्न|टर्न
Stopping|रुकना|थांबणे
Speed|स्पीड|वेग
Confidence|आत्मविश्वास|आत्मविश्वास
Sprint start|स्प्रिंट स्टार्ट|स्प्रिंट स्टार्ट
Jumps|कूद|उडी
Throws|थ्रो|फेक
Technique|तकनीक|तंत्र
Forms|फ़ॉर्म|फॉर्म
Sparring|स्पारिंग|स्पारिंग
Flexibility|लचीलापन|लवचिकता
Discipline|अनुशासन|शिस्त
Focus|ध्यान|लक्ष
Coaching|कोचिंग|कोचिंग`;
const I18N = { hi: {}, mr: {} };
I18.split('\n').forEach(l => { const [en, hi, mr] = l.split('|'); I18N.hi[en] = hi; I18N.mr[en] = mr; });
const MONS = { hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], mr: ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'] };
const DAYS = { hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'], mr: ['रवि', 'सोम', 'मंगळ', 'बुध', 'गुरु', 'शुक्र', 'शनि'] };
const DAYSL = { hi: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'], mr: ['रविवार', 'सोमवार', 'मंगळवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'] };
const EN_M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EN_D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DATEW = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sun|Mon|Tue|Wed|Thu|Fri|Sat|AM|PM)\b/g;
function trDates(s) {
  // only short date-like labels; sentences the academy typed (notices, notes) stay exactly as written
  if (!/\d/.test(s) || /[.!?]\s|[.!?]$/.test(s) || (s.replace(DATEW, '').match(/[A-Za-z]{3,}/g) || []).length > 4) return s;
  s = s.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, w => MONS[LANG][EN_M.findIndex(m => m.startsWith(w))]);
  return s.replace(/\b(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b/g, w => (w.length > 3 ? DAYSL : DAYS)[LANG][EN_D.findIndex(d => d.startsWith(w))]);
}
const M_ = w => { const i = EN_M.indexOf(w); return i < 0 ? w : MONS[LANG][i]; };
const num_ = s => String(s).replace(/(st|nd|rd|th)$/, '');
// patterns for sentences that carry a name, month or number
const I18P = [
  [/^(\d+) bills due$/, (m, a) => ({ hi: `${a} बिल बाकी`, mr: `${a} बिले बाकी` })],
  [/^Pay (\w+) by UPI$/, (m, a) => ({ hi: `${M_(a)} की फ़ीस UPI से भरें`, mr: `${M_(a)} ची फी UPI ने भरा` })],
  [/^Pay (\w+) fee$/, (m, a) => ({ hi: `${M_(a)} की फ़ीस भरें`, mr: `${M_(a)} ची फी भरा` })],
  [/^(January|February|March|April|May|June|July|August|September|October|November|December) fee$/, (m, a) => ({ hi: `${M_(a)} की फ़ीस`, mr: `${M_(a)} ची फी` })],
  [/^(January|February|March|April|May|June|July|August|September|October|November|December) attendance$/, (m, a) => ({ hi: `${M_(a)} की हाज़िरी`, mr: `${M_(a)} ची हजेरी` })],
  [/^Due (.+)$/, (m, a) => ({ hi: `${trDates(a)} तक भरें`, mr: `${trDates(a)} पर्यंत भरा` })],
  [/^(\d+) of (\d+) sessions$/, (m, a, b) => ({ hi: `${b} में से ${a} सेशन`, mr: `${b} पैकी ${a} सेशन` })],
  [/^(.+) · (\d+) of (\d+) days$/, (m, a, b, c) => ({ hi: `${trDates(a)} · ${c} में से ${b} दिन`, mr: `${trDates(a)} · ${c} पैकी ${b} दिवस` })],
  [/^#(\d+) · (\d+)% this month$/, (m, a, b) => ({ hi: `#${a} · इस महीने ${b}%`, mr: `#${a} · या महिन्यात ${b}%` })],
  [/^(.+) · (\d+)% attendance$/, (m, a, b) => ({ hi: `${a} · ${b}% हाज़िरी`, mr: `${a} · ${b}% हजेरी` })],
  [/^Paid (.+?) · (\w+) · (R-[\d-]+)$/, (m, a, b, c) => ({ hi: `${trDates(a)} को भरा · ${b === 'Cash' ? 'नकद' : b} · ${c}`, mr: `${trDates(a)} ला भरले · ${b === 'Cash' ? 'रोख' : b} · ${c}` })],
  [/^(.+)'s tournaments and stats$/, (m, a) => ({ hi: `${a} के टूर्नामेंट और आँकड़े`, mr: `${a} च्या स्पर्धा आणि आकडे` })],
  [/^You get a notification in this app as soon as the coach marks (.+) absent or late\.$/, (m, a) => ({ hi: `कोच जैसे ही ${a} को ग़ैरहाज़िर या देर से मार्क करेंगे, आपको इस ऐप में सूचना मिलेगी।`, mr: `कोच ${a} ला गैरहजर किंवा उशिरा नोंदवताच तुम्हाला या ॲपमध्ये सूचना मिळेल.` })],
  [/^₹([\d,]+) a month · due on the (\w+) · late fee ₹([\d,]+) after the (\w+)$/, (m, a, b, c, d) => ({ hi: `₹${a} हर महीने · ${num_(b)} तारीख तक · ${num_(d)} तारीख के बाद ₹${c} लेट फ़ीस`, mr: `₹${a} दरमहा · ${num_(b)} तारखेपर्यंत · ${num_(d)} तारखेनंतर ₹${c} लेट फी` })],
  [/^Coach (.+?) · (.+)$/, (m, a, b) => ({ hi: `कोच ${a} · ${b}`, mr: `कोच ${a} · ${b}` })],
  [/^Tap when you reach (.+)\. The time is saved for the manager\.$/, (m, a) => ({ hi: `${a} पहुँचकर दबाएँ। समय मैनेजर के लिए सेव हो जाएगा।`, mr: `${a} ला पोहोचल्यावर दाबा. वेळ मॅनेजरसाठी सेव्ह होईल.` })],
  [/^(\d+) SESSIONS?$/, (m, a) => ({ hi: `${a} सेशन`, mr: `${a} सेशन` })],
  [/^(\d+) players? picked$/, (m, a) => ({ hi: `${a} खिलाड़ी चुने`, mr: `${a} खेळाडू निवडले` })],
  [/^(\d+) played$/, (m, a) => ({ hi: `${a} खेले`, mr: `${a} खेळले` })],
  [/^Receipt (R-[\d-]+)$/, (m, a) => ({ hi: `रसीद ${a}`, mr: `पावती ${a}` })],
  [/^Notifications, (\d+) new$/, (m, a) => ({ hi: `सूचनाएँ, ${a} नई`, mr: `सूचना, ${a} नवीन` })],
  [/^(\w+ \d{4}) · by (.+)$/, (m, a, b) => ({ hi: `${trDates(a)} · ${b}`, mr: `${trDates(a)} · ${b}` })],
  [/^Added (\d+ \w+)$/, (m, a) => ({ hi: `${trDates(a)} को जोड़ा`, mr: `${trDates(a)} ला जोडले` })],
  [/^Saved\. (\d+) parents? told about an absence\.$/, (m, a) => ({ hi: `सेव हो गया। ${a} पेरेंट्स को ग़ैरहाज़िरी बताई।`, mr: `सेव्ह झाले. ${a} पालकांना गैरहजेरी कळवली.` })],
  [/^The transaction ID has 12 digits\. You typed (\d+)\.$/, (m, a) => ({ hi: `ट्रांज़ैक्शन ID में 12 अंक होते हैं। आपने ${a} डाले।`, mr: `ट्रान्झॅक्शन ID मध्ये 12 अंक असतात. तुम्ही ${a} टाकले.` })],
  [/^The ID has 12 digits\. You typed (\d+)\.$/, (m, a) => ({ hi: `ID में 12 अंक होते हैं। आपने ${a} डाले।`, mr: `ID मध्ये 12 अंक असतात. तुम्ही ${a} टाकले.` })],
  [/^Being checked · ID (\d+)$/, (m, a) => ({ hi: `जाँच हो रही है · ID ${a}`, mr: `तपासणी सुरू आहे · ID ${a}` })],
  [/^Being checked · screenshot sent$/, () => ({ hi: 'जाँच हो रही है · स्क्रीनशॉट भेजा', mr: 'तपासणी सुरू आहे · स्क्रीनशॉट पाठवला' })],
  [/^Screenshot added: $/, () => ({ hi: 'स्क्रीनशॉट जोड़ा: ', mr: 'स्क्रीनशॉट जोडला: ' })],
  [/^(.+) · (\d+) players?$/, (m, a, b) => ({ hi: `${a} · ${b} खिलाड़ी`, mr: `${a} · ${b} खेळाडू` })],
  [/^(.+) parents$/, (m, a) => ({ hi: `${a} के पेरेंट्स`, mr: `${a} चे पालक` })],
  [/^(.+) · updated (.+)$/, (m, a, b) => ({ hi: `${trDates(a)} · ${trDates(b)} को बदला`, mr: `${trDates(a)} · ${trDates(b)} ला बदलले` })],
  [/^⚽ (\d+) goals?$/, (m, a) => ({ hi: `⚽ ${a} गोल`, mr: `⚽ ${a} गोल` })],
  [/^⭐ Player of the match ×(\d+)$/, (m, a) => ({ hi: `⭐ मैन ऑफ़ द मैच ×${a}`, mr: `⭐ सामनावीर ×${a}` })],
  [/^Preview as (\w+)$/, (m, a) => ({ hi: `${I18N.hi[a] || a} के रूप में देखें`, mr: `${I18N.mr[a] || a} म्हणून पाहा` })],
  [/^(\d+) new$/, (m, a) => ({ hi: `${a} नए`, mr: `${a} नवीन` })],
  [/^(\d+) waiting to send$/, (m, a) => ({ hi: `${a} भेजना बाकी`, mr: `${a} पाठवणे बाकी` })]
];
function trS(s) {
  if (LANG === 'en' || !s) return s; const t = s.trim(); if (!t) return s;
  const D = I18N[LANG]; if (D[t]) return s.replace(t, D[t]);
  for (const [re, f] of I18P) { const m = t.match(re); if (m) return s.replace(t, f(...m)[LANG]); }
  return s.replace(t, trDates(t));
}
function trDom(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && n.parentElement.closest('textarea,script,style,.utr,code,.no-tr') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const list = []; let n; while ((n = w.nextNode())) list.push(n);
  list.forEach(x => { const v = trS(x.nodeValue); if (v !== x.nodeValue) x.nodeValue = v; });
  root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(e => ['placeholder', 'aria-label', 'title'].forEach(a => { const v = e.getAttribute(a); if (v) { const t = trS(v); if (t !== v) e.setAttribute(a, t); } }));
}
document.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-lang]')) setLang(e.target.value); });
/* ---------- marketplace (1.13.0): grow the academy ----------
   Admin: Get new parents, Kit store, Hire coaches, Events & tickets, Rent out grounds, Sponsors, Scout profiles, Courses, cover & fees.
   Manager: Kit store, Events & tickets, Rent out grounds. Coach: Scout profiles (coach comment), Courses. Parent: Scout profile, Events.
   Live: POST /api/mk/app {op}. Demo: a sample state; actions explain they work on a live academy. */
const mkScript = src => new Promise((ok, no) => { if (window.Razorpay) return ok(); const x = document.createElement('script'); x.src = src; x.onload = ok; x.onerror = () => no(new Error('Could not open the payment window. Check the internet.')); document.head.appendChild(x); });
(() => { const st = document.createElement('style'); st.textContent = `.mkchk{display:flex;gap:10px;align-items:flex-start;flex-wrap:nowrap;cursor:pointer}.mkchk>input{flex:none;margin-top:2px}.mkr .grow>small{display:block;font-size:12.5px;color:var(--ink-3);margin-top:2px;overflow-wrap:anywhere}.mkr .grow>b{overflow-wrap:anywhere}.mkr{flex-wrap:wrap}
.mk-shop{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start}.mk-prods{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}
.mk-prod{overflow:hidden;margin:0}.mk-prod img,.mk-prod-ph{width:100%;aspect-ratio:4/3;object-fit:cover;display:grid;place-items:center;background:var(--surface-2);color:var(--ink-3)}.mk-prod-ph svg{width:34px;height:34px}.mk-prod .pill{justify-self:start}
.mk-cart{position:sticky;top:calc(var(--top) + 16px);margin:0}
@media (max-width:1100px){.mk-shop{grid-template-columns:minmax(0,1fr)}.mk-cart{position:static}}
@media (max-width:560px){.mk-prods{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.mk-prod .card-b{padding:12px}}`; document.head.appendChild(st); })();
const MK = { st: null, at: 0, busy: false, err: '', cart: {}, sz: {} };
(() => {
  const G = 'Grow';
  ROLES.admin.tabs.splice(ROLES.admin.tabs.findIndex(t => t[0] === 'money'), 0, ['find', 'Get new parents', 'search', G], ['store', 'Kit store', 'gift', G], ['hire', 'Hire coaches', 'whistle', G], ['events', 'Events & tickets', 'trophy', G], ['rent', 'Rent out grounds', 'pin', G], ['sponsors', 'Sponsors', 'star', G], ['scouts', 'Scout profiles', 'eye', G], ['extras', 'Courses & cover', 'shield', G]);
  ROLES.manager.tabs.push(['store', 'Kit store', 'gift', G], ['events', 'Events & tickets', 'trophy', G], ['rent', 'Rent out grounds', 'pin', G]);
  ROLES.coach.tabs.push(['scouts', 'Scout profiles', 'eye', 'Coach'], ['learn', 'Courses', 'star', 'Coach']);
  ROLES.parent.tabs.push(['scout', 'Scout profile', 'star', 'Parent'], ['events', 'Events', 'trophy', 'Parent']);
  Object.assign(SHORT, { find: 'Parents', store: 'Kit', hire: 'Hire', events: 'Events', rent: 'Grounds', sponsors: 'Sponsors', scouts: 'Scouts', extras: 'More', learn: 'Courses', scout: 'Scout' });
})();
const mkDemoState = () => {
  const ac = ACX(), sp = C.sportsUsed(ac), sn = k => C.spName(ac, k), today = B.today, d = n => T.add(today, n), now = Date.now();
  const kids = (B.players || []).slice(0, 6);
  return { demo: true, on: { find: true, kit: true, jobs: true, courses: true, grounds: true, events: true, sponsor: true, scouts: true, insurance: true, reports: true }, price: { leadFree: 10, leadPackN: 10, leadPack: 299, feat7: 299, feat30: 899, jobPost: 0, jobFeat: 199, ticketFee: 10, groundPct: 5, scoutPass: 999, premium: 299, matchFee: 499 },
    city: 'Navi Mumbai', area: 'Kharghar', paused: false, base: location.origin, sports: sp.map(k => [k, sn(k)]), ins: { partner: 'Sample Insurance Broker', reg: 'IRDAI reg. no. shown here', note: '' }, upi: true,
    listing: { on: true, about: 'Multi-sport academy in Kharghar with certified coaches and small batches.', city: 'Navi Mumbai', area: 'Kharghar', trial: { on: true, price: 0 }, credits: 4, used: 7, views: 312, slug: 'kickstart-sports-academy-navi-mumbai-demo', featured: [{ sport: sp[0], until: now + 5 * 864e5 }] },
    locked: [], leads: [['Aarav', 9, 'Ravi Mehta'], ['Diya', 7, 'Pooja Shah'], ['Kabir', 12, 'Imran Khan']].map(([c, a, p], i) => ({ at: now - i * 864e5 * 2, sport: sn(sp[i % sp.length]), child: c, age: String(a), parent: p })),
    kit: [['Team jersey + shorts set', 'All sports', 650, 499, [{ min: 25, price: 449 }, { min: 50, price: 419 }], 10, 'XS, S, M, L, XL', '15% off till 31 Dec'], ['Training cones (set of 50)', 'All sports', 900, 720, [{ min: 5, price: 650 }], 1, '', ''], [`${sn(sp[0])} practice equipment pack`, sn(sp[0]), 4200, 3600, [{ min: 5, price: 3300 }], 2, '', 'Free delivery'], ['Kit bag with academy print', 'All sports', 1100, 890, [{ min: 20, price: 790 }], 10, '', '']].map(([name, sport, mrp, price, tiers, minQty, sizes, deal], i) => ({ id: 'dp' + i, name, sport, mrp, price, tiers, minQty, sizes, deal, partner: 'Sample Sports Store', desc: '', img: '' })),
    orders: [{ id: 'do1', no: 'VK-7KX2PQ', at: now - 3 * 864e5, status: 'dispatched', total: 22450, partner: 'Sample Sports Store', lines: [{ name: 'Team jersey + shorts set', size: 'M', qty: 50, price: 449 }], log: [] }],
    jobs: [{ id: 'dj1', title: `Assistant ${sn(sp[0]).toLowerCase()} coach (evenings)`, sport: sp[0], sportName: sn(sp[0]), role: 'Assistant coach', city: 'Navi Mumbai', area: 'Kharghar', pay: '₹18,000–22,000 a month', type: 'Part-time', timings: 'Mon–Fri, 5–8 pm', desc: 'Help the head coach run U-10 and U-14 batches.', status: 'open', paid: true, at: now - 6 * 864e5, until: now + 39 * 864e5, feat: false,
      apps: [{ id: 'da1', name: 'Rohit Pawar', email: 'rohit@example.com', phone: '98200 00001', exp: '3 years, school teams', certs: 'State level coaching course', cert: { type: 'image/jpeg', name: 'coaching-licence.jpg' }, msg: 'I live in Kharghar and can start next week.', status: 'new', at: now - 864e5 }, { id: 'da2', name: 'Sana Qureshi', email: 'sana@example.com', phone: '98200 00002', exp: '5 years', certs: 'NIS certificate', cert: { type: 'application/pdf', name: 'NIS-certificate.pdf' }, vac: { id: 'VAC-DEMO2024', course: 'Safe and fun sessions for young players' }, msg: '', status: 'short', at: now - 3 * 864e5 }] }],
    events: [{ id: 'de1', title: 'Annual sports day and finals', sport: '', date: d(12), time: '08:00', venue: 'Main ground, Kharghar', map: '', desc: 'Finals for every batch, medals and a family race.', on: true, at: now, types: [{ id: 't0', name: 'Family pass', price: 200, qty: 150, sold: 64 }, { id: 't1', name: 'Child entry', price: 0, qty: 200, sold: 120 }],
      tickets: [{ id: 'dt1', code: 'K7P2XM4Q', name: 'Meera Joshi', email: 'meera@example.com', qty: 2, type: 'Family pass', amount: 400, status: 'paid', utr: '412345678901', at: now - 7200e3 }, { id: 'dt2', code: 'R9W3ZB6T', name: 'Arjun Rao', email: 'arjun@example.com', qty: 1, type: 'Family pass', amount: 200, status: 'confirmed', at: now - 86400e3 }] }],
    rents: [{ id: 'dr1', gid: (B.grounds[0] || {}).id, on: true, sport: sp[0], price: 1200, open: '06:00', close: '22:00', days: [0, 1, 2, 3, 4, 5, 6], desc: 'Floodlights till 10 pm.', address: '', map: '' }],
    gbook: [{ id: 'dg1', code: 'G4H7KQ2P', rid: 'dr1', gid: (B.grounds[0] || {}).id, date: d(2), time: '20:00', hours: 2, name: 'Vikram Shetty', team: 'Sunday Strikers', phone: '98200 00003', email: 'vikram@example.com', amount: 2400, status: 'paid', utr: '498765432109', at: now - 3600e3 }],
    spons: [{ id: 'ds1', title: 'Jersey sponsor for 2027', sport: '', what: ['Logo on jerseys', 'Banner at the ground', 'Social media posts'], price: '₹40,000 for the season', desc: '', on: true, at: now, deals: [{ id: 'dd1', brand: 'Sample Physio Clinic', contact: 'Dr. Nisha', email: 'clinic@example.com', budget: '₹30,000', msg: 'We would like the jersey back.', status: 'sent', paid: true, at: now - 864e5 }] }],
    reach: '50+', profiles: kids.slice(0, 2).map((p, i) => ({ id: 'dpf' + i, pid: p.id, name: p.name.split(' ')[0] + ' ' + (p.name.split(' ')[1] || 'X')[0] + '.', ageGroup: 'U-12', sport: sn(C.batchSport(ac, p.batch)), level: '', pos: '', bests: [], stats: {}, coach: i ? '' : 'Quick learner, strong left foot, never misses training.', coachBy: 'Arjun', bio: '', links: [], premium: !i, verified: !i, academy: ac.name, city: 'Navi Mumbai' })),
    profileCoach: kids.slice(0, 2).map((p, i) => ({ id: 'dpf' + i, pid: p.id, coach: i ? '' : 'Quick learner, strong left foot, never misses training.' })),
    sreq: [{ at: now - 2 * 864e5, player: kids[0] ? kids[0].name.split(' ')[0] : 'Player', scout: 'Sample FC Youth, Mumbai', kind: 'Club', email: 'scout@example.com', msg: 'We run U-13 selection trials on 20 December.' }],
    fees: [{ id: 'df1', at: now - 5 * 864e5, label: '2 tickets · Annual sports day', amount: 20, paid: false }, { id: 'df2', at: now - 4 * 864e5, label: 'Main ground · 2 h booking', amount: 120, paid: false }], feesPaid: [],
    kids: (B.me.role === 'parent' ? kids.filter(k => k.parentUid === B.me.uid || true).slice(0, 2) : []).map((p, i) => ({ pid: p.id, name: p.name, on: !i, bio: i ? '' : 'District U-12 runner-up 2026.', links: [], prem: false, premUntil: 0, card: null, asks: i ? [] : [{ at: now - 864e5, scout: 'Rahul Menon', org: 'Sample FC Youth', kind: 'Club', email: 'scout@example.com', msg: 'Selection trials on 20 December. Would love to see her play.' }] })),
    consent: 'I am the parent or guardian. I agree that Veyra Academy shows my child\'s first name, last initial, age group, sport, level, records, match stats, the coach\'s comment and what I add here to scouts and clubs approved by Veyra. No photo, school, phone, email or address is shown. Scouts can only reach me through the academy. I can switch this off any time and the profile disappears at once.',
    myEvents: [{ id: 'de1', title: 'Annual sports day and finals', sport: 'All sports', date: d(12), time: '08:00', venue: 'Main ground, Kharghar', academy: ac.name, types: [{ name: 'Family pass', price: 200, left: 86 }, { name: 'Child entry', price: 0, left: 80 }] }],
    courses: [{ id: 'co_safe', title: 'Safe and fun sessions for young players', sport: 'All sports', level: 'Starter', price: 0, desc: 'A short starter course for every coach.', lessons: ['Plan before you arrive', 'Warm-up and cool-down', 'Keep every child moving', 'Safety and safeguarding basics', 'After the session'], nq: 5, pass: 70 }, { id: 'demo2', title: `${sn(sp[0])} coaching: session design`, sport: sn(sp[0]), level: 'Intermediate', price: 999, desc: 'Plan a full term of sessions.', lessons: ['Season plan', 'Session blocks', 'Small-sided games', 'Feedback'], nq: 10, pass: 70 }] };
};
async function mkLoad(force) {
  if (!B) return; if (MK.st && !force && Date.now() - MK.at < 15000) return;
  if (!LIVE) { MK.st = mkDemoState(); MK.at = Date.now(); return; }
  try { const r = await API.req('/api/mk/app', { op: 'state' }); MK.st = r.st; MK.at = Date.now(); MK.err = ''; } catch (e) { MK.err = e.code === 404 ? 'This part needs the latest server update.' : e.message; }
}
async function mkOp(op, body, quiet) {
  if (!LIVE) { toast('Demo: this works on your live academy.'); return null; }
  if (MK.busy) return null; MK.busy = true;
  try {
    let r = await API.req('/api/mk/app', Object.assign({ op }, body || {}));
    if (r.st) { MK.st = r.st; MK.at = Date.now(); }
    if (r.pay) { await mkScript('https://checkout.razorpay.com/v1/checkout.js'); r = await new Promise((ok, no) => { const p = r.pay; const rz = new window.Razorpay({ key: p.keyId, order_id: p.orderId, amount: p.amount, currency: 'INR', name: 'Veyra Academy', description: p.description, prefill: { name: p.name, email: p.email }, theme: { color: '#0B5EAA' }, handler: x => API.req('/api/mk/pub/verify', x).then(ok, no), modal: { ondismiss: () => no(new Error('Payment not finished')) } }); rz.open(); }); await mkLoad(true); }
    if (!quiet && r.msg) toast(r.msg); U.modal = null; return r;
  } catch (e) { fail(e); return null; } finally { MK.busy = false; rerender(); }
}
const mkWait = title => { mkLoad().then(() => { if (MK.st) rerender(); }); return `<div class="page-head"><div><h2>${title}</h2></div></div><div class="card"><div class="card-b">${MK.err ? `<p class="faint">${esc(MK.err)}</p>` : '<p class="faint">Loading…</p>'}</div></div>`; };
const mkStat = (l, v, d) => `<div class="card kpi"><span class="label">${l}</span><span class="v">${v}</span><span class="d">${d || ''}</span></div>`;
const mkPill = (t, c) => `<span class="pill ${c || 'p-mute'}">${esc(t)}</span>`;
const mkSt = s => mkPill({ placed: 'Waiting for partner', confirmed: 'Confirmed', dispatched: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled', pending: 'Waiting for UPI', paid: 'Paid: check UPI', requested: 'Waiting for UPI', used: 'Used', new: 'New', short: 'Shortlisted', hired: 'Hired', no: 'Not now', open: 'Live', closed: 'Closed', unpaid: 'Not paid', sent: 'New interest', accepted: 'Accepted', declined: 'Declined' }[s] || s, { confirmed: 'p-ok', delivered: 'p-ok', hired: 'p-ok', open: 'p-ok', accepted: 'p-ok', used: 'p-info', paid: 'p-warn', placed: 'p-warn', pending: 'p-mute', requested: 'p-mute', dispatched: 'p-info', short: 'p-info', sent: 'p-warn', cancelled: 'p-bad', declined: 'p-bad', unpaid: 'p-warn' }[s]);
const mkUrl = p => (MK.st && MK.st.base || location.origin) + p;
const mkOff = k => MK.st && MK.st.on && MK.st.on[k] === false ? `<div class="card"><div class="card-b">${empty('shield', 'Veyra has switched this off for now. Write to marketing@veyracreatives.com if you need it.')}</div></div>` : '';
const mkHead = (h, p, right) => `<div class="page-head"><div><h2>${h}</h2><p>${p}</p></div>${right ? `<div class="hstack" style="flex-wrap:wrap">${right}</div>` : ''}</div>${MK.st && MK.st.demo ? `<div class="note">${ic('eye')}<span>Sample data in the demo. On your live academy this fills with real requests and orders.</span></div>` : ''}`;
const mkShare = (path, label) => `<button class="btn btn-ghost btn-sm" type="button" data-act="mkCopy" data-v="${esc(mkUrl(path))}">${ic('copy')}${label || 'Copy link'}</button><a class="btn btn-quiet btn-sm" href="${esc(mkUrl(path))}" target="_blank" rel="noopener">${ic('globe')}Open</a>`;
const mkDays = ds => ds.length === 7 ? 'Every day' : ds.slice().sort().map(d => C.DOW[d]).join(', ');

/* 1. get new parents */
/* Find pictures (1.19.1): cover + up to 6 photos; with no cover, parents see a picture for your sport */
function mkPics(L, s) {
  const ph = L.photos || [], cover = L.cover || s.sportImg || `/sport-img/${B.academy.sport || 'football'}.jpg`;
  return `<div class="card"><div class="card-h"><div><h3>Pictures</h3><div class="sub">Parents see these first. Use real photos of your sessions and ground.</div></div>${ic('eye')}</div><div class="card-b" style="display:grid;gap:16px">
    <div class="mkp-cover" style="background-image:url('${esc(cover)}')"><span class="mkp-logo">${acLogo('lg')}</span>${L.cover ? '' : `<span class="pill p-mute mkp-tag">Default ${esc(C.spName(ACX(), B.academy.sport))} picture</span>`}</div>
    <div class="hstack" style="flex-wrap:wrap"><label class="btn btn-ghost btn-sm" style="cursor:pointer">${ic('up')}${L.cover ? 'Change cover photo' : 'Add cover photo'}<input type="file" accept="image/*" data-mkpic="cover" hidden></label>${L.cover ? `<button class="btn btn-quiet btn-sm" type="button" data-act="mkPicDel" data-id="${esc(L.coverId)}">Remove cover</button>` : ''}${B.academy.logo ? '' : `<a class="btn btn-quiet btn-sm" href="#admin-setup">${ic('star')}Add your logo</a>`}</div>
    <div><b style="font-size:14px">More photos</b> <span class="faint" style="font-size:13px">${ph.length}/6</span></div>
    <div class="mkp-grid">${ph.map(p => `<div class="mkp-it"><img src="${esc(p.url)}" alt="" loading="lazy"><div class="mkp-act"><button class="btn btn-ghost btn-sm" type="button" data-act="mkPicCover" data-id="${esc(p.id)}">Make cover</button><button class="btn btn-ghost btn-sm" type="button" data-act="mkPicDel" data-id="${esc(p.id)}" aria-label="Remove photo">${ic('x')}</button></div></div>`).join('')}${ph.length < 6 ? `<label class="mkp-add">${ic('plus')}<span>Add photo</span><input type="file" accept="image/*" data-mkpic="gallery" hidden></label>` : ''}</div>
  </div></div>`;
}
function mkShrink(file) { return new Promise((ok, no) => { if (!/^image\//.test(file.type)) return no(new Error('Pick a photo')); const img = new Image(), u = URL.createObjectURL(file);
  img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    let q = .85, d = c.toDataURL('image/jpeg', q); while (d.length > 1.5e6 && q > .4) { q -= .1; d = c.toDataURL('image/jpeg', q); } ok(d); };
  img.onerror = () => no(new Error('Could not open this photo. Try a JPG or PNG.')); img.src = u; }); }
document.addEventListener('change', async e => { const t = e.target; if (!t.dataset || !t.dataset.mkpic || !t.files[0]) return; const kind = t.dataset.mkpic; try { toast('Uploading…'); const data = await mkShrink(t.files[0]); t.value = ''; await mkOp('find.photo', { kind, data }); } catch (er) { fail(er); } });
function mkFind() {
  if (!MK.st) return mkWait('Get new parents'); const s = MK.st, L = s.listing || { on: false, trial: { on: true, price: 0 }, credits: 0, used: 0, views: 0 }, P = s.price;
  const left = Math.max(0, P.leadFree - L.used);
  return mkHead('Get new parents', 'Parents search Veyra Find for academies near them and book a trial class. Requests land in Admissions.', L.on && L.slug ? mkShare('/find/' + L.slug, 'Copy your page link') : '') + (mkOff('find') || `
  <div class="kpis">${mkStat('Listing', L.on ? 'On' : 'Off', L.on ? 'Parents can find you' : 'Switch it on below')}${mkStat('Page views', L.views, 'All time')}${mkStat('Free requests left', left, `${P.leadFree} free every month`)}${mkStat('Extra requests', L.credits, `${P.leadPackN} for ${inr(P.leadPack)}`)}</div>
  ${(s.locked || []).length ? `<div class="banner warn">${ic('bell')}<span class="grow"><b>${s.locked.length} parent${s.locked.length > 1 ? 's are' : ' is'} waiting.</b> You used this month's free requests. ${s.locked.map(l => `${esc(l.sport)}, age ${esc(l.age || '?')}`).join(' · ')}</span><button class="btn btn-primary btn-sm" type="button" data-act="mkBuyLeads">Open them · ${inr(P.leadPack)}</button></div>` : ''}
  <div class="card"><div class="card-h"><h3>Your Veyra Find page</h3>${ic('search')}</div><div class="card-b" style="display:grid;gap:14px">
    <label class="mkchk"><input type="checkbox" id="mf-on" ${L.on ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--brand)"><b>Show my academy to parents on Veyra Find</b></label>
    <label class="field" for="mf-about"><span>About your academy</span><textarea class="textarea" id="mf-about" maxlength="1200" placeholder="Coaches, achievements, facilities, what makes you different">${esc(L.about || '')}</textarea></label>
    <div class="grid g2">${F('mf-area', 'Area', L.area || s.area, { ph: 'e.g. Kharghar' })}${F('mf-city', 'City', L.city || s.city, { ph: 'e.g. Navi Mumbai' })}</div>
    <div class="grid g2">${SEL('mf-trial', 'Trial classes', [['1', 'Take trial requests'], ['0', 'No trial requests']], L.trial && L.trial.on === false ? '0' : '1')}${F('mf-tp', 'Trial price ₹ (0 = free)', (L.trial || {}).price || 0, { im: 'numeric' })}</div>
    <p class="faint" style="font-size:13px">Parents see your batches, days, times, fees and venues from the app. They never see your players.</p>
    <div class="between"><span class="faint" style="font-size:13px">${B.batches.length ? '' : 'Add a batch first so parents have something to book.'}</span><button class="btn btn-primary" type="button" data-act="mkFindSave">${ic('ok')}Save</button></div></div></div>
  ${mkPics(L, s)}
  <div class="grid g2">
  <div class="card"><div class="card-h"><h3>Recent trial requests</h3><a class="btn btn-quiet btn-sm" href="#admin-admissions">Admissions</a></div><div class="list">${(s.leads || []).length ? s.leads.map(l => `<div class="row mkr"><div class="grow"><b>${esc(l.child || l.parent)}</b>${l.age ? `<small>age ${esc(l.age)}</small>` : ''}<small>${esc(l.sport)} · ${esc(l.parent)} · ${when(l.at)}</small></div></div>`).join('') : `<div class="card-b">${empty('board', 'No trial requests yet. Share your page link in your Instagram bio and WhatsApp status.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>Get featured</h3>${ic('star')}</div><div class="card-b" style="display:grid;gap:12px"><p class="muted" style="font-size:14px">Show at the top when parents search your sport in your city.</p>
    ${(L.featured || []).length ? `<div class="note">${ic('ok')}<span>Featured: ${L.featured.map(f => `${esc(C.spName(ACX(), f.sport))} till ${T.dayShort(T.date(f.until))}`).join(', ')}</span></div>` : ''}
    ${SEL('mf-fs', 'Sport', s.sports, s.sports[0] && s.sports[0][0])}<div class="hstack" style="flex-wrap:wrap"><button class="btn btn-ghost" type="button" data-act="mkFeat" data-v="7">7 days · ${inr(P.feat7)}</button><button class="btn btn-primary" type="button" data-act="mkFeat" data-v="30">30 days · ${inr(P.feat30)}</button></div>
    <button class="btn btn-quiet btn-sm" type="button" data-act="mkBuyLeads" style="justify-self:start">${ic('plus')}Buy ${P.leadPackN} extra trial requests · ${inr(P.leadPack)}</button></div></div></div>`);
}

/* 2. kit store */
function mkStore() {
  if (!MK.st) return mkWait('Kit store'); const s = MK.st, list = s.kit || [];
  const lines = Object.entries(MK.cart).map(([id, q]) => { const p = list.find(x => x.id === id); if (!p || !q) return null; let pr = p.price; (p.tiers || []).forEach(t => { if (q >= t.min && t.price < pr) pr = t.price; }); return { p, q, pr }; }).filter(Boolean);
  const total = lines.reduce((t, l) => t + l.q * l.pr, 0);
  const tile = p => { const q = MK.cart[p.id] || 0; return `<div class="card mk-prod">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : `<div class="mk-prod-ph">${ic('gift')}</div>`}<div class="card-b" style="display:grid;gap:8px">${p.deal ? mkPill(p.deal, 'p-ok') : ''}<b>${esc(p.name)}</b><small class="faint">${esc(p.partner)} · ${esc(p.sport)}</small>
    <div class="hstack" style="gap:8px;align-items:baseline"><b class="tnum" style="font-size:18px">${inr(p.price)}</b>${p.mrp > p.price ? `<s class="faint">${inr(p.mrp)}</s>` : ''}<small class="faint">a piece</small></div>
    ${(p.tiers || []).length ? `<small class="faint">${p.tiers.map(t => `${t.min}+ at ${inr(t.price)}`).join(' · ')}</small>` : ''}<small class="faint">Minimum ${p.minQty}</small>
    <div class="hstack" style="gap:8px">${p.sizes ? `<select class="select select-sm" data-mksz="${p.id}" aria-label="Size">${p.sizes.split(',').map(x => x.trim()).filter(Boolean).map(x => `<option ${MK.sz[p.id] === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}<input class="input" style="width:90px;height:38px" inputmode="numeric" data-mkqty="${p.id}" value="${q || ''}" placeholder="Qty" aria-label="Quantity"></div></div></div>`; };
  return mkHead('Kit store', 'Order jerseys, balls and gear in bulk from Veyra partners. Bulk prices drop as the quantity grows. The partner invoices you and delivers.') + (mkOff('kit') || `
  ${list.length ? `<div class="mk-shop"><div class="mk-prods">${list.map(tile).join('')}</div>
  <div class="card mk-cart"><div class="card-h"><h3>Your order</h3><span class="faint tnum">${inr(total)}</span></div><div class="card-b" style="display:grid;gap:12px">${lines.length ? `<div>${lines.map(l => `<div class="between" style="font-size:14px;padding:6px 0;border-bottom:1px solid var(--line)"><span>${esc(l.p.name)}${MK.sz[l.p.id] ? ` (${esc(MK.sz[l.p.id])})` : ''} × ${l.q}</span><b class="tnum">${inr(l.q * l.pr)}</b></div>`).join('')}</div>
    <label class="field" for="mk-addr"><span>Deliver to</span><textarea class="textarea" id="mk-addr" rows="2" maxlength="300" placeholder="Academy address">${esc(U.mkAddr || '')}</textarea></label><div class="grid g2">${F('mk-cn', 'Contact name', U.mkCn || B.me.name)}${F('mk-ph', 'Phone', U.mkPh || '', { type: 'tel' })}</div>${F('mk-note', 'Note for the partner', U.mkNote || '', { ph: 'e.g. print numbers 1–25' })}
    <button class="btn btn-primary btn-block" type="button" data-act="mkOrder">${ic('ok')}Send order · ${inr(total)}</button><small class="faint">No payment now. The partner confirms and sends the invoice.</small>` : `<p class="faint">Type a quantity next to a product to add it.</p>`}</div></div></div>` : `<div class="card"><div class="card-b">${empty('gift', 'Partners are being added for your sports and city. Deals also come in your Veyra email.')}</div></div>`}
  <div class="card"><div class="card-h"><h3>Your orders</h3></div><div class="list">${(s.orders || []).length ? s.orders.map(o => `<div class="row mkr"><div class="grow"><b>${esc(o.no)} · ${inr(o.total)}</b><small>${esc(o.partner)} · ${when(o.at)} · ${o.lines.map(l => `${esc(l.name)} × ${l.qty}`).join(', ')}</small>${o.invoice ? `<small>Invoice ${esc(o.invoice)}</small>` : ''}</div>${mkSt(o.status)}${o.status === 'placed' ? `<button class="btn btn-quiet btn-sm" type="button" data-act="mkCancelOrder" data-id="${o.id}">Cancel</button>` : ''}</div>`).join('') : `<div class="card-b"><p class="faint">No orders yet.</p></div>`}</div></div>`);
}

/* 3. hire coaches */
function mkHire() {
  if (!MK.st) return mkWait('Hire coaches'); const s = MK.st, P = s.price, J = s.jobs || [];
  const app = a => `<div class="row mkr" style="align-items:flex-start"><div class="grow"><b>${esc(a.name)}</b> ${mkSt(a.status)}<small>${esc(a.exp || '')}${a.certs ? ' · ' + esc(a.certs) : ''}</small>${a.cert || a.vac ? `<div class="hstack" style="gap:6px;flex-wrap:wrap;margin-top:6px">${a.cert ? (LIVE ? `<a class="btn btn-ghost btn-sm" href="/api/mk/cert/${esc(a.id)}" target="_blank" rel="noopener">${ic('eye')}Certificate</a>` : `<button class="btn btn-ghost btn-sm" type="button" data-act="mkDemoCert">${ic('eye')}Certificate</button>`) : ''}${a.vac ? `<a class="btn btn-quiet btn-sm" href="/cert/${esc(a.vac.id)}" target="_blank" rel="noopener">${ic('ok')}Veyra certificate ${esc(a.vac.id)}</a>` : ''}</div>` : '<small class="faint">Applied before certificates were required</small>'}${a.msg ? `<small style="white-space:pre-line">${esc(a.msg)}</small>` : ''}<div class="hstack" style="gap:6px;flex-wrap:wrap;margin-top:6px"><a class="btn btn-ghost btn-sm" href="${waHref(a.phone, `Hi ${first(a.name)}, about your application to ${B.academy.name}`)}" target="_blank" rel="noopener">${ic('chat')}WhatsApp</a><a class="btn btn-quiet btn-sm" href="mailto:${esc(a.email)}">${ic('mail')}Email</a>${['short', 'hired', 'no'].filter(x => x !== a.status).map(x => `<button class="btn btn-quiet btn-sm" type="button" data-act="mkApp" data-id="${a.id}" data-v="${x}">${{ short: 'Shortlist', hired: 'Hired', no: 'Not now' }[x]}</button>`).join('')}</div></div></div>`;
  return mkHead('Hire coaches', `Post a job on Veyra Coach Jobs. Coaches apply and you see them here. ${P.jobPost ? `${inr(P.jobPost)} a post.` : 'Posting is free.'}`, `<button class="btn btn-primary" type="button" data-act="mkJob">${ic('plus')}Post a job</button>`) + (mkOff('jobs') || `
  ${J.length ? J.map(j => `<div class="card"><div class="card-h"><div><h3>${esc(j.title)}</h3><div class="sub">${esc(j.sportName)} · ${esc(j.type)} · ${esc(j.city)} · ${j.apps.length} applied</div></div><div class="hstack" style="flex-wrap:wrap">${mkSt(j.status)}${j.feat ? mkPill('Featured', 'p-info') : ''}</div></div>
    <div class="list">${j.apps.length ? j.apps.map(app).join('') : `<div class="card-b"><p class="faint">No applications yet. Share the job in coach WhatsApp groups.</p></div>`}</div>
    <div class="card-f hstack" style="flex-wrap:wrap">${j.status === 'unpaid' ? `<button class="btn btn-primary btn-sm" type="button" data-act="mkJobPay" data-id="${j.id}">Pay ${inr(P.jobPost)} to put it live</button>` : ''}${j.status === 'open' ? mkShare('/jobs/' + j.id) : ''}${j.status === 'open' && !j.feat && P.jobFeat ? `<button class="btn btn-ghost btn-sm" type="button" data-act="mkJobFeat" data-id="${j.id}">${ic('star')}Feature 14 days · ${inr(P.jobFeat)}</button>` : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="mkJob" data-id="${j.id}">Edit</button><button class="btn btn-quiet btn-sm" type="button" data-act="mkJobClose" data-id="${j.id}">${j.status === 'closed' ? 'Open again' : 'Close'}</button></div></div>`).join('') : `<div class="card"><div class="card-b">${empty('whistle', 'Need an assistant coach or a fitness trainer? Post the job and coaches near you apply.', `<button class="btn btn-primary" type="button" data-act="mkJob">${ic('plus')}Post a job</button>`)}</div></div>`}
  ${mkCourses('Train the coaches you have')}`);
}
function mkCourses(title) {
  const L = (MK.st && MK.st.courses) || []; if (!L.length) return '';
  const q = `?name=${encodeURIComponent(B.me.role === 'coach' ? B.me.name : '')}&email=${encodeURIComponent(B.me.role === 'coach' ? B.me.email : '')}`;
  return `<div class="card"><div class="card-h"><h3>${title}</h3>${ic('star')}</div><div class="list">${L.map(c => `<div class="row mkr"><div class="grow"><b>${esc(c.title)}</b><small>${esc(c.sport)} · ${esc(c.level)} · ${c.lessons.length} lessons · ${c.price ? inr(c.price) : 'Free'} · certificate</small></div><a class="btn btn-ghost btn-sm" href="${esc(mkUrl('/courses/' + c.id + q))}" target="_blank" rel="noopener">Open</a>${B.me.role !== 'coach' ? `<button class="btn btn-quiet btn-sm" type="button" data-act="mkCopy" data-v="${esc(mkUrl('/courses/' + c.id))}">${ic('copy')}</button>` : ''}</div>`).join('')}</div></div>`;
}

/* 4. events & tickets */
function mkEvents() {
  const role = B.me.role; if (role === 'parent') return mkParentEvents();
  if (!MK.st) return mkWait('Events & tickets'); const s = MK.st, E = s.events || [];
  const toCheck = []; E.forEach(e => e.tickets.filter(t => t.status === 'paid').forEach(t => toCheck.push([e, t])));
  return mkHead('Events & tickets', `Sell tickets for sports day, finals and camps. Buyers pay your UPI ID; you confirm. Veyra fee: ${inr(s.price.ticketFee)} a paid ticket. Free tickets cost nothing.`, `<button class="btn btn-primary" type="button" data-act="mkEvent">${ic('plus')}New event</button>`) + (mkOff('events') || `
  ${s.upi ? '' : `<div class="banner warn">${ic('upi')}<span class="grow">Add your UPI ID in Settings & plan so buyers can pay you. Without it they pay at the gate.</span></div>`}
  <div class="card"><div class="card-h"><h3>At the gate</h3>${ic('check')}</div><div class="card-b"><div class="hstack" style="flex-wrap:wrap"><input class="input mono" id="mk-code" style="max-width:220px;text-transform:uppercase" placeholder="Ticket code" maxlength="12" autocomplete="off"><button class="btn btn-primary" type="button" data-act="mkCheckin">Let in</button></div></div></div>
  ${toCheck.length ? `<div class="card"><div class="card-h"><h3>Check these UPI payments</h3><span class="faint mono" style="font-size:12px">${toCheck.length}</span></div><div class="list">${toCheck.map(([e, t]) => `<div class="row mkr"><div class="grow"><b>${esc(t.name)} · ${t.qty} × ${esc(t.type)} · ${inr(t.amount)}</b><small>${esc(e.title)} · UTR <span class="mono">${esc(t.utr || '')}</span> · ${when(t.at)}</small></div><button class="btn btn-primary btn-sm" type="button" data-act="mkTicket" data-id="${t.id}" data-v="confirm">Received</button><button class="btn btn-quiet btn-sm" type="button" data-act="mkTicket" data-id="${t.id}" data-v="cancel">Not received</button></div>`).join('')}</div></div>` : ''}
  ${E.length ? E.map(e => `<div class="card"><div class="card-h"><div><h3>${esc(e.title)}</h3><div class="sub">${T.dayShort(e.date)}, ${T.t12(e.time)} · ${esc(e.venue)}</div></div>${e.on ? mkPill('Selling', 'p-ok') : mkPill('Stopped')}</div><div class="card-b" style="display:grid;gap:8px">${e.types.map(t => `<div class="between" style="font-size:14px"><span>${esc(t.name)} · ${t.price ? inr(t.price) : 'Free'}</span><b class="tnum">${t.sold} / ${t.qty}</b></div>`).join('')}</div>
    <div class="card-f hstack" style="flex-wrap:wrap">${mkShare('/events/' + e.id)}<button class="btn btn-quiet btn-sm" type="button" data-act="mkEvent" data-id="${e.id}">Edit</button><button class="btn btn-quiet btn-sm" type="button" data-act="mkEventToggle" data-id="${e.id}">${e.on ? 'Stop sales' : 'Open sales'}</button><button class="btn btn-quiet btn-sm" type="button" data-act="mkTickets" data-id="${e.id}">${ic('players')}${e.tickets.length} orders</button></div></div>`).join('') : `<div class="card"><div class="card-b">${empty('trophy', 'Make your next sports day or final a ticketed event. Share the link with parents and fans.', `<button class="btn btn-primary" type="button" data-act="mkEvent">${ic('plus')}New event</button>`)}</div></div>`}`);
}
function mkParentEvents() {
  if (!MK.st) return mkWait('Events'); const s = MK.st;
  return `<div><h2 style="font-size:24px">Events</h2><p class="muted" style="margin-top:4px">Sports days, finals and camps at ${esc(B.academy.name)}</p></div>
  ${(s.myEvents || []).length ? s.myEvents.map(e => `<div class="card"><div class="card-h"><div><h3>${esc(e.title)}</h3><div class="sub">${T.dayShort(e.date)}, ${T.t12(e.time)} · ${esc(e.venue)}</div></div>${ic('trophy')}</div><div class="card-b" style="display:grid;gap:6px">${e.types.map(t => `<div class="between" style="font-size:14px"><span>${esc(t.name)}</span><b>${t.price ? inr(t.price) : 'Free'}</b></div>`).join('')}</div><div class="card-f"><a class="btn btn-primary" href="${esc(mkUrl('/events/' + e.id))}" target="_blank" rel="noopener">Get tickets</a></div></div>`).join('') : `<div class="card"><div class="card-b">${empty('trophy', 'No events right now. When the academy makes one, it shows here.')}</div></div>`}
  ${mkCover()}`;
}
function mkCover() {
  const s = MK.st; if (!s || !s.ins) return '';
  return `<div class="card"><div class="card-h"><h3>Sports cover</h3>${ic('shield')}</div><div class="card-b" style="display:grid;gap:12px"><p class="muted" style="font-size:14px">Ask ${esc(s.ins.partner)}${s.ins.reg ? ` (${esc(s.ins.reg)})` : ''} about cover for injuries at training and matches. They call you; you decide.</p>
    <div class="grid g2">${F('mc-ph', 'Your phone', '', { type: 'tel' })}${F('mc-n', B.me.role === 'parent' ? 'How many children' : 'How many players', B.me.role === 'parent' ? 1 : B.players.length || 1, { im: 'numeric' })}</div>
    <label class="mkchk" style="font-size:13.5px"><input type="checkbox" id="mc-ok" style="margin-top:3px;width:18px;height:18px;accent-color:var(--brand)"><span>Share my name, email and phone with ${esc(s.ins.partner)} so they can call me.</span></label>
    <div class="between" style="flex-wrap:wrap;gap:10px"><small class="faint" style="flex:1;min-width:200px">Veyra does not sell insurance or give insurance advice.</small><button class="btn btn-primary" type="button" data-act="mkCover">Request a call</button></div></div></div>`;
}

/* 5. rent out grounds */
function mkRent() {
  if (!MK.st) return mkWait('Rent out grounds'); const s = MK.st, admin = B.me.role === 'admin';
  const act = (s.gbook || []).filter(k => k.status !== 'cancelled');
  return mkHead(`Rent out ${VN(1, 1)}`, `Earn from empty hours. Teams book free slots online; your batch times stay blocked. Veyra fee: ${s.price.groundPct}% of each confirmed booking.`) + (mkOff('grounds') || `
  ${act.length ? `<div class="card"><div class="card-h"><h3>Bookings</h3><span class="faint mono" style="font-size:12px">${act.length}</span></div><div class="list">${act.map(k => `<div class="row mkr"><div class="grow"><b>${esc(ground(k.gid).name)} · ${T.dayShort(k.date)}, ${T.t12(k.time)} · ${k.hours} h</b><small>${esc(k.name)}${k.team ? ' (' + esc(k.team) + ')' : ''} · ${inr(k.amount)}${k.utr ? ' · UTR <span class="mono">' + esc(k.utr) + '</span>' : ''}</small></div>${mkSt(k.status)}${k.status !== 'confirmed' ? `<button class="btn btn-primary btn-sm" type="button" data-act="mkBook" data-id="${k.id}" data-v="confirm">${k.status === 'paid' ? 'Received' : 'Confirm'}</button><button class="btn btn-quiet btn-sm" type="button" data-act="mkBook" data-id="${k.id}" data-v="cancel">Decline</button>` : `<a class="btn btn-quiet btn-sm" href="${waHref(k.phone, `Hi ${first(k.name)}, about your booking at ${ground(k.gid).name}`)}" target="_blank" rel="noopener">${ic('chat')}</a>`}</div>`).join('')}</div></div>` : ''}
  ${B.grounds.map(g => { const r = (s.rents || []).find(x => x.gid === g.id) || { on: false, open: '06:00', close: '22:00', days: [0, 1, 2, 3, 4, 5, 6], price: '', sport: '', desc: '', address: '', map: g.map || '' };
    return `<div class="card"><div class="card-h"><div><h3>${esc(g.name)}</h3><div class="sub">${r.on ? `${inr(r.price)} an hour · ${T.t12(r.open)}–${T.t12(r.close)} · ${mkDays(r.days)}` : 'Not open for bookings'}</div></div>${r.on ? mkPill('Open', 'p-ok') : mkPill('Off')}</div>
    ${admin ? `<div class="card-b" style="display:grid;gap:12px" data-mkg="${g.id}"><label class="mkchk"><input type="checkbox" data-f="on" ${r.on ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--brand)"><b>Let teams book free hours online</b></label>
      <div class="grid g3"><label class="field"><span>Price an hour ₹</span><input class="input" data-f="price" inputmode="numeric" value="${esc(r.price)}"></label><label class="field"><span>Opens</span><input class="input" type="time" data-f="open" value="${esc(r.open)}"></label><label class="field"><span>Closes</span><input class="input" type="time" data-f="close" value="${esc(r.close)}"></label></div>
      <div class="hstack" style="flex-wrap:wrap;gap:6px">${C.DOW.map((d, i) => `<label class="pill p-mute plain" style="cursor:pointer;gap:6px"><input type="checkbox" data-f="d${i}" ${r.days.includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</div>
      <div class="grid g2"><label class="field"><span>Sport</span><select class="select" data-f="sport"><option value="">Any sport</option>${(s.sports || []).map(([k, n]) => `<option value="${k}" ${k === r.sport ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label><label class="field"><span>Map link (https)</span><input class="input" data-f="map" value="${esc(r.map || g.map || '')}"></label></div>
      <label class="field"><span>Address and notes for teams</span><input class="input" data-f="address" maxlength="200" value="${esc(r.address)}" placeholder="Gate, parking, floodlights, shoes"></label>
      <div class="between" style="flex-wrap:wrap;gap:8px"><span class="hstack">${r.id && r.on ? mkShare('/grounds/' + r.id) : ''}</span><button class="btn btn-primary" type="button" data-act="mkRentSave" data-v="${g.id}">${ic('ok')}Save</button></div></div>` : ''}</div>`; }).join('')}`);
}

/* 6. sponsors */
function mkSponsors() {
  if (!MK.st) return mkWait('Sponsors'); const s = MK.st, L = s.spons || [];
  return mkHead('Sponsors', `List what a local brand gets (jersey logo, banners, tournament name). Brands find you on Veyra Sponsors. They see ${esc(s.reach)} players, never names.`, `<button class="btn btn-primary" type="button" data-act="mkSpon">${ic('plus')}New sponsor ask</button>`) + (mkOff('sponsor') || (L.length ? L.map(x => `<div class="card"><div class="card-h"><div><h3>${esc(x.title)}</h3><div class="sub">${x.what.map(esc).join(' · ')}${x.price ? ' · ' + esc(x.price) : ''}</div></div>${x.on ? mkPill('Live', 'p-ok') : mkPill('Hidden')}</div>
    <div class="list">${x.deals.length ? x.deals.map(d => `<div class="row mkr" style="align-items:flex-start"><div class="grow"><b>${esc(d.brand)}</b> ${mkSt(d.status)}<small>${esc(d.contact)} · ${esc(d.email)}${d.budget ? ' · budget ' + esc(d.budget) : ''} · ${when(d.at)}</small>${d.msg ? `<small style="white-space:pre-line">${esc(d.msg)}</small>` : ''}${d.status === 'sent' ? `<div class="hstack" style="gap:6px;margin-top:6px"><button class="btn btn-primary btn-sm" type="button" data-act="mkDeal" data-id="${d.id}" data-v="1">Accept: share my email</button><button class="btn btn-quiet btn-sm" type="button" data-act="mkDeal" data-id="${d.id}" data-v="">Decline</button></div>` : ''}</div></div>`).join('') : `<div class="card-b"><p class="faint">No brand interest yet. Share the link with shops and clinics near you.</p></div>`}</div>
    <div class="card-f hstack" style="flex-wrap:wrap">${x.on ? mkShare('/sponsor/' + x.id) : ''}<button class="btn btn-quiet btn-sm" type="button" data-act="mkSpon" data-id="${x.id}">Edit</button></div></div>`).join('') : `<div class="card"><div class="card-b">${empty('star', 'Clinics, sports shops, cafes and coaching classes near you want families to see their name. Tell them what you offer.', `<button class="btn btn-primary" type="button" data-act="mkSpon">${ic('plus')}New sponsor ask</button>`)}</div></div>`));
}

/* 7. scouts: academy view + parent view */
function mkScouts() {
  if (!MK.st) return mkWait('Scout profiles'); const s = MK.st, role = B.me.role;
  const mine = role === 'coach' ? (B.myBatches || []).map(b => b.id || b) : null;
  const pc = (s.profileCoach || []).filter(x => { const p = player(x.pid); return p && (!mine || mine.includes(p.batch)); });
  return mkHead('Scout profiles', 'Parents can switch on a scout profile for their child. Approved clubs and scouts see first name, age group, sport, records and your comment. Never a photo or contact.') + (mkOff('scouts') || `
  <div class="card"><div class="card-h"><h3>Coach comments</h3>${ic('whistle')}</div><div class="list">${pc.length ? pc.map(x => { const p = player(x.pid); return `<div class="row mkr" style="align-items:flex-start"><div class="grow" style="display:grid;gap:8px"><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)}</small><textarea class="textarea" rows="2" maxlength="400" data-mkcom="${x.id}" placeholder="What a scout should know: strengths, attitude, position">${esc(x.coach || '')}</textarea><button class="btn btn-ghost btn-sm" type="button" data-act="mkComment" data-id="${x.id}" style="justify-self:start">Save comment</button></div></div>`; }).join('') : `<div class="card-b">${empty('eye', role === 'coach' ? 'None of your players has a scout profile yet.' : 'No parent has switched on a scout profile yet. Tell parents in a notice: it is free and they control it.')}</div>`}</div></div>
  ${role === 'admin' ? `<div class="card"><div class="card-h"><h3>Scout requests</h3></div><div class="list">${(s.sreq || []).length ? s.sreq.map(r => `<div class="row mkr"><div class="grow"><b>${esc(r.player)} · ${esc(r.scout)}</b><small>${esc(r.kind)} · ${esc(r.email)} · ${when(r.at)}</small>${r.msg ? `<small>${esc(r.msg)}</small>` : ''}</div></div>`).join('') : `<div class="card-b"><p class="faint">No requests yet. The parent gets every request by email too.</p></div>`}</div></div>` : ''}`);
}
function mkScout() {
  if (!MK.st) return mkWait('Scout profile'); const s = MK.st, K = s.kids || []; if (!K.length) return noKids();
  return `<div><h2 style="font-size:24px">Scout profile</h2><p class="muted" style="margin-top:4px">Let approved clubs and scouts find your child. Free, and you can switch it off any time.</p></div>${mkOff('scouts') || K.map(k => `<div class="card"><div class="card-h"><div><h3>${esc(k.name)}</h3><div class="sub">${k.on ? 'Visible to approved scouts' : 'Hidden'}</div></div>${k.on ? mkPill('On', 'p-ok') : mkPill('Off')}${k.prem ? mkPill('Premium', 'p-info') : ''}</div>
    <div class="card-b" style="display:grid;gap:12px" data-mkk="${k.pid}">${k.on ? '' : `<div class="note">${ic('shield')}<span style="font-size:13px">${esc(s.consent)}</span></div><label class="mkchk" style="font-size:14px"><input type="checkbox" data-f="consent" style="margin-top:3px;width:18px;height:18px;accent-color:var(--brand)"><span>I agree</span></label>`}
      <label class="field"><span>Achievements (optional)</span><textarea class="textarea" data-f="bio" rows="2" maxlength="600" placeholder="e.g. District U-12 runner-up 2026, school team captain">${esc(k.bio)}</textarea></label>
      <label class="field"><span>Highlight video link (YouTube or Google Drive, optional)</span><input class="input" data-f="link" value="${esc((k.links || [])[0] || '')}" placeholder="https://youtu.be/..."></label>
      <div class="hstack" style="flex-wrap:wrap"><button class="btn btn-primary" type="button" data-act="mkScoutSet" data-id="${k.pid}" data-v="1">${k.on ? 'Save' : 'Switch on'}</button>${k.on ? `<button class="btn btn-ghost" type="button" data-act="mkScoutSet" data-id="${k.pid}" data-v="">Switch off</button>${k.prem ? `<small class="faint">Premium till ${T.dayShort(T.date(k.premUntil))}</small>` : `<button class="btn btn-quiet" type="button" data-act="mkPrem" data-id="${k.pid}">${ic('star')}Premium · ${inr(s.price.premium)}/year</button>`}` : ''}</div>
      ${k.on && !k.prem ? '<small class="faint">Premium puts the profile at the top of searches and allows up to 5 videos.</small>' : ''}</div>
    ${k.asks.length ? `<div class="list">${k.asks.map(a => `<div class="row mkr" style="align-items:flex-start"><div class="grow"><b>${esc(a.scout)}, ${esc(a.org)}</b><small>${esc(a.kind)} · ${when(a.at)}</small>${a.msg ? `<small>${esc(a.msg)}</small>` : ''}<div class="hstack" style="gap:6px;margin-top:6px"><a class="btn btn-ghost btn-sm" href="mailto:${esc(a.email)}?subject=${encodeURIComponent('About ' + first(k.name))}">${ic('mail')}Reply by email</a></div></div></div>`).join('')}</div>` : ''}</div>`).join('')}`;
}

/* 8. courses, cover, Veyra fees */
function mkExtras() {
  if (!MK.st) return mkWait('Courses & cover'); const s = MK.st, due = s.fees || [], tot = due.reduce((t, f) => t + f.amount, 0);
  return mkHead('Courses, cover & fees', 'Certificates for your coaches, sports cover for players, and what you owe Veyra for tickets and bookings.') + `
  <div class="card"><div class="card-h"><h3>Veyra fees</h3><span class="tnum"><b>${inr(tot)}</b> due</span></div>${due.length ? `<div class="list">${due.map(f => `<div class="row mkr"><div class="grow"><b>${esc(f.label)}</b><small>${T.dayShort(T.date(f.at))}</small></div><b class="tnum">${inr(f.amount)}</b></div>`).join('')}</div><div class="card-f between" style="flex-wrap:wrap;gap:10px"><small class="faint" style="flex:1;min-width:200px">${s.paused ? '<b style="color:var(--bad)">Your grounds and events are hidden from the public until this is paid.</b>' : 'Pay within 30 days to keep your grounds and events public.'}</small><button class="btn btn-primary" type="button" data-act="mkFees">Pay ${inr(tot)}</button></div>` : `<div class="card-b"><p class="faint">Nothing due. Fees come only from paid tickets (${inr(s.price.ticketFee)} each) and ground bookings (${s.price.groundPct}%).</p></div>`}</div>
  ${mkCourses('Courses for your coaches')}${mkCover()}`;
}
function mkLearn() { if (!MK.st) return mkWait('Courses'); return `<div><h2 style="font-size:24px">Courses</h2><p class="muted" style="margin-top:4px">Short courses with a Veyra Academy certificate. Learn on your phone between sessions.</p></div>${mkCourses('Open courses') || `<div class="card"><div class="card-b">${empty('star', 'New courses coming soon.')}</div></div>`}`; }

Object.assign(VIEWS.admin, { find: mkFind, store: mkStore, hire: mkHire, events: mkEvents, rent: mkRent, sponsors: mkSponsors, scouts: mkScouts, extras: mkExtras });
Object.assign(VIEWS.manager, { store: mkStore, events: mkEvents, rent: mkRent });
Object.assign(VIEWS.coach, { scouts: mkScouts, learn: mkLearn });
Object.assign(VIEWS.parent, { scout: mkScout, events: mkEvents });

/* pop-ups */
function mkModal(m) {
  const s = MK.st; if (!s || !/^mk/.test(m.t)) return null; const TA = (id, l, v, ph) => `<label class="field" for="${id}"><span>${l}</span><textarea class="textarea" id="${id}" maxlength="2000" placeholder="${esc(ph || '')}">${esc(v || '')}</textarea></label>`;
  const sp = [['', 'All sports']].concat(s.sports || []);
  if (m.t === 'mkJob') { const j = (s.jobs || []).find(x => x.id === m.id) || { type: 'Part-time', role: 'Assistant coach', city: s.city, area: s.area, sport: (s.sports[0] || [])[0] };
    return { title: m.id ? 'Edit job' : 'Post a coach job', h: `<div style="display:grid;gap:14px">${F('mj-t', 'Job title', j.title, { ph: 'e.g. Assistant cricket coach, evenings' })}<div class="grid g2">${SEL('mj-s', 'Sport', s.sports, j.sport)}${SEL('mj-r', 'Role', ['Head coach', 'Assistant coach', 'Fitness trainer', 'Goalkeeping / specialist coach', 'Physio', 'Manager', 'Other'].map(x => [x, x]), j.role)}</div><div class="grid g2">${SEL('mj-ty', 'Type', ['Full-time', 'Part-time', 'Weekends', 'Per session'].map(x => [x, x]), j.type)}${F('mj-p', 'Pay', j.pay, { ph: '₹15,000–20,000 a month' })}</div><div class="grid g2">${F('mj-a', 'Area', j.area)}${F('mj-c', 'City', j.city)}</div>${F('mj-tm', 'Timings', j.timings, { ph: 'Mon–Fri 5–8 pm' })}${TA('mj-d', 'About the job', j.desc, 'Batches, age groups, what you need (licence, experience), how to join')}<p class="faint" style="font-size:13px">${!m.id && s.price.jobPost ? `Posting costs ${inr(s.price.jobPost)} for 45 days.` : 'The job stays live for 45 days.'} Applicants' details reach only you.</p></div>`, foot: btns('Cancel', m.id ? 'Save' : 'Post job', 'mkJobSave', 'ok') }; }
  if (m.t === 'mkEvent') { const e = (s.events || []).find(x => x.id === m.id) || { date: T.add(B.today, 14), time: '09:00', types: [{ name: 'Entry', price: 0, qty: 100 }], on: true, venue: (B.grounds[0] || {}).name || '' };
    const ty = [0, 1, 2].map(i => e.types[i] || { name: '', price: '', qty: '' });
    return { wide: true, title: m.id ? 'Edit event' : 'New event', h: `<div style="display:grid;gap:14px">${F('me-t', 'Event name', e.title, { ph: 'e.g. Annual sports day and finals' })}<div class="grid g3">${SEL('me-s', 'Sport', sp, e.sport)}<label class="field" for="me-d"><span>Date</span><input class="input" type="date" id="me-d" min="${B.today}" value="${esc(e.date)}"></label><label class="field" for="me-tm"><span>Starts</span><input class="input" type="time" id="me-tm" value="${esc(e.time)}"></label></div><div class="grid g2">${F('me-v', 'Venue', e.venue)}${F('me-m', 'Map link (https, optional)', e.map)}</div>${TA('me-x', 'Details', e.desc, 'Programme, what to bring, parking')}
      <span class="label">Tickets (up to 3 types)</span>${ty.map((t, i) => `<div class="grid g3">${F('me-n' + i, 'Name', t.name, { ph: i ? '' : 'e.g. Family pass' })}${F('me-p' + i, 'Price ₹ (0 = free)', t.price, { im: 'numeric' })}${F('me-q' + i, 'How many', t.qty, { im: 'numeric' })}</div>`).join('')}<p class="faint" style="font-size:13px">Paid tickets: buyers pay your UPI ID and enter the transaction ID, you tap Received. Veyra fee ${inr(s.price.ticketFee)} a paid ticket.</p></div>`, foot: btns('Cancel', 'Save event', 'mkEventSave', 'ok') }; }
  if (m.t === 'mkTickets') { const e = (s.events || []).find(x => x.id === m.id) || { tickets: [] };
    return { title: 'Ticket orders', h: `<div class="list bleed-x">${e.tickets.length ? e.tickets.map(t => `<div class="row mkr"><div class="grow"><b>${esc(t.name)} · ${t.qty} × ${esc(t.type)}</b><small>${esc(t.email)} · <span class="mono">${esc(t.code)}</span> · ${t.amount ? inr(t.amount) : 'Free'}</small></div>${mkSt(t.status)}</div>`).join('') : '<div class="empty">No orders yet.</div>'}</div>`, foot: `<button class="btn btn-ghost" type="button" data-act="mkTicketsCsv" data-id="${esc(m.id)}">${ic('down')}CSV</button><button class="btn btn-primary" type="button" data-act="close">Close</button>` }; }
  if (m.t === 'mkSpon') { const x = (s.spons || []).find(y => y.id === m.id) || { what: [], on: true };
    const W = ['Logo on jerseys', 'Banner at the ground', 'Tournament title', 'Social media posts', 'Kit bag / merchandise', 'Stall at events', 'Mention in parent app'];
    return { title: m.id ? 'Edit sponsor ask' : 'New sponsor ask', h: `<div style="display:grid;gap:14px">${F('ms-t', 'Title', x.title, { ph: 'e.g. Jersey sponsor for 2027' })}<span class="label">The sponsor gets</span><div class="hstack" style="flex-wrap:wrap;gap:8px">${W.map((w, i) => `<label class="pill p-mute plain" style="cursor:pointer;gap:6px"><input type="checkbox" id="ms-w${i}" data-w="${esc(w)}" ${x.what.includes(w) ? 'checked' : ''}>${esc(w)}</label>`).join('')}</div><div class="grid g2">${SEL('ms-s', 'Sport', sp, x.sport)}${F('ms-p', 'What you ask for', x.price, { ph: '₹40,000 for the season' })}</div>${TA('ms-d', 'Details', x.desc, 'Number of batches, events per year, where banners go')}<label class="mkchk"><input type="checkbox" id="ms-on" ${x.on ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--brand)"><span>Show to brands</span></label></div>`, foot: btns('Cancel', 'Save', 'mkSponSave', 'ok') }; }
  return null;
}
const MKH = {
  mkCopy: d => copy(d.v, 'Link copied'),
  mkPicDel: d => { if (confirm('Remove this photo?')) mkOp('find.photoDel', { id: d.id }); },
  mkPicCover: d => mkOp('find.photoCover', { id: d.id }),
  mkFindSave: () => mkOp('find.save', { on: chk('mf-on'), about: val('mf-about'), area: val('mf-area'), city: val('mf-city'), trialOn: val('mf-trial') === '1', trialPrice: val('mf-tp') }),
  mkBuyLeads: () => mkOp('buy.leads'), mkFeat: d => mkOp('buy.featured', { sport: val('mf-fs'), days: +d.v }),
  mkOrder: () => { const items = Object.entries(MK.cart).filter(([, q]) => q > 0).map(([pid, qty]) => ({ pid, qty, size: MK.sz[pid] || ((MK.st.kit.find(p => p.id === pid) || {}).sizes || '').split(',')[0].trim() })); U.mkAddr = val('mk-addr'); U.mkCn = val('mk-cn'); U.mkPh = val('mk-ph'); U.mkNote = val('mk-note');
    return mkOp('kit.order', { items, address: U.mkAddr, contact: U.mkCn, phone: U.mkPh, note: U.mkNote }).then(r => { if (r) { MK.cart = {}; U.mkNote = ''; rerender(); } }); },
  mkCancelOrder: (d, a) => { if (!armed(a, 'Tap again to cancel')) return; mkOp('kit.cancel', { id: d.id }); },
  mkJob: d => openModal({ t: 'mkJob', id: d.id || '' }),
  mkJobSave: () => mkOp('job.save', { id: U.modal.id, title: val('mj-t'), sport: val('mj-s'), role: val('mj-r'), type: val('mj-ty'), pay: val('mj-p'), area: val('mj-a'), city: val('mj-c'), timings: val('mj-tm'), desc: val('mj-d') }),
  mkJobPay: d => mkOp('job.pay', { id: d.id }), mkJobFeat: d => mkOp('job.feature', { id: d.id }), mkJobClose: d => mkOp('job.close', { id: d.id }), mkApp: d => mkOp('app.status', { id: d.id, status: d.v }),
  mkEvent: d => openModal({ t: 'mkEvent', id: d.id || '' }),
  mkEventSave: () => mkOp('event.save', { id: U.modal.id, title: val('me-t'), sport: val('me-s'), date: val('me-d'), time: val('me-tm'), venue: val('me-v'), map: val('me-m'), desc: val('me-x'), types: [0, 1, 2].map(i => ({ name: val('me-n' + i), price: val('me-p' + i), qty: val('me-q' + i) })).filter(t => t.name) }),
  mkEventToggle: d => mkOp('event.toggle', { id: d.id }), mkTickets: d => openModal({ t: 'mkTickets', id: d.id }),
  mkTicketsCsv: d => { const e = (MK.st.events || []).find(x => x.id === d.id); if (e) download(`tickets-${e.date}.csv`, csv([['Code', 'Name', 'Email', 'Phone', 'Type', 'Qty', 'Amount', 'Status', 'UTR']].concat(e.tickets.map(t => [t.code, t.name, t.email, t.phone || '', t.type, t.qty, t.amount, t.status, t.utr || ''])))); },
  mkTicket: (d, a) => { if (d.v === 'cancel' && !armed(a, 'Tap again')) return; mkOp('ticket.' + d.v, { id: d.id }); },
  mkDemoCert: () => toast('Demo: on your live academy this opens the photo or PDF the coach uploaded.'),
  mkCheckin: () => { const c = val('mk-code'); if (!c) return toast('Type the ticket code'); mkOp('ticket.checkin', { code: c }).then(r => { const el = document.getElementById('mk-code'); if (r && el) { el.value = ''; el.focus(); } }); },
  mkRentSave: d => { const w = document.querySelector(`[data-mkg="${d.v}"]`); const g = f => { const el = w.querySelector(`[data-f="${f}"]`); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
    mkOp('rent.save', { gid: d.v, on: g('on'), price: g('price'), open: g('open'), close: g('close'), days: [0, 1, 2, 3, 4, 5, 6].filter(i => g('d' + i)), sport: g('sport'), map: g('map'), address: g('address') }); },
  mkBook: (d, a) => { if (d.v === 'cancel' && !armed(a, 'Tap again')) return; mkOp('gbook.' + d.v, { id: d.id }); },
  mkSpon: d => openModal({ t: 'mkSpon', id: d.id || '' }),
  mkSponSave: () => mkOp('spon.save', { id: U.modal.id, title: val('ms-t'), sport: val('ms-s'), price: val('ms-p'), desc: val('ms-d'), on: chk('ms-on'), what: [...document.querySelectorAll('[data-w]')].filter(x => x.checked).map(x => x.dataset.w) }),
  mkDeal: d => mkOp('spon.reply', { id: d.id, yes: !!d.v }),
  mkComment: d => { const t = document.querySelector(`[data-mkcom="${d.id}"]`); mkOp('scout.comment', { id: d.id, text: t ? t.value : '' }); },
  mkScoutSet: (d, a) => { const w = document.querySelector(`[data-mkk="${d.id}"]`); const g = f => { const el = w.querySelector(`[data-f="${f}"]`); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; }; const k = (MK.st.kids || []).find(x => x.pid === d.id) || {};
    if (!d.v && !armed(a, 'Tap again to switch off')) return; if (d.v && !k.on && !g('consent')) return toast('Tick "I agree" first');
    mkOp('scout.set', { pid: d.id, on: !!d.v, consent: k.on || g('consent'), bio: g('bio'), links: g('link') ? [g('link')] : [] }); },
  mkPrem: d => mkOp('scout.premium', { pid: d.id }),
  mkCover: () => { if (!chk('mc-ok')) return toast('Tick the box to share your details'); mkOp('cover', { phone: val('mc-ph'), players: val('mc-n'), sport: C.spName(ACX(), C.mainSport(ACX())), consent: true }); },
  mkFees: () => mkOp('fees.pay')
};
document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.mkqty) { const q = Math.max(0, Math.min(5000, parseInt(t.value.replace(/\D/g, ''), 10) || 0)); if (q) MK.cart[t.dataset.mkqty] = q; else delete MK.cart[t.dataset.mkqty]; clearTimeout(MK.qt); MK.qt = setTimeout(() => { const keep = t.dataset.mkqty; U.mkAddr = val('mk-addr') || U.mkAddr; U.mkCn = val('mk-cn') || U.mkCn; U.mkPh = val('mk-ph') || U.mkPh; U.mkNote = val('mk-note') || U.mkNote; rerender(); const el = document.querySelector(`[data-mkqty="${keep}"]`); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (_) {} } }, 500); } });
document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.mksz) MK.sz[t.dataset.mksz] = t.value; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'mk-code') { e.preventDefault(); MKH.mkCheckin(); } });

/* Landing: live prices and switched-off features from HQ settings */
function mkLanding() {
  if (!document.getElementById('grow')) return;
  const apply = d => { document.querySelectorAll('[data-mkp]').forEach(el => { const v = d.price[el.dataset.mkp]; if (v != null) el.textContent = Number(v).toLocaleString('en-IN'); }); document.querySelectorAll('[data-mkon]').forEach(el => { const k = el.dataset.mkon; el.hidden = k === 'insurance' ? !d.ins : d.on[k] === false; }); };
  if (mkLanding.d) return apply(mkLanding.d);
  fetch('/api/mk/info').then(r => r.ok ? r.json() : null).then(d => { if (d) { mkLanding.d = d; apply(d); } }).catch(() => {});
}
window.addEventListener('hashchange', () => setTimeout(mkLanding, 120));
setTimeout(mkLanding, 400);
/* landing menu below 1180px: close after a tap or a tap outside */
document.addEventListener('click', e => { const d = document.querySelector('details.lp-more[open]'); if (d && (!d.contains(e.target) || e.target.closest('.lp-more-p a'))) d.open = false; });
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

/* ---------- sport records (1.12.0): levels/belts, gradings, personal bests, fitness, weight, ladder, trials, match stats ---------- */
const SXD = () => (B && B.sx) || { prof: {}, best: {}, recs: [], stats: {}, wl: {}, age: {}, ladders: {}, ladderLog: [], gradings: [], trials: [], ready: [] };
const SXC = k => C.sxOf(k);
const sxProf = pid => SXD().prof[pid] || { lv: 0, hist: [], vids: [], pos: '', reg: '', x: {} };
const SXAC = () => ({ sx: { routes: SXD().routes || [] } });
const sxEvents = k => C.sxEvents(k, SXAC());
const sxEvGroups = (k, evs) => [['Sport', SXC(k).ev], ['Routes', evs.filter(x => x[0].startsWith('rt_'))], ['Fitness tests', C.FITNESS], ['Body', evs.filter(x => x[0] === 'wt')]].filter(g => g[1].length);
const bestWord = o => o.dir === 'sum' ? `Total of ${o.n} entr${o.n > 1 ? 'ies' : 'y'}` : o.dir === 'none' ? 'Latest ' + T.short(o.lastDate) : 'Best on ' + T.short(o.bestDate);
const ratingOf = (X, best) => X.rating && best[X.rating] ? C.fmtVal('n', best[X.rating].last) : '';
const UNIT_PH = { m: 'metres, e.g. 4.25', cm: 'cm', kmh: 'km/h', kg: 'kg', km: 'km, e.g. 24.5', w: 'watts, e.g. 180', h: 'hours, e.g. 1.5', pct: 'percent, e.g. 64.5', fr: 'grade, e.g. 6a+', vg: 'grade, e.g. V3', lvl: 'e.g. 8.5', n: 'number', pts: 'score' };
const fmtV = (unit, v) => esc(C.fmtVal(unit, v));
const lvName = (k, lv) => SXC(k).lv[lv || 0] || SXC(k).lv[0];
const sxPool = () => B.players.filter(p => B.me.role !== 'coach' || B.myBatches.includes(p.batch));
const sxBatches = () => B.batches.filter(b => B.me.role !== 'coach' || B.myBatches.includes(b.id));
const trend = o => o.prev == null || o.dir === 'none' || o.dir === 'sum' ? '' : o.last === o.prev ? '<span class="faint">=</span>' : ((o.dir === 'low') === (o.last < o.prev) ? '<span class="sx-up" title="Better than last time">▲</span>' : '<span class="sx-down" title="Not as good as last time">▼</span>');
const latestWt = pid => { const o = (SXD().best[pid] || {}).wt; return o ? o.last : null; };
// stat totals in words, per sport
function statLine(k, t) {
  if (!t || !t.mp) return '';
  t = C.statDerive(Object.assign({}, t));
  const X = SXC(k), parts = [`${t.mp} match${t.mp > 1 ? 'es' : ''}`];
  if (k === 'cricket') { if (t.r != null) parts.push(`${t.r} runs${t.b ? ` off ${t.b} balls (SR ${t.sr})` : ''}${t.avg != null ? `, avg ${t.avg}` : ''}`); if (t.w != null || t.ov) parts.push(`${t.w || 0} wkts${t.econ != null ? `, econ ${t.econ}` : ''}`); if (t.ct) parts.push(`${t.ct} catches`); if (t.f4 || t.s6) parts.push(`${t.f4 || 0}×4, ${t.s6 || 0}×6`); return parts.join(' · '); }
  X.st.forEach(([key, label]) => { if (t[key] != null && key !== 'pos') parts.push(`${t[key]} ${label.replace(/ \(.*\)$/, '').toLowerCase()}`); });
  return parts.join(' · ');
}
/* ---------- staff page ---------- */
function sportView(role) {
  const bs = sxBatches(); if (!bs.length) return `<div class="page-head"><div><h2>Sport records</h2></div></div><div class="card"><div class="card-b">${empty('star', 'Add a batch first. Records, levels and trials follow each batch\'s sport.')}</div></div>`;
  if (!bs.some(b => b.id === U.sxB)) U.sxB = bs[0].id;
  const b = batch(U.sxB), k = SPK(b.id), S = SPB(b.id), X = SXC(k), tabs = [['squad', 'Squad'], ['levels', X.lw === 'Belt' ? 'Belts & gradings' : X.lw + 's & gradings'], ['records', 'Records & fitness']].concat(X.ladder ? [['ladder', 'Ladder']] : []).concat(X.scorecard ? [['rounds', 'Scorecards']] : []).concat(X.routes ? [['routes', 'Routes']] : []).concat(C.ASSETS[k] ? [['gear', C.ASSETS[k].many]] : []).concat([['trials', 'Trials']]);
  if (!tabs.some(t => t[0] === U.sxTab)) U.sxTab = 'squad';
  const head = `<div class="page-head"><div><h2>Sport records</h2><p>${X.lw === 'Belt' ? 'Belts' : X.lw + 's'}, personal bests, fitness tests, match stats and team trials. Parents see their child's records in their app.</p></div></div>
  <div class="sx-bar"><label class="field" for="sxB" style="min-width:0"><span>Batch</span><select class="select" id="sxB">${bs.map(x => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>${esc(x.name)} · ${esc(C.spName(ACX(), SPK(x.id)))}</option>`).join('')}</select></label>
  <div class="seg sx-tabs" role="group" aria-label="Section">${tabs.map(([v, l]) => `<button type="button" data-act="sxTab" data-v="${v}" aria-pressed="${U.sxTab === v}">${l}</button>`).join('')}</div></div>`;
  const ps = B.players.filter(p => p.batch === b.id);
  const body = { squad: sxSquad, levels: sxLevels, records: sxRecords, ladder: sxLadder, trials: sxTrials, rounds: sxRounds, routes: sxRoutes, gear: sxGear }[U.sxTab](b, k, S, X, ps);
  return head + body;
}
function sxSquad(b, k, S, X, ps) {
  if (!ps.length) return `<div class="card"><div class="card-b">${empty('players', 'No players in this batch yet.')}</div></div>`;
  const D = SXD(), lad = D.ladders[b.id] || [];
  return `<div class="card"><div class="card-h"><div><h3>${esc(b.name)}</h3><div class="sub">${S.em || ''} ${esc(S.name)} · ${ps.length} players · tap a player for the full record</div></div></div>
  <div class="list sx-l">${ps.map(p => { const pr = sxProf(p.id), best = D.best[p.id] || {}, bits = [D.age[p.id], pr.pos].filter(Boolean);
    const key = ratingOf(X, best) ? `${X.rl} ${ratingOf(X, best)}${X.ladder && lad.includes(p.id) ? ` · Ladder #${lad.indexOf(p.id) + 1}` : ''}` : X.ladder && lad.includes(p.id) ? `Ladder #${lad.indexOf(p.id) + 1} · ${D.wl[p.id].w}W ${D.wl[p.id].l}L` : (() => { const e = X.ev.find(x => best[x[0]]); return e ? `${e[1].replace(/ \(.*\)$/, '')}: ${C.fmtVal(e[2], best[e[0]].best)}` : ''; })();
    const wt = latestWt(p.id), wc = wt ? C.weightCat(k, wt) : '';
    return `<button type="button" class="row sx-row" data-act="sxP" data-p="${p.id}"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(bits.join(' · ') || 'No position yet')}${key ? ' · ' + esc(key) : ''}${wc ? ' · ' + esc(wc) : ''}</small></div></div><span class="pill p-brand plain sx-lv">${esc(lvName(k, pr.lv))}</span></button>`; }).join('')}</div></div>`;
}
function sxLevels(b, k, S, X, ps) {
  const D = SXD(), ready = D.ready.filter(r => ps.some(p => p.id === r.pid)), gs = D.gradings.filter(g => g.bid === b.id);
  const counts = X.lv.map((_, i) => ps.filter(p => (sxProf(p.id).lv || 0) === i).length);
  return `<div class="grid g2 sx-g">
  <div class="card"><div class="card-h"><div><h3>Ready for the next ${X.lw.toLowerCase()}</h3><div class="sub">${X.min}+ sessions attended since their last ${X.lw.toLowerCase()}</div></div>${ready.length ? `<button class="btn btn-primary btn-sm" type="button" data-act="sxGrade" data-ready="1">${ic('plus')}Plan grading</button>` : ''}</div>
  <div class="list sx-l">${ready.length ? ready.map(r => { const p = player(r.pid); return `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(lvName(k, sxProf(p.id).lv))} → ${esc(lvName(k, (sxProf(p.id).lv || 0) + 1))}</small></div></div><span class="pill p-ok plain">${r.n} sessions</span></div>`; }).join('') : `<div class="card-b">${empty('star', 'Nobody has enough sessions yet. Players show here once they are ready.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>${X.lw}s in this batch</h3></div><div class="card-b sx-ladder-bars">${X.lv.map((l, i) => `<div class="sx-bar-row"><span>${esc(l)}</span><i style="--w:${ps.length ? Math.round(counts[i] / ps.length * 100) : 0}%"></i><b class="tnum">${counts[i]}</b></div>`).join('')}</div></div></div>
  <div class="card"><div class="card-h"><div><h3>Gradings</h3><div class="sub">Plan a ${X.lw.toLowerCase()} test, then mark pass or fail. Passing moves the player up and their parent gets a certificate.</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="sxGrade">${ic('plus')}New grading</button></div>
  <div class="list sx-l">${gs.length ? gs.map(g => { const pass = g.cands.filter(id => g.res[id] === 'pass').length, fail = g.cands.filter(id => g.res[id] === 'fail').length;
    return `<div class="row"><div class="grow"><b>${esc(g.title)}</b><small>${T.full(g.date)} · ${g.cands.length} player${g.cands.length > 1 ? 's' : ''}${pass || fail ? ` · ${pass} passed, ${fail} not yet` : ''}</small></div><div class="hstack">${g.done ? '<span class="pill p-ok">Done</span>' : g.date < B.today ? '<span class="pill p-warn">Add results</span>' : '<span class="pill p-brand plain">Coming up</span>'}<button class="btn btn-quiet btn-sm" type="button" data-act="sxGrade" data-g="${g.id}">Edit</button><button class="btn ${g.done ? 'btn-ghost' : 'btn-primary'} btn-sm" type="button" data-act="sxGradeRes" data-g="${g.id}">Results</button></div></div>`; }).join('') : `<div class="card-b">${empty('calendar', 'No gradings planned for this batch.')}</div>`}</div></div>`;
}
function sxRecords(b, k, S, X, ps) {
  const D = SXD(), evs = sxEvents(k); if (!evs.some(e => e[0] === U.sxEv)) U.sxEv = (evs[0] || [])[0];
  const e = evs.find(x => x[0] === U.sxEv), rows = ps.map(p => ({ p, o: (D.best[p.id] || {})[e[0]] })).filter(x => x.o).sort((a, c) => e[3] === 'low' ? a.o.best - c.o.best : e[3] === 'none' ? 0 : c.o.best - a.o.best);
  const recent = D.recs.filter(r => ps.some(p => p.id === r.pid)).sort((a, c) => c.date < a.date ? -1 : c.date > a.date ? 1 : c.at - a.at).slice(0, 12);
  return `<div class="card"><div class="card-h"><div><h3>Leaderboard</h3><div class="sub">${e[3] === 'sum' ? 'Total' : e[3] === 'none' ? 'Latest' : 'Best'} ${e[3] === 'low' && e[2] === 'time' ? '(fastest)' : e[3] === 'low' ? '(lowest)' : ''} for each player in ${esc(b.name)}</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxRec">${ic('plus')}Add a result</button></div>
  <div class="card-b" style="padding-bottom:0"><label class="field" for="sxEv"><span>Event or test</span><select class="select" id="sxEv">${sxEvGroups(k, evs).map(([gl, list]) => `<optgroup label="${gl}">${list.map(x => `<option value="${x[0]}" ${x[0] === e[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</optgroup>`).join('')}</select></label></div>
  <div class="list sx-l">${rows.length ? rows.map((x, i) => `<div class="row"><span class="sx-rank tnum">${e[3] === 'none' ? '' : i + 1}</span><div class="who grow">${jersey(x.p)}<div><b>${esc(x.p.name)}</b><small>${bestWord(x.o)}${x.o.dir === 'sum' ? '' : ` · ${x.o.n} result${x.o.n > 1 ? 's' : ''}`}${e[0] === 'wt' && C.weightCat(k, x.o.last) ? ' · ' + esc(C.weightCat(k, x.o.last)) : ''}</small></div></div><b class="tnum">${fmtV(e[2], e[3] === 'none' ? x.o.last : x.o.best)}</b>${trend(x.o)}</div>`).join('') : `<div class="card-b">${empty('chart', 'No results for this yet. Add one after a session or test day.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>Latest results</h3></div><div class="list sx-l">${recent.length ? recent.map(r => { const p = player(r.pid), ev = C.sxEvent(k, r.ev, SXAC()) || ['', r.ev, 'n']; return `<div class="row"><div class="grow"><b>${esc(p ? p.name : '')}</b><small>${esc(ev[1])} · ${T.short(r.date)} · ${esc(r.by)}${r.note ? ' · ' + esc(r.note) : ''}</small></div><b class="tnum">${fmtV(ev[2], r.val)}</b><button class="btn btn-quiet btn-sm" type="button" data-act="sxRecDel" data-id="${r.id}" aria-label="Remove">${ic('x')}</button></div>`; }).join('') : `<div class="card-b"><p class="faint">Nothing yet.</p></div>`}</div></div>`;
}
function sxLadder(b, k, S, X, ps) {
  const D = SXD(), L = (D.ladders[b.id] || []).map(player).filter(Boolean), log = D.ladderLog.filter(x => x.bid === b.id).slice(0, 10);
  return `<div class="grid g2 sx-g"><div class="card"><div class="card-h"><div><h3>Ranking ladder</h3><div class="sub">Win against a player above you and you take their place.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxLad">${ic('plus')}Add result</button></div>
  <div class="list sx-l">${L.length ? L.map((p, i) => `<div class="row"><span class="sx-rank tnum">${i + 1}</span><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${D.wl[p.id].w} won · ${D.wl[p.id].l} lost</small></div></div>${i === 0 ? '<span class="pill p-ok plain">Top</span>' : ''}</div>`).join('') : `<div class="card-b">${empty('trophy', 'No players yet.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>Recent ladder matches</h3></div><div class="list sx-l">${log.length ? log.map((x, i) => `<div class="row"><div class="grow"><b>${esc((player(x.w) || {}).name || '')} beat ${esc((player(x.l) || {}).name || '')}</b><small>${T.short(x.date)}${x.score ? ' · ' + esc(x.score) : ''} · ${esc(x.by)}</small></div>${i === 0 ? `<button class="btn btn-quiet btn-sm" type="button" data-act="sxLadDel" data-id="${x.id}" title="Entered by mistake? Remove it and the ladder goes back">Remove</button>` : ''}</div>`).join('') : `<div class="card-b"><p class="faint">No ladder matches yet.</p></div>`}</div></div></div>`;
}
function sxTrials() {
  const D = SXD(), ts = D.trials;
  return `<div class="card"><div class="card-h"><div><h3>Selection trials and team picks</h3><div class="sub">Rate players out of 10, pick the team, and the picked players' parents are told.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxTrial">${ic('plus')}New trial</button></div>
  <div class="list sx-l">${ts.length ? ts.map(t => `<div class="row"><div class="grow"><b>${esc(t.title)}</b><small>${T.full(t.date)} · ${t.cands.length} trying out${t.spots ? ` · ${t.spots} places` : ''}${t.picked.length ? ` · ${t.picked.length} picked` : ''}</small></div><div class="hstack"><button class="btn btn-quiet btn-sm" type="button" data-act="sxTrial" data-t="${t.id}">Edit</button><button class="btn ${t.done ? 'btn-ghost' : 'btn-primary'} btn-sm" type="button" data-act="sxTrialScore" data-t="${t.id}">Rate and pick</button></div></div>`).join('') : `<div class="card-b">${empty('trophy', 'No trials yet. Use one for district team selection, a school team or the academy\'s A team.')}</div>`}</div></div>`;
}
/* ---------- parent: the child's sport record (inside Progress & health) ---------- */
function parentSport(p) {
  const D = SXD(), k = SPK(p.batch), X = SXC(k), pr = sxProf(p.id), best = D.best[p.id] || {}, st = D.stats[p.id], wl = D.wl[p.id] || { w: 0, l: 0 };
  const lad = D.ladders[p.batch] || [], wt = latestWt(p.id), grade = D.gradings.find(g => g.cands.includes(p.id) && !g.res[p.id] && g.date >= B.today);
  const sportEv = X.ev.concat(sxEvents(k).filter(e => e[0].startsWith('rt_'))).filter(e => best[e[0]]), fit = C.FITNESS.filter(e => best[e[0]]), trials = D.trials.filter(t => t.cands.includes(p.id));
  const facts = [['Age group', D.age[p.id]], [X.pos.length ? 'Position / event' : '', pr.pos]].concat(X.prof.map(([key, label, opts]) => [label, (pr.x || {})[opts === 'P' ? key + 'N' : key]])).concat([[X.reg, pr.reg]]).filter(x => x[0] && x[1]);
  const evRow = e => { const o = best[e[0]]; return `<div class="row"><div class="grow"><b>${esc(e[1])}</b><small>${o.dir === 'none' || o.dir === 'sum' ? bestWord(o) : `Best on ${T.short(o.bestDate)}${o.n > 1 ? ` · latest ${C.fmtVal(e[2], o.last)}` : ''}`}</small></div><b class="tnum">${fmtV(e[2], o.dir === 'none' ? o.last : o.best)}</b>${trend(o)}</div>`; };
  return `<div class="card glow sx-parent"><div class="card-h"><div><h3>${SPB(p.batch).em || ''} ${esc(C.spName(ACX(), k))} record</h3><div class="sub">${esc(batch(p.batch).name)}</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="sxCert" data-p="${p.id}">${ic('down')}Certificate</button></div>
  <div class="card-b" style="display:grid;gap:14px"><div class="sx-belt"><span class="label">${X.lw}</span><b class="disp">${esc(lvName(k, pr.lv))}</b><div class="sx-steps">${X.lv.map((l, i) => `<i class="${i <= (pr.lv || 0) ? 'on' : ''}" title="${esc(l)}"></i>`).join('')}</div>${pr.hist[0] ? `<small class="faint">Since ${T.full(pr.hist[0].date)} · ${esc(pr.hist[0].by)}</small>` : ''}</div>
  ${grade ? `<div class="note">${ic('calendar')}<span><b>${esc(grade.title)}</b> on ${T.full(grade.date)}. ${esc(first(p.name))} is taking part.</span></div>` : ''}
  ${X.ladder && lad.includes(p.id) ? `<div class="kpis sx-k"><div class="card kpi"><span class="label">Ladder rank</span><span class="v tnum">#${lad.indexOf(p.id) + 1}<small> of ${lad.length}</small></span></div><div class="card kpi"><span class="label">Won · lost</span><span class="v tnum">${wl.w} · ${wl.l}</span></div>${ratingOf(X, best) ? `<div class="card kpi"><span class="label">${esc(X.rl)}</span><span class="v tnum">${ratingOf(X, best)}</span></div>` : ''}</div>` : ratingOf(X, best) ? `<div class="kpis sx-k"><div class="card kpi"><span class="label">${esc(X.rl)}</span><span class="v tnum">${ratingOf(X, best)}</span></div></div>` : ''}
  ${sxHours(X, best)}${sxMine(p)}${X.scorecard ? sxLastRound(p.id) : ''}
  ${wt ? `<div class="row" style="padding:0"><div class="grow"><b>Weight ${esc(C.fmtVal('kg', wt))}</b><small style="display:block">${C.weightCat(k, wt) ? 'Category: ' + esc(C.weightCat(k, wt)) + ' · ' : ''}checked ${T.short(best.wt.lastDate)}</small></div></div>` : ''}
  ${facts.length ? `<div class="sx-facts">${facts.map(([l, v]) => `<div><span class="label">${esc(l)}</span><b>${esc(v)}</b></div>`).join('')}</div>` : ''}</div>
  ${sportEv.length ? `<div class="card-h sx-sub"><h3>Personal bests</h3></div><div class="list sx-l">${sportEv.map(evRow).join('')}</div>` : ''}
  ${fit.length ? `<div class="card-h sx-sub"><h3>Fitness tests</h3></div><div class="list sx-l">${fit.map(evRow).join('')}</div>` : ''}
  ${st && st.mp ? `<div class="card-h sx-sub"><h3>Match stats</h3></div><div class="card-b"><p style="font-size:14px">${esc(statLine(k, st))}</p></div>` : ''}
  ${trials.length ? `<div class="card-h sx-sub"><h3>Trials</h3></div><div class="list sx-l">${trials.map(t => `<div class="row"><div class="grow"><b>${esc(t.title)}</b><small>${T.full(t.date)}</small></div>${t.picked.includes(p.id) ? '<span class="pill p-ok">Selected</span>' : t.done ? '<span class="pill">Not this time</span>' : '<span class="pill p-brand plain">Trying out</span>'}</div>`).join('')}</div>` : ''}
  ${pr.vids.length ? `<div class="card-h sx-sub"><h3>Videos from the coach</h3></div><div class="list sx-l">${pr.vids.map(v => `<a class="row" href="${esc(v.url)}" target="_blank" rel="noopener"><div class="grow"><b>${esc(v.title)}</b><small>${T.short(v.date)} · ${esc(v.by)}</small></div>${ic('arrow')}</a>`).join('')}</div>` : ''}
  ${pr.hist.length > 1 ? `<div class="card-h sx-sub"><h3>${X.lw} history</h3></div><div class="list sx-l">${pr.hist.slice(0, 8).map(h => `<div class="row"><div class="grow"><b>${esc(lvName(h.sport || k, h.lv))}</b><small>${T.full(h.date)} · ${esc(h.by)}${h.note ? ' · ' + esc(h.note) : ''}</small></div></div>`).join('')}</div>` : ''}</div>`;
}
/* ---------- pop-ups ---------- */
function sxModal(m) {
  const D = SXD(), role = B.me.role;
  if (m.t === 'sxP') { const p = player(m.p), k = SPK(p.batch), X = SXC(k), pr = sxProf(p.id), best = D.best[p.id] || {}, st = D.stats[p.id], wl = D.wl[p.id];
    const evs = sxEvents(k).filter(e => best[e[0]]);
    const h = `<div class="who">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)} · ${esc(D.age[p.id] || 'add date of birth for age group')}</small></div></div>
    <div class="sx-belt"><span class="label">${X.lw}</span><b class="disp">${esc(lvName(k, pr.lv))}</b><div class="sx-steps">${X.lv.map((l, i) => `<i class="${i <= (pr.lv || 0) ? 'on' : ''}"></i>`).join('')}</div></div>
    <div class="grid g2">${SEL('sx-lv', 'Change ' + X.lw.toLowerCase(), X.lv.map((l, i) => [i, l]), pr.lv || 0)}${F('sx-lvd', 'From date', B.today, { type: 'date' })}</div><button class="btn btn-ghost btn-sm" type="button" data-act="sxLvSave" style="justify-self:start">${ic('ok')}Save ${X.lw.toLowerCase()}</button>
    <div class="divider"></div><span class="label">Profile</span>
    <div class="grid g2">${X.pos.length ? SEL('sx-pos', 'Position / event', [['', 'Not set']].concat(X.pos.map(x => [x, x])), pr.pos) : ''}${X.prof.map(([key, label, opts]) => opts === 'P' ? SEL('sx-x-' + key, label, [['', 'Not set']].concat(B.players.filter(q => q.batch === p.batch && q.id !== p.id).map(q => [q.id, q.name])), (pr.x || {})[key] || '') : opts ? SEL('sx-x-' + key, label, [['', 'Not set']].concat(opts.map(x => [x, x])), (pr.x || {})[key] || '') : F('sx-x-' + key, label, (pr.x || {})[key] || '')).join('')}${F('sx-reg', X.reg, pr.reg, { ph: 'Registration number' })}</div>
    <button class="btn btn-ghost btn-sm" type="button" data-act="sxProfSave" style="justify-self:start">${ic('ok')}Save profile</button>
    <div class="divider"></div><div class="between"><span class="label">Records and personal bests</span><button class="btn btn-quiet btn-sm" type="button" data-act="sxRec" data-p="${p.id}">${ic('plus')}Add</button></div>
    ${evs.length ? `<div class="list sx-l sx-mini">${evs.map(e => { const o = best[e[0]]; return `<div class="row"><div class="grow"><b>${esc(e[1])}</b><small>${o.dir === 'sum' ? bestWord(o) : `${o.n} result${o.n > 1 ? 's' : ''} · latest ${C.fmtVal(e[2], o.last)}`}</small></div><b class="tnum">${fmtV(e[2], o.dir === 'none' ? o.last : o.best)}</b>${trend(o)}</div>`; }).join('')}</div>` : '<p class="faint">No results yet.</p>'}
    ${sxHours(X, best)}${X.scorecard ? `<div class="between"><span class="label">Golf rounds</span><button class="btn btn-quiet btn-sm" type="button" data-act="sxCard" data-p="${p.id}">${ic('plus')}Scorecard</button></div>${sxLastRound(p.id)}` : ''}${sxMine(p, true)}
    ${latestWt(p.id) && C.weightCat(k, latestWt(p.id)) ? `<p class="faint" style="font-size:13px">Weight category: ${esc(C.weightCat(k, latestWt(p.id)))}</p>` : ''}
    ${st && st.mp ? `<div class="divider"></div><span class="label">Match stats</span><p style="font-size:14px">${esc(statLine(k, st))}</p>` : ''}${X.ladder ? `<p class="faint" style="font-size:13px">Ladder and match record: ${wl.w} won, ${wl.l} lost</p>` : ''}
    <div class="divider"></div><span class="label">Video links for the parent</span>
    ${pr.vids.length ? `<div class="list sx-l sx-mini">${pr.vids.map(v => `<div class="row"><a class="grow" href="${esc(v.url)}" target="_blank" rel="noopener"><b>${esc(v.title)}</b><small>${T.short(v.date)} · ${esc(v.by)}</small></a><button class="btn btn-quiet btn-sm" type="button" data-act="sxVidDel" data-id="${v.id}" aria-label="Remove">${ic('x')}</button></div>`).join('')}</div>` : ''}
    <div class="grid g2">${F('sx-vu', 'Link (YouTube, Google Drive)', '', { ph: 'https://' })}${F('sx-vt', 'Title', '', { ph: 'e.g. Cover drive in the nets' })}</div><button class="btn btn-ghost btn-sm" type="button" data-act="sxVidAdd" style="justify-self:start">${ic('plus')}Share video link</button>
    <p class="faint" style="font-size:12.5px">Videos stay on YouTube or Drive. Only the link is saved here.</p>`;
    return { title: 'Sport record', h, foot: `<button class="btn btn-ghost" type="button" data-act="sxCert" data-p="${p.id}">${ic('down')}Certificate</button><button class="btn btn-primary" type="button" data-act="close">Done</button>`, wide: true }; }
  if (m.t === 'sxRec') { const pool = m.p ? [player(m.p)] : B.players.filter(p => p.batch === U.sxB); const k = SPK((pool[0] || {}).batch || U.sxB), evs = sxEvents(k), ev = m.ev || U.sxEv || evs[0][0], e = evs.find(x => x[0] === ev) || evs[0];
    const h = `${SEL('sxr-p', 'Player', pool.map(p => [p.id, p.name]), m.p || '')}<label class="field" for="sxr-e"><span>Event or test</span><select class="select" id="sxr-e">${sxEvGroups(k, evs).map(([gl, list]) => `<optgroup label="${gl}">${list.map(x => `<option value="${x[0]}" ${x[0] === e[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="grid g2">${F('sxr-v', 'Result', '', { im: 'decimal', ph: e[2] === 'time' ? 'e.g. 32.45 or 1:05.20' : UNIT_PH[e[2]] || '', im: C.GRADES[e[2]] ? 'text' : 'decimal' })}${F('sxr-d', 'Date', B.today, { type: 'date' })}</div>${F('sxr-n', e[0] === 'wt' ? 'Diet or note (optional)' : 'Note (optional)', '', { ph: e[0] === 'wt' ? 'e.g. cutting for 44 kg, less rice at night' : e[3] === 'sum' ? 'e.g. morning session, route or asanas covered' : C.GRADES[e[2]] ? 'e.g. route name, wall 2' : 'e.g. district meet, heat 2' })}`;
    return { title: 'Add a result', h, foot: btns('Cancel', 'Save result', 'sxRecSave', 'ok') }; }
  if (m.t === 'sxGrade') { const g = m.g ? D.gradings.find(x => x.id === m.g) : null, b = batch(g ? g.bid : U.sxB), k = SPK(b.id), X = SXC(k), ps = B.players.filter(p => p.batch === b.id);
    const sel = g ? g.cands : m.ready ? D.ready.filter(r => ps.some(p => p.id === r.pid)).map(r => r.pid) : [];
    const h = `<div class="grid g2">${F('sxg-t', 'Name', g ? g.title : `${X.lw} test`, { ph: 'e.g. Yellow belt grading' })}${F('sxg-d', 'Date', g ? g.date : T.add(B.today, 14), { type: 'date' })}</div><span class="label">Who is taking it (${esc(b.name)})</span>
    <div class="sx-checks">${ps.map(p => `<label class="check"><input type="checkbox" data-sxc="${p.id}" ${sel.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)} <small class="faint">${esc(lvName(k, sxProf(p.id).lv))}</small></span></label>`).join('')}</div><div class="note">${ic('bell')}<span>Their parents get the date in the app.</span></div>`;
    return { title: g ? 'Edit grading' : 'Plan a grading', h, foot: `${g && role !== 'coach' ? `<button class="btn btn-quiet" type="button" data-act="sxGradeDel" style="margin-right:auto">Delete</button>` : ''}${btns('Cancel', 'Save', 'sxGradeSave', 'ok')}` }; }
  if (m.t === 'sxGradeRes') { const g = D.gradings.find(x => x.id === m.g), k = g.sport, X = SXC(k);
    const h = `<p class="muted">${esc(g.title)} · ${T.full(g.date)}</p><div class="list sx-l sx-mini">${g.cands.map(pid => { const p = player(pid); if (!p) return ''; const v = g.res[pid] || ''; return `<div class="row"><div class="grow"><b>${esc(p.name)}</b><small>${esc(lvName(k, sxProf(pid).lv))}${v === 'pass' ? '' : ' → ' + esc(lvName(k, (sxProf(pid).lv || 0) + 1))}</small></div><select class="select sx-res" data-sxr="${pid}" aria-label="Result for ${esc(p.name)}">${[['', 'Not marked'], ['pass', 'Passed'], ['fail', 'Not yet']].map(([a, l]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`; }).join('')}</div><div class="note">${ic('star')}<span>Passed players move up one ${X.lw.toLowerCase()} and get a certificate in their parent's app. Marked Passed by mistake? Change it back and their ${X.lw.toLowerCase()} goes back too.</span></div>`;
    return { title: 'Grading results', h, foot: btns('Cancel', 'Save results', 'sxGradeResSave', 'ok') }; }
  if (m.t === 'sxLad') { const L = (D.ladders[U.sxB] || []).map(player).filter(Boolean), o = L.map(p => [p.id, p.name]);
    const h = `<div class="grid g2">${SEL('sxl-w', 'Winner', o, (L[1] || {}).id)}${SEL('sxl-l', 'Lost to the winner', o, (L[0] || {}).id)}</div><div class="grid g2">${F('sxl-s', 'Score', '', { ph: 'e.g. 21-17, 19-21, 21-15' })}${F('sxl-d', 'Date', B.today, { type: 'date' })}</div>`;
    return { title: 'Ladder match', h, foot: btns('Cancel', 'Save', 'sxLadSave', 'ok') }; }
  if (m.t === 'sxTrial') { const t = m.t2 ? D.trials.find(x => x.id === m.t2) : null, pool = sxPool(), sel = t ? t.cands : [];
    const groups = sxBatches().map(b => [b, pool.filter(p => p.batch === b.id)]).filter(x => x[1].length);
    const h = `${F('sxt-t', 'Name', t ? t.title : '', { ph: 'e.g. District U-14 team selection' })}<div class="grid g2">${F('sxt-d', 'Date', t ? t.date : T.add(B.today, 7), { type: 'date' })}${F('sxt-s', 'Places in the team (optional)', t && t.spots ? t.spots : '', { im: 'numeric', ph: 'e.g. 11' })}</div>${F('sxt-n', 'Note (optional)', t ? t.note : '', { ph: 'What the selectors look for' })}
    <span class="label">Who is trying out</span>${groups.map(([b, ps]) => `<details class="sx-grp" ${ps.some(p => sel.includes(p.id)) || groups.length === 1 ? 'open' : ''}><summary>${esc(b.name)} <small class="faint">${esc(C.spName(ACX(), SPK(b.id)))}</small></summary><div class="sx-checks">${ps.map(p => `<label class="check"><input type="checkbox" data-sxc="${p.id}" ${sel.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</div></details>`).join('')}`;
    return { title: t ? 'Edit trial' : 'New selection trial', h, foot: `${t && role !== 'coach' ? `<button class="btn btn-quiet" type="button" data-act="sxTrialDel" style="margin-right:auto">Delete</button>` : ''}${btns('Cancel', 'Save', 'sxTrialSave', 'ok')}` }; }
  if (m.t === 'sxTrialScore') { const t = D.trials.find(x => x.id === m.t2);
    const h = `<p class="muted">${esc(t.title)} · ${T.full(t.date)}${t.spots ? ` · ${t.spots} places` : ''}</p><div class="list sx-l sx-mini">${t.cands.map(pid => { const p = player(pid); if (!p) return ''; return `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)}</small></div></div><input class="input tnum sx-rate" data-sxrate="${pid}" inputmode="numeric" value="${t.rate[pid] != null ? t.rate[pid] : ''}" placeholder="/10" aria-label="Rating out of 10 for ${esc(p.name)}"><label class="check"><input type="checkbox" data-sxpick="${pid}" ${t.picked.includes(pid) ? 'checked' : ''}><span>Pick</span></label></div>`; }).join('')}</div>
    <label class="check"><input type="checkbox" id="sxt-done" ${t.done ? 'checked' : ''}><span>Selection is final (parents of players not picked see "Not this time")</span></label>`;
    return { title: 'Rate and pick', h, foot: btns('Cancel', 'Save and tell parents', 'sxTrialScoreSave', 'ok'), wide: true }; }
  if (m.t === 'sxStats') { let t, mt; B.tournaments.forEach(x => x.matches.forEach(y => { if (y.id === m.m) { t = x; mt = y; } })); const k = C.tournSport(ACX(), t), X = SXC(k), cur = mt.stats || {};
    const h = `<p class="muted">${esc(t.name)} · vs ${esc(mt.vs)} · ${T.full(mt.date)}</p>${t.squad.map(pid => { const p = player(pid); if (!p) return ''; const s = cur[pid] || {}; return `<details class="sx-grp" ${Object.keys(s).length ? 'open' : ''}><summary>${esc(p.name)}${Object.keys(s).length ? ' <small class="faint">' + esc(statLine(k, Object.assign({ mp: 1 }, s)).replace(/^1 match · ?/, '')) + '</small>' : ''}</summary><div class="sx-stats">${X.st.map(([key, label]) => `<label class="field"><span>${esc(label)}</span><input class="input tnum" data-sxst="${pid}" data-k="${key}" inputmode="decimal" value="${s[key] != null ? s[key] : ''}"></label>`).join('')}</div></details>`; }).join('')}`;
    return { title: 'Player stats', h, foot: btns('Cancel', 'Save stats', 'sxStatsSave', 'ok'), wide: true }; }
  if (m.t === 'sxCert') { const p = player(m.p), k = SPK(p.batch), X = SXC(k), pr = sxProf(p.id), h0 = pr.hist[0];
    const h = `<div class="cert printable"><div class="hstack" style="justify-content:center">${brandMark()}<b class="mono" style="font-size:11px;letter-spacing:.14em">${esc(B.academy.name.toUpperCase())}</b></div><span class="label">${esc(C.spName(ACX(), k))} · ${X.lw} certificate</span><h2 class="disp" style="font-size:38px">${esc(p.name)}</h2><p class="muted">has reached</p><div class="cert-score">${esc(lvName(k, pr.lv))}</div><p class="muted">${h0 ? T.full(h0.date) : T.full(B.today)} · ${esc(batch(p.batch).name)}</p><div class="cert-sign"><span>${esc(coachName(batch(p.batch)))}<small>Coach</small></span><span>${esc(B.academy.name)}<small>Academy</small></span></div></div>`;
    return { title: 'Certificate', h, foot: `<button class="btn btn-ghost" type="button" data-act="close">Close</button><button class="btn btn-primary" type="button" data-act="print">${ic('down')}Print or save PDF</button>`, wide: true }; }
  return sxModal2(m);
}
/* ---------- 1.14.0: hours goals, golf scorecards, cycling routes, horses / bikes / safety gear ---------- */
const sxHours = (X, best) => { const H = X.hours; if (!H) return ''; const o = best[H.ev], t = o ? o.best : 0, pct = Math.min(100, Math.round(t / H.goal * 100));
  return `<div class="sx-hours"><div class="between"><span class="label">${esc(H.label)}</span><b class="tnum">${t} of ${H.goal} h</b></div><div class="sx-meter"><i style="--w:${pct}%"></i></div><small class="faint">${t >= H.goal ? 'Goal reached' : `${Math.round((H.goal - t) * 10) / 10} h to go`}${o ? ` · last logged ${T.short(o.lastDate)}` : ''}</small></div>`; };
const assetDue = a => { const seen = {}, out = []; (a.logs || []).forEach(l => { if (seen[l.type] || l.type === 'Injury or rest') return; seen[l.type] = 1; if (l.next) out.push([l.next, l.type]); }); return out.sort((x, y) => x[0] < y[0] ? -1 : 1)[0] || null; };
const assetPill = a => { if (a.off) return '<span class="pill">Retired</span>'; if (a.rest && a.rest >= B.today) return `<span class="pill p-warn">Resting till ${T.short(a.rest)}</span>`; const d = assetDue(a); return d ? (d[0] < B.today ? `<span class="pill p-bad">${esc(d[1])} overdue</span>` : d[0] <= T.add(B.today, 7) ? `<span class="pill p-warn">${esc(d[1])} ${T.short(d[0])}</span>` : `<span class="pill p-ok plain">OK till ${T.short(d[0])}</span>`) : '<span class="pill p-brand plain">No log yet</span>'; };
// the horse / bike / gear a player uses (parent view and player pop-up)
function sxMine(p, staff) {
  const mine = (SXD().assets || []).filter(a => a.pid === p.id && !a.off); if (!mine.length) return '';
  return mine.map(a => { const A = C.ASSETS[a.sport] || {}, info = (A.info || []).map(([key, l]) => (a.info || {})[key] ? `${l.replace(/ \(.*\)$/, '').replace(/,.*$/, '')}: ${a.info[key]}` : '').filter(Boolean), last = (a.logs || [])[0], d = assetDue(a);
    return `<div class="sx-asset"><div class="between"><div><span class="label">${esc(A.one || '')}</span><b class="disp" style="font-size:20px;display:block">${esc(a.name)}</b></div>${assetPill(a)}</div>${info.length ? `<small class="faint">${esc(info.join(' · '))}</small>` : ''}
    ${last ? `<small style="display:block">Last: ${esc(last.type)} on ${T.short(last.date)}${d ? ` · next ${esc(d[1].toLowerCase())} ${T.short(d[0])}` : ''}</small>` : ''}${staff ? `<button class="btn btn-quiet btn-sm" type="button" data-act="sxAsset" data-id="${a.id}" style="justify-self:start">Open ${esc((A.one || '').toLowerCase())} log</button>` : ''}</div>`; }).join('');
}
const cardHtml = c => { const n = c.s.length, tp = c.par.reduce((t, x) => t + x, 0), ts = c.s.reduce((t, x) => t + x, 0), cls = (s, par) => s <= par - 2 ? 'eg' : s === par - 1 ? 'bi' : s === par ? '' : s === par + 1 ? 'bo' : 'db';
  return `<div class="sx-card-wrap"><table class="sx-card tnum"><tr><th>Hole</th>${c.s.map((_, i) => `<th>${i + 1}</th>`).join('')}<th>Total</th></tr><tr><td>Par</td>${c.par.map(x => `<td>${x}</td>`).join('')}<td>${tp}</td></tr><tr><td>Score</td>${c.s.map((x, i) => `<td><span class="${cls(x, c.par[i])}">${x}</span></td>`).join('')}<td><b>${ts}</b></td></tr></table></div><small class="faint">${esc(c.course)} · ${n} holes · ${ts - tp >= 0 ? '+' : ''}${ts - tp} to par</small>`; };
function sxLastRound(pid) { const r = SXD().recs.filter(x => x.pid === pid && x.card).sort((a, b) => a.date < b.date ? 1 : -1)[0]; return r ? `<div class="sx-last"><span class="label">Last round · ${T.full(r.date)}</span>${cardHtml(r.card)}</div>` : ''; }
function sxRounds(b, k, S, X, ps) {
  const D = SXD(), rounds = D.recs.filter(r => r.card && ps.some(p => p.id === r.pid)).sort((a, c) => a.date < c.date ? 1 : -1).slice(0, 8);
  const rows = ps.map(p => ({ p, b: D.best[p.id] || {} })).sort((a, c) => ((a.b.hcp || {}).last ?? 99) - ((c.b.hcp || {}).last ?? 99));
  return `<div class="grid g2 sx-g"><div class="card"><div class="card-h"><div><h3>Handicaps</h3><div class="sub">Worked out from each player's last 20 scorecards (best 40%, World Handicap style). 3 rounds needed.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxCard">${ic('plus')}New scorecard</button></div>
  <div class="list sx-l">${rows.map(({ p, b: o }) => `<button type="button" class="row sx-row" data-act="sxP" data-p="${p.id}"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${o.g18 ? `Best 18: ${o.g18.best}` : ''}${o.g18 && o.g9 ? ' · ' : ''}${o.g9 ? `Best 9: ${o.g9.best}` : ''}${!o.g18 && !o.g9 ? 'No rounds yet' : ''}</small></div></div><span class="pill ${o.hcp ? 'p-brand' : ''} plain tnum">${o.hcp ? 'HCP ' + o.hcp.last : 'No handicap'}</span></button>`).join('')}</div></div>
  <div class="card"><div class="card-h"><h3>Recent rounds</h3></div><div class="list sx-l">${rounds.length ? rounds.map(r => { const p = player(r.pid), tp = r.card.par.reduce((t, x) => t + x, 0); return `<button type="button" class="row sx-row" data-act="sxCardView" data-id="${r.id}"><div class="grow"><b>${esc(p ? p.name : '')} · ${r.val}</b><small>${esc(r.card.course)} · ${r.card.s.length} holes · ${T.short(r.date)}</small></div><span class="pill plain tnum ${r.val - tp <= 0 ? 'p-ok' : ''}">${r.val - tp >= 0 ? '+' : ''}${r.val - tp}</span></button>`; }).join('') : `<div class="card-b">${empty('trophy', 'No scorecards yet. Fill one hole by hole after a round.')}</div>`}</div></div></div>`;
}
function sxRoutes(b, k, S, X, ps) {
  const D = SXD(), rts = (D.routes || []).filter(r => r.sport === k);
  return `<div class="card"><div class="card-h"><div><h3>Routes and route records</h3><div class="sub">Add the routes your riders train on. Each route keeps its own fastest times.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxRoute">${ic('plus')}Add route</button></div>
  <div class="list sx-l">${rts.length ? rts.map(r => { const ev = 'rt_' + r.id, top = ps.map(p => ({ p, o: (D.best[p.id] || {})[ev] })).filter(x => x.o).sort((a, c) => a.o.best - c.o.best).slice(0, 3);
    return `<div class="row"><div class="grow"><b>${esc(r.name)} · ${r.km} km</b><small>${top.length ? top.map((x, i) => `${i + 1}. ${esc(x.p.name)} ${esc(C.fmtVal('time', x.o.best))}`).join(' · ') : 'No times yet'}${r.note ? ' · ' + esc(r.note) : ''}</small></div><div class="hstack"><button class="btn btn-ghost btn-sm" type="button" data-act="sxRec" data-ev="${ev}">${ic('plus')}Time</button>${B.me.role !== 'coach' ? `<button class="btn btn-quiet btn-sm" type="button" data-act="sxRouteDel" data-id="${r.id}" aria-label="Remove route">${ic('x')}</button>` : ''}</div></div>`; }).join('') : `<div class="card-b">${empty('pin', 'No routes yet. Add a loop you ride often, for example Palm Beach Road, 18 km.')}</div>`}</div></div>`;
}
function sxGear(b, k) {
  const A = C.ASSETS[k], list = (SXD().assets || []).filter(a => a.sport === k).sort((a, c) => (a.off - c.off) || a.name.localeCompare(c.name));
  const due = list.filter(a => !a.off && assetDue(a) && assetDue(a)[0] <= T.add(B.today, 7));
  return `${due.length ? `<div class="note">${ic('bell')}<span><b>${due.length} due this week:</b> ${due.map(a => { const d = assetDue(a); return `${esc(a.name)} (${esc(d[1].replace(/ \(.*\)$/, '').toLowerCase())}${d[0] < B.today ? ' overdue' : ' ' + T.short(d[0])})`; }).join(', ')}</span></div>` : ''}
  <div class="card"><div class="card-h"><div><h3>${esc(A.many)}</h3><div class="sub">${A.one === 'Horse' ? 'Every horse, its usual rider, and its vet, farrier and feed log. Resting horses are marked so nobody books them.' : A.one === 'Bike' ? 'Academy and rider bikes with bike fit numbers and a service log.' : 'Ropes, harnesses, helmets and belay devices with an inspection log. Retire anything that held a big fall.'}</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxAsset" data-sport="${k}">${ic('plus')}Add ${esc(A.one.toLowerCase())}</button></div>
  <div class="list sx-l">${list.length ? list.map(a => { const r = a.pid ? player(a.pid) : null, last = (a.logs || [])[0];
    return `<button type="button" class="row sx-row" data-act="sxAsset" data-id="${a.id}"><div class="grow"><b>${esc(a.name)}</b><small>${r ? esc(A.rider) + ': ' + esc(r.name) : A.rider === 'Given to' ? 'In the gear room' : 'No rider yet'}${last ? ` · last ${esc(last.type.toLowerCase())} ${T.short(last.date)}` : ''}</small></div>${assetPill(a)}</button>`; }).join('') : `<div class="card-b">${empty('star', `No ${A.many.toLowerCase()} added yet.`)}</div>`}</div></div>`;
}
function sxModal2(m) {
  const D = SXD(), role = B.me.role;
  if (m.t === 'sxAsset') { const a = m.id ? (D.assets || []).find(x => x.id === m.id) : null, k = a ? a.sport : m.sport, A = C.ASSETS[k];
    const riders = B.players.filter(p => SPK(p.batch) === k), info = (a && a.info) || {};
    const h = `${F('as-n', 'Name', a ? a.name : '', { ph: A.one === 'Horse' ? 'e.g. Sultan' : A.one === 'Bike' ? 'e.g. Academy bike 3 or rider name' : 'e.g. Rope 4 (60 m)' })}<div class="grid g2">${A.info.map(([key, l]) => F('as-' + key, l, info[key] || '')).join('')}</div>
    ${SEL('as-r', A.rider, [['', A.rider === 'Given to' ? 'Gear room' : 'Nobody yet']].concat(riders.map(p => [p.id, `${p.name} · ${batch(p.batch).name}`])), a ? a.pid : '')}
    ${a ? `<label class="check"><input type="checkbox" id="as-off" ${a.off ? 'checked' : ''}><span>Retired (kept in the list, not given out)</span></label>
    <div class="divider"></div><div class="between"><span class="label">Log</span><button class="btn btn-ghost btn-sm" type="button" data-act="sxALog">${ic('plus')}Add to log</button></div>
    ${a.rest && a.rest >= B.today ? `<div class="note">${ic('bell')}<span>Resting till ${T.full(a.rest)}.</span></div>` : ''}
    <div class="list sx-l sx-mini">${(a.logs || []).length ? a.logs.slice(0, 20).map(l => `<div class="row"><div class="grow"><b>${esc(l.type)}</b><small>${T.short(l.date)} · ${esc(l.by)}${l.next ? ' · next ' + T.short(l.next) : ''}${l.note ? ' · ' + esc(l.note) : ''}</small></div><button class="btn btn-quiet btn-sm" type="button" data-act="sxALogDel" data-id="${l.id}" aria-label="Remove">${ic('x')}</button></div>`).join('') : '<p class="faint">Nothing logged yet.</p>'}</div>` : ''}`;
    return { title: a ? a.name : 'Add ' + A.one.toLowerCase(), h, foot: `${a && role !== 'coach' ? `<button class="btn btn-quiet" type="button" data-act="sxAssetDel" style="margin-right:auto">Delete</button>` : ''}${btns('Cancel', 'Save', 'sxAssetSave', 'ok')}`, wide: !!a }; }
  if (m.t === 'sxALog') { const a = (D.assets || []).find(x => x.id === m.id), A = C.ASSETS[a.sport];
    const h = `<p class="muted">${esc(A.one)}: ${esc(a.name)}</p>${SEL('al-t', 'What was done', A.logs.map(x => [x, x]), m.type || A.logs[0])}<div class="grid g2">${F('al-d', 'Date', B.today, { type: 'date' })}${F('al-x', 'Next due (optional)', '', { type: 'date' })}</div>${F('al-n', 'Note (optional)', '', { ph: A.one === 'Horse' ? 'e.g. Dr Kulkarni, fit to ride, tetanus done' : A.one === 'Bike' ? 'e.g. saddle 71 cm, new chain' : 'e.g. no core shots, sheath fine' })}`;
    return { title: 'Add to log', h, foot: btns('Cancel', 'Save', 'sxALogSave', 'ok') }; }
  if (m.t === 'sxRoute') { const h = `${F('rt-n', 'Route name', '', { ph: 'e.g. Palm Beach Road loop' })}<div class="grid g2">${F('rt-k', 'Distance (km)', '', { im: 'decimal', ph: 'e.g. 18' })}${F('rt-x', 'Note (optional)', '', { ph: 'e.g. flat, start at Vashi bridge' })}</div>`;
    return { title: 'Add a route', h, foot: btns('Cancel', 'Save route', 'sxRouteSave', 'ok') }; }
  if (m.t === 'sxCard') { const pool = m.p ? [player(m.p)] : B.players.filter(p => p.batch === U.sxB), n = m.n || 18, par = m.par || [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 5, 4], sc = m.s || [];
    const h = `<div class="grid g2">${SEL('gc-p', 'Player', pool.map(p => [p.id, p.name]), m.pid || m.p || '')}${F('gc-d', 'Date', m.d || B.today, { type: 'date' })}</div>${F('gc-c', 'Course', m.c || '', { ph: 'e.g. Kharghar Valley Golf Course' })}
    <div class="seg" role="group" aria-label="Holes"><button type="button" data-act="sxCardN" data-v="9" aria-pressed="${n === 9}">9 holes</button><button type="button" data-act="sxCardN" data-v="18" aria-pressed="${n === 18}">18 holes</button></div>
    <div class="sx-holes">${Array.from({ length: n }, (_, i) => `<div class="sx-hole"><span class="label">Hole ${i + 1}</span><label><small>Par</small><input class="input tnum" data-gpar="${i}" inputmode="numeric" value="${par[i] || 4}" aria-label="Par hole ${i + 1}"></label><label><small>Strokes</small><input class="input tnum" data-gs="${i}" inputmode="numeric" value="${sc[i] || ''}" aria-label="Strokes hole ${i + 1}"></label></div>`).join('')}</div>
    <p class="faint" style="font-size:13px">The handicap index updates after 3 or more rounds.</p>`;
    return { title: 'Scorecard', h, foot: btns('Cancel', 'Save round', 'sxCardSave', 'ok'), wide: true }; }
  if (m.t === 'sxCardView') { const r = D.recs.find(x => x.id === m.id), p = player(r.pid);
    return { title: `${p ? p.name : ''} · ${r.val}`, h: `<p class="muted">${T.full(r.date)} · by ${esc(r.by)}</p>${cardHtml(r.card)}`, foot: `<button class="btn btn-primary" type="button" data-act="close">Done</button>`, wide: true }; }
  return promoModal(m);
}

/* ---------- brand ads + tournaments near you (owners and managers only; parents and coaches never get B.promo) ---------- */
const PR = () => (B && B.promo) || null;
const PR_KM = [['', 'Any distance'], ['25', 'Within 25 km'], ['50', 'Within 50 km'], ['100', 'Within 100 km'], ['300', 'Within 300 km']];
function promoAd(a) {
  return `<div class="card pr-ad"><div class="card-b"><div class="between"><span class="pr-tag">Sponsored · ${esc(a.brand)}${a.verified ? ' <span class="vf-badge">✓ Verified</span>' : ''}</span><a class="faint pr-why" href="#${B.me.role}-tournaments" title="Owners and managers see these. Parents and coaches never do.">Why this?</a></div>
    <div class="pr-body">${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div><b class="pr-t">${esc(a.title)}</b>${a.text ? `<p>${esc(a.text)}</p>` : ''}<a class="btn btn-ghost btn-sm" href="${esc(a.url)}" target="_blank" rel="noopener sponsored">${esc(a.cta || 'Open')}${ic('arrow')}</a></div></div></div></div>`;
}
const prDate = t => t.start === t.end ? T.full(t.start) : T.short(t.start) + ' to ' + T.full(t.end);
function promoTourn(t, small) {
  const sent = t.sent, closed = t.lastReg < B.today;
  return `<div class="card pr-tn ${t.featured ? 'pr-feat' : ''}"><div class="card-b"><div class="between"><span class="label">${C.SPORTS[t.sport] ? (C.SPORTS[t.sport].em || '') + ' ' + esc(C.spName(ACX(), t.sport)) : ''}${t.featured ? ' · <span class="pr-f">Featured</span>' : ''}</span>${t.km != null ? `<span class="pill p-mute plain">${t.km < 3 ? "Your city" : t.km + " km"}</span>` : ''}</div>
    <b class="pr-t">${esc(t.name)}</b><small class="faint">${prDate(t)} · ${esc(t.venue ? t.venue + ', ' : '')}${esc(t.city)}<br>By ${esc(t.org)}${t.verified ? ' <span class="vf-badge">✓ Verified</span>' : ''} · ${esc(t.ages.join(', '))} · entry ${t.fee ? '₹' + t.fee.toLocaleString('en-IN') : 'free'}</small>
    ${!small && t.desc ? `<p class="pr-d">${esc(t.desc)}</p>` : ''}
    <div class="hstack pr-btns">${sent ? `<span class="pill p-ok">${ic('ok')}Sent · ${sent.players} player${sent.players > 1 ? 's' : ''}</span>` : closed ? '<span class="pill p-mute plain">Registration closed</span>' : `<button class="btn btn-primary btn-sm" type="button" data-act="prInt" data-id="${t.id}">I'm interested</button>`}
    ${!small && t.map ? `<a class="btn btn-quiet btn-sm" href="${esc(t.map)}" target="_blank" rel="noopener">${ic('pin')}Map</a>` : ''}${!small && t.link ? `<a class="btn btn-quiet btn-sm" href="${esc(t.link)}" target="_blank" rel="noopener">Website</a>` : ''}
    ${!closed ? `<small class="faint">Register by ${T.short(t.lastReg)}</small>` : ''}</div></div></div>`;
}
function promoHome() {
  const P = PR(); if (!P) return '';
  const ts = P.tourns.filter(t => t.lastReg >= B.today && !t.sent).slice(0, 3);
  return (P.ads.length ? `<div class="pr-ads">${P.ads.slice(0, 1).map(promoAd).join('')}</div>` : '')
    + (ts.length ? `<div class="card"><div class="card-h"><div><h3>Tournaments near you</h3><div class="sub">${P.place ? 'Nearest to ' + esc(P.place) : 'For the sports your batches play'}</div></div><a class="btn btn-ghost btn-sm" href="#${B.me.role}-tournaments" data-act="prSeeAll">See all ${P.tourns.length}</a></div><div class="card-b grid g3 pr-grid">${ts.map(t => promoTourn(t, true)).join('')}</div></div>` : '');
}
function promoNear() {
  const P = PR(); if (!P) return '';
  const f = U.prF = U.prF || { sp: '', km: '', st: '', q: '' };
  const sports = [...new Set(P.tourns.map(t => t.sport))], states = [...new Set(P.tourns.map(t => t.state).filter(Boolean))].sort();
  const q = f.q.trim().toLowerCase();
  const list = P.tourns.filter(t => (!f.sp || t.sport === f.sp) && (!f.km || (t.km != null && t.km <= +f.km)) && (!f.st || t.state === f.st) && (!q || (t.city + ' ' + t.name + ' ' + t.org + ' ' + (t.venue || '')).toLowerCase().includes(q)));
  return `<div class="card pr-filter"><div class="card-b"><div class="grid pr-fgrid">
    ${sports.length > 1 ? SEL('prf-sp', 'Sport', [['', 'All my sports']].concat(sports.map(k => [k, C.spName(ACX(), k)])), f.sp) : ''}
    ${SEL('prf-km', 'Distance', PR_KM, f.km)}${SEL('prf-st', 'State', [['', 'All states']].concat(states.map(x => [x, x])), f.st)}
    <label class="field" for="prf-q"><span>City or name</span><input class="input" id="prf-q" value="${esc(f.q)}" placeholder="e.g. Pune" autocomplete="off"></label></div>
    <p class="faint" style="font-size:13px;margin:10px 0 0">${P.place ? `Distances from ${esc(P.place)}. ` : 'Add your city in Settings to see distances. '}Only tournaments for the sports your batches play. Your request goes by email to the organiser, with your name and email.</p></div></div>
    ${list.length ? `<div class="grid g3 pr-grid">${list.map(t => promoTourn(t)).join('')}</div>` : `<div class="card"><div class="card-b">${empty('trophy', P.tourns.length ? 'Nothing matches these filters.' : 'No tournaments listed near you yet. New ones show here as soon as organisers list them.')}</div></div>`}
    ${P.ads.length > 1 ? promoAd(P.ads[1]) : ''}
    <div class="card"><div class="card-b"><label class="rule" for="pr-push"><div class="grow"><b>Tournament and offer notifications</b><small>At most one a week on your phone. Parents and coaches never get these.</small></div><span class="switch"><input type="checkbox" id="pr-push" ${P.pushOff ? '' : 'checked'}><i></i></span></label>
    <p class="faint" style="font-size:13px;margin:8px 0 0">Running a tournament? <a href="/tournaments/list" target="_blank" rel="noopener">List it free</a> · Selling kit or a service? <a href="/advertise" target="_blank" rel="noopener">Advertise</a></p></div></div>`;
}
function promoModal(m) {
  if (m.t !== 'prInt') return null;
  const P = PR(), t = P && P.tourns.find(x => x.id === m.id); if (!t) return null;
  const n = B.players.filter(p => SPK(p.batch) === t.sport).length;
  return { title: 'Interested · ' + t.name, h: `<p class="muted" style="margin:0">${prDate(t)} · ${esc(t.city)} · by ${esc(t.org)}. We email your request to the organiser. They reply to ${esc(B.me.email)}.</p>
    ${F('pi-n', 'How many players want to play?', '', { type: 'number', im: 'numeric', ph: n ? `You have ${n} ${C.spName(ACX(), t.sport).toLowerCase()} players` : '' })}
    <div class="field"><span>Age groups</span><div class="hstack" style="flex-wrap:wrap;gap:8px">${t.ages.map(a => `<label class="check"><input type="checkbox" data-piage="${esc(a)}" ${t.ages.length === 1 ? 'checked' : ''}><span>${esc(a)}</span></label>`).join('')}</div></div>
    <label class="field" for="pi-x"><span>Note to the organiser (optional)</span><textarea class="input" id="pi-x" rows="3" maxlength="300" placeholder="e.g. 2 teams of 7, need the fixture list"></textarea></label>`,
    foot: btns('Cancel', 'Send request', 'prIntSave', 'ok') };
}
const PRH = {
  prTab: d => { U.tTab = d.v; rerender(); },
  prSeeAll: () => { U.tTab = 'near'; location.hash = '#' + B.me.role + '-tournaments'; rerender(); },
  prInt: d => openModal({ t: 'prInt', id: d.id }),
  prIntSave: async () => { const ages = [...document.querySelectorAll('[data-piage]')].filter(x => x.checked).map(x => x.dataset.piage);
    try { const r = await API.promo('/api/promo/interest', { id: U.modal.id, players: val('pi-n'), ages, note: val('pi-x') }); if (r.boot) B = r.boot; U.modal = null; rerender(); toast(r.msg); } catch (e) { fail(e); } }
};
document.addEventListener('change', async e => { const t = e.target; if (!t || !t.id) return;
  if (/^prf-(sp|km|st)$/.test(t.id)) { U.prF[t.id.slice(4)] = t.value; rerender(); }
  if (t.id === 'pr-push') { try { const r = await API.promo('/api/promo/pref', { push: t.checked }); if (r.boot) B = r.boot; rerender(); toast(r.msg); } catch (err) { t.checked = !t.checked; fail(err); } } });
document.addEventListener('input', e => { if (e.target && e.target.id === 'prf-q') { U.prF.q = e.target.value; clearTimeout(U.prQ); U.prQ = setTimeout(() => { rerender(); const i = $('#prf-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 350); } });
['admin', 'manager'].forEach(r => { const home = VIEWS[r].home, tv = VIEWS[r].tournaments;
  VIEWS[r].home = () => home() + promoHome();
  VIEWS[r].tournaments = () => { const P = PR(); if (!P) return tv(); const tab = U.tTab === 'near' ? 'near' : 'ours';
    const seg = `<div class="seg pr-seg" role="group" aria-label="Tournaments"><button type="button" data-act="prTab" data-v="ours" aria-pressed="${tab === 'ours'}">Our tournaments</button><button type="button" data-act="prTab" data-v="near" aria-pressed="${tab === 'near'}">Near you${P.tourns.length ? ` <span class="count">${P.tourns.length}</span>` : ''}</button></div>`;
    return seg + (tab === 'near' ? `<div class="page-head"><div><h2>Tournaments near you</h2><p>Listed by organisers, nearest first. Send an "interested" request in one tap.</p></div></div>${promoNear()}` : tv()); }; });
/* demo: sample listings so the preview shows what owners see */
function demoPromo(role) {
  if (role !== 'admin' && role !== 'manager') return null;
  let st = {}; try { st = JSON.parse(localStorage.getItem('vf-demo-promo') || '{}'); } catch (_) {}
  const d = n => T.add(T.date(), n);
  const tn = (id, sport, name, org, city, state, km, s, len, ages, fee, featured, desc, venue) => ({ id, sport, name, org, city, state, km, venue, map: '', link: '', ages, start: d(s), end: d(s + len), lastReg: d(s - 3), fee, desc, featured, verified: featured, sent: st[id] || null });
  return { place: 'Kharghar, Navi Mumbai, Maharashtra', pushOff: !!st.pushOff,
    ads: [{ id: 'adD1', verified: true, brand: 'Sportsline Kharghar', title: '20% off team kits for academies', text: 'Jerseys with numbers and your academy logo in 7 days. Football, cricket, basketball and more.', image: '', cta: 'See the offer', url: 'https://example.com', sports: [] },
      { id: 'adD2', brand: 'Turf Nation Belapur', title: 'Weekday turf slots from ₹900 an hour', text: 'Book morning batches at 5-a-side and 7-a-side turfs in Belapur and Kharghar.', image: '', cta: 'Book a slot', url: 'https://example.com', sports: ['football', 'futsal', 'cricket'] }],
    tourns: [tn('tnD1', 'football', 'Navi Mumbai Junior Cup', 'NM Football Association', 'Navi Mumbai', 'Maharashtra', 4, 12, 1, ['U-10', 'U-12', 'U-14'], 2500, true, '7-a-side, 3 age groups, medals for every player.', 'Yashwantrao Chavan Ground, Nerul'),
      tn('tnD2', 'badminton', 'Thane Open Badminton (Juniors)', 'Smash Point Thane', 'Thane', 'Maharashtra', 22, 18, 2, ['U-12', 'U-14', 'U-17'], 600, false, 'Singles and doubles. Feathers provided.', 'Dadoji Konddev Stadium'),
      tn('tnD3', 'swimming', 'Mumbai Inter-Academy Swim Meet', 'Aqua Mumbai', 'Mumbai', 'Maharashtra', 28, 25, 0, ['U-10', 'U-12', 'U-14', 'U-16'], 400, false, '25 m and 50 m freestyle, backstroke, breaststroke.', 'Andheri Sports Complex'),
      tn('tnD4', 'chess', 'Pune Rapid Rating Open', 'Pune District Chess', 'Pune', 'Maharashtra', 105, 9, 1, ['U-8', 'U-10', 'U-12', 'Open / senior'], 800, true, 'FIDE rated rapid, 7 rounds.', ''),
      tn('tnD5', 'cricket', 'Panvel Summer T20 Juniors', 'Panvel Cricket Club', 'Panvel', 'Maharashtra', 11, 30, 4, ['U-14', 'U-16'], 3000, false, 'Leather ball, 16 teams.', ''),
      tn('tnD6', 'pickleball', 'Mumbai Pickleball Kids Classic', 'Pickle Mumbai', 'Mumbai', 'Maharashtra', 30, 15, 0, ['U-12', 'U-16'], 500, false, 'Doubles only, rated and unrated draws.', 'Powai'),
      tn('tnD7', 'taekwondo', 'Goa State Taekwondo Open', 'Goa TKD', 'Panaji', 'Goa', 415, 40, 1, ['U-10', 'U-14', 'U-17'], 700, false, 'Kyorugi and poomsae.', ''),
      tn('tnD8', 'athletics', 'Nashik Junior Athletics Meet', 'Nashik Athletics', 'Nashik', 'Maharashtra', 150, 21, 1, ['U-12', 'U-14', 'U-16'], 300, false, 'Track and field, district level.', '')] };
}
/* ---------- taps ---------- */
const checked = attr => [...document.querySelectorAll(`[${attr}]`)].filter(x => x.checked).map(x => x.getAttribute(attr));
const SXH = {
  sxTab: d => { U.sxTab = d.v; rerender(); },
  sxP: d => openModal({ t: 'sxP', p: d.p }),
  sxRec: d => openModal({ t: 'sxRec', ev: d.ev || '', p: d.p || (U.modal && U.modal.t === 'sxP' ? U.modal.p : ''), back: U.modal && U.modal.t === 'sxP' ? U.modal.p : '' }),
  sxRecSave: async () => { const M = U.modal; const r = await act('sx.rec', { pid: val('sxr-p'), ev: val('sxr-e'), val: val('sxr-v'), date: val('sxr-d'), note: val('sxr-n') }, { keep: !!M.back }); if (r && M.back) { U.modal = { t: 'sxP', p: M.back }; rerender(); } },
  sxLadDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.ladderDel', { id: d.id }); },
  sxRecDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.recDel', { id: d.id }); },
  sxLvSave: () => act('sx.level', { pid: U.modal.p, lv: val('sx-lv'), date: val('sx-lvd') }, { keep: true }),
  sxProfSave: () => { const p = player(U.modal.p), X = SXC(SPK(p.batch)), prof = {}; X.prof.forEach(([key]) => { prof[key] = val('sx-x-' + key); }); return act('sx.profile', { pid: p.id, pos: X.pos.length ? val('sx-pos') : undefined, reg: val('sx-reg'), prof }, { keep: true }); },
  sxVidAdd: () => act('sx.video', { pid: U.modal.p, url: val('sx-vu'), title: val('sx-vt') }, { keep: true }),
  sxVidDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.videoDel', { pid: U.modal.p, id: d.id }, { keep: true }); },
  sxCert: d => openModal({ t: 'sxCert', p: d.p }),
  sxGrade: d => openModal({ t: 'sxGrade', g: d.g || '', ready: !!d.ready }),
  sxGradeSave: () => { const g = U.modal.g ? SXD().gradings.find(x => x.id === U.modal.g) : null; return act('sx.grading', { id: U.modal.g || '', bid: g ? g.bid : U.sxB, title: val('sxg-t'), date: val('sxg-d'), cands: checked('data-sxc') }); },
  sxGradeDel: async (d, a) => { if (!armed(a, 'Tap again to delete')) return; await act('sx.gradingDel', { id: U.modal.g }); },
  sxGradeRes: d => openModal({ t: 'sxGradeRes', g: d.g }),
  sxGradeResSave: () => { const res = {}; document.querySelectorAll('[data-sxr]').forEach(s => { res[s.dataset.sxr] = s.value; }); return act('sx.gradingResult', { id: U.modal.g, res }); },
  sxLad: () => openModal({ t: 'sxLad' }),
  sxLadSave: () => act('sx.ladder', { bid: U.sxB, w: val('sxl-w'), l: val('sxl-l'), score: val('sxl-s'), date: val('sxl-d') }),
  sxTrial: d => openModal({ t: 'sxTrial', t2: d.t || '' }),
  sxTrialSave: () => act('sx.trial', { id: U.modal.t2 || '', title: val('sxt-t'), date: val('sxt-d'), spots: val('sxt-s'), note: val('sxt-n'), cands: checked('data-sxc') }),
  sxTrialDel: async (d, a) => { if (!armed(a, 'Tap again to delete')) return; await act('sx.trialDel', { id: U.modal.t2 }); },
  sxTrialScore: d => openModal({ t: 'sxTrialScore', t2: d.t }),
  sxTrialScoreSave: () => { const rate = {}; document.querySelectorAll('[data-sxrate]').forEach(i => { if (i.value.trim() !== '') rate[i.dataset.sxrate] = i.value; }); return act('sx.trialScore', { id: U.modal.t2, rate, picked: checked('data-sxpick'), done: !!($('#sxt-done') || {}).checked }); },
  sxAsset: d => openModal({ t: 'sxAsset', id: d.id || '', sport: d.sport || '' }),
  sxAssetSave: () => { const M = U.modal, a = M.id ? (SXD().assets || []).find(x => x.id === M.id) : null, k = a ? a.sport : M.sport, info = {}; C.ASSETS[k].info.forEach(([key]) => { info[key] = val('as-' + key); }); return act('sx.asset', { id: M.id || '', sport: k, name: val('as-n'), info, pid: val('as-r'), off: !!($('#as-off') || {}).checked }, { keep: !!M.id }); },
  sxAssetDel: async (d, a) => { if (!armed(a, 'Tap again to delete')) return; await act('sx.assetDel', { id: U.modal.id }); },
  sxALog: () => { U.modal = { t: 'sxALog', id: U.modal.id }; rerender(); },
  sxALogSave: async () => { const id = U.modal.id; const r = await act('sx.assetLog', { aid: id, type: val('al-t'), date: val('al-d'), next: val('al-x'), note: val('al-n') }, { keep: true }); if (r) { U.modal = { t: 'sxAsset', id }; rerender(); } },
  sxALogDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.assetLogDel', { aid: U.modal.id, id: d.id }, { keep: true }); },
  sxRoute: () => openModal({ t: 'sxRoute' }),
  sxRouteSave: () => act('sx.route', { sport: SPK(U.sxB), name: val('rt-n'), km: val('rt-k'), note: val('rt-x') }),
  sxRouteDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.routeDel', { id: d.id }); },
  sxCard: d => openModal({ t: 'sxCard', p: d.p || (U.modal && U.modal.t === 'sxP' ? U.modal.p : ''), back: U.modal && U.modal.t === 'sxP' ? U.modal.p : '' }),
  sxCardN: d => { const M = U.modal; M.par = [...document.querySelectorAll('[data-gpar]')].map(i => +i.value || 4).concat((M.par || []).slice(M.n || 18)); M.s = [...document.querySelectorAll('[data-gs]')].map(i => i.value); M.pid = val('gc-p'); M.d = val('gc-d'); M.c = val('gc-c'); M.n = +d.v; rerender(); },
  sxCardSave: async () => { const M = U.modal, holes = [...document.querySelectorAll('[data-gs]')].map((i, n) => ({ s: i.value, par: (document.querySelector(`[data-gpar="${n}"]`) || {}).value })); const r = await act('sx.round', { pid: val('gc-p'), date: val('gc-d'), course: val('gc-c'), holes }, { keep: !!M.back }); if (r && M.back) { U.modal = { t: 'sxP', p: M.back }; rerender(); } },
  sxCardView: d => openModal({ t: 'sxCardView', id: d.id }),
  sxStats: d => openModal({ t: 'sxStats', m: d.m }),
  sxStatsSave: () => { let t; B.tournaments.forEach(x => { if (x.matches.some(y => y.id === U.modal.m)) t = x; }); const stats = {}; document.querySelectorAll('[data-sxst]').forEach(i => { if (i.value.trim() === '') return; (stats[i.dataset.sxst] = stats[i.dataset.sxst] || {})[i.dataset.k] = i.value.trim(); }); return act('match.stats', { tid: t.id, mid: U.modal.m, stats }); }
};
document.addEventListener('change', e => { const t = e.target; if (t.id === 'sxB') { U.sxB = t.value; rerender(); } if (t.id === 'sxEv') { U.sxEv = t.value; rerender(); } if (t.id === 'sxr-e' && U.modal) { U.modal.ev = t.value; const keep = { p: val('sxr-p'), v: val('sxr-v'), d: val('sxr-d'), n: val('sxr-n') }; U.modal.p = U.modal.p || ''; rerender(); const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = v; }; set('sxr-p', keep.p); set('sxr-v', keep.v); set('sxr-d', keep.d); set('sxr-n', keep.n); } });
Object.assign(SXH, PRH);
})();
