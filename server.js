/* Veyra Academy server. Node 18+, no framework.
   Data lives in ./data (db.json + daily backups + uploaded files). It is never wiped by an update. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), https = require('https');
const C = require('./public/core.js');
const RPDF = require('./public/receipt-pdf.js');
require('./public/icons.js'); const L = require('./public/landing.js');
const WP = require('./lib/push.js');
const WIN = require('./lib/winapp.js'); // the Windows app download (1.25.0)
const { Analytics } = require('./lib/analytics.js'); const { SEO } = require('./lib/seo.js');

const ROOT = __dirname, PUB = path.join(ROOT, 'public'), DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const PORT = +process.env.PORT || 3100, HOST = process.env.HOST || '127.0.0.1';
const BASE = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const SECURE = BASE.startsWith('https');
const DAY = 864e5;
fs.mkdirSync(path.join(DATA, 'backups'), { recursive: true }); fs.mkdirSync(path.join(DATA, 'files'), { recursive: true });

/* ---------------- storage ---------------- */
const DBF = path.join(DATA, 'db.json');
let db;
function fresh() { return { users: {}, mem: [], academies: {}, sessions: {}, resets: {}, files: {}, payments: {}, hq: { pw: null, plans: { monthly: 1450, yearly: 8500, trial: 10, extraSport: { monthly: 500, yearly: 3000 } }, sales: [], keys: [], codes: [], activity: [], seq: 0, settings: { razorpay: { keyId: '', keySecret: '', webhookSecret: '' }, googleClientId: '', smtp: { host: '', port: 465, user: '', pass: '', from: '' }, seo: { gsc: { sa: '', site: '' }, bing: { key: '' }, psi: { key: '' }, verify: { google: '', bing: '' } } }, hqSessions: {} } }; }
try { db = JSON.parse(fs.readFileSync(DBF, 'utf8')); } catch (e) { if (fs.existsSync(DBF)) { console.error('db.json could not be read. Not starting, so nothing is overwritten. Restore from data/backups.'); process.exit(1); } db = fresh(); }
// 2026-11-26: Veyra set new prices (₹1,450 a month, ₹8,500 a year). Applied once; later changes in HQ are kept.
if (db.hq && !db.hq.priceV) { db.hq.plans = Object.assign({}, db.hq.plans, { monthly: 1450, yearly: 8500 }); db.hq.priceV = 2; }
if (db.hq && db.hq.plans && !db.hq.plans.extraSport) db.hq.plans.extraSport = { monthly: 500, yearly: 3000 }; // extra sport fee (1.6.0)
const F0 = fresh(); for (const k of Object.keys(F0)) if (db[k] == null) db[k] = F0[k]; for (const k of Object.keys(F0.hq)) if (db.hq[k] == null) db.hq[k] = F0.hq[k];
for (const k of Object.keys(F0.hq.settings)) if (db.hq.settings[k] == null) db.hq.settings[k] = F0.hq.settings[k];
for (const k of Object.keys(F0.hq.settings.seo)) if (db.hq.settings.seo[k] == null) db.hq.settings.seo[k] = F0.hq.settings.seo[k];
// phone notifications (web push): keys made once, kept with the data so they survive updates (1.8.0)
if (!db.push || !db.push.pub || !db.push.priv) db.push = Object.assign({ subs: {} }, db.push || {}, WP.makeKeys());
if (!db.push.subs) db.push.subs = {};
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 150); }
function saveNow() { const tmp = DBF + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, DBF); }
/* 1.20.1: uploads (player forms, fee screenshots) and academy logos are copied into backups/uploads every day.
   Only new or changed files are copied, and nothing is ever deleted from there, so a removed file can still be found. */
function backupUploads() {
  for (const [from, to] of [[path.join(DATA, 'files'), 'files'], [path.join(DATA, 'logos'), 'logos']]) {
    try { if (!fs.existsSync(from)) continue; const dest = path.join(DATA, 'backups', 'uploads', to); fs.mkdirSync(dest, { recursive: true });
      for (const n of fs.readdirSync(from)) { const a = path.join(from, n), b = path.join(dest, n); const sa = fs.statSync(a); if (!sa.isFile()) continue; let sb = null; try { sb = fs.statSync(b); } catch (_) {} if (!sb || sb.size !== sa.size || sb.mtimeMs < sa.mtimeMs) fs.copyFileSync(a, b); }
    } catch (e) { console.error('upload backup failed', e.message); }
  }
}
let upDay = '';
function backup() {
  if (upDay !== C.T.date()) { upDay = C.T.date(); backupUploads(); }
  try { const f = path.join(DATA, 'backups', `db-${C.T.date()}.json`); if (!fs.existsSync(f) && fs.existsSync(DBF)) fs.copyFileSync(DBF, f);
    const all = fs.readdirSync(path.join(DATA, 'backups')).filter(x => x.startsWith('db-')).sort(); while (all.length > 60) fs.unlinkSync(path.join(DATA, 'backups', all.shift()));
    const mf = path.join(DATA, 'backups', `market-${C.T.date()}`); if (typeof MK !== 'undefined' && !fs.existsSync(mf)) { MK.backup(mf); const ml = fs.readdirSync(path.join(DATA, 'backups')).filter(x => x.startsWith('market-')).sort(); while (ml.length > 60) fs.rmSync(path.join(DATA, 'backups', ml.shift()), { recursive: true, force: true }); } } catch (e) { console.error('backup failed', e.message); }
}
const flushAll = () => { saveNow(); try { if (typeof MK !== 'undefined') MK.flush(); } catch (_) {} };
process.on('SIGINT', () => { flushAll(); process.exit(0); }); process.on('SIGTERM', () => { flushAll(); process.exit(0); });

/* HQ first-run code: printed once, kept in data/hq-setup-code.txt until HQ has a password */
if (!db.hq.pw) { const f = path.join(DATA, 'hq-setup-code.txt'); if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(6).toString('hex').toUpperCase() + '\n', { mode: 0o600 }); console.log('Veyra HQ setup code:', fs.readFileSync(f, 'utf8').trim(), '(open /hq to set the HQ password)'); }

