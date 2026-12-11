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