/* ---------------- helpers ---------------- */
const hashPw = pw => { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(String(pw), salt, 32).toString('hex'); };
const checkPw = (pw, h) => { if (!h) return false; const [salt, x] = h.split(':'); const y = crypto.scryptSync(String(pw), salt, 32).toString('hex'); return crypto.timingSafeEqual(Buffer.from(x, 'hex'), Buffer.from(y, 'hex')); };
const tempPw = () => 'vf-' + crypto.randomBytes(4).toString('hex');
const tok = () => crypto.randomBytes(24).toString('hex');
const lc = s => String(s || '').trim().toLowerCase();
const userByEmail = e => Object.values(db.users).find(u => u.email === lc(e));
function cookies(req) { const o = {}; (req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); }); return o; }
const setCookie = (res, name, v, maxAge) => res.setHeader('Set-Cookie', `${name}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${SECURE ? '; Secure' : ''}`);
// only real keys: blocks __proto__ / constructor tricks on lookups by a value the browser sent
const GPEND = new Map(); // Google sign-ups waiting for their academy details (30 min)
const own = (o, k) => typeof k === 'string' && k && o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b || '')); return x.length === y.length && crypto.timingSafeEqual(x, y); };
function send(res, code, body, type, extra) { res.writeHead(code, Object.assign({ 'content-type': type || 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'", 'permissions-policy': 'camera=(self), microphone=(), geolocation=()' }, SECURE ? { 'strict-transport-security': 'max-age=31536000' } : {}, extra || {})); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); }
const bad = (res, msg, code) => send(res, code || 400, { error: msg });
function body(req, limit) { return new Promise((ok, no) => { let n = 0; const ch = []; req.on('data', c => { n += c.length; if (n > (limit || 1e6)) { no(Object.assign(new Error('Too big'), { code: 413 })); req.destroy(); } else ch.push(c); }); req.on('end', () => { const raw = Buffer.concat(ch); req.raw = raw; try { ok(raw.length ? JSON.parse(raw) : {}); } catch (e) { no(Object.assign(new Error('Bad JSON'), { code: 400 })); } }); req.on('error', no); }); }
const hits = new Map();
// 1.20.1: X-Forwarded-For is only believed when the request comes through Caddy on this machine (its last entry is what Caddy saw).
const clientIp = req => { const sock = String(req.socket.remoteAddress || ''); const xff = String(req.headers['x-forwarded-for'] || ''); return /^(127\.|::1$|::ffff:127\.)/.test(sock) && xff ? xff.split(',').pop().trim() : sock; };
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (!h.length || now - h[h.length - 1] > 2 * 3600e3) hits.delete(k); }, 10 * 60e3).unref(); // forget old tries so memory stays small
function limited(req, key, max, win) { const ip = clientIp(req); const k = key + ip; const now = Date.now(); const h = (hits.get(k) || []).filter(t => now - t < win); h.push(now); hits.set(k, h); return h.length > max; }
/* ---------------- visitor stats + SEO (free, self-hosted) ---------------- */
const FUNNEL = [
  { label: 'Visited the website', match: e => e.t === 'view' },
  { label: 'Clicked Free trial', match: e => e.t === 'click' && (/#signup/.test(e.x || '') || /trial/i.test(e.n || '')) },
  { label: 'Opened the sign-up form', match: e => e.t === 'view' && e.h === '#signup' },
  { label: 'Started filling it in', match: e => e.t === 'form' && e.n === 'signup' },
  { label: 'Trial started', match: e => e.t === 'signup' },
  { label: 'Paid for a plan', match: e => e.t === 'paid' }];
const A = Analytics({ dataDir: DATA, base: BASE, funnel: FUNNEL });
const HOST_NAME = (() => { try { return new URL(BASE).hostname; } catch (_) { return 'localhost'; } })();
const seo = SEO({ dataDir: DATA, base: BASE, host: HOST_NAME, settings: () => db.hq.settings.seo });
const SEO_WORDS = ['sports academy', 'football academy', 'cricket academy', 'Navi Mumbai', 'Thane', 'attendance', 'fee'];
function hqLog(text) { db.hq.activity.unshift({ at: Date.now(), text }); if (db.hq.activity.length > 500) db.hq.activity.length = 500; }

/* ---------------- email (optional: npm i nodemailer, then fill SMTP in HQ) ---------------- */
let mailer = null, mailerKey = '';
/* mail(to, subject, text, html?) returns a promise: true when the mail server accepted it, false when it failed or email is not set up. */
function mail(to, subject, text, html, opt) {
  const s = db.hq.settings.smtp; if (!s.host || !s.user || !s.pass || !to) return Promise.resolve(false);
  try { if (!mailer || mailerKey !== s.host + s.user + s.pass) { mailer = require('nodemailer').createTransport({ host: s.host, port: +s.port || 465, secure: +s.port !== 587, auth: { user: s.user, pass: s.pass }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000 }); mailerKey = s.host + s.user + s.pass; }
    const m = { from: s.from || `Veyra Academy <${s.user}>`, replyTo: (opt && opt.replyTo) || 'marketing@veyracreatives.com', to, subject, text: text + '\n\nQuestions? Reply to this email or write to marketing@veyracreatives.com' };
    if (html) m.html = html; if (opt && opt.headers) m.headers = opt.headers; if (opt && opt.attach) m.attachments = opt.attach;
    return mailer.sendMail(m).then(() => true, e => { console.error('mail', e.message); if (opt && opt.errOut) opt.errOut.err = e.message; hqLog(`Email to ${to} failed: ${e.message}`); save(); return false; }); } catch (e) { console.error('mail setup', e.message); if (opt && opt.errOut) opt.errOut.err = e.message; return Promise.resolve(false); }
}
const escH = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PLAN_NAME = { monthly: 'Monthly plan (30 days)', yearly: 'Yearly plan (365 days)' };
/* One look for every plan email: heading, intro, a table of details, an optional big key, one button. */
function planHtml(h, intro, rows, key, btn, steps) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;color:#14202e"><h2 style="margin:0 0 6px;color:#0B5EAA">${escH(h)}</h2><p style="line-height:1.5">${intro}</p>`
    + (key ? `<div style="font:700 24px/1.2 Consolas,monospace;letter-spacing:2px;background:#E8F1FB;color:#0B5EAA;padding:16px;border-radius:12px;text-align:center;margin:14px 0">${escH(key)}</div>` : '')
    + (steps ? `<ol style="padding-left:20px;line-height:1.6;margin:0 0 14px">${steps.map(x => `<li>${x}</li>`).join('')}</ol>` : '')
    + `<table style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([a, b], i) => `<tr><td style="padding:6px 0;color:#5b6b7c;${i ? 'border-top:1px solid #eee' : ''}">${escH(a)}</td><td style="padding:6px 0;font-weight:bold;${i ? 'border-top:1px solid #eee' : ''}">${escH(b)}</td></tr>`).join('')}</table>`
    + `<p style="margin:18px 0"><a href="${BASE}/#admin-setup" style="display:inline-block;background:#0B5EAA;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${escH(btn)}</a></p>`
    + `<p style="color:#5b6b7c;font-size:13px">No GST is charged. Need help? Just reply to this email, or write to marketing@veyracreatives.com.<br>Veyra Creative &amp; Digital Lab</p></div>`;
}
/* push(uids, {title, body, url, tag}): send a phone notification to every device these people turned on. Never blocks the request. */
function push(uids, data) {
  const want = new Set(uids); const list = Object.entries(db.push.subs).filter(([, x]) => want.has(x.uid));
  if (!list.length) return Promise.resolve(0);
  return Promise.all(list.map(([k, x]) => WP.sendOne(db.push, x, data, 'mailto:marketing@veyracreatives.com').then(st => { if (st === 404 || st === 410) delete db.push.subs[k]; else if (st >= 200 && st < 300) x.ok = Date.now(); return st >= 200 && st < 300 ? 1 : 0; })))
    .then(r => { save(); return r.reduce((t, n) => t + n, 0); }, () => 0);
}
const pushUids = aid => { const s = new Set(); Object.values(db.push.subs).forEach(x => s.add(x.uid)); return db.mem.filter(m => m.aid === aid && m.role === 'parent' && s.has(m.uid)).map(m => m.uid); };
const ownerOf = ac => ac && db.users[(ac.admins || [])[0]];
/* Plan is already on (Razorpay, HQ "mark paid", key used, days added): tell the owner, no key needed. */
function planOnMail(ac, how, amt, receipt, sale) {
  const o = ownerOf(ac); if (!o || !o.email) return Promise.resolve(false);
  const until = C.T.full(C.T.date(ac.plan.until));
  const rows = [['Academy', ac.name], ['Plan', PLAN_NAME[ac.plan.type] || ac.plan.type]].concat(sale && sale.code && sale.discount ? [['Price', inrT(sale.list || amt + sale.discount)], ['Discount code ' + sale.code, '- ' + inrT(sale.discount)]] : []).concat(amt ? [['Amount paid', '₹' + amt.toLocaleString('en-IN')]] : []).concat(receipt ? [['Receipt', receipt]] : []).concat([['Active until', until]]);
  const head = how === 'key' ? 'Licence key activated' : how === 'days' ? 'Days added to your plan' : 'Payment received';
  const lead = how === 'key' ? 'Your licence key worked. Your plan is now active.' : how === 'days' ? 'Veyra added days to your plan. Nothing to do on your side.' : 'Thank you for buying Veyra Academy. Your payment is received and your plan is already active. There is no key to enter: just open your admin.';
  const text = `Hi ${o.name},\n\n${lead}\n\n${rows.map(([a, b]) => a + ': ' + b).join('\n')}\n\nOpen your admin: ${BASE}/#admin-setup\n\nNo GST is charged.\nVeyra Creative & Digital Lab`;
  return mail(o.email, `${head}: Veyra Academy ${ac.plan.type === 'yearly' ? 'Yearly' : 'Monthly'} plan${receipt ? ` (${receipt})` : ''}`, text, planHtml(head, `Hi ${escH(o.name)},<br>${escH(lead)}`, rows, '', 'Open my admin'));
}
/* A key made in HQ (UPI, cash, bank): email the key itself with the 3 steps to use it. */
function keyMail(to, k) {
  const steps = [`Log in at <a href="${BASE}/#admin">${escH(BASE.replace(/^https?:\/\//, ''))}</a> as the academy owner. New here? Sign up first, the free trial starts right away.`, 'Open <b>Settings &amp; plan</b>.', 'Paste the key under <b>Have a licence key from Veyra?</b> and press <b>Activate key</b>.'];
  const rows = [['Academy', k.forName || '-'], ['Plan', PLAN_NAME[k.plan] || k.plan]].concat(k.amt ? [['Amount paid', '₹' + k.amt.toLocaleString('en-IN') + (k.paidBy ? ' by ' + k.paidBy : '')]] : []);
  const text = `Hi,\n\nThank you for buying Veyra Academy. Here is your licence key:\n\n    ${k.code}\n\nHow to use it:\n1. Log in at ${BASE}/#admin as the academy owner. New here? Sign up first, the free trial starts right away.\n2. Open Settings & plan.\n3. Paste the key under "Have a licence key from Veyra?" and press Activate key.\n\n${rows.map(([a, b]) => a + ': ' + b).join('\n')}\n\nThe days start when you activate the key. The key works once.\nOpen your admin: ${BASE}/#admin-setup\n\nNo GST is charged.\nVeyra Creative & Digital Lab`;
  return mail(to, `Your Veyra Academy licence key (${k.plan === 'yearly' ? 'Yearly' : 'Monthly'} plan)`, text, planHtml('Your licence key', 'Thank you for buying Veyra Academy. Here is your key. The days start when you activate it, and it works once.', rows, k.code, 'Open my admin', steps));
}
const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const mailOn = () => { const s = db.hq.settings.smtp; return !!(s.host && s.user && s.pass); };
/* automatic emails to academy owners: trial series, sport features, greetings, reports, digests (lib/mk.js) */
const MKE = require('./lib/mk.js')({ db, C, BASE, mail, save, hqLog, escH });
setInterval(() => MKE.tick(mailOn), Number(process.env.MK_TICK_MS) || 6000);

/* ---------------- people & academies ---------------- */
const env = {
  url: BASE,
  ensureUser({ email, name, pw }) { const e = lc(email); const ex = userByEmail(e); if (ex) return { uid: ex.id }; const temp = pw || tempPw(); const id = C.id('u'); db.users[id] = { id, email: e, name: String(name || '').slice(0, 60), pw: hashPw(temp), createdAt: Date.now() }; return { uid: id, temp: pw ? undefined : temp, created: true }; },
  link(uid, aid, role, sid) { if (!db.mem.some(m => m.uid === uid && m.aid === aid && m.role === role)) db.mem.push({ uid, aid, role, sid: sid || '' }); },
  unlink(uid, aid, role) { db.mem = db.mem.filter(m => !(m.uid === uid && m.aid === aid && m.role === role)); Object.entries(db.sessions).forEach(([t, s]) => { if (s.uid === uid && s.aid === aid && s.role === role) delete db.sessions[t]; }); },
  resetPw(uid, pw) { const t = pw || tempPw(); db.users[uid].pw = hashPw(t); Object.entries(db.sessions).forEach(([k, s]) => { if (s.uid === uid) delete db.sessions[k]; }); return t; },
  mail: (to, subject, text, html, opt) => { const ac = opt && opt.ac;
    if (ac && opt.receipt) { const r = C.receiptData(ac, opt.receipt); if (r) { const pdf = receiptPdf(ac, r); return mail(to, subject, text, receiptHtml(ac, r), pdf ? { attach: [{ filename: `Receipt-${r.no}.pdf`, content: pdf, contentType: 'application/pdf' }] } : undefined); } }
    return mail(to, subject, text, html || (ac ? acMailHtml(ac, subject, text) : undefined), ac ? undefined : opt); },
  push: (uids, data) => { push(uids, data).catch(() => {}); }
};
/* academy logo (1.19.0): files in DATA/logos, served at /logo/<id>?v= */
const LOGOS = path.join(DATA, 'logos'); try { fs.mkdirSync(LOGOS, { recursive: true }); } catch (_) {}
const logoUrl = ac => ac && ac.logo && !ac.logo.data ? `${BASE}/logo/${ac.id}?v=${ac.logo.v}` : '';
const acBadge = (ac, size) => { const u = logoUrl(ac), n = escH(ac.name), z = size || 48; return u ? `<img src="${u}" width="${z}" height="${z}" alt="${n}" style="width:${z}px;height:${z}px;border-radius:12px;object-fit:cover;display:block">` : `<span style="display:inline-block;width:${z}px;height:${z}px;line-height:${z}px;border-radius:12px;background:#0B5EAA;color:#fff;font-weight:bold;text-align:center;font-size:${Math.round(z * .36)}px">${escH(String(ac.name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>`; };
/* branded emails (1.20.0): the academy's colour band, logo and name on top, a white card, one button for the first link */
const acInk = ac => RPDF.ink(ac.color || '#0B5EAA');
function mailFrame(ac, inner, pre) {
  const c = acInk(ac);
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f1f4f8"><div style="display:none;max-height:0;overflow:hidden">${escH(pre || '')}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f4f8;padding:24px 10px"><tr><td align="center">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#14202e">`
    + `<tr><td style="background:${c};padding:22px 26px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:14px"><div style="background:#ffffff;border-radius:14px;padding:4px;display:inline-block">${acBadge(ac, 52)}</div></td><td><div style="color:#ffffff;font-size:19px;font-weight:bold;line-height:1.25">${escH(ac.name)}</div>${ac.place ? `<div style="color:#ffffff;opacity:.82;font-size:13px;margin-top:3px">${escH(ac.place)}</div>` : ''}</td></tr></table></td></tr>`
    + `<tr><td style="padding:26px 26px 8px;font-size:15px;line-height:1.6">${inner}</td></tr>`
    + `<tr><td style="padding:18px 26px 24px;color:#8a97a6;font-size:12px;line-height:1.5;border-top:1px solid #edf0f4">Sent for ${escH(ac.name)} by Veyra Academy. Questions? Reply to this email or write to <a href="mailto:marketing@veyracreatives.com" style="color:#8a97a6">marketing@veyracreatives.com</a></td></tr></table></td></tr></table></body></html>`;
}
function acMailHtml(ac, subject, text) { // every email sent in an academy's name (parents, coaches)
  const c = acInk(ac); let btn = '';
  const body = escH(text).replace(/(https?:\/\/[^\s<]+)/g, (u) => { if (!btn) btn = u; return `<a href="${u}" style="color:${c}">${u}</a>`; }).replace(/\n/g, '<br>');
  if (!btn) btn = BASE + '/#login'; const label = /#login|\/#|\/$/.test(btn) || btn === BASE ? 'Open the app' : 'Open link';
  const head = String(subject || '').replace(new RegExp('^' + String(ac.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':\\s*'), '');
  return mailFrame(ac, `${head ? `<h2 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#14202e">${escH(head)}</h2>` : ''}${body}${btn ? `<p style="margin:22px 0 6px"><a href="${btn}" style="display:inline-block;background:${c};color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">${label}</a></p>` : ''}`, subject);
}
function receiptHtml(ac, r) { // fee receipt laid out like a bill
  const c = acInk(ac), row = (a, b, last) => `<tr><td style="padding:8px 0;color:#5b6b7c;font-size:14px;${last ? '' : 'border-bottom:1px solid #edf0f4'}">${escH(a)}</td><td align="right" style="padding:8px 0;font-weight:bold;font-size:14px;${last ? '' : 'border-bottom:1px solid #edf0f4'}">${escH(b)}</td></tr>`;
  const inner = `<p style="margin:0 0 4px">Hi ${escH(r.parent && r.parent !== 'Parent' ? r.parent.split(' ')[0] : 'there')},</p><p style="margin:0 0 18px">We received your payment for ${escH(r.player)}. Thank you!</p>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dce3eb;border-radius:14px;border-collapse:separate"><tr><td style="padding:18px 20px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td><div style="font-size:11px;letter-spacing:1.5px;color:#5b6b7c;font-weight:bold">RECEIPT</div><div style="font-family:Consolas,monospace;font-size:16px;font-weight:bold;margin-top:2px">${escH(r.no)}</div></td><td align="right"><span style="display:inline-block;border:2px solid #1e8e3e;color:#1e8e3e;border-radius:8px;padding:4px 12px;font-weight:bold;font-size:15px;letter-spacing:2px">PAID</span></td></tr></table>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px">${row('Player', r.player)}${r.billSub[1] ? row('Batch', r.billSub[1]) : ''}${row('For', r.month + ' fee')}${row('Date paid', r.date)}${row('Payment method', r.via + (r.utr ? ' · ' + r.utr : ''))}</table>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;background:#f6f8fb;border-radius:10px"><tr><td style="padding:14px 16px;font-weight:bold;font-size:15px">Total paid</td><td align="right" style="padding:14px 16px;font-weight:bold;font-size:22px;color:${c}">${escH(r.total)}</td></tr></table>`
    + `</td></tr></table><p style="margin:16px 0 0;color:#5b6b7c;font-size:13px">The PDF receipt is attached. You can also download it any time in the parent app, under Fees. No GST charged.</p>`;
  return mailFrame(ac, inner, `Receipt ${r.no}: ${r.total} received for ${r.player}`);
}
/* the academy logo as a picture the PDF can use: JPEG as it is, PNG turned into RGB on white */
const logoCache = new Map();
function logoImg(ac) {
  if (!ac.logo || ac.logo.data) return null; const k = ac.id + ':' + ac.logo.v; if (logoCache.has(k)) return logoCache.get(k);
  let out = null; try { const b = fs.readFileSync(path.join(LOGOS, ac.id));
    if (b[0] === 0xff && b[1] === 0xd8) { const sz = RPDF.jpegSize(b); if (sz && sz.c === 3) out = { type: 'jpeg', w: sz.w, h: sz.h, bytes: b }; }
    else out = pngRgb(b); } catch (e) { console.error('logo for pdf', e.message); }
  if (logoCache.size > 200) logoCache.clear(); logoCache.set(k, out); return out;
}
function pngRgb(b) {
  if (b.readUInt32BE(12) !== 0x49484452) return null; const w = b.readUInt32BE(16), h = b.readUInt32BE(20), bd = b[24], ct = b[25], il = b[28]; if (bd !== 8 || il || ![2, 6].includes(ct) || w > 2048 || h > 2048) return null;
  const idat = []; for (let i = 8; i < b.length;) { const len = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8); if (t === 'IDAT') idat.push(b.slice(i + 8, i + 8 + len)); if (t === 'IEND') break; i += 12 + len; }
  const raw = require('zlib').inflateSync(Buffer.concat(idat)), bpp = ct === 6 ? 4 : 3, stride = w * bpp, px = Buffer.alloc(h * stride), rgb = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, o = y * stride;
    for (let x = 0; x < stride; x++) { const a = x >= bpp ? px[o + x - bpp] : 0, up = y ? px[o - stride + x] : 0, ul = y && x >= bpp ? px[o - stride + x - bpp] : 0; let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1; else if (f === 4) { const p0 = a + up - ul, pa = Math.abs(p0 - a), pb = Math.abs(p0 - up), pc = Math.abs(p0 - ul); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : ul; }
      px[o + x] = v & 255; } }
  for (let i = 0, j = 0; i < w * h; i++, j += bpp) { const al = bpp === 4 ? px[j + 3] / 255 : 1; for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.round(px[j + c] * al + 255 * (1 - al)); }
  return { type: 'flate', w, h, bytes: require('zlib').deflateSync(rgb) };
}
function receiptPdf(ac, r) { try { return Buffer.from(RPDF.build(r, logoImg(ac))); } catch (e) { console.error('receipt pdf', e.message); return null; } }
function saveLogo(ac) { // move the data URL the action stored into a file
  const m = ac.logo && ac.logo.data && /^data:image\/(png|jpeg);base64,(.+)$/.exec(ac.logo.data); if (!m) return;
  const buf = Buffer.from(m[2], 'base64'); const ok = m[1] === 'png' ? buf.slice(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : buf[0] === 0xff && buf[1] === 0xd8;
  if (!ok || buf.length > 500 * 1024) { ac.logo = null; throw Object.assign(new Error('This file is not a picture we can use. Try a PNG or JPG.'), { code: 400 }); }
  fs.writeFileSync(path.join(LOGOS, ac.id), buf); ac.logo = { v: ac.logo.v, type: m[1] === 'png' ? 'image/png' : 'image/jpeg' };
}
function session(req) { const t = cookies(req).vfs; const s = own(db.sessions, t); if (!s || s.exp < Date.now()) return null; const ok = db.mem.some(m => m.uid === s.uid && m.aid === s.aid && m.role === s.role); if (!ok || !db.users[s.uid] || !db.academies[s.aid]) return null; s.t = t; return s; }
/* 1.25.0: log in on the website, and the Windows app opens logged in (Google does not allow its sign-in inside app windows).
   The app keeps a secret and sends only its sha256. After the login the browser hands the app a one-time code. The code works once, for 3 minutes,
   and only together with that secret, so a code seen by anyone else is useless. */
const APPLINK = new Map();
setInterval(() => { for (const [k, x] of APPLINK) if (x.exp < Date.now()) APPLINK.delete(k); }, 60e3).unref();
function startSession(res, uid, pick) {
  const ms = db.mem.filter(m => m.uid === uid); if (!ms.length) return null;
  const order = { admin: 0, manager: 1, coach: 2, parent: 3 };
  const m = (pick && ms.find(x => x.aid === pick.aid && x.role === pick.role)) || ms.sort((a, b) => order[a.role] - order[b.role])[0];
  const t = tok(); db.sessions[t] = { uid, aid: m.aid, role: m.role, sid: m.sid, exp: Date.now() + 60 * DAY }; setCookie(res, 'vfs', t, 60 * 86400);
  Object.entries(db.sessions).forEach(([k, s]) => { if (s.exp < Date.now()) delete db.sessions[k]; });
  save(); return db.sessions[t];
}
function me(s) { const u = db.users[s.uid]; return { uid: u.id, role: s.role, sid: s.sid, name: u.name, email: u.email }; }
function bootFor(s) {
  const ac = db.academies[s.aid];
  const memberships = db.mem.filter(m => m.uid === s.uid && db.academies[m.aid]).map(m => ({ aid: m.aid, role: m.role, name: db.academies[m.aid].name, unread: m.aid === s.aid ? 0 : C.unread(db.academies[m.aid], me(m)) }));
  const extra = { memberships, pushKey: db.push.pub };
  if (s.role === 'admin' || s.role === 'manager') extra.offerPhones = pushUids(ac.id).filter(u => !(ac.offerMute || {})[u]).length;
  const bt = C.boot(ac, me(s), Date.now(), extra); if (s.role === 'admin' || s.role === 'manager') { const pr = PROMO.forAcademy(ac, s.role); if (pr) bt.promo = pr; }
  if (s.role === 'admin' || s.role === 'manager') DET.addLinks(ac, bt);
  if (s.role === 'admin') { bt.plan.autopay = apView(ac); if (ac.refCode && planCodeCheck(ac.refCode).c) bt.plan.refCode = ac.refCode; } return bt;
}

/* ---------------- live updates (Server-Sent Events) ---------------- */
const subs = new Map(); // aid -> Set(res)
function sub(aid, res) { if (!subs.has(aid)) subs.set(aid, new Set()); subs.get(aid).add(res); }
function ping(aid) { const s = subs.get(aid); if (!s) return; const v = (db.academies[aid] || {}).v; for (const r of s) { try { r.write(`data: ${v}\n\n`); } catch (_) {} } }
setInterval(() => { for (const s of subs.values()) for (const r of s) { try { r.write(': keep\n\n'); } catch (_) {} } }, 25000);

/* ---------------- plans ---------------- */
function recordSale(ac, plan, amt, via, ref) {
  db.hq.seq = (db.hq.seq || 0) + 1;
  const sale = { id: `VFR-${C.T.date().slice(0, 4)}-${String(db.hq.seq).padStart(4, '0')}`, at: Date.now(), aid: ac ? ac.id : '', academy: ac ? ac.name : '', plan, amt, via, ref: ref || '' };
  if (ac && C.PLAN_DAYS[plan]) { const pr = C.planPrice(ac, plan, db.hq.plans); sale.sports = pr.sports; if (pr.extra) sale.academy += ` (${pr.sports} sports)`; }
  db.hq.sales.unshift(sale); return sale;
}
/* ---------------- discount codes for buying plans (made in Academy HQ, e.g. DECASPORT20) ----------------
   % or ₹ off a one-time plan payment (Razorpay, or HQ "Mark as paid"), on the full price incl. extra sports. Monthly auto-debit is always full price.
   Sign-ups that typed a code (or came from a ?code= link) are counted, and the code is filled in for them when they buy. */
const cleanCode = c => String(c || '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 30);
const codeSales = c => db.hq.sales.filter(x => x.code === c.code);
function planCodeCheck(raw, plan) {
  const code = cleanCode(raw); if (!code) return { error: 'Type a discount code' };
  const c = db.hq.codes.find(x => x.code === code), today = C.T.date();
  if (!c || !c.active) return { error: 'This discount code is not valid' };
  if (c.from && c.from > today) return { error: 'This discount code starts on ' + C.T.full(c.from) };
  if (c.until && c.until < today) return { error: 'This discount code has expired' };
  if (c.maxUses && codeSales(c).length >= c.maxUses) return { error: 'This discount code has been fully used' };
  if (plan && c.plans && c.plans.length && !c.plans.includes(plan)) return { error: `This code does not work on the ${plan === 'yearly' ? 'Yearly' : 'Monthly'} plan` };
  return { c };
}
const codeOff = (c, price) => { price = Number(price) || 0; const off = c.kind === 'flat' ? Number(c.value) : Math.round(price * Number(c.value) / 100); return Math.max(0, Math.min(off, price - 1)); }; // never below ₹1 (Razorpay minimum)
const codeLabel = c => (c.kind === 'flat' ? inrT(c.value) + ' off' : c.value + '% off') + (c.plans && c.plans.length === 1 ? ` the ${c.plans[0] === 'yearly' ? 'Yearly' : 'Monthly'} plan` : ' any plan');
function codeQuote(c, ac) { const prices = {}; for (const p of ['monthly', 'yearly']) if (!c.plans || !c.plans.length || c.plans.includes(p)) { const was = ac ? C.planPrice(ac, p, db.hq.plans).total : db.hq.plans[p]; prices[p] = { was, now: was - codeOff(c, was) }; } return { code: c.code, label: codeLabel(c), prices, until: c.until || null }; }
function codeView(c) {
  const sales = codeSales(c), signups = Object.values(db.academies).filter(a => a.refCode === c.code);
  return Object.assign({}, c, { label: codeLabel(c), uses: sales.length, revenue: sales.reduce((a, x) => a + (+x.amt || 0), 0), discount: sales.reduce((a, x) => a + (+x.discount || 0), 0), signups: signups.length,
    paidSignups: signups.filter(a => sales.some(x => x.aid === a.id)).length, recent: sales.slice(0, 20).map(x => ({ academy: x.academy, plan: x.plan, amt: x.amt, discount: x.discount || 0, at: x.at, id: x.id })),
    people: signups.sort((a, b) => b.createdAt - a.createdAt).slice(0, 50).map(a => ({ id: a.id, name: a.name, place: a.place, sport: C.sportsText(a), at: a.createdAt, plan: a.plan.type })) });
}
function codeSave(b) {
  const code = cleanCode(b.code), kind = b.kind === 'flat' ? 'flat' : 'percent', value = Math.round(+b.value || 0);
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) throw new Error('Code: 3 to 24 letters or numbers, like DECASPORT20');
  if (kind === 'percent' ? !(value >= 1 && value <= 95) : !(value >= 1)) throw new Error(kind === 'percent' ? 'Percent off must be 1 to 95' : 'Amount off must be more than ₹0');
  const day = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
  let c = b.id ? db.hq.codes.find(x => x.id === b.id) : null; if (b.id && !c) throw new Error('Code not found');
  if (db.hq.codes.some(x => x.code === code && x !== c)) throw new Error('There is already a code ' + code);
  if (c && c.code !== code && (codeSales(c).length || Object.values(db.academies).some(a => a.refCode === c.code))) throw new Error('This code was already used, so its name cannot change. Make a new code instead.');
  const isNew = !c; if (!c) { c = { id: C.id('dc'), createdAt: Date.now() }; db.hq.codes.unshift(c); }
  Object.assign(c, { code, kind, value, plans: (Array.isArray(b.plans) ? b.plans : []).filter(p => p === 'monthly' || p === 'yearly'), from: day(b.from), until: day(b.until), maxUses: Math.max(0, Math.round(+b.maxUses || 0)), note: String(b.note || '').slice(0, 120), active: b.active !== false, updatedAt: Date.now() });
  hqLog(`${isNew ? 'Made' : 'Changed'} discount code ${code}: ${codeLabel(c)}${c.active ? '' : ' (off)'}`); return c;
}
function applyPaid(aid, plan, amt, paymentId, orderId, code, list) {
  if (own(db.payments, paymentId)) return db.payments[paymentId];
  const ac = db.academies[aid]; if (!ac) return null;
  C.applyPlan(ac, plan, Date.now());
  const sale = recordSale(ac, plan, amt, 'Razorpay', paymentId);
  if (code) { sale.code = cleanCode(code); sale.discount = Math.max(0, Math.round(+list || 0) - amt); sale.list = Math.round(+list || amt); }
  db.payments[paymentId] = { aid, plan, amt, orderId, at: Date.now(), sale: sale.id };
  hqLog(`${ac.name} paid ₹${amt.toLocaleString('en-IN')} for ${plan} (Razorpay ${paymentId})${sale.code ? ', code ' + sale.code : ''}`); A.server(ac.vid, 'paid', { n: ac.name, id: ac.id, amt });
  planOnMail(ac, 'paid', amt, sale.id, sale);
  save(); ping(aid); return db.payments[paymentId];
}
function rzp(method, p, payload) {
  const { keyId, keySecret } = db.hq.settings.razorpay;
  return new Promise((ok, no) => {
    const data = payload ? JSON.stringify(payload) : '';
    const T = new URL(process.env.RAZORPAY_API || 'https://api.razorpay.com'); // RAZORPAY_API only for tests
    const r = (T.protocol === 'http:' ? http : https).request({ host: T.hostname, port: T.port || undefined, path: '/v1' + p, method, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data), authorization: 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64') } }, res => { let s = ''; res.on('data', c => s += c); res.on('end', () => { let j = {}; try { j = JSON.parse(s); } catch (_) {} if (res.statusCode >= 300) no(new Error((j.error && j.error.description) || 'Razorpay error')); else ok(j); }); });
    r.on('error', no); r.end(data);
  });
}

/* ---------------- brand ads + tournament listings (lib/promo.js): owners and managers only, never parents ---------------- */
const DET = require('./lib/details.js')({ db, C, BASE, env, save, ping, escH, own, DATA, logoUrl }); // missing player details: WhatsApp link + form (1.18.0)
const VER = require('./lib/verify.js')({ db, DATA, BASE, mail, save, hqLog, escH, acsOf: email => Object.values(db.academies).filter(ac => !ac.demo && (ac.admins || []).some(uid => db.users[uid] && String(db.users[uid].email || '').toLowerCase() === email)).map(ac => ac.name).slice(0, 5) }); // optional Verified badge (1.17.0)
const PROMO = require('./lib/promo.js')({ db, C, BASE, mail, save, hqLog, escH, push, rzp, VER, acMailHtml });
MKE.setPromo(ac => PROMO.digestItems(ac));
setInterval(() => { try { const h = +new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(11, 13); if (h >= 10 && h < 20) PROMO.pushTick(); } catch (e) { console.error('promo push', e.message); } }, Number(process.env.PROMO_TICK_MS) || 30 * 60e3);

/* ---------------- monthly auto-debit (Razorpay Subscriptions: UPI AutoPay or card e-mandate) ----------------
   The owner turns it on once in Settings & plan. Razorpay then takes the monthly price every month: base plan + extra sports
   (C.planPrice). Yearly stays a one-time payment. We email the owner AP_REMIND_DAYS days before every debit with a turn-off link.
   The owner, Veyra HQ, or that link can turn it off. When sports change, the amount is updated before the next debit
   (card mandates), or the owner is asked to approve the new amount (UPI mandates have a fixed amount).
   Works without webhooks: live subscriptions are read from Razorpay every 6 hours. */
const AP_LIVE = ['authenticated', 'active', 'pending', 'paused'], AP_REMIND_DAYS = 3;
const apOn = C.apOn;
const apNeed = ac => C.planPrice(ac, 'monthly', db.hq.plans).total;
const secMs = x => x ? Number(x) * 1000 : null;
const apErr = m => Object.assign(new Error(m), { code: 400 });
const inrT = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const fullD = ms => C.T.full(C.T.date(ms));
const apView = ac => C.apView(ac, db.hq.plans);
async function apPlanId(amount) {
  const R = db.hq.settings.razorpay; db.hq.rzpPlans = db.hq.rzpPlans || {};
  const k = R.keyId + ':' + amount; if (db.hq.rzpPlans[k]) return db.hq.rzpPlans[k];
  const pl = await rzp('POST', '/plans', { period: 'monthly', interval: 1, item: { name: 'Veyra Academy Monthly', amount: Math.round(amount * 100), currency: 'INR', description: 'Monthly plan with auto-debit' }, notes: { product: 'academy' } });
  db.hq.rzpPlans[k] = pl.id; save(); return pl.id;
}
// Step 1: make the subscription. First debit when the trial or current plan ends (if over a day away), else now.
// If auto-debit is on but the amount must change (extra sport added, UPI mandate), this makes a new one that starts at the next debit.
async function apStart(ac, usr) {
  const R = db.hq.settings.razorpay; if (!R.keyId || !R.keySecret) throw apErr('Online payment is not switched on yet. Email marketing@veyracreatives.com.');
  if (ac.suspended) throw apErr('This academy is paused. Please email marketing@veyracreatives.com.');
  const a = ac.autopay, amount = apNeed(ac), replace = apOn(ac);
  if (replace && !(a.needAmount && a.needAmount !== a.amount)) throw apErr('Auto-debit is already on');
  const until = replace && a.chargeAt ? a.chargeAt : C.planActive(ac, Date.now()) ? ac.plan.until : 0;
  const startAt = until > Date.now() + DAY ? Math.floor(until / 1000) : null;
  const planId = await apPlanId(amount);
  const sub = await rzp('POST', '/subscriptions', Object.assign({ plan_id: planId, total_count: 120, quantity: 1, customer_notify: 1, notes: { aid: ac.id, academy: ac.name.slice(0, 200), product: 'academy' } }, startAt ? { start_at: startAt } : {}));
  const n = { subId: sub.id, status: sub.status || 'created', amount, planId, startAt: startAt ? startAt * 1000 : null, chargeAt: secMs(sub.charge_at) || (startAt ? startAt * 1000 : null), paidCount: 0, applied: [], createdAt: Date.now(), log: [{ at: Date.now(), what: 'created' }] };
  if (replace) a.next = n; else ac.autopay = Object.assign(n, { log: n.log.concat(a && a.log ? a.log : []).slice(0, 30) });
  save();
  return { keyId: R.keyId, subscriptionId: sub.id, amount, startAt: n.startAt, replace, description: `Monthly plan, auto-debit ${inrT(amount)} a month · ${ac.name}`, name: usr ? usr.name : '', email: usr ? usr.email : '' };
}
// Step 2: checkout finished. Signature = HMAC_SHA256(payment_id + "|" + subscription_id, key_secret)
async function apVerify(ac, b) {
  const R = db.hq.settings.razorpay, a = ac.autopay; const sid = String(b.razorpay_subscription_id || '');
  if (!a || !(a.subId === sid || (a.next && a.next.subId === sid))) throw apErr('Auto-debit not found. Please try again.');
  const exp = crypto.createHmac('sha256', R.keySecret).update(String(b.razorpay_payment_id || '') + '|' + sid).digest('hex');
  if (!safeEq(exp, b.razorpay_signature)) throw apErr('We could not confirm the auto-debit. If money was taken, it is applied within a few minutes, or refunded.');
  if (a.next && a.next.subId === sid) { // the new amount is approved: stop the old mandate, keep the new one
    const old = a.subId; try { await rzp('POST', '/subscriptions/' + encodeURIComponent(old) + '/cancel', { cancel_at_cycle_end: 0 }); } catch (e) { console.error('autopay cancel old', e.message); }
    Object.assign(a, a.next, { applied: (a.applied || []).concat(a.next.applied || []), status: 'authenticated', log: [{ at: Date.now(), what: 'amount approved ' + a.next.amount }].concat(a.log || []).slice(0, 30) }); delete a.next; a.needAmount = null; a.remindedFor = null;
    hqLog(`${ac.name} approved the new auto-debit amount ${inrT(a.amount)}`); save(); ping(ac.id);
    apMail(ac, 'on'); return a;
  }
  if (a.status === 'created') apStatus(ac, 'authenticated');
  try { await apSync(ac); } catch (e) { console.error('autopay sync', e.message); }
  return a;
}
function apStatus(ac, st, by) {
  const a = ac.autopay; if (!a || !st || a.status === st) return;
  const was = a.status; a.status = st; a.log = [{ at: Date.now(), what: st, by: by || '' }].concat(a.log || []).slice(0, 30);
  if ((st === 'authenticated' || st === 'active') && !a.activatedAt) { a.activatedAt = Date.now(); hqLog(`${ac.name} turned on monthly auto-debit (${inrT(a.amount)})`); apMail(ac, 'on'); }
  if (st === 'halted' && was !== 'halted') { hqLog(`${ac.name}: auto-debit stopped, debits failed`); apMail(ac, 'halted'); }
  if (st === 'cancelled' && !a.offAt) { a.offAt = Date.now(); a.offBy = by || 'razorpay'; }
  ac.v = (ac.v || 0) + 1; save(); ping(ac.id);
}
// One monthly debit went through: same as paying for a month (sale, receipt email), and the plan never ends before the next debit
function apCharge(ac, pe, nextSec) {
  const a = ac.autopay, pid = String(pe.id || ''); if (!a || !pid) return false;
  a.applied = a.applied || [];
  if (a.applied.includes(pid) || own(db.payments, pid)) return false;
  const amt = Math.round((Number(pe.amount) || 0) / 100); if (!(amt > 0)) return false;
  C.applyPlan(ac, 'monthly', Date.now());
  const nx = secMs(nextSec); if (nx && nx + DAY > ac.plan.until) ac.plan.until = nx + DAY;
  const sale = recordSale(ac, 'monthly', amt, 'Razorpay auto-debit', pid);
  db.payments[pid] = { aid: ac.id, plan: 'monthly', amt, orderId: pe.order_id || '', at: Date.now(), sale: sale.id, auto: a.subId };
  a.applied = [pid].concat(a.applied).slice(0, 200); a.lastChargeAt = Date.now(); a.remindedFor = null;
  hqLog(`${ac.name} auto-debit ₹${amt.toLocaleString('en-IN')} for monthly (Razorpay ${pid})`); A.server(ac.vid, 'paid', { n: ac.name, id: ac.id, amt });
  planOnMail(ac, 'paid', amt, sale.id); save(); ping(ac.id); return true;
}
async function apSync(ac) {
  const a = ac.autopay; if (!a || !a.subId || !db.hq.settings.razorpay.keySecret) return;
  const sub = await rzp('GET', '/subscriptions/' + encodeURIComponent(a.subId));
  a.lastSync = Date.now(); if (sub.charge_at) a.chargeAt = secMs(sub.charge_at);
  if ((Number(sub.paid_count) || 0) > (a.applied || []).length) {
    const inv = await rzp('GET', '/invoices?subscription_id=' + encodeURIComponent(a.subId) + '&count=100');
    for (const v of (inv.items || []).filter(x => x.status === 'paid' && x.payment_id).sort((x, y) => (x.paid_at || 0) - (y.paid_at || 0))) {
      let pe = { id: v.payment_id, amount: v.amount_paid || v.amount, order_id: v.order_id };
      try { const pp = await rzp('GET', '/payments/' + encodeURIComponent(v.payment_id)); if (pp.status !== 'captured') continue; pe = pp; } catch (_) {}
      apCharge(ac, pe, sub.charge_at);
    }
  }
  a.paidCount = Number(sub.paid_count) || a.paidCount || 0;
  if (!(sub.status === 'created' && a.status !== 'created')) apStatus(ac, sub.status);
  save();
}
async function apOff(ac, by) {
  const a = ac.autopay; if (!a || !a.subId) throw apErr('Auto-debit is not on');
  const subs = [a.subId].concat(a.next ? [a.next.subId] : []);
  if (!['cancelled', 'completed', 'expired'].includes(a.status)) {
    if (!db.hq.settings.razorpay.keySecret) throw apErr('Online payment is not set up. Email marketing@veyracreatives.com.');
    try { const x = await rzp('POST', '/subscriptions/' + encodeURIComponent(a.subId) + '/cancel', { cancel_at_cycle_end: 0 }); a.status = x.status || 'cancelled'; }
    catch (e) { let x = null; try { x = await rzp('GET', '/subscriptions/' + encodeURIComponent(a.subId)); } catch (_) {} if (!x || !['cancelled', 'completed', 'expired'].includes(x.status)) throw apErr('Razorpay did not turn it off: ' + e.message); a.status = x.status; }
  }
  if (a.next) { try { await rzp('POST', '/subscriptions/' + encodeURIComponent(a.next.subId) + '/cancel', { cancel_at_cycle_end: 0 }); } catch (_) {} delete a.next; }
  const wasOn = !a.offAt; a.status = ['completed', 'expired'].includes(a.status) ? a.status : 'cancelled';
  if (wasOn) { a.offAt = Date.now(); a.offBy = by; a.log = [{ at: Date.now(), what: 'off', by }].concat(a.log || []).slice(0, 30); hqLog(`${ac.name}: monthly auto-debit turned off (${by})`); }
  a.chargeAt = null; a.needAmount = null; ac.v = (ac.v || 0) + 1; save(); ping(ac.id);
  if (wasOn && a.activatedAt) apMail(ac, 'off');
  return a;
}
const apOffLink = ac => `${BASE}/autopay/off?t=${encodeURIComponent(signAp(ac.id + '|' + ac.autopay.subId))}`;
function signAp(v) { db.hq.apSecret = db.hq.apSecret || crypto.randomBytes(24).toString('hex'); return 'apoff|' + v + '.' + crypto.createHmac('sha256', db.hq.apSecret).update('apoff|' + v).digest('base64url'); }
function apToken(t) { t = String(t || ''); const i = t.lastIndexOf('.'); if (i < 0 || !db.hq.apSecret) return null; const v = t.slice(0, i); if (!safeEq(crypto.createHmac('sha256', db.hq.apSecret).update(v).digest('base64url'), t.slice(i + 1))) return null; const [k, aid, sub] = v.split('|'); const ac = k === 'apoff' && own(db.academies, aid); return ac ? { ac, sub } : null; }
function apMail(ac, kind) {
  const o = ownerOf(ac), a = ac.autopay; if (!o || !o.email || !a) return Promise.resolve(false);
  const amt = inrT(kind === 'approve' ? a.needAmount : a.amount), when = a.chargeAt ? fullD(a.chargeAt) : '', pr = C.planPrice(ac, 'monthly', db.hq.plans);
  let subj, lead, off = false;
  if (kind === 'remind') { subj = `${amt} will be auto-debited on ${when}: Veyra Academy`; lead = `This is a reminder that your Veyra Academy Monthly plan for ${ac.name} renews automatically. ${amt} will be debited on ${when} by the UPI AutoPay or card you set up. You don't need to do anything.`; off = true; }
  else if (kind === 'on') { subj = 'Auto-debit is on: Veyra Academy Monthly plan'; lead = `Auto-debit is now on for ${ac.name}. ${amt} is debited every month${when ? `, next on ${when}` : ''}. We email you ${AP_REMIND_DAYS} days before every debit.`; off = true; }
  else if (kind === 'changed') { subj = `Your auto-debit is now ${amt} a month: Veyra Academy`; lead = `You now run ${pr.sports} sports at ${ac.name}, so your monthly plan is ${pr.text} = ${amt}. From the next debit${when ? ` on ${when}` : ''}, ${amt} will be taken.`; off = true; }
  else if (kind === 'approve') { subj = `Please approve your new monthly amount (${amt}): Veyra Academy`; lead = `You now run ${pr.sports} sports at ${ac.name}, so your monthly plan is ${pr.text} = ${amt}. Your bank needs you to approve the new amount once. Open Settings & plan in your admin and tap "Approve ${amt}". Until then, the old amount of ${inrT(a.amount)} is debited${when ? ` on ${when}` : ''}.`; off = true; }
  else if (kind === 'off') { subj = 'Auto-debit is off: Veyra Academy'; lead = `Auto-debit for ${ac.name} is now off. No more money will be taken. Your plan stays active until ${fullD(ac.plan.until)}. To keep going after that, pay from Settings & plan or turn auto-debit on again.`; }
  else if (kind === 'halted') { subj = 'Auto-debit failed: Veyra Academy'; lead = `We could not take the monthly payment for ${ac.name} after a few tries, so auto-debit has stopped. Please open Settings & plan and pay, or turn auto-debit on again with another UPI app or card.`; }
  else return Promise.resolve(false);
  const rows = [['Academy', ac.name], ['Plan', 'Monthly, auto-debit'], ['Amount', amt + ' a month' + (pr.extra && kind !== 'off' && kind !== 'halted' ? ` (${pr.text})` : '')]].concat(when && !['off', 'halted'].includes(kind) ? [['Next debit', when]] : []);
  const offUrl = off ? apOffLink(ac) : '';
  const text = `Hi ${o.name},\n\n${lead}\n\n${rows.map(([x, y]) => x + ': ' + y).join('\n')}\n\n${off ? `If you want to turn this off, click here: ${offUrl}\n\n` : ''}Open your admin: ${BASE}/#admin-setup\n\nNo GST is charged.\nVeyra Creative & Digital Lab`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;color:#14202e"><h2 style="margin:0 0 6px;color:#0B5EAA">${escH(subj.replace(/: Veyra Academy.*$/, ''))}</h2><p>Hi ${escH(o.name)},</p><p style="line-height:1.5">${escH(lead)}</p>`
    + `<table style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([x, y], i) => `<tr><td style="padding:6px 0;color:#5b6b7c;${i ? 'border-top:1px solid #eee' : ''}">${escH(x)}</td><td style="padding:6px 0;font-weight:bold;${i ? 'border-top:1px solid #eee' : ''}">${escH(y)}</td></tr>`).join('')}</table>`
    + `<p style="margin:18px 0"><a href="${BASE}/#admin-setup" style="display:inline-block;background:#0B5EAA;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${kind === 'approve' ? 'Approve ' + escH(amt) : 'Open my admin'}</a></p>`
    + (off ? `<p style="background:#E8F1FB;border-radius:10px;padding:12px 14px;font-size:14px">If you want to turn this off, <a href="${escH(offUrl)}" style="color:#0B5EAA;font-weight:bold">click here</a>. You can also turn it off in your admin: Settings &amp; plan.</p>` : '')
    + `<p style="color:#5b6b7c;font-size:13px">No GST is charged. Need help? Just reply to this email, or write to marketing@veyracreatives.com.<br>Veyra Creative &amp; Digital Lab</p></div>`;
  return mail(o.email, subj, text, html).then(ok => { if (ok) { a.mails = [{ at: Date.now(), kind }].concat(a.mails || []).slice(0, 30); save(); } return ok; });
}
// The amount must follow the sports: try to change the plan on Razorpay (works for card mandates); if not allowed, ask the owner to approve.
async function apReprice(ac) {
  const a = ac.autopay, need = apNeed(ac); if (!apOn(ac)) return;
  if (need === a.amount) { if (a.needAmount || a.repriceFor) { a.needAmount = null; a.repriceFor = null; save(); ping(ac.id); } return; }
  if (a.repriceFor === need) return;
  a.repriceFor = need;
  try {
    const planId = await apPlanId(need);
    await rzp('PATCH', '/subscriptions/' + encodeURIComponent(a.subId), { plan_id: planId, schedule_change_at: 'cycle_end', customer_notify: 1 });
    a.log = [{ at: Date.now(), what: `amount ${a.amount} → ${need}` }].concat(a.log || []).slice(0, 30);
    a.amount = need; a.planId = planId; a.needAmount = null; a.remindedFor = null; hqLog(`${ac.name}: auto-debit changed to ${inrT(need)} (sports changed)`); save(); ping(ac.id); apMail(ac, 'changed');
  } catch (e) {
    a.needAmount = need; hqLog(`${ac.name}: auto-debit needs the owner to approve ${inrT(need)} (${e.message})`); save(); ping(ac.id); apMail(ac, 'approve');
  }
}
let apBusy = false;
async function apTick() {
  if (apBusy || !db.hq.settings.razorpay.keySecret) return; apBusy = true;
  try {
    for (const ac of Object.values(db.academies)) {
      const a = ac.autopay; if (!a || !a.subId || ['cancelled', 'completed', 'expired'].includes(a.status)) continue;
      if (a.status === 'created' && Date.now() - a.createdAt > 3 * DAY) continue;
      if (!a.lastSync || Date.now() - a.lastSync > 6 * 3600e3) { try { await apSync(ac); } catch (e) { console.error('autopay sync', ac.name, e.message); } }
      if (!apOn(ac) || ac.suspended) continue;
      try { await apReprice(ac); } catch (e) { console.error('autopay reprice', e.message); }
      const left = (a.chargeAt || 0) - Date.now();
      if (a.chargeAt && left > 0 && left <= AP_REMIND_DAYS * DAY && a.remindedFor !== a.chargeAt) { if (await apMail(ac, 'remind')) { a.remindedFor = a.chargeAt; a.remindedAt = Date.now(); save(); } }
    }
  } finally { apBusy = false; }
}
{ const ms = Number(process.env.AP_TICK_MS) || 0; setTimeout(() => apTick().catch(() => {}), ms || 90e3); setInterval(() => apTick().catch(() => {}), ms || 3600e3); }
function apPage(title, body) {
  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escH(title)} · Veyra Academy</title><style>body{font:16px/1.5 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F4F6FA;color:#14202e;margin:0;min-height:100vh;display:grid;place-items:center;padding:24px 16px;box-sizing:border-box}.c{width:100%;max-width:460px;background:#fff;border-radius:22px;padding:32px 28px;box-shadow:0 20px 60px rgba(11,40,80,.12);box-sizing:border-box}.b{font-weight:800;margin-bottom:20px;letter-spacing:.04em;color:#0B5EAA}h1{font-size:24px;margin:0 0 8px}p{color:#3d4b5c;margin:0 0 18px}.box{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;background:#F4F6FA;border-radius:14px;padding:14px 16px;margin-bottom:20px;font-size:15px}.box span{color:#6b7a8c}.box b{word-break:break-word}button,.btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;border:0;border-radius:14px;background:#0B5EAA;color:#fff;font:inherit;font-weight:700;cursor:pointer;text-decoration:none;box-sizing:border-box}.btn.l{background:#fff;color:#14202e;border:1.5px solid #dfe5ee;margin-top:10px}</style></head><body><div class="c"><div class="b">VEYRA ACADEMY</div>${body}</div></body></html>`;
}
function googleCheck(credential) {
  return new Promise((ok, no) => {
    https.get('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), res => { let s = ''; res.on('data', c => s += c); res.on('end', () => { try { const j = JSON.parse(s); if (res.statusCode !== 200) return no(new Error('Google sign-in failed')); if (j.aud !== db.hq.settings.googleClientId) return no(new Error('Google sign-in is not set up for this site')); if (String(j.email_verified) !== 'true') return no(new Error('Your Google email is not verified')); ok(j); } catch (e) { no(new Error('Google sign-in failed')); } }); }).on('error', () => no(new Error('Could not reach Google')));
  });
}

/* ---------------- pages ---------------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.webp': 'image/webp', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
const VERSION = require('./package.json').version;
function cfg(mode) { const p = db.hq.plans; return { mode, plans: p, googleClientId: mode === 'live' ? db.hq.settings.googleClientId : '', razorpayKeyId: db.hq.settings.razorpay.keyId, mail: mailOn(), demoBase: mode === 'live' ? '/demo' : '', hosted: true, version: VERSION, winapp: WIN.release.version, promo: (() => { const m = PROMO.P(); return Object.assign({ basicFree: m.basicFree }, m.prices); })() }; }
function page(mode) {
  const p = db.hq.plans; const c = cfg(mode);
  let h = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
  h = h.replace(/{{TRIAL}}/g, p.trial).replace(/{{MONTHLY_F}}/g, p.monthly.toLocaleString('en-IN')).replace(/{{YEARLY_F}}/g, p.yearly.toLocaleString('en-IN')).replace(/{{MONTHLY}}/g, p.monthly).replace(/{{YEARLY}}/g, p.yearly).replace(/{{URL}}/g, BASE);
  const V = db.hq.settings.seo.verify; const metas = (mode === 'live' && V.google ? `<meta name="google-site-verification" content="${String(V.google).replace(/[^\w-]/g, '')}">` : '') + (mode === 'live' && V.bing ? `<meta name="msvalidate.01" content="${String(V.bing).replace(/[^\w-]/g, '')}">` : '');
  h = h.replace('<!--CFG-->', `${metas}<script>if(/Windows NT/.test(navigator.userAgent)&&!/VeyraAcademyWindows/.test(navigator.userAgent))document.documentElement.classList.add('is-win')</script><script>window.VF_CFG=${JSON.stringify(c).replace(/</g, '\\u003c')}</script><script src="/va.js?v=${VERSION}" defer></script>`);
  h = h.replace(/(href|src)="(style\.css|app\.css|core\.js|icons\.js|landing\.js|tour\.js|app\.js)"/g, `$1="/$2?v=${VERSION}"`);
  h = h.replace('<!--LD-->', mode === 'live' ? L.ld(c, BASE) : '');
  if (mode === 'live') h = h.replace('<!--LANDING-->', L.render(c, globalThis.IC));
  else h = h.replace('<meta name="description"', '<meta name="robots" content="noindex"><meta name="description"');
  return h;
}
function staticFile(res, rel) {
  if (/^(hq\.html|hq\.js|hq\.css|hq-market\.js|index\.html)$|^hq-assets\//.test(rel)) return false; // HQ screens live only in the HQ Windows app
  const f = path.normalize(path.join(PUB, rel)); if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return false;
  const ext = path.extname(f); const long = /\.(png|svg|css|js|webp)$/.test(ext) && rel !== 'sw.js';
  send(res, 200, fs.readFileSync(f), MIME[ext] || 'application/octet-stream', { 'cache-control': long ? 'public, max-age=86400' : 'no-cache' }); return true;
}

/* ---------------- daily jobs: reminders at 9 AM, trial emails, backups ---------------- */
let lastRun = '';
function daily() {
  const now = Date.now(), today = C.T.date(now), hr = new Date(now + 19800000).getUTCHours();
  backup();
  if (hr < 9 || lastRun === today) return; lastRun = today;
  for (const ac of Object.values(db.academies)) {
    if (!C.planActive(ac, now)) continue;
    const R = ac.settings.rules; ac.autoDone = ac.autoDone || {}; if (ac.autoDone[today]) continue; ac.autoDone[today] = 1;
    const ctx = { uid: 'system', role: 'admin', sid: '', name: ac.name, now };
    ac.players.filter(p => !p.left).forEach(p => {
      const open = C.openBills(ac, p, today).filter(b => b.st !== 'verify' && (b.old || !C.backMonth(ac, b.m))); if (!open.length) return; /* 1.22.0: months before joining Veyra never trigger automatic reminders */
      const b = open[0]; const dd = Math.round((Date.parse(today) - Date.parse(b.due)) / DAY);
      const fire = (R.before && dd === -3) || (R.due && dd === 0) || (R.after && dd === 3) || (R.weekly && dd > 3 && (dd - 3) % 7 === 0);
      if (!fire) return;
      try { C.act(ac, ctx, 'fee.remind', { pid: p.id }, env); } catch (_) {}
    });
    const owner = db.users[(ac.admins || [])[0]]; const left = Math.ceil((ac.plan.until - now) / DAY);
    if (owner && !apOn(ac) && [3, 1, 0].includes(left)) { // service email: always sent, also to academies that stopped tips
      const tr = ac.plan.type === 'trial', subj = left ? `Your Veyra Academy ${tr ? 'trial' : 'plan'} ends in ${left} day${left === 1 ? '' : 's'}` : `Your Veyra Academy ${tr ? 'trial' : 'plan'} ends today`;
      const pm = C.planPrice(ac, 'monthly', db.hq.plans), py = C.planPrice(ac, 'yearly', db.hq.plans), sp = C.sportsText(ac);
      const lead = `Pick a plan to keep ${ac.name} running for ${sp}. Everything you set up stays: players, batches, fees and records.`;
      const eo = {}; MKE.logExternal(ac, 'remind', subj, owner.email, mail(owner.email, subj, `Hi ${owner.name},\n\n${lead}\n\nPick a plan: ${BASE}/#admin-setup\nMonthly ₹${pm.total.toLocaleString('en-IN')} or yearly ₹${py.total.toLocaleString('en-IN')}${pm.extra ? ` (includes your ${C.sportsUsed(ac).length} sports)` : ''}. No GST. Your data is always kept.\n`,
        planHtml(subj, `Hi ${escH(owner.name)},<br>${escH(lead)}`, [['Academy', ac.name], ['Sports', sp], ['Monthly plan', inrT(pm.total)], ['Yearly plan', inrT(py.total)], [tr ? 'Trial ends' : 'Plan ends', fullD(ac.plan.until)]], '', 'Pick my plan'), { errOut: eo }), eo);
    }
    ping(ac.id);
  }
  save();
  try { MKE.daily(now); } catch (e) { console.error('mk daily', e.message); }
}
setInterval(daily, 30 * 60 * 1000); setTimeout(daily, 5000);

/* ---------------- HQ ---------------- */
function hqToken(req) { return String(req.headers['x-hq-token'] || '') || cookies(req).vfhq; }
function hqSession(req) { const t = hqToken(req); const s = own(db.hq.hqSessions, t); if (!s || s.exp < Date.now()) return null; s.exp = Date.now() + 30 * 60 * 1000; return s; }
function hqState() {
  const now = Date.now();
  const acs = Object.values(db.academies).map(ac => { const owner = db.users[(ac.admins || [])[0]] || {}; return { id: ac.id, name: ac.name, place: ac.place, sport: C.sportsText(ac) + (C.sportsUsed(ac).length > 1 ? ` · ${C.sportsUsed(ac).length} sports, next bill ₹${C.planPrice(ac, ac.plan.type === 'yearly' ? 'yearly' : 'monthly', db.hq.plans).total.toLocaleString('en-IN')}${ac.plan.type !== 'trial' ? ` (paid for ${ac.plan.sports || 1})` : ''}` : ''), plan: ac.plan.type, until: ac.plan.until, active: C.planActive(ac, now), suspended: !!ac.suspended, freeMatch: !!ac.freeMatch, players: ac.players.filter(p => !p.left).length, staff: ac.staff.length, batches: ac.batches.length, createdAt: ac.createdAt, owner: owner.name || '', email: owner.email || '', lastActive: ac.updatedAt || ac.createdAt, autopay: apView(ac), refCode: ac.refCode || '', details: DET.counts(ac), logo: logoUrl(ac), price: { monthly: C.planPrice(ac, 'monthly', db.hq.plans).total, yearly: C.planPrice(ac, 'yearly', db.hq.plans).total } }; }).sort((a, b) => b.createdAt - a.createdAt);
  const s = db.hq.settings;
  return { academies: acs, sales: db.hq.sales.slice(0, 500), keys: db.hq.keys, codes: db.hq.codes.map(codeView), plans: db.hq.plans, activity: [WIN.line()].concat(db.hq.activity.slice(0, 100)), winapp: WIN.stats(), users: Object.keys(db.users).length,
    settings: { razorpay: { keyId: s.razorpay.keyId, hasSecret: !!s.razorpay.keySecret, hasWebhook: !!s.razorpay.webhookSecret, webhookUrl: BASE + '/api/razorpay/webhook' }, googleClientId: s.googleClientId, smtp: { host: s.smtp.host, port: s.smtp.port, user: s.smtp.user, from: s.smtp.from, hasPass: !!s.smtp.pass }, seo: { google: !!s.seo.gsc.sa, bing: !!s.seo.bing.key } }, base: BASE, version: VERSION, features: ['visitors', 'users', 'seo', 'codes', 'emails', 'promo'], emails: MKE.summary(7), promo: (() => { const x = PROMO.state(); return { income: x.income, counts: x.counts }; })() };
}
function hqAct(p) {
  const T = C.T; const ac = p.aid && own(db.academies, p.aid);
  switch (p.type) {
    case 'plans.save': { const m = +p.monthly, y = +p.yearly, t = +p.trial; if (!(m > 0 && y > 0 && t >= 1 && t <= 60)) throw new Error('Check the prices'); const pts = Object.assign({}, (db.hq.plans || {}).points || {}); if (p.mPoints != null) pts.monthly = C.cleanPoints(p.mPoints); if (p.yPoints != null) pts.yearly = C.cleanPoints(p.yPoints); const ex = Object.assign({}, C.EXTRA_SPORT, (db.hq.plans || {}).extraSport || {}); if (p.extraMonthly != null && +p.extraMonthly >= 0) ex.monthly = Math.round(+p.extraMonthly); if (p.extraYearly != null && +p.extraYearly >= 0) ex.yearly = Math.round(+p.extraYearly); db.hq.plans = { monthly: Math.round(m), yearly: Math.round(y), trial: Math.round(t), points: pts, extraSport: ex }; hqLog(`Prices changed: ₹${m}/month, ₹${y}/year, ${t}-day trial`); return 'Prices saved. The website shows them now.'; }
    case 'key.make': { if (!C.PLAN_DAYS[p.plan]) throw new Error('Pick a plan'); const forName = String(p.forName || '').slice(0, 80);
      let email = String(p.email || '').trim().toLowerCase().slice(0, 120);
      if (email && !okEmail(email)) throw new Error('Check the email address');
      if (!email) { const m = Object.values(db.academies).find(a => a.name.trim().toLowerCase() === forName.trim().toLowerCase()); const o = ownerOf(m); if (o && o.email) email = o.email; }
      const code = C.mkKey(); const amt = p.paidBy && p.paidBy !== 'Free' ? Math.round(+p.amount || db.hq.plans[p.plan]) : 0;
      const k = { code, plan: p.plan, made: Date.now(), note: String(p.note || '').slice(0, 120), forName, paidBy: p.paidBy || '', email };
      db.hq.keys.unshift(k);
      if (amt) recordSale(null, p.plan, amt, 'Licence key · ' + p.paidBy, code), db.hq.sales[0].academy = String(forName || 'Key ' + code);
      hqLog(`Licence key ${code} made (${p.plan})`);
      if (!email) return { msg: 'Key made. No email added, so copy it or send it on WhatsApp.', code };
      if (!mailOn()) return { msg: 'Key made, but NOT emailed: fill in Settings > Email first. Copy it or send it on WhatsApp.', code, mailed: false };
      return keyMail(email, Object.assign({ amt }, k)).then(ok => { if (ok) { k.emailed = Date.now(); hqLog(`Key ${code} emailed to ${email}`); save(); } return { msg: ok ? `Key made and emailed to ${email}` : `Key made, but the email to ${email} failed. Check Settings > Email, then press Email again.`, code, mailed: ok }; }); }
    case 'key.mail': { const k = db.hq.keys.find(x => x.code === p.code); if (!k) throw new Error('Key not found'); const email = String(p.email || k.email || '').trim().toLowerCase(); if (!okEmail(email)) throw new Error('Add a correct email'); if (!mailOn()) throw new Error('Fill in Settings > Email first');
      k.email = email; return keyMail(email, k).then(ok => { if (!ok) throw new Error(`Email to ${email} failed. Check Settings > Email.`); k.emailed = Date.now(); hqLog(`Key ${k.code} emailed to ${email}`); save(); return `Key emailed to ${email}`; }); }
    case 'key.stop': { const k = db.hq.keys.find(x => x.code === p.code); if (!k) throw new Error('Key not found'); k.stopped = !k.stopped; hqLog(`Key ${k.code} ${k.stopped ? 'stopped' : 'restarted'}`); return k.stopped ? 'Key stopped. It cannot be used now.' : 'Key works again'; }
    case 'academy.shorten': { if (!ac) throw new Error('Academy not found'); const d = Math.max(1, Math.min(365, +p.days || 0)); if (!d) throw new Error('Pick the days'); ac.plan.until = Math.max(Date.now(), ac.plan.until - d * DAY); ac.v++; hqLog(`${ac.name}: removed ${d} days (added by mistake)`); ping(ac.id); return `Removed ${d} days. ${ac.name} now ends ${C.T.full(C.T.date(ac.plan.until))}.`; }
    case 'sale.undo': { const sale = db.hq.sales.find(x => x.id === p.id); if (!sale) throw new Error('Sale not found'); if (!String(sale.via || '').startsWith('Manual')) throw new Error('Only manual sales can be undone here. Refund Razorpay payments in Razorpay.');
      const a = sale.aid && db.academies[sale.aid]; let note = '';
      if (a && sale.prevPlan) { if (db.hq.sales.some(x => x.aid === sale.aid && x.at > sale.at && C.PLAN_DAYS[x.plan])) throw new Error('This academy paid again after this sale. Undo the newer sale first.'); a.plan = sale.prevPlan; a.v++; ping(a.id); note = ` ${a.name} is back to ${a.plan.type === 'trial' ? 'its trial' : 'its earlier plan'}, ending ${C.T.full(C.T.date(a.plan.until))}.`; }
      db.hq.sales = db.hq.sales.filter(x => x !== sale); db.hq.salesUndone = [Object.assign({}, sale, { undoneAt: Date.now() })].concat(db.hq.salesUndone || []).slice(0, 200);
      hqLog(`Sale ${sale.id} (${sale.academy}, ₹${sale.amt}) undone`); return `Sale ${sale.id} removed.${note}${a && sale.prevPlan ? ' Tell the owner the receipt email was a mistake.' : ''}`; }
    case 'academy.extend': { if (!ac) throw new Error('Academy not found'); const d = Math.max(1, Math.min(365, +p.days || 10)); ac.plan.until = Math.max(Date.now(), ac.plan.until) + d * DAY; ac.v++; hqLog(`${ac.name}: added ${d} days`); ping(ac.id); return planOnMail(ac, 'days').then(ok => `Added ${d} days to ${ac.name}${ok ? '. Owner emailed.' : ''}`); }
    case 'code.save': { const c = codeSave(p.item || {}); return { msg: `Code ${c.code} saved`, code: codeView(c) }; }
    case 'code.delete': { const c = db.hq.codes.find(x => x.id === p.id); if (!c) throw new Error('Code not found'); if (codeSales(c).length || Object.values(db.academies).some(a => a.refCode === c.code)) throw new Error('This code already brought sign-ups or sales, so it is kept for your records. Turn it off instead.'); db.hq.codes = db.hq.codes.filter(x => x !== c); hqLog(`Deleted discount code ${c.code}`); return 'Code deleted'; }
    case 'academy.paid': { if (!ac) throw new Error('Academy not found'); if (!C.PLAN_DAYS[p.plan]) throw new Error('Pick a plan'); const pr = C.planPrice(ac, p.plan, db.hq.plans);
      let dc = null; if (cleanCode(p.dcode)) { const v = planCodeCheck(p.dcode, p.plan); if (v.error) throw new Error(v.error); dc = v.c; }
      const amt = Math.round(+p.amount || pr.total - (dc ? codeOff(dc, pr.total) : 0)); const prevPlan = JSON.parse(JSON.stringify(ac.plan)); C.applyPlan(ac, p.plan, Date.now()); A.server(ac.vid, 'paid', { n: ac.name, id: ac.id, amt }); const sale = recordSale(ac, p.plan, amt, 'Manual · ' + (p.via || 'UPI'));
      sale.prevPlan = prevPlan; if (dc) { sale.code = dc.code; sale.list = pr.total; sale.discount = Math.max(0, pr.total - amt); } hqLog(`${ac.name} marked paid (${p.plan})${dc ? ', code ' + dc.code : ''}`); ping(ac.id);
      return planOnMail(ac, 'paid', amt, sale.id, sale).then(ok => `${ac.name} is on the ${p.plan} plan for ₹${amt.toLocaleString('en-IN')}${pr.extra ? ` (${pr.text})` : ''}${ok ? '. Owner emailed the receipt.' : mailOn() ? '. Email to the owner failed (see Activity).' : '. No email sent: fill in Settings > Email.'}`); }
    case 'academy.autopayOff': { if (!ac) throw new Error('Academy not found'); return apOff(ac, 'Veyra HQ').then(() => `Auto-debit turned off for ${ac.name}. The owner gets an email.`); }
    case 'academy.autopaySync': { if (!ac) throw new Error('Academy not found'); return apSync(ac).then(() => 'Checked with Razorpay'); }
    case 'academy.freeMatch': { if (!ac) throw new Error('Academy not found'); ac.freeMatch = !ac.freeMatch; hqLog(`${ac.name}: sponsor matching fee ${ac.freeMatch ? 'off (free)' : 'on'}`); return ac.freeMatch ? `Brands can now contact ${ac.name} for free` : `${ac.name} uses the normal matching fee again`; }
    case 'academy.suspend': { if (!ac) throw new Error('Academy not found'); ac.suspended = !ac.suspended; ac.v++; hqLog(`${ac.name} ${ac.suspended ? 'paused' : 'restored'}`); ping(ac.id); return ac.suspended ? `${ac.name} is paused` : `${ac.name} is back on`; }
    case 'sale.manual': { const amt = Math.round(+p.amount); if (!amt) throw new Error('Add the amount'); recordSale(ac || null, p.plan || 'other', amt, 'Manual · ' + (p.via || 'UPI')); if (!ac) db.hq.sales[0].academy = String(p.forName || 'Other'); hqLog(`Manual sale ₹${amt}`); return 'Sale added'; }
    case 'settings.save': { const s = db.hq.settings;
      if (p.razorpay) { if (p.razorpay.keyId != null) s.razorpay.keyId = String(p.razorpay.keyId).trim(); if (p.razorpay.keySecret) s.razorpay.keySecret = String(p.razorpay.keySecret).trim(); if (p.razorpay.webhookSecret) s.razorpay.webhookSecret = String(p.razorpay.webhookSecret).trim(); }
      if (p.googleClientId != null) s.googleClientId = String(p.googleClientId).trim();
      if (p.smtp) { ['host', 'user', 'from'].forEach(k => { if (p.smtp[k] != null) s.smtp[k] = String(p.smtp[k]).trim(); }); if (p.smtp.port) s.smtp.port = +p.smtp.port; if (p.smtp.pass) s.smtp.pass = String(p.smtp.pass); }
      hqLog('Settings changed'); return 'Saved'; }
    case 'password': { if (String(p.pw || '').length < 10) throw new Error('Use at least 10 characters'); db.hq.pw = hashPw(p.pw); db.hq.hqSessions = {}; hqLog('HQ password changed'); return 'HQ password changed. Log in again.'; }
    case 'mail.test': { if (!mailOn()) throw new Error('Fill in the email settings first'); const to = p.to || db.hq.settings.smtp.user; return mail(to, 'Veyra Academy test email', 'Email works.').then(ok => { if (!ok) throw new Error('Email failed. Check host, port, user and password.'); return 'Test email sent to ' + to; }); }
    default: throw new Error('Unknown action');
  }
}

/* ---------------- people, visitor stats and SEO for HQ ---------------- */
const BUILT = (() => { try { return fs.statSync(path.join(PUB, 'landing.js')).mtimeMs; } catch (_) { return Date.now(); } })();
function loggedIn(usr, via, vid) { usr.lastLogin = Date.now(); usr.logins = (usr.logins || 0) + 1; usr.lastVia = via; if (via === 'google') usr.google = true; vid = String(vid || '').replace(/[^\w-]/g, '').slice(0, 24); if (vid && !usr.vid) usr.vid = vid; if (vid) A.server(vid, 'login', { n: usr.name, x: usr.email, id: usr.id }); save(); }
function hqUsers() {
  const now = Date.now(); const out = [];
  for (const u of Object.values(db.users)) {
    const ms = db.mem.filter(m => m.uid === u.id);
    const roles = ms.map(m => { const ac = db.academies[m.aid] || {}; return { role: m.role, aid: m.aid, academy: ac.name || '', plan: ac.plan ? ac.plan.type : '', until: ac.plan ? ac.plan.until : 0, active: ac.plan ? C.planActive(ac, now) && !ac.suspended : false }; });
    const ft = u.vid ? A.first(u.vid) : null;
    out.push({ id: u.id, name: u.name, email: u.email, phone: u.phone || '', createdAt: u.createdAt, lastLogin: u.lastLogin || 0, seen: Math.max(u.seen || 0, u.lastLogin || 0), logins: u.logins || 0, signIn: u.google ? (u.lastVia === 'email' ? 'Google + email' : 'Google') : 'Email', roles, source: ft ? { src: ft.src, ref: ft.ref, utm: ft.utm, city: ft.ct, device: ft.dv, page: ft.p, first: ft.f } : null });
  }
  (db.hq.leads || []).forEach((l, i) => { if (!l.email || !userByEmail(l.email)) out.push({ id: 'lead-' + (l.email || i), name: l.name, email: l.email || '', phone: l.phone || '', createdAt: l.at, lastLogin: 0, seen: l.at, logins: 0, signIn: l.via === 'Enquiry' ? 'Enquiry form' + (l.academy ? ' · ' + l.academy : '') + (l.sport ? ' · ' + l.sport : '') : 'Google · sign-up not finished', roles: [], lead: true, source: null }); });
  return { users: out.sort((a, b) => b.createdAt - a.createdAt) };
}
function seoState() {
  const S = db.hq.settings.seo; const html = page('live');
  return { connected: { google: !!S.gsc.sa, bing: !!S.bing.key, psiKey: !!S.psi.key }, clientEmail: seo.clientEmail(), site: S.gsc.sa ? seo.site() : '', base: BASE, host: HOST_NAME, verify: S.verify,
    check: seo.check(html, SEO_WORDS), last: seo.last(), geo: A.geoReady() };
}
async function seoRun(b) {
  const S = db.hq.settings.seo;
  switch (b.what) {
    case 'save': {
      if (b.sa != null && String(b.sa).trim()) { let j; try { j = JSON.parse(b.sa); } catch (_) { throw new Error('That is not the JSON key file. Open the downloaded .json file and copy all of it.'); } if (!j.client_email || !j.private_key) throw new Error('This JSON has no client_email or private_key. Download a key for the service account (Keys > Add key > JSON).'); S.gsc.sa = JSON.stringify({ client_email: j.client_email, private_key: j.private_key }); }
      if (b.clearGoogle) S.gsc.sa = '';
      if (b.site != null) S.gsc.site = String(b.site).trim().slice(0, 200);
      if (b.bing != null && String(b.bing).trim()) S.bing.key = String(b.bing).trim().slice(0, 100); if (b.clearBing) S.bing.key = '';
      if (b.psi != null && String(b.psi).trim()) S.psi.key = String(b.psi).trim().slice(0, 100);
      if (b.vGoogle != null) S.verify.google = String(b.vGoogle).replace(/.*content="([^"]+)".*/, '$1').trim().slice(0, 100);
      if (b.vBing != null) S.verify.bing = String(b.vBing).replace(/.*content="([^"]+)".*/, '$1').trim().slice(0, 100);
      hqLog('SEO settings changed'); return { msg: 'Saved' };
    }
    case 'sites': return { sites: await seo.sites() };
    case 'google': return { google: await seo.google(b.days, b.force) };
    case 'sitemap': { const m = await seo.submitSitemap(); hqLog(m); return { msg: m }; }
    case 'inspect': return { inspect: await seo.inspect(b.url) };
    case 'backlinks': return { backlinks: await seo.backlinks(b.force) };
    case 'pagespeed': { const ps = await seo.pagespeed(b.strategy); return { pagespeed: ps, msg: ps.note || (Date.now() - ps.at > 120e3 ? 'Showing the last test from the past 12 hours, to save Google\'s daily limit.' : undefined) }; }
    default: throw new Error('Unknown action');
  }
}
/* SEO page per sport: /sports and /sports/<sport> (1.14.0). Built from the same sport rules the app uses. */
function sportsPage(k) {
  const P = db.hq.plans, keys = C.SPORT_ORDER.filter(x => x !== 'other');
  const head = (title, desc, canon) => `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(title)}</title><meta name="description" content="${escH(desc)}"><link rel="canonical" href="${BASE}${canon}">${(() => { const im = `${BASE}/og/${canon === '/sports' ? 'sports' : 'sport-' + canon.slice(8)}.png`; return `<meta property="og:type" content="website"><meta property="og:site_name" content="Veyra Academy"><meta property="og:locale" content="en_IN"><meta property="og:title" content="${escH(title)}"><meta property="og:description" content="${escH(desc)}"><meta property="og:url" content="${BASE}${canon}"><meta property="og:image" content="${im}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escH(title)}"><meta name="twitter:description" content="${escH(desc)}"><meta name="twitter:image" content="${im}">`; })()}<link rel="icon" href="/icon.svg?v=2" type="image/svg+xml"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,500..900&family=Inter:wght@400;600;700&display=swap"><link rel="stylesheet" href="/style.css?v=${VERSION}"><style>.doc{max-width:980px;margin:0 auto;padding:32px 16px 80px;display:grid;gap:22px;line-height:1.6}.doc h1{font:900 clamp(34px,6vw,56px)/1 var(--f-display);text-transform:uppercase;font-stretch:75%;margin:6px 0 0}.doc h2{font:800 22px/1.25 var(--f-body);margin:8px 0 0}.lead{font-size:18px;color:var(--ink-2);max-width:680px}.fx{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.fx div,.tile{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px 18px}.fx b{display:block;font-size:16px;margin-bottom:4px;color:var(--brand)}.fx p{margin:0;color:var(--ink-2);font-size:14.5px}.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.tile{display:grid;gap:4px;text-decoration:none;color:inherit}.tile b{font-size:17px}.tile small{color:var(--ink-3);font-size:13px;line-height:1.4}.tile:hover{border-color:var(--brand)}.cta{display:flex;flex-wrap:wrap;gap:10px}.cta a{display:inline-flex;align-items:center;min-height:46px;padding:0 20px;border-radius:12px;font-weight:700;text-decoration:none}.cta .p{background:var(--brand);color:#fff}.cta .g{border:1px solid var(--line);color:var(--ink);background:#fff}.chips{display:flex;flex-wrap:wrap;gap:8px;padding:0;margin:0;list-style:none}.chips li{background:var(--wash);border-radius:999px;padding:6px 12px;font-size:14px}.back{font-weight:600;color:var(--brand);text-decoration:none}@media (max-width:700px){.fx{grid-template-columns:1fr}}</style><script src="/va.js?v=${VERSION}" defer></script></head><body><main class="doc"><a class="back" href="/">← Back to website</a>`;
  const price = `₹${P.monthly.toLocaleString('en-IN')} a month or ₹${P.yearly.toLocaleString('en-IN')} a year, ${P.trial}-day free trial. No GST.`;
  if (!k) return head('Sports academy app for every sport | Veyra Academy', `Academy management for ${keys.length} sports in India: ${keys.slice(0, 8).map(x => C.SPORTS[x].name.toLowerCase()).join(', ')} and more. Attendance, UPI fees, levels, records and parent app.`, '/sports') +
    `<span class="eyebrow">Every sport</span><h1>One academy app, ${keys.length} sports</h1><p class="lead">Pick your sport and Veyra Academy uses its words, levels, records, drills and stats. Run more than one? Each batch picks its own sport. ${price}</p>
    <div class="tiles">${keys.map(x => `<a class="tile" href="/sports/${x}"><b>${C.SPORTS[x].em || ''} ${escH(C.SPORTS[x].name)}</b><small>${escH((L.SPORT_INTRO[x] || '').split('. ')[0])}</small></a>`).join('')}</div>
    <div class="cta"><a class="p" href="/#signup">Start free trial</a><a class="g" href="/demo">See the demo</a></div></main></body></html>`;
  const S = C.SPORTS[k], nm = S.name, fake = { sport: k, batches: [], otherName: '' }, pts = MKE.sportPoints(fake, k);
  const faq = [[`Is Veyra Academy made for ${nm.toLowerCase()} academies?`, `Yes. Pick ${nm} when you sign up and the app uses ${nm.toLowerCase()} levels, records, drills, stats and words like "${S.sub}". You can run other sports in other batches too.`], ['How do parents pay fees?', 'Parents pay to your academy\'s own UPI ID and paste the 12-digit transaction ID, or you record cash. You approve it and the receipt goes out. The money goes to your bank, not to us.'], ['What does it cost?', price]];
  const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage', name: `${nm} academy app`, url: `${BASE}/sports/${k}` }, { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] };
  return head(`${nm} academy management app | Veyra Academy`, `${nm} academy app for India: ${C.sportSpecials(k).slice(1, 4).join(', ').toLowerCase()}. Attendance, UPI fees, parent app. ${P.trial}-day free trial.`, `/sports/${k}`).replace('</head>', `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script></head>`) +
    `<span class="eyebrow">${S.em || ''} ${escH(nm)}</span><h1>${escH(nm)} academy app</h1><p class="lead">${escH(L.SPORT_INTRO[k] || '')} ${price}</p>
    <div class="cta"><a class="p" href="/?sport=${k}#signup">Start free trial for ${escH(nm.toLowerCase())}</a><a class="g" href="/demo">See the demo</a></div>
    <h2>Everything for ${escH(nm.toLowerCase())}</h2><div class="fx">${pts.map(([t, d]) => `<div><b>${escH(t)}</b><p>${escH(d)}</p></div>`).join('')}</div>
    <h2>Skills on the progress card</h2><ul class="chips">${S.skills.map(x => `<li>${escH(x)}</li>`).join('')}</ul>
    <h2>Ready-made drills</h2><ul class="chips">${S.drills.map(d => `<li>${escH(d[0])} · ${d[2]} min</li>`).join('')}</ul>
    <h2>Same for every sport</h2><p>Batches and attendance (also coach attendance), UPI and cash fees with receipts and reminders, player breaks, coach leave and salaries, tournaments, notices and offers, a parent app in English, हिंदी and मराठी, and automatic tips by email for ${escH(nm.toLowerCase())}.</p>
    <h2>Questions</h2>${faq.map(([q, a]) => `<details class="tile"><summary><b>${escH(q)}</b></summary><p>${escH(a)}</p></details>`).join('')}
    <h2>Other sports</h2><div class="tiles">${keys.filter(x => x !== k).map(x => `<a class="tile" href="/sports/${x}"><b>${C.SPORTS[x].em || ''} ${escH(C.SPORTS[x].name)}</b></a>`).join('')}</div>
    <p class="muted">Questions? <a href="mailto:marketing@veyracreatives.com">marketing@veyracreatives.com</a></p></main></body></html>`;
}
function termsPage() {
  const P = db.hq.plans, ex = k => C.extraFee(P, k);
  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Terms and conditions | Veyra Academy</title><meta name="description" content="Terms for Veyra Academy plans, extra sports, monthly auto-debit, cancellation and refunds."><link rel="canonical" href="${BASE}/terms"><link rel="stylesheet" href="/style.css"><style>main{max-width:760px;margin:0 auto;padding:40px 20px 80px;line-height:1.65}h1{font-size:34px;margin:12px 0 4px}h2{font-size:21px;margin:30px 0 8px}li{margin:6px 0}</style></head><body>
<main><a href="/" style="font-weight:600;color:var(--brand)">← Back to website</a><h1>Terms and conditions</h1><p class="muted">Last updated 2 December 2026. Veyra Academy is made by Veyra Creative &amp; Digital Lab ("we", "us"). By signing up or paying for a plan you agree to these terms.</p>
<h2>The service</h2><p>Veyra Academy helps sports academies run batches, players, attendance, fees, coaches, tournaments and parent communication, with apps for the owner, manager, coach and parent.</p>
<h2>Free trial and plans</h2><ul><li>New academies get a ${P.trial}-day free trial with every feature. No payment is needed for the trial.</li><li>After the trial you can buy the Monthly plan (₹${P.monthly.toLocaleString('en-IN')} a month) or the Yearly plan (₹${P.yearly.toLocaleString('en-IN')} a year). Prices may change for new payments; a change never affects time you have already paid for.</li><li>No GST is charged.</li><li>One plan is for one academy. You can run any number of batches, players, coaches and venues.</li></ul>
<h2 id="extra-sports">Extra sports</h2><ul><li>Your first sport is included in the plan. Each extra sport your batches run adds ₹${ex('monthly').toLocaleString('en-IN')} a month on the Monthly plan, or ₹${ex('yearly').toLocaleString('en-IN')} a year on the Yearly plan.</li><li>Sports are counted from your batches. If you add a sport while a plan is running, nothing is charged straight away: the extra sport is added to your next payment, combined into one bill.</li><li>The price for your academy is always shown in Settings &amp; plan before you pay.</li></ul>
<h2 id="auto-debit">Monthly auto-debit</h2><ul><li>You can choose to pay the Monthly plan by auto-debit (UPI AutoPay or a card e-mandate) through Razorpay. You approve it once in your UPI app or with your bank. The Yearly plan is always a one-time payment and is never debited automatically.</li><li>Auto-debit takes your monthly price (the plan plus any extra sports) every month on the same date. If you turn it on during your free trial or while a plan is still running, the first debit is on the day that trial or plan ends.</li><li>When you set it up, Razorpay may take a small check amount to confirm the mandate. It is refunded straight away.</li><li>We email you a reminder ${AP_REMIND_DAYS} days before every debit, with the amount, the date and a link to turn auto-debit off. Your bank or UPI app may also send its own notice.</li><li>If you add or remove a sport, the auto-debit amount changes from the next debit and we email you the new amount first. Some UPI mandates have a fixed amount: then we ask you to approve the new amount once in Settings &amp; plan, and until you do, the old amount is debited.</li><li>You can turn auto-debit off at any time: in Settings &amp; plan, from the link in any reminder email, or by writing to us. Once it is off, no more money is taken, and your plan stays active until the end of the time already paid for.</li><li>If a debit fails, Razorpay tries again over the next few days. If it still fails, auto-debit stops, we email you, and you can pay by hand or set it up again.</li><li>If we change the Monthly price, the new price applies to auto-debits only after we have told you by email at least 7 days before.</li></ul>
<h2>Cancellation and refunds</h2><ul><li>You can stop any time. A Monthly or Yearly plan stays active until the end of the period you paid for and is not renewed unless auto-debit is on.</li><li>Within 7 days of a payment (including a monthly auto-debit), if Veyra Academy does not work for you, write to us and we refund the full amount. Your plan is then stopped.</li><li>After 7 days, payments are not refundable. If you were charged twice or the wrong amount, we refund the extra in full.</li><li>Approved refunds go back to the account you paid from within 5 to 7 working days.</li></ul>
<h2 id="listings">Ads and tournament listings</h2><ul><li>Brands and tournament organisers can list on <a href="/advertise">/advertise</a> and <a href="/tournaments/list">/tournaments/list</a>. Veyra checks every listing before it shows and may refuse any listing.</li><li>Listings show only to academy owners and managers, never to parents, players or coaches. We never share academy or player data with advertisers; they see only total views and clicks. When an academy sends an "interested" request, the organiser gets that academy\'s name, contact name and email.</li><li>If we do not approve a paid listing, we refund it in full. Once a listing is live, the price is not refundable. No GST is charged.</li><li>The <a href="/verify">Verified badge</a> is optional. To get it, you confirm your email with a code and may share business documents, a website or Instagram page. Only the Veyra team sees the documents; they are used only to decide the badge, and we delete them on request. We may remove a badge if the details turn out to be wrong.</li><li>Coach job applications must include a coaching certificate (a photo or PDF, or a Veyra certificate number). Only the academy you apply to and the Veyra team can open it.</li></ul>
<h2>Your data</h2><p>Your academy's data belongs to you. You can download all of it from Settings at any time, and it is kept even when a plan ends. See the <a href="/privacy">privacy policy</a>.</p>
<h2>Fees from parents</h2><p>Parents pay their fees straight to the academy's own UPI ID. Veyra never holds or handles academy fee money and is not responsible for fees between an academy and its parents.</p>
<h2>Your responsibilities</h2><ul><li>Keep your login safe, and only add people who should see your academy's data.</li><li>You are responsible for the players' and parents' information you add, and for having their permission to store it.</li><li>Do not use the service for anything unlawful, or try to break, copy or resell it.</li></ul>
<h2>Availability and liability</h2><p>We work to keep Veyra Academy running at all times, but it may sometimes be unavailable for maintenance or reasons outside our control. We are not liable for indirect losses caused by downtime. Our total liability is limited to the amount you paid us in the last 12 months.</p>
<h2>Governing law</h2><p>These terms are governed by the laws of India. Courts in Mumbai, Maharashtra have jurisdiction.</p>
<h2>Contact</h2><p>Questions about these terms, auto-debit or refunds: <a href="mailto:marketing@veyracreatives.com">marketing@veyracreatives.com</a>.</p></main></body></html>`;
}
function privacyPage() {
  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacy policy | Veyra Academy</title><meta name="description" content="How Veyra Academy handles academy, coach, parent and visitor data. No data is sold. Contact marketing@veyracreatives.com."><link rel="canonical" href="${BASE}/privacy"><link rel="icon" href="/icon.svg?v=2" type="image/svg+xml"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,500..900&family=Inter:wght@400;600;700&display=swap"><link rel="stylesheet" href="/style.css?v=${VERSION}"><style>.doc{max-width:760px;margin:0 auto;padding:40px 16px 80px;display:grid;gap:18px;line-height:1.65}.doc h1{font:900 clamp(32px,6vw,48px)/1 var(--f-display);text-transform:uppercase;font-stretch:75%}.doc h2{font:700 19px/1.3 var(--f-body);margin-top:10px}.doc ul{padding-left:20px;display:grid;gap:6px}</style><script src="/va.js?v=${VERSION}" defer></script></head><body><main class="doc">
<a href="/" style="font-weight:600;color:var(--brand)">← Back to website</a><h1>Privacy policy</h1><p class="muted">Last updated ${new Date(BUILT).toISOString().slice(0, 10)}. Veyra Academy is made by Veyra Creatives, India.</p>
<h2>What academies put in the app</h2><p>Academy owners add batches, players, parents, coaches, attendance, fees and documents. This data belongs to the academy. We store it on our server in India to run the app, keep daily backups, and never sell it or use it for ads.</p>
<h2>Accounts</h2><p>For each login we keep the name, email, an optional phone number, a scrambled (hashed) password, when you signed up and when you last logged in. If you use Sign in with Google we only receive your name and email from Google.</p>
<h2>Missing details links</h2><p>An academy can send a family a private link on WhatsApp to fill in details it does not have yet, such as the parent's name, email, phone, the child's date of birth, an emergency contact, health notes, address, a photo or a birth certificate. The link works for one child only, for 30 days, and asks only for what is still empty, so it cannot change details the academy already has. What you send goes only to that academy. The academy can also share one link for everyone in a WhatsApp group; that link opens a child's form only after the family types the WhatsApp number the academy has and the child's first name. The academy can stop a link at any time.</p><h2>Verified badge and coach certificates</h2><p>If you ask for the optional Verified badge, we keep your email, the details you choose to share and any document you upload. Only the Veyra team sees them, only to decide the badge. Coaches who apply for a job upload a coaching certificate; only that academy's admin and the Veyra team can open it. Email marketing@veyracreatives.com to have them deleted.</p><h2>Website visit statistics</h2><p>To learn which parts of this website help academies, our own server counts visits. We do not use Google Analytics, Facebook Pixel or advertising cookies. What we record:</p>
<ul><li>a random visitor number kept in your browser (not a cookie, not linked to your name unless you sign up)</li><li>pages and sections viewed, buttons clicked, how long you stayed</li><li>the website that sent you (for example Google or Instagram)</li><li>phone, tablet or computer, the browser, and your approximate city, worked out from your internet address. The address itself is not saved.</li></ul>
<p>We never record what you type into forms. If you create an account, your visit history is linked to that account so we can see how academies found us. Visit records are deleted after 400 days. To stop being counted on a device, open <a href="/?notrack">${HOST_NAME}/?notrack</a> once.</p>
<h2>Payments</h2><p>Plan payments go through Razorpay. We do not see or store card or bank details. Parent fee payments go straight to each academy's own UPI ID.</p>
<h2>Emails</h2><p>We send emails needed to run your account, such as receipts, reminders and password resets. Academy owners also get short tips for the sports they run, a monthly report of their academy, greetings on festivals and sport days, and a fortnightly sport news and kit digest, which can include tournaments near them and offers from brands we have checked. Owners and managers may also see these tournaments and offers in their app, and at most one phone notification a week about them, which they can turn off. Every one of these emails has a link to stop them; receipts and plan reminders still come. To know if these tips are useful, we record when an email is opened or a link in it is clicked. Parents and players never get these emails.</p>
<h2>Your choices</h2><p>Academy owners can download all their data from Settings. To correct or delete your data, email <a href="mailto:marketing@veyracreatives.com">marketing@veyracreatives.com</a>.</p>
<p class="muted">City data: IP Geolocation by <a href="https://db-ip.com">DB-IP</a>.</p></main></body></html>`;
}

/* help guide (1.23.0): /guide, /guide/<slug>, /guide/search.json (lib/guide.js + lib/guide-content.js) */
const GUIDE = require('./lib/guide.js')({ BASE, VERSION, plans: () => db.hq.plans, extraFee: (P, k) => C.extraFee(P, k) });
/* ---------------- routes ---------------- */
/* ---------------- marketplace (lib/market.js, own storage in data/market/) ---------------- */
const MK = require('./lib/market.js').init({ DATA, BASE, C, VERSION, db: () => db, save, ping, mail, push, rzp, hqLog, session, hqSession, body, send, bad, limited, own, escH, safeEq, VER, logoUrl });
PROMO.setShell(MK.shell); // /advertise, /tournaments/list and their reports use the same site header and footer as the marketplace
WIN.init(path.join(DATA, 'downloads'), path.join(DATA, 'winapp.json'));
const server = http.createServer(async (req, res) => {
  // 1.20.1: a strange address (like //x:y) used to stop the whole server. Now it just gets "Bad address".
  let u; try { u = new URL(req.url, BASE); } catch (_) { try { u = new URL(BASE + '/' + String(req.url || '').replace(/^[/\\]+/, '')); } catch (__) { return send(res, 400, 'Bad address', MIME['.txt']); } }
  const p = u.pathname; const M = req.method;
  try {
    if (p === '/' || p === '/index.html') return send(res, 200, page('live'), MIME['.html'], { 'cache-control': 'no-cache' });
    if (p === '/demo' || p === '/demo/') return send(res, 200, page('demo'), MIME['.html'], { 'cache-control': 'no-cache', 'x-robots-tag': 'noindex' });
    /* Veyra HQ is a Windows app only (user, 2026-11-25). The website never serves it. */
    if (p === '/sw.js') return send(res, 200, fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8').replace('__VERSION__', VERSION), MIME['.js'], { 'cache-control': 'no-cache' });
    if (p === '/robots.txt') return send(res, 200, `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /demo\nDisallow: /d/\nSitemap: ${BASE}/sitemap.xml\n`, MIME['.txt']);
    if (p === '/sitemap.xml') { const lm = new Date(BUILT).toISOString().slice(0, 10); return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${BASE}/</loc><lastmod>${lm}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url><url><loc>${BASE}/sports</loc><lastmod>${lm}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>${C.SPORT_ORDER.filter(k => k !== 'other').map(k => `<url><loc>${BASE}/sports/${k}</loc><lastmod>${lm}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`).join('')}${GUIDE.sitemap().map(x => `<url><loc>${BASE}${x}</loc><lastmod>${lm}</lastmod><changefreq>monthly</changefreq><priority>${x === '/guide' ? '0.8' : '0.6'}</priority></url>`).join('')}<url><loc>${BASE}/advertise</loc><lastmod>${lm}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url><url><loc>${BASE}/tournaments/list</loc><lastmod>${lm}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url><url><loc>${BASE}/verify</loc><lastmod>${lm}</lastmod><changefreq>monthly</changefreq><priority>0.4</priority></url><url><loc>${BASE}/privacy</loc><lastmod>${lm}</lastmod><changefreq>yearly</changefreq><priority>0.3</priority></url><url><loc>${BASE}/terms</loc><lastmod>${lm}</lastmod><changefreq>yearly</changefreq><priority>0.3</priority></url>${MK.sitemap().map(x => `<url><loc>${BASE}${x}</loc><changefreq>daily</changefreq><priority>0.6</priority></url>`).join('')}</urlset>`, 'application/xml', { 'cache-control': 'public, max-age=3600' }); }
    if (p === '/autopay/off' && (M === 'GET' || M === 'POST')) { // "If you want to turn this off, click here" in auto-debit emails. GET only asks, the button POSTs.
      const html = (t, bd) => send(res, 200, apPage(t, bd), MIME['.html'], { 'cache-control': 'no-store' });
      const tk = u.searchParams.get('t') || '', T = apToken(tk);
      if (!T) return html('Link not valid', '<h1>This link is not valid</h1><p>Open Settings &amp; plan in your Veyra Academy admin to turn auto-debit off, or email marketing@veyracreatives.com.</p>');
      const ac = T.ac, a = ac.autopay;
      const box = `<div class="box"><span>Academy</span><b>${escH(ac.name)}</b><span>Auto-debit</span><b>${a ? inrT(a.amount) + ' a month' : '-'}</b>${a && apOn(ac) && a.chargeAt ? `<span>Next debit</span><b>${escH(fullD(a.chargeAt))}</b>` : ''}</div>`;
      if (!a || a.subId !== T.sub || !apOn(ac)) return html('Auto-debit is off', `<h1>Auto-debit is already off</h1><p>No more money will be taken for ${escH(ac.name)}.</p>${box}<a class="btn" href="${BASE}/#admin-setup">Open my admin</a>`);
      if (M === 'GET') return html('Turn off auto-debit', `<h1>Turn off auto-debit?</h1><p>No more money will be taken. Your plan stays active until ${escH(fullD(ac.plan.until))}. After that, you can pay from your admin when you want.</p>${box}<form method="post" action="/autopay/off?t=${encodeURIComponent(tk)}"><button>Turn off auto-debit</button></form><a class="btn l" href="${BASE}/#admin-setup">Keep it on</a>`);
      try { await apOff(ac, 'email link'); } catch (e) { return html('Could not turn off', `<h1>We could not turn it off</h1><p>${escH(e.message)}</p><p>Please try again in a minute, or email marketing@veyracreatives.com and we will do it for you.</p>`); }
      return html('Auto-debit is off', `<h1>Auto-debit is off</h1><p>Done. No more money will be taken for ${escH(ac.name)}. Your plan stays active until ${escH(fullD(ac.plan.until))}. We sent you an email to confirm.</p><a class="btn" href="${BASE}/#admin-setup">Open my admin</a>`);
    }
    if (p.startsWith('/logo/') && M === 'GET') { const ac = own(db.academies, p.slice(6)); if (!ac || !ac.logo || ac.logo.data) return send(res, 404, 'No logo', MIME['.txt']); let buf; try { buf = fs.readFileSync(path.join(LOGOS, ac.id)); } catch (_) { return send(res, 404, 'No logo', MIME['.txt']); } return send(res, 200, buf, ac.logo.type, { 'cache-control': u.searchParams.get('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=300', 'content-security-policy': "default-src 'none'", 'cross-origin-resource-policy': 'cross-origin' }); }
    if (p.startsWith('/d/') && M === 'GET') { if (limited(req, 'dpg', 120, 3600e3)) return send(res, 429, 'Too many tries. Wait a bit.', MIME['.txt']); return send(res, 200, DET.page(p.slice(3).replace(/\/$/, '')), MIME['.html'], { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' }); }
    if (p.startsWith('/e/o/')) { MKE.track('o', p.slice(5).replace(/\.gif$/, '')); res.writeHead(200, { 'content-type': 'image/gif', 'cache-control': 'no-store' }); return res.end(Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')); }
    if (p.startsWith('/e/c/')) { const to = MKE.track('c', p.slice(5), u.searchParams.get('u'), u.searchParams.get('s')); res.writeHead(302, { location: to || BASE + '/', 'cache-control': 'no-store' }); return res.end(); }
    if (p === '/email-prefs' && (M === 'GET' || M === 'POST')) return MKE.prefs(req, res, u, (t, bd) => send(res, 200, apPage(t, bd), MIME['.html'], { 'cache-control': 'no-store' }), body);
    if (p === '/verify' || p === '/verify/') return send(res, 200, MK.shell({ title: 'Get the Verified badge (optional)', desc: 'Optional Verified badge for brands, tournament organisers, sponsors, scouts and academy owners on Veyra Academy.', canon: '/verify', head: VER.STYLE, body: VER.page({ email: (u.searchParams.get('e') || '').slice(0, 120), kind: u.searchParams.get('k') || '' }) }), MIME['.html'], { 'cache-control': 'no-cache' });
    if (p === '/advertise' || p === '/advertise/') return send(res, 200, PROMO.advertisePage(), MIME['.html'], { 'cache-control': 'no-cache' });
    if (p === '/tournaments/list' || p === '/tournaments/list/') return send(res, 200, PROMO.tournPage(), MIME['.html'], { 'cache-control': 'no-cache' });
    if ((p === '/advertise/report' || p === '/tournaments/report') && M === 'GET') { const h = PROMO.reportPage(p.startsWith('/advertise') ? 'ad' : 'tourn', u.searchParams.get('t')); return h ? send(res, 200, h, MIME['.html'], { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }) : send(res, 404, apPage('Link not valid', '<h1>This report link is not valid</h1><p>Use the link in your email, or write to marketing@veyracreatives.com.</p>'), MIME['.html']); }
    if (p.startsWith('/p/c/')) { const to = PROMO.click(p.slice(5), u.searchParams.get('a') || '', u.searchParams.get('s') || ''); res.writeHead(302, { location: to || BASE + '/', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }); return res.end(); }
    if (p === '/guide' || p === '/guide/') return send(res, 200, GUIDE.hub(), MIME['.html'], { 'cache-control': 'public, max-age=600' });
    if (p === '/guide/search.json') return send(res, 200, GUIDE.json(), 'application/json', { 'cache-control': 'public, max-age=600' });
    if (p.startsWith('/guide/') && GUIDE.has(p.slice(7).replace(/\/$/, ''))) return send(res, 200, GUIDE.page(p.slice(7).replace(/\/$/, '')), MIME['.html'], { 'cache-control': 'public, max-age=600' });
    if (p === '/sports' || p === '/sports/') return send(res, 200, sportsPage(''), MIME['.html'], { 'cache-control': 'public, max-age=3600' });
    if (p.startsWith('/sports/')) { const k = p.slice(8).replace(/\/$/, ''); if (k !== 'other' && Object.prototype.hasOwnProperty.call(C.SPORTS, k)) return send(res, 200, sportsPage(k), MIME['.html'], { 'cache-control': 'public, max-age=3600' }); }
    if (p === '/terms' || p === '/terms/') return send(res, 200, termsPage(), MIME['.html'], { 'cache-control': 'public, max-age=3600' });
    if (p === '/privacy' || p === '/privacy/') return send(res, 200, privacyPage(), MIME['.html'], { 'cache-control': 'public, max-age=3600' });
    if (p === '/api/va' && M === 'POST') { try { A.track(req, await body(req, 3e4)); } catch (_) {} res.writeHead(204, { 'cache-control': 'no-store' }); return res.end(); }
    if (p.startsWith('/download/') && (M === 'GET' || M === 'HEAD') && WIN.serve(req, res, p.slice(10))) return;
    if (p === '/healthz') return send(res, 200, { ok: true, version: VERSION });
    if (MK.match(p)) return await MK.handle(req, res, p, M, u); // marketplace pages + /api/mk/* + /api/hq/mk

    if (p.startsWith('/api/')) {
      if (p === '/api/events') { const s = session(req); if (!s) return bad(res, 'Log in', 401); res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' }); res.write(': hi\n\n'); /* 1.29.0: someone in two academies hears from both */ const aids = [...new Set([s.aid].concat(db.mem.filter(m => m.uid === s.uid).map(m => m.aid)))]; aids.forEach(a => sub(a, res)); req.on('close', () => aids.forEach(a => subs.get(a) && subs.get(a).delete(res))); return; }
      if (p === '/api/boot' && M === 'GET') { const s = session(req); if (!s) return bad(res, 'Log in', 401); WIN.seen(s, req.headers['user-agent']); const U = db.users[s.uid]; if (!U.seen || Date.now() - U.seen > 600e3) { U.seen = Date.now(); save(); } return send(res, 200, { boot: bootFor(s) }); }
      if (p.startsWith('/api/file/') && M === 'GET') {
        const s = session(req); const f = own(db.files, p.slice(10)); if (!s || !f) return bad(res, 'Not found', 404);
        const ac = db.academies[f.aid]; const pl = ac && ac.players.find(x => x.id === f.pid);
        if (f.aid !== s.aid || (s.role === 'parent' && (!pl || pl.parentUid !== s.uid))) return bad(res, 'Not allowed', 403);
        if (s.role === 'coach' && !(pl && ac.batches.some(x => x.id === pl.batch && C.coaches(x, s.sid)))) return bad(res, 'Not allowed', 403); // 1.20.1: coaches see their own batches' files only
        return send(res, 200, fs.readFileSync(path.join(DATA, 'files', f.id)), f.type, { 'content-disposition': `inline; filename="${f.name.replace(/[^\w. -]/g, '')}"`, 'cache-control': 'private, max-age=3600' });
      }
      if (/^\/api\/receipt\/[\w-]{1,40}\.pdf$/.test(p) && M === 'GET') { // PDF receipt: admin/manager for any player, a parent for their own child
        const s = session(req); if (!s) return bad(res, 'Log in', 401); const ac = db.academies[s.aid]; const r = C.receiptData(ac, p.slice(13, -4)); const x = r && ac.payments.find(y => y.id === r.id); const pl = x && ac.players.find(y => y.id === x.pid);
        if (!r || !(s.role === 'admin' || s.role === 'manager' || (s.role === 'parent' && pl && pl.parentUid === s.uid))) return bad(res, 'Not found', 404);
        const pdf = receiptPdf(ac, r); if (!pdf) return bad(res, 'Could not make the PDF', 500);
        res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': pdf.length, 'content-disposition': `${/[?&]view=1/.test(req.url) ? 'inline' : 'attachment'}; filename="Receipt-${r.no}.pdf"`, 'cache-control': 'private, no-store' }); return res.end(pdf); }
      if (p === '/api/export' && M === 'GET') { const s = session(req); if (!s || s.role !== 'admin') return bad(res, 'Only the academy admin can download all data', 403); const ac = db.academies[s.aid]; return send(res, 200, JSON.stringify(ac, null, 2), 'application/json', { 'content-disposition': `attachment; filename="veyra-academy-${C.T.date()}.json"` }); }
      if (p === '/api/razorpay/webhook' && M === 'POST') {
        await body(req, 2e5); const sec = db.hq.settings.razorpay.webhookSecret; const sig = req.headers['x-razorpay-signature'];
        if (!sec || !sig || !safeEq(crypto.createHmac('sha256', sec).update(req.raw).digest('hex'), sig)) return bad(res, 'Bad signature', 400);
        const ev = JSON.parse(req.raw.toString()); const pay = ev.payload && ev.payload.payment && ev.payload.payment.entity;
        if (/^subscription\./.test(ev.event || '')) { // monthly auto-debit
          const se = ev.payload && ev.payload.subscription && ev.payload.subscription.entity;
          const ac = se && Object.values(db.academies).find(x => x.autopay && x.autopay.subId === se.id);
          if (ac) { if (se.charge_at) ac.autopay.chargeAt = secMs(se.charge_at); if (ev.event === 'subscription.charged' && pay && pay.status === 'captured') apCharge(ac, pay, se.charge_at); if (se.paid_count != null) ac.autopay.paidCount = Number(se.paid_count) || 0; apStatus(ac, se.status); save(); }
          return send(res, 200, { ok: true });
        }
        if (pay && pay.notes && pay.notes.product === 'market') { if (ev.event === 'payment.captured' || ev.event === 'order.paid') MK.paid(pay); return send(res, 200, { ok: true }); } // marketplace (lib/market.js)
        if ((ev.event === 'payment.captured' || ev.event === 'order.paid') && PROMO.webhook(pay)) return send(res, 200, { ok: true });
        if (pay && pay.notes && pay.notes.product === 'academy' && !pay.notes.plan) return send(res, 200, { ok: true });
        if ((ev.event === 'payment.captured' || ev.event === 'order.paid') && pay && pay.notes && pay.notes.aid && pay.notes.plan) applyPaid(pay.notes.aid, pay.notes.plan, Math.round(pay.amount / 100), pay.id, pay.order_id, pay.notes.code, pay.notes.list);
        return send(res, 200, { ok: true });
      }
      const hqGet = M === 'GET' && /^\/api\/hq\/(state|needs-setup|backup|analytics|users|seo|emails|promo|verify-file|insights)$/.test(p);
      if (M !== 'POST' && !hqGet) return bad(res, 'Not found', 404);
      const b = hqGet ? {} : await body(req, p === '/api/upload' || p === '/api/verify/proof' ? 7e6 : p === '/api/d/save' ? 9e6 : p === '/api/logo' ? 1e6 : p === '/api/act' ? 1e6 : 2e5); /* 1.22.0: payment imports send up to 3,000 rows */

      if (p === '/api/d/save') { // family fills missing details from the WhatsApp link (no login; the link is signed)
        if (limited(req, 'dsv', 20, 3600e3)) return bad(res, 'Too many tries. Wait a bit.', 429);
        try { return send(res, 200, DET.saveFrom(b || {})); } catch (e) { return bad(res, e.message); }
      }
      if (p === '/api/d/find') { // 1.28.0: one group link; the family finds their child by WhatsApp number + first name
        if (limited(req, 'dfd', 20, 3600e3)) return bad(res, 'Too many tries. Wait a bit.', 429);
        try { return send(res, 200, DET.find(b || {})); } catch (e) { return bad(res, e.message); }
      }
      if (p === '/api/plan-code') { // website: a ?code= link shows what the code gives
        if (limited(req, 'pc', 20, 600e3)) return bad(res, 'Too many tries. Wait 10 minutes.', 429);
        const v = planCodeCheck(b.code); if (v.error) return bad(res, v.error); return send(res, 200, codeQuote(v.c));
      }
      if (p.startsWith('/api/verify/')) { // optional Verified badge: email code + details
        if (limited(req, p === '/api/verify/status' ? 'vfs' : 'vf', p === '/api/verify/status' ? 60 : 15, 3600e3)) return bad(res, 'Too many tries. Wait a bit.', 429);
        try { const r = await VER.api(p, b); return r ? send(res, 200, r) : bad(res, 'Not found', 404); } catch (e) { return bad(res, e.message); }
      }
      if (p === '/api/promo/ad' || p === '/api/promo/tourn' || p === '/api/promo/verify') {
        if (limited(req, 'pr', p === '/api/promo/verify' ? 30 : 10, 3600e3)) return bad(res, 'Too many tries. Wait a bit.', 429);
        try { return send(res, 200, await PROMO.api(p, b)); } catch (e) { return bad(res, e.message); }
      }
      if (p === '/api/signup') {
        if (limited(req, 'su', 8, 3600e3)) return bad(res, 'Too many tries. Wait a bit.', 429);
        let refCode = ''; if (cleanCode(b.code)) { const v = planCodeCheck(b.code); if (v.error) return bad(res, v.error + '. Check it, or clear the code box to sign up without one.'); refCode = v.c.code; }
        const gp = b.gtoken ? GPEND.get(String(b.gtoken)) : null; if (b.gtoken && (!gp || gp.exp < Date.now())) return bad(res, 'Google sign-in timed out. Tap Continue with Google again.');
        const email = gp ? gp.email : lc(b.email); if (!/^\S+@\S+\.\S+$/.test(email)) return bad(res, 'Enter your email');
        if (!gp && String(b.pw || '').length < 8) return bad(res, 'Use at least 8 characters for the password');
        if (!String(b.academy || '').trim() || !String(b.name || '').trim()) return bad(res, 'Add the academy name and your name');
        if (userByEmail(email)) return bad(res, 'This email already has an account. Log in instead.');
        const usr = env.ensureUser({ email, name: b.name, pw: gp ? tok() : b.pw }); const U = db.users[usr.uid]; const vid = String(b.vid || '').replace(/[^\w-]/g, '').slice(0, 24);
        Object.assign(U, { phone: String(b.phone || '').replace(/[^\d+ -]/g, '').slice(0, 20), via: gp ? 'google' : 'email', vid, lastLogin: Date.now(), logins: 1 }); if (gp) { U.google = true; U.lastVia = 'google'; GPEND.delete(String(b.gtoken)); }
        if (db.hq.leads) db.hq.leads = db.hq.leads.filter(x => x.email !== email);
        const ac = C.newAcademy({ name: String(b.academy).slice(0, 80), place: String(b.city || '').slice(0, 80), sport: String(b.sport || ''), otherName: String(b.otherName || ''), now: Date.now(), trialDays: db.hq.plans.trial });
        ac.admins.push(usr.uid); ac.vid = vid; ac.consentAt = Date.now(); if (refCode) ac.refCode = refCode; db.academies[ac.id] = ac; env.link(usr.uid, ac.id, 'admin'); A.server(vid, 'signup', { n: ac.name, x: email, id: ac.id });
        hqLog(`New trial: ${ac.name} (${email})${refCode ? ' with code ' + refCode : ''}`); startSession(res, usr.uid);
        if (!MKE.onSignup(ac)) mail(email, 'Welcome to Veyra Academy', `Hi ${b.name},\n\n${ac.name} is set up with a ${db.hq.plans.trial}-day free trial.\nOpen: ${BASE}/#admin\n\nStart by adding your batches, coaches and players.\n`);
        return send(res, 200, { ok: true, created: true });
      }
      if (p === '/api/enquiry') {
        if (b.website) return send(res, 200, { ok: true });
        if (limited(req, 'eq', 5, 60 * 60e3)) return bad(res, 'Too many requests. Try again in an hour.', 429);
        const s = (v, n) => String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
        const name = s(b.name, 80), email = lc(s(b.email, 120)), phone = s(b.phone, 20).replace(/[^\d+ -]/g, '');
        if (!name) return bad(res, 'Add your name');
        if (!(email && /^\S+@\S+\.\S+$/.test(email)) && phone.replace(/\D/g, '').length < 10) return bad(res, 'Add a phone number or email so we can reach you');
        db.hq.leads = db.hq.leads || [];
        db.hq.leads.unshift({ email: email && /^\S+@\S+\.\S+$/.test(email) ? email : '', phone, name, academy: s(b.academy, 80), sport: own(C.SPORTS, b.sport) ? C.SPORTS[b.sport].name : '', at: Date.now(), via: 'Enquiry', vid: String(b.vid || '').replace(/[^\w-]/g, '').slice(0, 24) });
        db.hq.leads.length = Math.min(db.hq.leads.length, 500);
        hqLog(`Enquiry from ${name}${b.academy ? ' (' + s(b.academy, 80) + ')' : ''}`); save();
        mail('marketing@veyracreatives.com', 'New Veyra Academy enquiry', `${name}\n${s(b.academy, 80)}\n${phone}\n${email}\n\nOpen Veyra Academy HQ > Users > Enquiries.`);
        return send(res, 200, { ok: true });
      }
      if (p === '/api/login') {
        if (limited(req, 'li', 20, 15 * 60e3)) return bad(res, 'Too many tries. Wait 15 minutes.', 429);
        const usr = userByEmail(b.email); if (!usr || !checkPw(b.pw, usr.pw)) return bad(res, 'That email and password do not match', 401);
        if (!startSession(res, usr.id)) return bad(res, 'Your academy has not added you yet, or removed you.', 403);
        loggedIn(usr, 'email', b.vid); return send(res, 200, { ok: true });
      }
      if (p === '/api/applink') {
        const s = session(req); if (!s) return bad(res, 'Log in', 401); if (limited(req, 'al', 30, 15 * 60e3)) return bad(res, 'Too many tries. Wait 15 minutes.', 429);
        const c = String(b.c || ''); if (!/^[\w-]{43}$/.test(c)) return bad(res, 'This link is not complete. Start again from the Windows app.');
        const code = crypto.randomBytes(32).toString('base64url'); APPLINK.set(code, { c, uid: s.uid, aid: s.aid, role: s.role, exp: Date.now() + 3 * 60e3 }); return send(res, 200, { code });
      }
      if (p === '/api/applink/claim') {
        if (limited(req, 'ac', 30, 15 * 60e3)) return bad(res, 'Too many tries. Wait 15 minutes.', 429);
        const x = APPLINK.get(String(b.code || '')); const h = crypto.createHash('sha256').update(String(b.v || '')).digest('base64url');
        if (!x || x.exp < Date.now() || !safeEq(h, x.c)) return bad(res, 'This code is old or already used. Click Continue with Google again.', 400);
        APPLINK.delete(String(b.code)); const usr = db.users[x.uid]; if (!usr || !startSession(res, x.uid, x)) return bad(res, 'Your academy has not added you yet, or removed you.', 403);
        loggedIn(usr, 'windows', b.vid); return send(res, 200, { ok: true });
      }
      if (p === '/api/google') {
        if (!db.hq.settings.googleClientId) return bad(res, 'Google sign-in is not set up yet');
        const g = await googleCheck(b.credential); const usr = userByEmail(g.email);
        if (!usr) {
          // new person: remember them (so HQ sees the lead) and send them to the 'finish sign-up' page
          const t = tok(); GPEND.set(t, { email: lc(g.email), name: String(g.name || '').slice(0, 80), exp: Date.now() + 30 * 60e3 });
          for (const [k, v] of GPEND) if (v.exp < Date.now()) GPEND.delete(k);
          db.hq.leads = db.hq.leads || []; const ld = db.hq.leads.find(x => x.email === lc(g.email));
          if (ld) ld.at = Date.now(); else { db.hq.leads.unshift({ email: lc(g.email), name: String(g.name || '').slice(0, 80), at: Date.now(), via: 'Google', vid: String(b.vid || '').replace(/[^\w-]/g, '').slice(0, 24) }); db.hq.leads.length = Math.min(db.hq.leads.length, 2000); hqLog(`Google sign-up started: ${String(g.name || '').slice(0, 80)} (${lc(g.email)})`); }
          save(); return send(res, 200, { needSignup: true, gtoken: t, email: lc(g.email), name: String(g.name || '').slice(0, 80) });
        }
        if (!startSession(res, usr.id)) return bad(res, 'Your academy has not added you yet.', 403);
        loggedIn(usr, 'google', b.vid); return send(res, 200, { ok: true });
      }
      if (p === '/api/logout') { const t = cookies(req).vfs; if (t) delete db.sessions[t]; setCookie(res, 'vfs', '', 0); save(); return send(res, 200, { ok: true }); }
      if (p === '/api/forgot') {
        if (limited(req, 'fg', 5, 3600e3)) return bad(res, 'Too many tries. Wait a bit.', 429);
        const usr = userByEmail(b.email); const msg = mailOn() ? 'If this email has an account, a reset link is on its way.' : 'Ask your academy admin to make you a new password. Academy owners can email marketing@veyracreatives.com.';
        if (usr && mailOn()) { const t = tok(); db.resets[t] = { uid: usr.id, exp: Date.now() + 3600e3 }; save(); mail(usr.email, 'Reset your Veyra Academy password', `Hi ${usr.name},\n\nMake a new password here (works for 1 hour):\n${BASE}/#reset-${t}\n\nIf you did not ask for this, ignore this email.\n`); }
        return send(res, 200, { ok: true, msg });
      }
      if (p === '/api/reset') { const r = own(db.resets, b.token); if (!r || r.exp < Date.now()) return bad(res, 'This link has expired. Ask for a new one.'); if (String(b.pw || '').length < 8) return bad(res, 'Use at least 8 characters'); db.users[r.uid].pw = hashPw(b.pw); delete db.resets[b.token]; Object.entries(db.sessions).forEach(([k, x]) => { if (x.uid === r.uid) delete db.sessions[k]; }); save(); return send(res, 200, { ok: true }); }

      if (p.startsWith('/api/hq/')) {
        if (p === '/api/hq/login') {
          if (limited(req, 'hq', 10, 15 * 60e3)) return bad(res, 'Too many tries. Wait 15 minutes.', 429);
          if (!db.hq.pw) { const code = fs.readFileSync(path.join(DATA, 'hq-setup-code.txt'), 'utf8').trim(); if (String(b.code || '').trim().toUpperCase() !== code) return bad(res, 'Wrong setup code', 401); if (String(b.pw || '').length < 10) return bad(res, 'Use at least 10 characters'); db.hq.pw = hashPw(b.pw); fs.unlinkSync(path.join(DATA, 'hq-setup-code.txt')); hqLog('HQ password set'); }
          else if (!checkPw(b.pw, db.hq.pw)) return bad(res, 'Wrong password', 401);
          const t = tok(); db.hq.hqSessions[t] = { exp: Date.now() + 30 * 60 * 1000 }; res.setHeader('Set-Cookie', `vfhq=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400${SECURE ? '; Secure' : ''}`); save(); return send(res, 200, { ok: true, token: t });
        }
        if (p === '/api/hq/needs-setup') return send(res, 200, { setup: !db.hq.pw });
        if (!hqSession(req)) return bad(res, 'Log in to HQ', 401);
        if (p === '/api/hq/state') return send(res, 200, hqState());
        if (p === '/api/hq/analytics') return send(res, 200, A.report({ days: u.searchParams.get('days') }));
        if (p === '/api/hq/users') return send(res, 200, hqUsers());
        if (p === '/api/hq/emails') return send(res, 200, MKE.state());
        if (p === '/api/hq/promo') return send(res, 200, PROMO.state());
        if (p === '/api/hq/promo-act') { const r = /^v\./.test((b || {}).what || '') ? VER.act(Object.assign({}, b, { what: b.what.slice(2) })) : PROMO.act(b || {}); save(); return send(res, 200, { msg: r, promo: PROMO.state() }); }
        if (p === '/api/hq/verify-file') { const f = VER.file(u.searchParams.get('e') || ''); if (!f) return bad(res, 'No document', 404); return send(res, 200, { name: f.name, type: f.type, data: f.buf.toString('base64') }); }
        if (p === '/api/hq/email-preview') return send(res, 200, MKE.preview(b || {}));
        if (p === '/api/hq/email-act') { const r = await MKE.act(b || {}, mailOn); save(); return send(res, 200, { msg: r, emails: MKE.state() }); }
        if (p === '/api/hq/insights') { const acs = Object.values(db.academies), owners = {}; acs.forEach(ac => { const u = db.users[(ac.admins || [])[0]] || {}; owners[ac.id] = { name: u.name || '', email: u.email || '', phone: u.phone || '' }; }); return send(res, 200, C.insights(acs, Date.now(), owners)); }
        if (p === '/api/hq/seo') return send(res, 200, seoState());
        if (p === '/api/hq/seo-run') { const r = await seoRun(b); save(); return send(res, 200, Object.assign({ seo: seoState() }, r)); }
        if (p === '/api/hq/logout') { delete db.hq.hqSessions[hqToken(req)]; save(); return send(res, 200, { ok: true }); }
        if (p === '/api/hq/act') { const r = await hqAct(b); save(); return send(res, 200, Object.assign(typeof r === 'string' ? { msg: r } : r, { state: hqState() })); }
        if (p === '/api/hq/backup') { saveNow(); return send(res, 200, fs.readFileSync(DBF), 'application/json', { 'content-disposition': `attachment; filename="veyra-academy-db-${C.T.date()}.json"` }); }
        return bad(res, 'Not found', 404);
      }

      const s = session(req); if (!s) return bad(res, 'Please log in again', 401);
      const ac = db.academies[s.aid];
      if (p === '/api/logo') { // academy logo upload / remove (admin)
        if (limited(req, 'logo', 30, 3600e3)) return bad(res, 'Too many tries. Wait a bit.', 429);
        const prev = ac.logo; const ctx = Object.assign(me(s), { now: Date.now() });
        try { const r = C.act(ac, ctx, 'logo.set', b.clear ? { clear: true } : { data: b.data, color: b.color }, env); if (b.clear) { try { fs.unlinkSync(path.join(LOGOS, ac.id)); } catch (_) {} } else saveLogo(ac); save(); ping(ac.id); return send(res, 200, { msg: r.msg, boot: bootFor(s) }); }
        catch (e) { ac.logo = prev; return bad(res, e.message, e.code && e.code >= 400 && e.code < 600 ? e.code : 400); }
      }
      if (p === '/api/act') {
        if (limited(req, 'act', 240, 60e3)) return bad(res, 'Slow down a little', 429);
        if (String(b.type) === 'logo.set') return bad(res, 'Use the logo upload in Settings');
        const ctx = Object.assign(me(s), { now: Date.now() });
        try { const r = C.act(ac, ctx, String(b.type), b.p || {}, env); save(); ping(ac.id); return send(res, 200, { msg: r.msg, data: r.data, boot: bootFor(s) }); }
        catch (e) { return bad(res, e.message, e.code && e.code >= 400 && e.code < 600 ? e.code : 400); }
      }
      if (p === '/api/promo/interest' || p === '/api/promo/pref') { // sponsored and tournament cards: owners and managers only
        if (s.role !== 'admin' && s.role !== 'manager') return bad(res, 'Only the academy owner or manager can do this', 403);
        if (limited(req, 'pi', 30, 3600e3)) return bad(res, 'Too many tries. Wait a bit.', 429);
        try { const msg = p === '/api/promo/pref' ? ((ac.promoPushOff = !b.push), b.push ? 'Tournament and offer notifications on' : 'Tournament and offer notifications off') : PROMO.interest(ac, db.users[s.uid], b || {});
          save(); return send(res, 200, { msg, boot: bootFor(s) }); } catch (e) { return bad(res, e.message); }
      }
      if (p === '/api/push/sub' && M === 'POST') {
        if (limited(req, 'push', 30, 60e3)) return bad(res, 'Slow down a little', 429);
        const x = b.sub || {}; const k = x.keys || {};
        if (!WP.okEndpoint(x.endpoint) || typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || k.p256dh.length > 120 || k.auth.length > 40) return bad(res, 'This browser cannot get notifications');
        const id = crypto.createHash('sha256').update(String(x.endpoint)).digest('hex').slice(0, 32);
        db.push.subs[id] = { uid: s.uid, endpoint: String(x.endpoint).slice(0, 800), keys: { p256dh: k.p256dh, auth: k.auth }, at: Date.now(), ua: String(req.headers['user-agent'] || '').slice(0, 120) };
        const mine = Object.entries(db.push.subs).filter(([, v]) => v.uid === s.uid).sort((a, b) => b[1].at - a[1].at); mine.slice(10).forEach(([kk]) => delete db.push.subs[kk]);
        save(); ping(s.aid); return send(res, 200, { ok: true });
      }
      if (p === '/api/push/unsub' && M === 'POST') {
        const id = crypto.createHash('sha256').update(String(b.endpoint || '')).digest('hex').slice(0, 32);
        const x = own(db.push.subs, id); if (x && x.uid === s.uid) { delete db.push.subs[id]; save(); ping(s.aid); }
        return send(res, 200, { ok: true });
      }
      if (p === '/api/switch') { const m = db.mem.find(x => x.uid === s.uid && x.aid === b.aid && x.role === b.role); if (!m) return bad(res, 'Not allowed', 403); Object.assign(s, { aid: m.aid, role: m.role, sid: m.sid }); save(); return send(res, 200, { ok: true }); }
      if (p === '/api/password') { const usr = db.users[s.uid]; if (!checkPw(b.oldPw, usr.pw)) return bad(res, 'Your current password is wrong'); if (String(b.newPw || '').length < 8) return bad(res, 'Use at least 8 characters'); usr.pw = hashPw(b.newPw); Object.entries(db.sessions).forEach(([k, x]) => { if (x.uid === s.uid && k !== s.t) delete db.sessions[k]; }); save(); return send(res, 200, { msg: 'Password changed. Other phones and computers are logged out.' }); }
      if (p === '/api/upload') {
        const pl = ac.players.find(x => x.id === b.pid && !x.left); if (!pl) return bad(res, 'Player not found');
        if (!(s.role === 'admin' || s.role === 'manager' || (s.role === 'parent' && pl.parentUid === s.uid))) return bad(res, 'Not allowed', 403);
        if (!/^(image\/(png|jpe?g|webp|heic)|application\/pdf)$/.test(b.type || '')) return bad(res, 'Use a photo or a PDF');
        const buf = Buffer.from(String(b.data || ''), 'base64'); if (!buf.length || buf.length > 5 * 1024 * 1024) return bad(res, 'Please pick a file under 4 MB');
        const id = crypto.randomBytes(12).toString('hex'); fs.writeFileSync(path.join(DATA, 'files', id), buf);
        db.files[id] = { id, aid: ac.id, pid: pl.id, key: String(b.key || '').slice(0, 40), name: String(b.name || 'file').slice(0, 80), type: b.type, size: buf.length, at: Date.now() }; save();
        return send(res, 200, { id });
      }
      if (p === '/api/plan/key') {
        if (s.role !== 'admin') return bad(res, 'Only the academy admin can do this', 403);
        const code = String(b.code || '').toUpperCase().trim(); const k = db.hq.keys.find(x => x.code === code);
        if (!k) return bad(res, 'This key is not valid. Keys look like VFB-XXXX-XXXX-XXXX'); if (k.used) return bad(res, 'This key was already used'); if (k.stopped) return bad(res, 'This key was stopped by Veyra');
        C.applyPlan(ac, k.plan, Date.now()); k.used = { aid: ac.id, name: ac.name, at: Date.now() }; A.server(ac.vid, 'paid', { n: ac.name, id: ac.id, amt: 0 }); hqLog(`${ac.name} used key ${code}`); save(); ping(ac.id); planOnMail(ac, 'key');
        return send(res, 200, { msg: 'Key activated. Your plan is on.' });
      }
      if (p === '/api/plan/autopay/start' || p === '/api/plan/autopay/verify' || p === '/api/plan/autopay/off') {
        if (s.role !== 'admin') return bad(res, 'Only the academy admin can do this', 403);
        try {
          if (p === '/api/plan/autopay/start') return send(res, 200, await apStart(ac, db.users[s.uid]));
          if (p === '/api/plan/autopay/verify') { const a = await apVerify(ac, b); return send(res, 200, { msg: a.amount && a.status !== 'created' ? `Auto-debit is on: ${inrT(a.amount)} a month. We email you before every debit.` : 'Auto-debit is on', boot: bootFor(s) }); }
          await apOff(ac, 'owner'); return send(res, 200, { msg: 'Auto-debit is off. No more money will be taken.', boot: bootFor(s) });
        } catch (e) { return bad(res, e.message, 400); }
      }
      if (p === '/api/plan/order') {
        if (s.role !== 'admin') return bad(res, 'Only the academy admin can buy a plan', 403);
        const R = db.hq.settings.razorpay; if (!R.keyId || !R.keySecret) return bad(res, 'Online payment is not switched on yet. Email marketing@veyracreatives.com for a licence key.');
        const plan = b.plan === 'monthly' ? 'monthly' : 'yearly'; const pr = C.planPrice(ac, plan, db.hq.plans); const usr = db.users[s.uid];
        let dc = null; if (cleanCode(b.code)) { const v = planCodeCheck(b.code, plan); if (v.error) return bad(res, v.error); dc = v.c; }
        const off = dc ? codeOff(dc, pr.total) : 0, amt = pr.total - off;
        const o = await rzp('POST', '/orders', { amount: amt * 100, currency: 'INR', receipt: 'vf-' + Date.now(), notes: Object.assign({ aid: ac.id, plan, academy: ac.name, sports: String(pr.sports), extra: String(pr.extraAmt) }, dc ? { code: dc.code, list: String(pr.total) } : {}) });
        return send(res, 200, { orderId: o.id, amount: o.amount, keyId: R.keyId, description: `${plan === 'yearly' ? 'Yearly' : 'Monthly'} plan${pr.extra ? ` + ${pr.extra} extra sport${pr.extra > 1 ? 's' : ''}` : ''}${dc ? ` · code ${dc.code}` : ''} · ${ac.name}`, name: usr.name, email: usr.email });
      }
      if (p === '/api/plan/code') { // "Have a discount code?" in Settings & plan
        if (s.role !== 'admin') return bad(res, 'Only the academy admin can do this', 403);
        if (limited(req, 'pc', 20, 600e3)) return bad(res, 'Too many tries. Wait 10 minutes.', 429);
        const v = planCodeCheck(b.code); if (v.error) return bad(res, v.error); return send(res, 200, codeQuote(v.c, ac));
      }
      if (p === '/api/plan/verify') {
        const R = db.hq.settings.razorpay; const exp = crypto.createHmac('sha256', R.keySecret).update(b.razorpay_order_id + '|' + b.razorpay_payment_id).digest('hex');
        if (!safeEq(exp, b.razorpay_signature)) return bad(res, 'Payment could not be checked. If money left your account, email marketing@veyracreatives.com.');
        const o = await rzp('GET', '/orders/' + encodeURIComponent(b.razorpay_order_id));
        if (o.notes.aid !== ac.id) return bad(res, 'This payment is for another academy');
        applyPaid(ac.id, o.notes.plan, Math.round(o.amount / 100), b.razorpay_payment_id, o.id, o.notes.code, o.notes.list);
        return send(res, 200, { msg: `Payment received. ${o.notes.plan === 'yearly' ? 'Yearly' : 'Monthly'} plan is on.` });
      }
      return bad(res, 'Not found', 404);
    }
    if (M === 'GET' && staticFile(res, decodeURIComponent(p.slice(1)))) return;
    send(res, 404, 'Not found', MIME['.txt']);
  } catch (e) {
    console.error(M, p, e && e.stack || e);
    if (res.headersSent) { try { res.end(); } catch (_) {} return; }
    if (e instanceof URIError) return send(res, 400, 'Bad address', MIME['.txt']);
    const internal = e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError || e instanceof SyntaxError; // our own bugs: never show their text to people
    bad(res, e.code === 413 ? 'That is too big' : internal ? 'Something went wrong. Please try again.' : (e.message || 'Something went wrong. Please try again.'), e.code === 413 ? 413 : 500);
  }
});
server.on('clientError', (e, sock) => { try { if (sock.writable) sock.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); else sock.destroy(); } catch (_) {} });
// a slip in a background job is written to the log; the server keeps running for everyone
process.on('unhandledRejection', e => console.error('unhandled', e && e.stack || e));
server.listen(PORT, HOST, () => console.log(`Veyra Academy ${VERSION} on ${HOST}:${PORT} · ${BASE}`));
