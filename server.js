// Veyra Dine In: QR table ordering for restaurants (white-label, multi-restaurant).
// Run: npm install && npm start   ->  http://localhost:3000
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const QRCode = require('qrcode');
const { verifyKey, PUBLIC_KEY: LICENSE_PUBLIC_KEY } = require('./lib/license');
const siteContent = require('./lib/site-content');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
// WiFi backup hub: the Windows app runs a copy of this server on the restaurant WiFi. It works with no internet and sends its orders online later.
const HUB = process.env.HUB_MODE === '1';
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(ROOT, 'public');

// ---- Installer mirror: keeps a copy of the Windows installer from GitHub Pages in data/downloads ----
const DL_DIR = path.join(DATA_DIR, 'downloads');
const DL_REMOTE = process.env.DL_REMOTE || 'https://veyracreatives.github.io/dine-in/download';
function dlFetch(url, dest, cb, hops = 0) {
  require('https').get(url, r => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && hops < 5) { r.resume(); return dlFetch(new URL(r.headers.location, url).href, dest, cb, hops + 1); }
    if (r.statusCode !== 200) { r.resume(); return cb(new Error('HTTP ' + r.statusCode)); }
    const tmp = dest + '.part', out = fs.createWriteStream(tmp);
    r.pipe(out); out.on('finish', () => out.close(() => fs.rename(tmp, dest, cb))); r.on('error', cb); out.on('error', cb);
  }).on('error', cb);
}
function syncInstaller() {
  try { fs.mkdirSync(DL_DIR, { recursive: true }); } catch {}
  const yml = path.join(DL_DIR, 'latest.yml'), newYml = yml + '.new';
  dlFetch(DL_REMOTE + '/latest.yml', newYml, err => {
    if (err) return console.log('[download] check failed:', err.message);
    const fresh = fs.readFileSync(newYml, 'utf8'), old = fs.existsSync(yml) ? fs.readFileSync(yml, 'utf8') : '';
    if (fresh === old && fs.existsSync(path.join(DL_DIR, 'Veyra-Dine-In-Setup.exe'))) return fs.unlink(newYml, () => {});
    console.log('[download] fetching installer from GitHub Pages');
    dlFetch(DL_REMOTE + '/Veyra-Dine-In-Setup.exe', path.join(DL_DIR, 'Veyra-Dine-In-Setup.exe'), e1 => {
      if (e1) return console.log('[download] installer failed:', e1.message);
      fs.rename(newYml, yml, () => console.log('[download] installer ready'));
    });
  });
}
let syncT = null; const syncSoon = () => { if (!syncT) syncT = setTimeout(() => { syncT = null; syncInstaller(); }, 2000); };
if (process.env.DL_MIRROR !== '0' && !process.versions.electron) { setTimeout(syncInstaller, 5000); setInterval(syncInstaller, 15 * 60 * 1000).unref(); }
// Plans and where the "Buy" buttons go. Change prices here.
// Lifetime is no longer sold (removed 2026-12-02). Lifetime licenses already issued keep working, and their owners can still renew updates.
const PLANS = { trialDays: 10, monthly: 799, halfyearly: 3999, yearly: 5999, updates: 3999 }; // halfyearly = 6 months; updates = update renewal for existing lifetime licenses
const TERM_PLANS = ['monthly', 'halfyearly', 'yearly']; // paid plans that run until a date
const PLAN_RANK = { monthly: 1, halfyearly: 2, yearly: 3 };
const PRICE_KEYS = ['monthly', 'halfyearly', 'yearly', 'updates']; // prices HQ can change
let siteCache = null; // landing page with HQ edits applied
const CONTACT_EMAIL = 'marketing@veyracreatives.com'; // Veyra's contact for restaurants (no phone number on Dine In)
const BUY_URL = process.env.BUY_URL || 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent('Buy Veyra Dine In') + '&body=';
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------- tiny JSON database ----------
let db = { config: {}, restaurants: [], categories: [], items: [], tables: [], orders: [], requests: [], coupons: [] };
// 1.0.20: if db.json is ever half-written (power cut, crash), keep it aside untouched and start from the newest good copy instead of not starting at all
function readDbFile() {
  if (!fs.existsSync(DB_FILE)) return null;
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) {
    const keep = DB_FILE + '.broken-' + Date.now(); try { fs.copyFileSync(DB_FILE, keep); } catch (_) {}
    console.error('[db] db.json could not be read (' + e.message + '). Kept it as ' + path.basename(keep) + '. Looking for the newest good copy.');
    const bdir = path.join(DATA_DIR, 'backups');
    const cands = [DB_FILE + '.tmp'].concat(fs.existsSync(bdir) ? fs.readdirSync(bdir).filter(n => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort().reverse().map(n => path.join(bdir, n)) : []);
    for (const c of cands) { try { const d = JSON.parse(fs.readFileSync(c, 'utf8')); console.error('[db] Started from ' + c); return d; } catch (_) {} }
    throw e; // nothing good found: stop rather than start empty and lose everyone's data
  }
}
{ const d = readDbFile(); if (d) db = Object.assign(db, d); }
if (db.siteContent && db.siteContent.prices) for (const k of PRICE_KEYS) if (Number(db.siteContent.prices[k]) > 0) PLANS[k] = Number(db.siteContent.prices[k]);
if (!db.coupons) db.coupons = [];
if (!db.planCodes) db.planCodes = []; // discount codes for buying Veyra plans, made in Veyra HQ (not the restaurants' own coupons for diners)
if (!db.guests) db.guests = [];
if (!db.config.secret) db.config.secret = crypto.randomBytes(32).toString('hex');
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
    fs.renameSync(tmp, DB_FILE);
  }, 150);
}
function saveNow() { clearTimeout(saveTimer); const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 1)); fs.renameSync(tmp, DB_FILE); } // 1.0.20: write a copy, then swap, so the file is never half-written
// 1.0.20: daily backups on the server: db.json (60 days kept) and every uploaded picture (only added, never deleted)
function dailyBackup() {
  try {
    const bdir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(bdir, { recursive: true });
    const f = path.join(bdir, 'db-' + new Date(Date.now() + 19800000).toISOString().slice(0, 10) + '.json');
    if (!fs.existsSync(f) && fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, f);
    const all = fs.readdirSync(bdir).filter(n => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort(); while (all.length > 60) fs.unlinkSync(path.join(bdir, all.shift()));
    const ud = path.join(bdir, 'uploads'); fs.mkdirSync(ud, { recursive: true });
    for (const n of fs.readdirSync(UPLOAD_DIR)) { const a = path.join(UPLOAD_DIR, n), b = path.join(ud, n); let sa; try { sa = fs.statSync(a); } catch (_) { continue; } if (!sa.isFile()) continue; let sb = null; try { sb = fs.statSync(b); } catch (_) {} if (!sb || sb.size !== sa.size || sb.mtimeMs < sa.mtimeMs) fs.copyFileSync(a, b); }
  } catch (e) { console.error('[backup]', e.message); }
}
if (!HUB && !process.versions.electron) { setTimeout(dailyBackup, 20000).unref(); setInterval(dailyBackup, 6 * 3600e3).unref(); }
// 1.0.20: on a restart (every update) save what is still waiting, so the last moment of orders is never lost
if (!process.versions.electron) for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { try { if (saveTimer) { clearTimeout(saveTimer); const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 1)); fs.renameSync(tmp, DB_FILE); } } catch (e) { console.error('[db] save on exit failed', e.message); } process.exit(0); });

const id = (n = 10) => crypto.randomBytes(16).toString('base64url').replace(/[-_]/g, '').slice(0, n);
const now = () => new Date().toISOString();

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(String(pw), salt, 32).toString('hex');
}
function checkPassword(pw, stored) {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(pw), salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(test, 'hex'));
}
// Platform (Veyra) password: env var, or generated once and printed at startup.
if (!db.config.platformHash) {
  const pw = process.env.PLATFORM_PASSWORD || id(10);
  db.config.platformHash = hashPassword(pw);
  db.config.platformFirstPassword = pw;
}
saveNow();

// ---------- sessions (signed cookies) ----------
function sign(value) { return value + '.' + crypto.createHmac('sha256', db.config.secret).update(value).digest('base64url'); }
function unsign(signed) {
  if (!signed) return null;
  const i = signed.lastIndexOf('.');
  const value = signed.slice(0, i);
  return sign(value) === signed ? value : null;
}
function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(c => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
function setCookie(res, name, value, maxAge = 60 * 60 * 24 * 30) {
  res.setHeader('Set-Cookie', `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`);
}

// ---------- helpers ----------
function send(res, status, body, headers = {}) {
  const isBuf = Buffer.isBuffer(body);
  const data = isBuf || typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, Object.assign({ 'Content-Type': isBuf ? 'application/octet-stream' : (typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8'), 'Cache-Control': 'no-store' }, headers));
  res.end(data);
}
const fail = (res, status, msg) => send(res, status, { error: msg });
function readBody(req, limit = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}
const str = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
const money = v => Math.max(0, Math.round(Number(v) * 100) / 100 || 0);
// ---- dish options (spice level, Jain, portion, add-ons). Same rules as public/assets/opts.js ----
const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
const optId = (v, n = 8) => (typeof v === 'string' && /^[A-Za-z0-9]{4,16}$/.test(v) ? v : id(n));
function cleanOptions(v) {
  return (Array.isArray(v) ? v : []).slice(0, 8).map(g => {
    const multi = !!(g && g.multi);
    return { id: optId(g && g.id), name: str(g && g.name, 40), multi, req: !multi && !!(g && g.req), max: multi ? Math.max(0, Math.min(20, parseInt(g && g.max, 10) || 0)) : 1,
      choices: (Array.isArray(g && g.choices) ? g.choices : []).slice(0, 15).map(c => ({ id: optId(c && c.id), name: str(c && c.name, 40), price: Math.max(-100000, Math.min(100000, r2(c && c.price))) })).filter(c => c.name) };
  }).filter(g => g.name && g.choices.length);
}
function optPick(item, sel) {
  const want = Array.isArray(sel) ? sel.map(String) : [];
  const ids = [], names = []; let extra = 0;
  for (const g of Array.isArray(item.options) ? item.options : []) {
    let got = g.choices.filter(c => want.includes(c.id));
    if (!g.multi) got = got.slice(0, 1); else if (g.max) got = got.slice(0, g.max);
    if (g.req && !got.length) return { error: `Please choose ${g.name.toLowerCase()} for ${item.name}.` };
    for (const c of got) { ids.push(c.id); names.push(c.name); extra += c.price || 0; }
  }
  return { ids, label: names.join(', '), extra: r2(extra) };
}
// name and price of one order line with its options, e.g. "Paneer Tikka (Hot, Half)"
function optLine(item, sel) {
  const p = optPick(item, sel); if (p.error) return p;
  return { name: item.name + (p.label ? ` (${p.label})` : ''), price: money(item.price + p.extra), ...(p.ids.length ? { opt: p.ids, opts: p.label } : {}) };
}
const optKey = ids => (Array.isArray(ids) ? ids.join('.') : '');
// ---- Swiggy / Zomato orders typed in by the staff (no link to the platforms themselves) ----
const PLATFORMS = { swiggy: 'Swiggy', zomato: 'Zomato' };
const PLATFORM_DEFAULT = { swiggy: { on: true, commission: 0 }, zomato: { on: true, commission: 0 } };
const platformsOf = r => { const o = {}; for (const k of Object.keys(PLATFORMS)) o[k] = Object.assign({}, PLATFORM_DEFAULT[k], (r.platforms || {})[k] || {}); return o; };
const channelOf = o => o.channel && PLATFORMS[o.channel] ? o.channel : o.tableId ? 'dine' : 'takeaway';
const slugify = s => str(s, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'restaurant';

const SOCIAL_KEYS = ['instagram', 'facebook', 'whatsapp', 'google', 'website', 'youtube', 'zomato', 'swiggy'];
function publicRestaurant(r) {
  return {
    id: r.id, slug: r.slug, name: r.name, tagline: r.tagline, logo: r.logo, cover: r.cover,
    brandColor: r.brandColor, currency: r.currency, phone: r.phone, address: r.address,
    socials: r.socials || {}, acceptingOrders: r.acceptingOrders !== false && access(r).active, footerNote: r.footerNote || '',
    poweredBy: r.poweredBy !== false, demo: !!r.demo,
    guestLogin: !HUB && !r.demo && r.guestLogin !== false,
    upi: r.upiId ? { id: r.upiId, name: r.upiName || r.name } : null,
    payFirst: !!(r.service && r.service.payFirst && r.upiId),
    wifi: r.wifi && r.wifi.on && r.wifi.ssid ? { ssid: r.wifi.ssid, pass: r.wifi.pass || '', open: !r.wifi.pass } : null,
    loyalty: loyaltyOn(r) ? { spend: r.loyalty.spend, value: r.loyalty.value, min: r.loyalty.min } : null,
    games: gamesOn(r) ? { reward: r.games.reward || '', points: loyaltyOn(r) ? (r.games.points || 0) : 0 } : null,
    geo: geoOn(r) ? { radius: r.geo.radius } : null,
  };
}

// ---------- mini games for guests (owner turns them on in Settings) ----------
// Free to play. Scores need a table QR and a server-timed session, and are checked against the fastest
// a real player could score, so a typed-in score is refused. Weeks run Monday to Sunday, India time.
const GAMES_DEFAULT = { on: false, reward: '', points: 0 };
const gamesOn = r => !!(r.games && r.games.on);
const GAME_RULES = { stack: { name: 'Chai Stack', msPer: 230, max: 600 }, catch: { name: 'Roti Catch', msPer: 110, max: 4000 }, tap: { name: 'Spice Rush', msPer: 140, max: 800 } };
const gameRuns = new Map(); // sid -> { rid, game, at, table }
const weekKey = (t = Date.now()) => { const d = new Date(t + 330 * 60000); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); return d.toISOString().slice(0, 10); };
const BAD_WORDS = /(fuck|shit|bitch|chut|bhosd|madarch|behench|bhench|lund|gaand|randi|harami|kutt[ae]|cunt|dick|porn|sex)/i;
function gameName(v) { const n = String(v || '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14); return !n || BAD_WORDS.test(n) ? '' : n; }
function topScores(list, n = 10) { // best score per player name, highest first
  const best = new Map(); for (const x of list) { const k = x.name.toLowerCase(); const b = best.get(k); if (!b || x.score > b.score || (x.score === b.score && x.at < b.at)) best.set(k, x); }
  return [...best.values()].sort((a, b) => b.score - a.score || a.at.localeCompare(b.at)).slice(0, n);
}
const pubScore = x => ({ name: x.name, score: x.score, at: x.at });
// ---------- loyalty points by phone number (owner turns it on in Settings) ----------
const LOYALTY_DEFAULT = { on: false, spend: 100, value: 1, min: 50 };
// ---------- order only at the restaurant (owner pins the spot on a map and picks the metres) ----------
const GEO_DEFAULT = { on: false, lat: null, lng: null, radius: 100 };
const geoCfg = r => Object.assign({}, GEO_DEFAULT, r.geo || {});
const geoOn = r => !!(r.geo && r.geo.on && Number.isFinite(r.geo.lat) && Number.isFinite(r.geo.lng)) && !HUB && !process.versions.electron; // the WiFi backup copy and the Windows app's own server only run on the restaurant's WiFi, so guests there are already inside
function metresBetween(a, b) { const R = 6371000, rad = x => x * Math.PI / 180, dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); }
// restaurant WiFi: the owner saves the internet address of the restaurant's connection, and the Windows app at the counter keeps it fresh.
// Guests on that WiFi share the address, so they can order without sharing location. Home broadband addresses change, so a stale one just means guests get asked for location.
const ipKey = ip => { ip = String(ip || '').replace(/^::ffff:/, '').trim(); if (!ip) return ''; if (ip.includes(':')) { const h = ip.split(':'); return h.length >= 4 ? h.slice(0, 4).join(':').toLowerCase() + '::/64' : ip; } return ip; };
const isPrivateIp = ip => /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i.test(String(ip).replace(/^::ffff:/, ''));
function geoWifiKeys(r) { const g = geoCfg(r), t = Date.now(), list = (g.wifiIps || []).map(x => x.ip); if (g.wifiAuto !== false && g.autoIp && t - Date.parse(g.autoIp.at) < 3 * 86400e3) list.push(g.autoIp.ip); return list.filter(Boolean); }
const onShopWifi = (r, req) => { const k = ipKey(clientIp(req)); return !!k && !isPrivateIp(clientIp(req)) && geoWifiKeys(r).includes(k); };
function geoCheck(r, loc) { // phones indoors are often 20-50 m out, so up to 50 m of the phone's own accuracy counts in the guest's favour
  const g = geoCfg(r), lat = Number(loc && loc.lat), lng = Number(loc && loc.lng), acc = Math.max(0, Number(loc && loc.acc) || 0);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return { ok: false, need: true };
  const d = Math.round(metresBetween(g, { lat, lng })); return { ok: d - Math.min(acc, 50) <= g.radius, d, acc: Math.round(acc) };
}
const loyaltyOn = r => !!(r.loyalty && r.loyalty.on);
function normPhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2); else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : '';
}
function customerOf(r, phone, create, name) {
  if (!db.customers) db.customers = [];
  let c = db.customers.find(x => x.restaurantId === r.id && x.phone === phone);
  if (!c && create) { c = { id: id(12), restaurantId: r.id, phone, name: '', points: 0, spent: 0, visits: 0, createdAt: now(), lastAt: now(), history: [] }; db.customers.push(c); }
  if (c && name && !c.name) c.name = str(name, 60);
  return c;
}
function pointsLog(c, type, points, note, orderId) { c.history = [{ at: now(), type, points, note: note || '', ...(orderId ? { orderId } : {}) }, ...(c.history || [])].slice(0, 100); c.lastAt = now(); }
// 1.0.21: take back points when an order is cancelled, un-served or a cleared table is put back
function unearn(r, o) {
  if (!o.pointsAt) return 0; const c = o.loyaltyPhone && customerOf(r, o.loyaltyPhone, false); const pts = o.points || 0;
  if (c) { c.points = Math.max(0, c.points - pts); c.spent = money(Math.max(0, c.spent - o.total)); c.visits = Math.max(0, c.visits - 1); pointsLog(c, 'undo', -pts, `Order #${o.number} undone`, o.id); }
  delete o.pointsAt; delete o.points; return pts;
}
// 1.0.21: deleted dishes, tables, categories and coupons can be put back for 30 days
function toTrash(r, kind, obj) { db.trash = (db.trash || []).filter(x => Date.now() - Date.parse(x.at) < 30 * DAY).slice(-500); const t = { id: id(10), rid: r.id, kind, obj: JSON.parse(JSON.stringify(obj)), at: now() }; db.trash.push(t); return t.id; }
function earnFor(r, o) { // points are added once, when the order is served or the table is cleared
  if (!loyaltyOn(r) || !o.loyaltyPhone || o.pointsAt || o.status === 'cancelled') return 0;
  const c = customerOf(r, o.loyaltyPhone, true, o.customerName && !/,/.test(o.customerName) ? o.customerName : '');
  const pts = Math.floor(o.total / Math.max(1, r.loyalty.spend));
  o.pointsAt = now(); o.points = pts; c.points += pts; c.spent = money(c.spent + o.total); c.visits++;
  pointsLog(c, 'earn', pts, `Order #${o.number}`, o.id);
  return pts;
}
const customerView = c => ({ phone: c.phone, name: c.name, points: c.points, spent: c.spent, visits: c.visits, lastAt: c.lastAt, createdAt: c.createdAt, history: (c.history || []).slice(0, 20) });
const DAY = 86400000;
// guest accounts: phone (10 digits, Indian numbers) or email
function normLogin(v) {
  v = String(v || '').trim();
  if (v.includes('@')) { v = v.toLowerCase(); return /^[^\s@]{1,64}@[^\s@]{1,120}\.[a-z]{2,}$/.test(v) ? { type: 'email', value: v } : null; }
  let d = v.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2); else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? { type: 'phone', value: d } : null;
}
function guestOf(req, r) {
  const v = unsign(cookies(req)['vd_guest_' + r.id]); if (!v) return null;
  const [gid, ver] = v.split('|');
  const g = db.guests.find(x => x.id === gid && x.restaurantId === r.id);
  return g && String(g.ver || 0) === ver ? g : null;
}
const publicGuest = g => ({ name: g.name, phone: g.phone ? g.phone.replace(/^(\d{2})\d{5}(\d{3})$/, '$1•••••$2') : '', email: g.email });
const tries = new Map();
function tooMany(key) { const t = tries.get(key); return t && t.n >= 8 && Date.now() - t.at < 10 * 60000; }
function failCount(key) { const t = tries.get(key) || { n: 0, at: 0 }; if (Date.now() - t.at > 10 * 60000) t.n = 0; t.n++; t.at = Date.now(); tries.set(key, t); }
// ---- Password reset by email code ----
const mailer = require('./lib/mailer');
const smtpCfg = () => { const e = process.env; if (e.SMTP_HOST) return { host: e.SMTP_HOST, port: +e.SMTP_PORT || 465, user: e.SMTP_USER, pass: e.SMTP_PASS, from: e.SMTP_FROM || e.SMTP_USER }; const c = db.config && db.config.smtp; return c && c.host && c.user && c.pass ? c : null; };
const resetCodes = new Map(); // restaurant id -> { hash, exp, tries }
const escH = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const maskEmail = e => String(e || '').replace(/^(.)(.*?)(.)?@/, (m, a, b, c) => a + '•'.repeat(Math.min(6, Math.max(2, b.length))) + (c || '') + '@');
const codeHash = (rid, code) => crypto.createHash('sha256').update(rid + '|' + code + '|' + db.config.secret).digest('hex');
// ---- New offers to diners: phone notification (web push) + email, each restaurant only reaches its own guests ----
// A guest gets an offer when they have an account at that restaurant and either turned on notifications on a phone
// (g.push) or have an email and did not stop offer emails (g.mailOff). Owner sends from Offers; jobs survive a restart.
const webpush = require('./lib/webpush');
const OFFER_MAIL_DAY = Number(process.env.OFFER_MAIL_DAY) || 1500; // stays under Google Workspace's 2,000 a day, leaves room for other mail
const OFFER_SENDS_DAY = 3; // per restaurant, so guests are not flooded
const vapidKeys = () => { if (!db.config.vapid) { db.config.vapid = webpush.generateKeys(); save(); } return db.config.vapid; };
const offerSig = gid => crypto.createHmac('sha256', db.config.secret).update('offers|' + gid).digest('base64url').slice(0, 24);
const offerSigOk = (gid, s) => { const a = Buffer.from(offerSig(String(gid || ''))), b = Buffer.from(String(s || '')); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const istDay = (t = Date.now()) => new Date(t + 330 * 60000).toISOString().slice(0, 10);
const couponLive = c => c.active && (!c.expires || c.expires >= istDay()) && !(c.maxUses && (c.uses || 0) >= c.maxUses);
const reachable = (g, mail) => (g.push && g.push.length) || (mail && g.email && !g.mailOff);
function offerAudience(r) {
  const list = db.guests.filter(g => g.restaurantId === r.id), mail = !!smtpCfg();
  return { guests: list.length, push: list.filter(g => g.push && g.push.length).length, mail: list.filter(g => g.email && !g.mailOff).length, mailOff: list.filter(g => g.email && g.mailOff).length, phoneOnly: list.filter(g => !g.email && !(g.push && g.push.length)).length, reach: list.filter(g => reachable(g, mail)).length, emailReady: mail };
}
function offerWhy(r, c) { // reason it can't be sent now, or ''
  if (!couponLive(c)) return 'Turn this coupon on (and check its end date) before sending it.';
  const last = c.announce && Date.parse(c.announce.at);
  if (last && Date.now() - last < 20 * 3600000) return 'This offer was already sent today. You can send it again tomorrow.';
  const today = (r.offerSends || []).filter(x => istDay(Date.parse(x)) === istDay()).length;
  if (today >= OFFER_SENDS_DAY) return `You have sent ${OFFER_SENDS_DAY} offers today. Send the next one tomorrow, so customers keep their notifications on.`;
  if (!offerAudience(r).reach) return 'No customers can get offers yet. They appear here after they log in on your menu and turn on offers.';
  return '';
}
function startOffer(r, c, base) {
  const mail = !!smtpCfg(), left = db.guests.filter(g => g.restaurantId === r.id && reachable(g, mail)).map(g => g.id);
  c.announce = { at: now(), total: left.length, push: 0, pushFail: 0, mail: 0, mailFail: 0, mailSkipped: 0, status: 'sending', emailReady: mail };
  r.offerSends = [now(), ...(r.offerSends || [])].slice(0, 20);
  db.offerJobs = (db.offerJobs || []).filter(j => j.cid !== c.id);
  db.offerJobs.push({ id: id(10), cid: c.id, rid: r.id, base: String(base || SITE_URL).replace(/\/$/, ''), left });
  save(); runOfferJobs();
  return c.announce;
}
function offerMail(r, c, g, base) {
  const label = couponLabel(c, r), menu = `${base}/m/${r.slug}`, stop = `${base}/offers/stop?g=${g.id}&s=${offerSig(g.id)}`;
  const color = /^#[0-9a-f]{6}$/i.test(r.brandColor || '') ? r.brandColor : '#E4572E';
  const until = c.expires ? new Date(c.expires + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
  const logo = r.logo && /^\/uploads\/[\w.-]+$/.test(r.logo) ? base + r.logo : '';
  const subject = `${r.name}: ${label}`;
  const lines = [c.note, until && `Valid till ${until}.`, c.maxUses && 'Limited number of uses.'].filter(Boolean);
  const text = `Hi ${g.name || 'there'},\n\n${r.name} has a new offer for you: ${label}.\nUse code ${c.code} when you order from the menu.\n${lines.join('\n')}\n\nSee the menu: ${menu}\n\nYou get this because you have an account at ${r.name}. Stop offer emails: ${stop}`;
  const html = `<div style="background:#FBF6EE;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#2b211b"><div style="max-width:480px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #eee3d3">
<div style="background:${color};padding:22px 24px;color:#fff">${logo ? `<img src="${escH(logo)}" alt="" width="44" height="44" style="border-radius:12px;background:#fff;vertical-align:middle;margin-right:10px">` : ''}<span style="font-size:18px;font-weight:bold;vertical-align:middle">${escH(r.name)}</span></div>
<div style="padding:24px"><p style="margin:0 0 6px;color:#7a6f63;font-size:14px">Hi ${escH(g.name || 'there')}, a new offer for you</p>
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2">${escH(label)}</h1>
<div style="border:2px dashed ${color};border-radius:14px;padding:14px;text-align:center;margin:0 0 16px"><div style="font-size:12px;letter-spacing:.12em;color:#7a6f63">USE CODE</div><div style="font-size:26px;font-weight:bold;letter-spacing:.06em;font-family:'Courier New',monospace">${escH(c.code)}</div></div>
${lines.map(l => `<p style="margin:0 0 6px;font-size:14px">${escH(l)}</p>`).join('')}
<p style="margin:18px 0 0"><a href="${escH(menu)}" style="display:inline-block;background:${color};color:#fff;padding:13px 22px;border-radius:12px;text-decoration:none;font-weight:bold">See the menu</a></p></div></div>
<p style="max-width:480px;margin:14px auto 0;font-size:12px;color:#8a8178;text-align:center">You get this because you have an account at ${escH(r.name)}.<br><a href="${escH(stop)}" style="color:#8a8178">Stop offer emails from ${escH(r.name)}</a> · Sent with Veyra Dine In</p></div>`;
  const cfg = smtpCfg(), addr = (/<([^>]+)>/.exec(cfg.from || '') || [])[1] || cfg.from || cfg.user;
  return { cfg: { ...cfg, from: `"${String(r.name).replace(/["\\\r\n]/g, '').slice(0, 60)} via Veyra Dine In" <${addr}>` }, to: g.email, subject, text, html, headers: { 'List-Unsubscribe': `<${stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } };
}
let offerBusy = false;
async function runOfferJobs() {
  if (offerBusy) return; offerBusy = true;
  try {
    while ((db.offerJobs || []).length) {
      const j = db.offerJobs[0], r = db.restaurants.find(x => x.id === j.rid), c = r && db.coupons.find(x => x.id === j.cid && x.restaurantId === r.id);
      if (!r || !c || !c.announce) { db.offerJobs.shift(); save(); continue; }
      const A = c.announce, cfg = smtpCfg(), keys = vapidKeys();
      let n = 0;
      while (j.left.length) {
        const g = db.guests.find(x => x.id === j.left[0] && x.restaurantId === r.id);
        if (g) {
          const subs = (g.push || []).slice();
          if (subs.length) {
            const icon = r.logo && /^\/uploads\/[\w.-]+$/.test(r.logo) ? j.base + r.logo : j.base + '/icon-192.png';
            const payload = { title: `${r.name}: new offer`, body: `${couponLabel(c, r)}. Use code ${c.code}${c.note ? '. ' + c.note : ''}`, url: `${j.base}/m/${r.slug}#rewards`, icon, tag: 'offer-' + c.id, g: g.id, s: offerSig(g.id), rid: r.slug };
            let ok = false;
            await Promise.all(subs.map(async s => {
              try { const x = await webpush.send(s, payload, keys, { subject: 'mailto:' + CONTACT_EMAIL });
                if (x.status === 404 || x.status === 410) g.push = (g.push || []).filter(y => y.endpoint !== s.endpoint);
                else if (x.status >= 200 && x.status < 300) ok = true; else console.log('[offers] push', x.status, x.text.slice(0, 120));
              } catch (e) { console.log('[offers] push failed', e.message); }
            }));
            if (ok) A.push++; else A.pushFail++;
          }
          if (g.email && !g.mailOff && cfg) {
            const day = db.config.offerMail && db.config.offerMail.day === istDay() ? db.config.offerMail : (db.config.offerMail = { day: istDay(), n: 0 });
            if (day.n >= OFFER_MAIL_DAY) A.mailSkipped++;
            else {
              try { const mm = offerMail(r, c, g, j.base); await mailer.send(mm.cfg, Object.assign(mm, { framed: true })); A.mail++; day.n++; }
              catch (e) { A.mailFail++; A.mailError = str(e.message, 160); console.log('[offers] email failed', e.message); }
              await new Promise(z => setTimeout(z, Number(process.env.OFFER_MAIL_GAP_MS) || 1200)); // gentle pace for the mail server
            }
          }
        }
        j.left.shift();
        if (++n % 10 === 0) save();
      }
      A.status = 'done'; A.doneAt = now();
      db.offerJobs.shift(); save();
      console.log(`[offers] ${r.name} ${c.code}: ${A.push} phones, ${A.mail} emails`);
    }
  } finally { offerBusy = false; }
}
setTimeout(() => runOfferJobs().catch(e => console.log('[offers]', e.message)), 5000).unref(); // pick up a send that was running when the server restarted
const stopPage = (title, msg, btn) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escH(title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FBF6EE;color:#2b211b;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px;box-sizing:border-box}.b{background:#fff;border:1px solid #eee3d3;border-radius:20px;padding:30px 26px;max-width:420px;width:100%;text-align:center;box-shadow:0 10px 30px rgba(43,33,27,.06)}h1{font-size:22px;margin:0 0 8px}p{margin:0 0 18px;color:#5f554b}button{font:inherit;font-weight:700;border:0;border-radius:12px;padding:13px 22px;background:#E4572E;color:#fff;cursor:pointer;min-height:48px}button.g{background:#f1e9de;color:#2b211b}</style></head>
<body><div class="b"><h1>${escH(title)}</h1><p>${msg}</p>${btn || ''}</div></body></html>`;
// ---- Short license keys: VEYRA-XXXX-XXXX-XXXX ----
// Veyra HQ makes a normal signed key that carries the short code (payload.s) and registers it on the online
// server. Restaurants type the short code; the server (or the local app, through the online server) swaps it
// for the signed key and records which restaurant activated it. Old VD1- keys keep working as before.
const LICENSE_SERVER = (process.env.LICENSE_SERVER || 'https://dinein.veyracreatives.com').replace(/\/$/, '');
const SHORT_RE = /^VEYRA-?([0-9A-HJKMNP-TV-Z]{4})-?([0-9A-HJKMNP-TV-Z]{4})-?([0-9A-HJKMNP-TV-Z]{4})$/;
function normShort(raw) {
  const k = String(raw || '').toUpperCase().replace(/[\s‐-―]+/g, m => /\s/.test(m) ? '' : '-').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/^VEYRA(?=[0-9A-Z])/, 'VEYRA-');
  const m = SHORT_RE.exec(k);
  return m ? `VEYRA-${m[1]}-${m[2]}-${m[3]}` : null;
}
function hqSigned(msg, sig) { // requests from Veyra HQ are signed with the private license key
  try { return crypto.verify(null, Buffer.from(msg), LICENSE_PUBLIC_KEY, Buffer.from(String(sig || ''), 'base64url')); } catch { return false; }
}
function claimLocal(code, rid, name, via, ip) {
  db.licenseCodes = db.licenseCodes || {};
  const L = db.licenseCodes[code];
  if (L && L.revoked) { const e = new Error('This license key has been stopped. Please email Veyra at ' + CONTACT_EMAIL + '.'); e.status = 403; throw e; }
  if (!L) { const e = new Error('This license key was not found. Please check it, or email Veyra at ' + CONTACT_EMAIL + '.'); e.status = 404; throw e; }
  L.activations = L.activations || [];
  const other = L.activations.find(a => a.rid !== rid);
  if (other) { const e = new Error('This license key is already used by another restaurant. Email Veyra at ' + CONTACT_EMAIL + ' if you moved to a new computer.'); e.status = 409; throw e; }
  const a = L.activations.find(x => x.rid === rid);
  if (a) { a.lastAt = now(); a.name = name; } else L.activations.push({ rid, name: str(name, 80), via, ip: ip || '', at: now(), lastAt: now() });
  save();
  return L.key;
}
function postJson(url, data) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(data), u = new URL(url);
    const rq = require(u.protocol === 'http:' ? 'http' : 'https').request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, r => {
      let s = ''; r.on('data', c => s += c); r.on('end', () => { let j = {}; try { j = JSON.parse(s); } catch {} if (r.statusCode >= 400) { const e = new Error(j.error || 'The license server answered ' + r.statusCode); e.status = r.statusCode; return reject(e); } resolve(j); });
    });
    rq.on('error', () => { const e = new Error('Could not reach the Veyra license server. Check the internet and try again.'); e.status = 503; reject(e); });
    rq.setTimeout(15000, () => rq.destroy(new Error('timeout')));
    rq.end(body);
  });
}
async function claimShort(code, r, req) {
  db.licenseCodes = db.licenseCodes || {};
  const central = db.licenseCodes[code] || baseUrl(req).replace(/\/$/, '') === LICENSE_SERVER;
  if (central) return claimLocal(code, r.id, r.name, 'online', clientIp(req));
  const j = await postJson(LICENSE_SERVER + '/api/licenses/claim', { code, rid: (db.config.installId || (db.config.installId = id())) + ':' + r.id, name: r.name });
  return j.key;
}
// Is this restaurant allowed to take orders? (trial running, or paid)
// Search engines only list menus that are live and have a real menu (at least 5 dishes), so test and empty accounts stay out of Google
// A menu is listed on Google only when the owner turns on "Show my menu on Google" (test menus stay hidden).
function menuIndexable(r) { return r.listed === true && !r.demo && access(r).active && !r.suspended && db.items.filter(i => i.restaurantId === r.id && !i.hidden).length >= 5; }
function access(r) {
  if (r.suspended) return { plan: 'suspended', active: false, daysLeft: 0 };
  const plan = r.plan || 'lifetime'; // restaurants made before plans existed keep working
  if (plan === 'lifetime') return { plan, active: true };
  const until = plan === 'trial' ? r.trialEnds : r.paidUntil;
  const daysLeft = until ? Math.ceil((Date.parse(until) - Date.now()) / DAY) : 0;
  return { plan, active: daysLeft > 0, daysLeft: Math.max(0, daysLeft), until };
}
// ---------- Razorpay: restaurants buy Veyra Dine In plans online ----------
// Only for plan payments to Veyra (monthly, 6 months, yearly, and update renewal for lifetime licenses sold before). Never for guest bills.
// Keys come from env (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET) or /platform > Online payments.
const rzp = require('./lib/razorpay');
const PAY_PLANS = ['monthly', 'halfyearly', 'yearly', 'updates'];
const PLAN_NAMES = { monthly: 'Monthly plan', halfyearly: '6-month plan', yearly: 'Yearly plan', lifetime: 'Lifetime license', updates: 'Lifetime update renewal (1 year)' }; // lifetime kept for old receipts
function rzpCfg() {
  if (HUB) return null;
  const e = process.env;
  const c = e.RAZORPAY_KEY_ID ? { keyId: e.RAZORPAY_KEY_ID, keySecret: e.RAZORPAY_KEY_SECRET, webhookSecret: e.RAZORPAY_WEBHOOK_SECRET || '', fromEnv: true } : (db.config.razorpay || null);
  return c && c.keyId && c.keySecret ? Object.assign({ mode: /^rzp_live_/.test(c.keyId) ? 'live' : 'test' }, c) : null;
}
const addYear = (iso, n = 1) => { const d = new Date(iso); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString(); };
const addMonths = (iso, n) => { const d = new Date(iso), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString(); };
// What a restaurant may buy right now, or why not.
function payCheck(r, plan) {
  if (!PAY_PLANS.includes(plan)) return 'Choose Monthly, 6 months or Yearly';
  if (r.suspended) return 'This account is paused. Please email Veyra at ' + CONTACT_EMAIL + '.';
  const a = access(r);
  if (plan === 'updates') return a.plan === 'lifetime' ? null : 'Update renewal is only for lifetime licenses';
  if (a.plan === 'lifetime') return 'You already have a lifetime license';
  return null;
}
// ---------- discount codes for buying plans (made in Veyra HQ, e.g. DECASPORT20) ----------
// A code takes % or ₹ off a one-time plan payment (Razorpay, or HQ "Mark as paid"). Monthly auto-debit always charges the full price.
// Sign-ups that typed a code (or came from a ?code= link) are counted, and the code is filled in for them when they buy.
const cleanCode = c => String(c || '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 30);
const codeSales = c => (db.payments || []).filter(x => x.status === 'paid' && x.code === c.code && x.mode !== 'test');
function planCodeCheck(raw, plan) {
  const code = cleanCode(raw); if (!code) return { error: 'Type a discount code' };
  const c = db.planCodes.find(x => x.code === code);
  if (!c || !c.active) return { error: 'This discount code is not valid' };
  if (c.from && c.from > istDay()) return { error: 'This discount code starts on ' + fmtDate(c.from) };
  if (c.until && c.until < istDay()) return { error: 'This discount code has expired' };
  if (c.maxUses && codeSales(c).length >= c.maxUses) return { error: 'This discount code has been fully used' };
  if (plan && c.plans && c.plans.length && !c.plans.includes(plan)) return { error: `This code does not work on the ${PLAN_NAMES[plan] || plan}` };
  return { c };
}
const codeOff = (c, price) => { price = Number(price) || 0; const off = c.kind === 'flat' ? Number(c.value) : Math.round(price * Number(c.value) / 100); return Math.max(0, Math.min(off, price - 1)); }; // never below ₹1 (Razorpay minimum)
const codeLabel = c => (c.kind === 'flat' ? inrTxt(c.value) + ' off' : c.value + '% off') + (c.plans && c.plans.length ? ' the ' + c.plans.map(p => PLAN_NAMES[p] || p).join(', ').replace(/ plan(?=,)/g, '') : ' any plan');
function codeQuote(c, r) { // prices with this code for every plan it works on
  const prices = {};
  for (const p of PAY_PLANS) if (Number(PLANS[p]) > 0 && (!c.plans || !c.plans.length || c.plans.includes(p)) && (!r || !payCheck(r, p))) prices[p] = { was: Number(PLANS[p]), now: Number(PLANS[p]) - codeOff(c, PLANS[p]) };
  return { code: c.code, label: codeLabel(c), prices, until: c.until || null };
}
function planCodeView(c) {
  const sales = codeSales(c), signups = db.restaurants.filter(r => r.refCode === c.code);
  return { ...c, label: codeLabel(c), uses: sales.length, revenue: money(sales.reduce((a, x) => a + (Number(x.amount) || 0), 0)), discount: money(sales.reduce((a, x) => a + (Number(x.discount) || 0), 0)),
    signups: signups.length, buyers: new Set(sales.map(x => x.rid)).size, paidSignups: signups.filter(r => sales.some(x => x.rid === r.id)).length,
    recent: sales.slice(-20).reverse().map(x => ({ restaurant: x.name, plan: x.plan, amount: x.amount, discount: x.discount || 0, at: x.paidAt, receipt: x.receipt })),
    people: signups.slice(-50).reverse().map(r => ({ id: r.id, name: r.name, at: r.createdAt, plan: access(r).plan })) };
}
function codeSave(b) {
  const code = cleanCode(b.code), kind = b.kind === 'flat' ? 'flat' : 'percent', value = Math.round(Number(b.value) || 0);
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) throw new Error('Code: 3 to 24 letters or numbers, like DECASPORT20');
  if (kind === 'percent' ? !(value >= 1 && value <= 95) : !(value >= 1)) throw new Error(kind === 'percent' ? 'Percent off must be 1 to 95' : 'Amount off must be more than ₹0');
  const plans = (Array.isArray(b.plans) ? b.plans : []).filter(p => PAY_PLANS.includes(p));
  const day = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
  let c = b.id ? db.planCodes.find(x => x.id === b.id) : null;
  if (b.id && !c) throw new Error('Code not found');
  if (db.planCodes.some(x => x.code === code && x !== c)) throw new Error('There is already a code ' + code);
  if (c && c.code !== code && codeSales(c).length) throw new Error('This code was already used, so its name cannot change. Make a new code instead.');
  if (!c) { c = { id: id(10), createdAt: now() }; db.planCodes.push(c); }
  Object.assign(c, { code, kind, value, plans, from: day(b.from), until: day(b.until), maxUses: Math.max(0, Math.round(Number(b.maxUses) || 0)), note: str(b.note, 120), active: b.active !== false, updatedAt: now() });
  save(); return c;
}
// Turn a paid Razorpay order into a plan. Safe to call twice (checkout + webhook): it only applies once.
function applyPayment(pay, info = {}) {
  if (pay.status === 'paid') return false;
  const r = db.restaurants.find(x => x.id === pay.rid); if (!r) return false;
  pay.prev = { plan: r.plan, paidUntil: r.paidUntil || null, updatesUntil: r.updatesUntil || null, paidVia: r.paidVia || null, activatedAt: r.activatedAt || null, lastPaymentId: r.lastPaymentId || null, suspended: !!r.suspended }; // 1.0.21: lets a manual "Mark as paid" made by mistake be undone
  const t = now(), today = t.slice(0, 10);
  if (TERM_PLANS.includes(pay.plan)) {
    const cur = TERM_PLANS.includes(r.plan) && r.paidUntil && Date.parse(r.paidUntil) > Date.now() ? r.paidUntil : t; // renewing early adds on to the end
    r.paidUntil = pay.plan === 'monthly' ? (pay.auto ? addMonths(cur, 1) : new Date(Date.parse(cur) + 30 * DAY).toISOString()) : pay.plan === 'halfyearly' ? addMonths(cur, 6) : addYear(cur);
    if (!(cur !== t && (PLAN_RANK[r.plan] || 0) > PLAN_RANK[pay.plan])) r.plan = pay.plan; // a shorter plan added to a running longer one keeps the longer name
  } else if (pay.plan === 'lifetime') { // not sold any more; kept so an old unpaid lifetime order that still gets paid is honoured
    r.plan = 'lifetime'; r.paidUntil = null; r.updatesUntil = addYear(today + 'T00:00:00Z').slice(0, 10);
  } else if (pay.plan === 'updates') {
    const cur = r.updatesUntil || (r.licenseKey && verifyKey(r.licenseKey).ok ? updatesUntilOf(verifyKey(r.licenseKey).payload) : null);
    r.updatesUntil = addYear((cur && cur > today ? cur : today) + 'T00:00:00Z').slice(0, 10);
  }
  r.paidVia = 'razorpay'; r.activatedAt = r.activatedAt || t; r.lastPaymentId = pay.id; if (r.vid) VA.server(r.vid, 'paid', { n: r.name, id: r.id, amt: Number(pay.amount) || 0 });
  db.config.paySeq = (db.config.paySeq || 0) + 1;
  Object.assign(pay, { status: 'paid', paidAt: t, paymentId: info.paymentId || pay.paymentId || '', method: info.method || pay.method || '', via: info.via || 'checkout',
    receipt: `VDP-${t.slice(0, 4)}-${String(db.config.paySeq).padStart(4, '0')}`, until: r.plan === 'lifetime' ? null : r.paidUntil, updatesUntil: r.updatesUntil || null });
  save();
  emit(r.id, 'plan', { restaurant: adminRestaurant(r) });
  payEmail(r, pay).catch(e => console.log('[pay] receipt email failed:', e.message));
  console.log(`[pay] ${pay.receipt} ${r.name}: ${pay.plan} ₹${pay.amount} (${pay.mode})`);
  return true;
}
// 1.0.21: undo a manual "Mark as paid" made by mistake (HQ or /platform). Razorpay payments are refunded in Razorpay instead.
function undoManualPayment(pay) {
  if (!pay || pay.status !== 'paid') { const e = new Error('This payment is not active'); e.status = 404; throw e; }
  if (pay.mode !== 'manual') { const e = new Error('Only payments marked by hand can be undone here. Refund Razorpay payments in Razorpay.'); e.status = 400; throw e; }
  if (!pay.prev) { const e = new Error('This payment was made before undo existed, so the old plan is not known. Change the plan by hand.'); e.status = 400; throw e; }
  const r = db.restaurants.find(x => x.id === pay.rid); if (!r) { const e = new Error('Restaurant not found'); e.status = 404; throw e; }
  if ((db.payments || []).some(x => x.rid === r.id && x.status === 'paid' && x !== pay && (x.paidAt || '') > (pay.paidAt || ''))) { const e = new Error('This restaurant paid again after this. Undo the newer payment first.'); e.status = 409; throw e; }
  const pv = pay.prev; r.plan = pv.plan; r.paidUntil = pv.paidUntil; r.updatesUntil = pv.updatesUntil; r.paidVia = pv.paidVia; r.activatedAt = pv.activatedAt; r.lastPaymentId = pv.lastPaymentId; if (pv.suspended) r.suspended = true;
  pay.status = 'void'; pay.voidAt = now(); save(); emit(r.id, 'plan', { restaurant: adminRestaurant(r) });
  console.log(`[pay] ${pay.receipt} ${r.name}: undone (marked paid by mistake)`);
  return r;
}
const fmtDate = iso => iso ? new Date(String(iso).length === 10 ? iso + 'T00:00:00Z' : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';
const inrTxt = n => '₹' + Number(n).toLocaleString('en-IN');
function payLines(pay) {
  return [['Receipt', pay.receipt], ['Date', fmtDate(pay.paidAt)], ['Plan', PLAN_NAMES[pay.plan] + (pay.auto ? ' (auto-debit)' : '')], pay.discount ? ['Price', inrTxt(pay.listPrice || pay.amount + pay.discount)] : null, pay.discount ? ['Discount code ' + pay.code, '- ' + inrTxt(pay.discount)] : null, ['Amount paid', inrTxt(pay.amount)],
    pay.plan === 'lifetime' ? ['Valid', 'Lifetime'] : pay.until && pay.plan !== 'updates' ? ['Active until', fmtDate(pay.until)] : null,
    pay.updatesUntil && (pay.plan === 'lifetime' || pay.plan === 'updates') ? ['Updates until', fmtDate(pay.updatesUntil)] : null,
    pay.mode === 'manual' ? (pay.paymentId ? ['Reference', pay.paymentId] : null) : ['Razorpay payment ID', pay.paymentId || '-'], pay.method ? ['Paid by', pay.method === 'netbanking' ? 'Netbanking' : pay.method.length <= 4 ? pay.method.toUpperCase() : pay.method[0].toUpperCase() + pay.method.slice(1)] : null].filter(Boolean);
}
function keyMail(code, to, b) {
  const plan = ['monthly', 'halfyearly', 'yearly', 'lifetime'].includes(b.plan) ? b.plan : 'yearly', name = str(b.name, 120), amt = Number(b.amount) || 0;
  const rows = [['Restaurant', name || '-'], ['Plan', PLAN_NAMES[plan]]].concat(amt > 0 ? [['Amount paid', '₹' + amt.toLocaleString('en-IN') + (b.method ? ' by ' + str(b.method, 30) : '')]] : []).concat(b.receipt ? [['Receipt', str(b.receipt, 40)]] : []).concat(b.until ? [[plan === 'lifetime' ? 'Updates included until' : 'Active until', /^\d{4}-\d{2}-\d{2}$/.test(String(b.until)) ? new Date(b.until + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : str(b.until, 20)]] : []);
  const admin = SITE_URL + '/admin';
  const steps = ['Open your Veyra Dine In admin (on the website or the Windows app) and log in.', 'Go to <b>Plan &amp; billing</b>, or tap <b>Enter license key</b>.', 'Paste the key and press <b>Activate</b>.'];
  const text = `Hi,\n\nThank you for buying Veyra Dine In. Here is your license key:\n\n    ${code}\n\nHow to use it:\n1. Open your Veyra Dine In admin (on the website or the Windows app) and log in.\n2. Go to Plan & billing, or tap Enter license key.\n3. Paste the key and press Activate.\n\n${rows.map(([a, c]) => a + ': ' + c).join('\n')}\n\nAdmin: ${admin}\n\nNo GST is charged. Need help? Just reply to this email, or write to ${CONTACT_EMAIL}.\n\nVeyra Creative & Digital Lab`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;color:#1f1a14"><h2 style="margin:0 0 6px">Your license key</h2><p>Thank you for buying Veyra Dine In. Here is your key. It works for one restaurant.</p>
<div style="font:700 24px/1.2 Consolas,monospace;letter-spacing:2px;background:#FDE7DC;color:#C2410C;padding:16px;border-radius:12px;text-align:center;margin:14px 0">${escH(code)}</div>
<ol style="padding-left:20px;line-height:1.6;margin:0 0 14px">${steps.map(x => `<li>${x}</li>`).join('')}</ol>
<table style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([a, c], i) => `<tr><td style="padding:6px 0;color:#7a6f63;${i ? 'border-top:1px solid #eee' : ''}">${escH(a)}</td><td style="padding:6px 0;font-weight:bold;${i ? 'border-top:1px solid #eee' : ''}">${escH(c)}</td></tr>`).join('')}</table>
<p><a href="${admin}" style="display:inline-block;background:#E4572E;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Open my admin</a></p><p style="color:#7a6f63;font-size:13px">No GST is charged. Need help? Just reply to this email, or write to ${CONTACT_EMAIL}.<br>Veyra Creative &amp; Digital Lab</p></div>`;
  return { to, replyTo: CONTACT_EMAIL, subject: `Your Veyra Dine In license key (${PLAN_NAMES[plan]})`, text, html };
}
async function payEmail(r, pay) {
  const cfg = smtpCfg(); if (!cfg || !r.email) return;
  const lines = payLines(pay);
  const text = `Hi ${r.ownerName || r.name},\n\nThank you for buying Veyra Dine In. Your payment is received and your plan is already active. There is no key to enter: just open your admin.\n\nRestaurant: ${r.name}\n${lines.map(([a, b]) => a + ': ' + b).join('\n')}\n\nAdmin: https://dinein.veyracreatives.com/admin/${r.slug}\n\nNo GST is charged. Need help? Just reply to this email, or write to ${CONTACT_EMAIL}.\n\nVeyra Creative & Digital Lab`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;color:#1f1a14"><h2 style="margin:0 0 6px">Payment received</h2><p>Hi ${escH(r.ownerName || r.name)},<br>Thank you for buying Veyra Dine In. Your plan is already active. There is no key to enter: just open your admin.</p>
<table style="border-collapse:collapse;width:100%;font-size:14px"><tr><td style="padding:6px 0;color:#7a6f63">Restaurant</td><td style="padding:6px 0;font-weight:bold">${escH(r.name)}</td></tr>${lines.map(([a, b]) => `<tr><td style="padding:6px 0;color:#7a6f63;border-top:1px solid #eee">${escH(a)}</td><td style="padding:6px 0;font-weight:bold;border-top:1px solid #eee">${escH(b)}</td></tr>`).join('')}</table>
<p><a href="https://dinein.veyracreatives.com/admin/${encodeURIComponent(r.slug)}" style="display:inline-block;background:#E4572E;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Open my admin</a></p><p style="color:#7a6f63;font-size:13px">No GST is charged. Need help? Just reply to this email, or write to ${CONTACT_EMAIL}.<br>Veyra Creative &amp; Digital Lab</p></div>`;
  const pdf = BILLS.planPdf(r, pay);
  await mailer.send(cfg, { to: r.email, subject: `Payment received: Veyra Dine In ${PLAN_NAMES[pay.plan]} (${pay.receipt})`, text: text.replace('\n\nNo GST', '\n\nThe PDF receipt is attached.\n\nNo GST'), html: html.replace('<p style="color:#7a6f63;font-size:13px">No GST', '<p style="color:#7a6f63;font-size:13px">The PDF receipt is attached. No GST'), attachments: pdf ? [{ filename: `Receipt-${pay.receipt}.pdf`, content: pdf, contentType: 'application/pdf' }] : [] });
  pay.emailed = now(); save();
}
async function payOrder(r, plan, req, dcode) {
  const cfg = rzpCfg(); if (!cfg) { const e = new Error('Online payment is not set up yet'); e.status = 400; throw e; }
  const why = payCheck(r, plan); if (why) { const e = new Error(why); e.status = 400; throw e; }
  const listPrice = Number(PLANS[plan]); if (!(listPrice > 0)) { const e = new Error('This plan has no price yet'); e.status = 400; throw e; }
  let c = null; if (cleanCode(dcode)) { const v = planCodeCheck(dcode, plan); if (v.error) { const e = new Error(v.error); e.status = 400; throw e; } c = v.c; }
  const discount = c ? codeOff(c, listPrice) : 0, amount = listPrice - discount;
  db.payments = db.payments || [];
  const pid = id(12);
  const o = await rzp.call(cfg, 'POST', '/v1/orders', { amount: Math.round(amount * 100), currency: 'INR', receipt: pid, notes: Object.assign({ restaurant: r.name.slice(0, 200), restaurant_id: r.id, slug: r.slug, plan }, c ? { code: c.code, list_price: String(listPrice) } : {}) });
  db.payments.push(Object.assign({ id: pid, rid: r.id, name: r.name, plan, amount, orderId: o.id, status: 'created', mode: cfg.mode, createdAt: now(), ip: clientIp(req) }, c ? { code: c.code, listPrice, discount } : {}));
  if (db.payments.length > 5000) db.payments = db.payments.filter(x => x.status === 'paid').concat(db.payments.filter(x => x.status !== 'paid').slice(-500));
  save();
  return { keyId: cfg.keyId, orderId: o.id, amount: o.amount, currency: 'INR', mode: cfg.mode, plan, planName: PLAN_NAMES[plan], payId: pid,
    name: 'Veyra Dine In', description: `${PLAN_NAMES[plan]} for ${r.name}${c ? ` (code ${c.code})` : ''}`, listPrice, discount, dcode: c ? c.code : '', prefill: { name: r.ownerName || '', email: r.email || '', contact: (r.ownerPhone || '').replace(/[^\d+]/g, '') } };
}
function payVerify(r, b) {
  const cfg = rzpCfg(); if (!cfg) { const e = new Error('Online payment is not set up'); e.status = 400; throw e; }
  const pay = (db.payments || []).find(x => x.orderId === b.razorpay_order_id && x.rid === r.id);
  if (!pay) { const e = new Error('Payment not found'); e.status = 404; throw e; }
  if (!rzp.checkPayment(cfg, b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature)) { const e = new Error('We could not confirm this payment. If money was taken, it will be activated automatically within a few minutes, or refunded.'); e.status = 400; throw e; }
  applyPayment(pay, { paymentId: str(b.razorpay_payment_id, 60), via: 'checkout' });
  return pay;
}
const payView = x => ({ id: x.id, plan: x.plan, planName: PLAN_NAMES[x.plan] + (x.auto ? ' (auto-debit)' : ''), auto: !!x.auto, amount: x.amount, status: x.status, receipt: x.receipt || '', paidAt: x.paidAt || null, createdAt: x.createdAt, paymentId: x.paymentId || '', orderId: x.orderId, method: x.method || '', mode: x.mode, until: x.until || null, updatesUntil: x.updatesUntil || null, emailed: !!x.emailed, code: x.code || '', discount: x.discount || 0, listPrice: x.listPrice || x.amount });
// Pay link for the Windows app: payment opens in the normal browser (no login there), signed and valid for 2 hours.
const payToken = (r, plan, dcode) => sign(['pay', r.id, plan, Date.now() + 2 * 3600000, cleanCode(dcode).replace(/\|/g, '')].join('|'));
function payTokenOf(t) {
  const v = unsign(String(t || '')); if (!v) return null;
  const [k, rid, plan, exp, dcode] = v.split('|');
  if (k !== 'pay' || Date.now() > Number(exp)) return null;
  const r = db.restaurants.find(x => x.id === rid);
  return r ? { r, plan, dcode: dcode || '' } : null;
}
function receiptHtml(r, pay) {
  const rows = payLines(pay).map(([a, b]) => `<tr><td>${escH(a)}</td><td>${escH(b)}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Receipt ${escH(pay.receipt)} · Veyra Dine In</title>
<style>body{font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#FBF6EE;color:#1f1a14;margin:0;padding:24px 16px}.r{max-width:560px;margin:0 auto;background:#fff;border-radius:18px;padding:32px;box-shadow:0 10px 40px rgba(60,40,20,.08)}h1{font-size:22px;margin:0}.top{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:22px;flex-wrap:wrap}.paid{background:#E7F6EC;color:#166534;font-weight:800;border-radius:99px;padding:4px 12px;font-size:13px}table{width:100%;border-collapse:collapse}td{padding:10px 0;border-top:1px solid #eee;vertical-align:top}td:first-child{color:#7a6f63;width:45%}td:last-child{font-weight:700;word-break:break-word}.muted{color:#7a6f63;font-size:13px;margin-top:20px}button{margin-top:20px;font:inherit;font-weight:700;background:#E4572E;color:#fff;border:0;border-radius:10px;padding:11px 20px;cursor:pointer}@media print{body{background:#fff;padding:0}.r{box-shadow:none}button{display:none}}</style></head>
<body><div class="r"><div class="top"><div><h1>Payment receipt</h1><div class="muted" style="margin:2px 0 0">Veyra Creative &amp; Digital Lab · Veyra Dine In</div></div><span class="paid">PAID</span></div>
<table><tr><td>Billed to</td><td>${escH(r.name)}${r.ownerName ? '<br>' + escH(r.ownerName) : ''}${r.email ? '<br>' + escH(r.email) : ''}</td></tr>${rows}</table>
<p class="muted">Software delivered online. No GST is charged. Questions: ${CONTACT_EMAIL}.${pay.mode === 'test' ? ' TEST PAYMENT: no real money was taken.' : ''}</p><button onclick="print()">Print or save as PDF</button></div></body></html>`;
}

// ---------- Reminder emails before a trial or plan ends ----------
// Trials: 3 days and 1 day before, and on the day it ends. Monthly/6 months/Yearly: 7, 3 and 1 day before, and on the day.
// Lifetime licenses sold before 2026-12-02: 7 days before the year of updates ends, and on the day. Sent once each (r.reminded), from /platform > Email codes.
// Only the online server sends them (it has the email settings). Turn off with REMINDERS=0.
const SITE_URL = (process.env.PUBLIC_URL || LICENSE_SERVER).replace(/\/$/, '');
/* ---- visitor stats + SEO for Veyra HQ (online server only; never on restaurant PCs) ---- */
const TRACK = !HUB && !process.versions.electron && process.env.VISITOR_STATS !== '0';
const FUNNEL = [
  { label: 'Visited the website', match: e => e.t === 'view' },
  { label: 'Clicked Start free trial', match: e => e.t === 'click' && (/\/signup/.test(e.x || '') || /trial|sign ?up|get started/i.test(e.n || '')) },
  { label: 'Opened the sign-up page', match: e => e.t === 'view' && e.p === '/signup' },
  { label: 'Started filling it in', match: e => e.t === 'form' && e.p === '/signup' },
  { label: 'Trial started', match: e => e.t === 'signup' },
  { label: 'Paid for a plan', match: e => e.t === 'paid' }];
const VA = TRACK ? require('./lib/analytics').Analytics({ dataDir: DATA_DIR, base: SITE_URL, funnel: FUNNEL }) : { track() {}, server() {}, report: () => ({ error: 'Visitor stats are off on this computer' }), first: () => null, geoReady: () => false };
const SEO_HOST = (() => { try { return new URL(SITE_URL).hostname; } catch { return 'dinein.veyracreatives.com'; } })();
const seo = require('./lib/seo').SEO({ dataDir: DATA_DIR, base: SITE_URL, host: SEO_HOST, settings: () => { const c = db.config.seo = db.config.seo || {}; c.gsc = c.gsc || { sa: '', site: '' }; c.bing = c.bing || { key: '' }; c.psi = c.psi || { key: '' }; c.verify = c.verify || { google: '', bing: '' }; return c; } });
const SEO_WORDS = ['QR code menu', 'restaurant', 'Navi Mumbai', 'Thane', 'table ordering'];
const vidOf = v => String(v || '').replace(/[^\w-]/g, '').slice(0, 24);
function withTracking(html) { // tracker + search engine verification tags for public marketing pages
  if (!TRACK) return html; const V = (db.config.seo || {}).verify || {};
  const tags = (V.google ? `<meta name="google-site-verification" content="${String(V.google).replace(/[^\w-]/g, '')}">` : '') + (V.bing ? `<meta name="msvalidate.01" content="${String(V.bing).replace(/[^\w-]/g, '')}">` : '') + '<script src="/assets/va.js" defer></script>';
  return html.includes('/assets/va.js') ? html : html.replace('</head>', tags + '</head>');
}
async function seoRun(b) {
  const S = seo && db.config.seo;
  switch (b.what) {
    case 'save': {
      if (b.sa != null && String(b.sa).trim()) { let j; try { j = JSON.parse(b.sa); } catch { throw Object.assign(new Error('That is not the JSON key file. Open the downloaded .json file and copy all of it.'), { status: 400 }); } if (!j.client_email || !j.private_key) throw Object.assign(new Error('This JSON has no client_email or private_key.'), { status: 400 }); S.gsc.sa = JSON.stringify({ client_email: j.client_email, private_key: j.private_key }); }
      if (b.clearGoogle) S.gsc.sa = ''; if (b.site != null) S.gsc.site = str(b.site, 200);
      if (b.bing != null && str(b.bing)) S.bing.key = str(b.bing, 100); if (b.clearBing) S.bing.key = '';
      if (b.psi != null && str(b.psi)) S.psi.key = str(b.psi, 100);
      if (b.vGoogle != null) S.verify.google = String(b.vGoogle).replace(/.*content="([^"]+)".*/, '$1').trim().slice(0, 100);
      if (b.vBing != null) S.verify.bing = String(b.vBing).replace(/.*content="([^"]+)".*/, '$1').trim().slice(0, 100);
      siteCache = null; save(); return { msg: 'Saved' };
    }
    case 'sites': return { sites: await seo.sites() };
    case 'google': return { google: await seo.google(b.days, b.force) };
    case 'sitemap': return { msg: await seo.submitSitemap() };
    case 'inspect': return { inspect: await seo.inspect(b.url) };
    case 'backlinks': return { backlinks: await seo.backlinks(b.force) };
    case 'pagespeed': { const ps = await seo.pagespeed(b.strategy); return { pagespeed: ps, msg: ps.note || (Date.now() - ps.at > 120e3 ? 'Showing the last test from the past 12 hours, to save Google\'s daily limit.' : undefined) }; }
    default: throw Object.assign(new Error('Unknown action'), { status: 400 });
  }
}
function seoState() {
  const S = seo && (seo.site(), db.config.seo); let html = '';
  try { html = (siteCache && siteCache.home) || fs.readFileSync(path.join(PUBLIC_DIR, 'site', 'index.html'), 'utf8').replace(/<!--(MORE|FEAT)-->[\s\S]*?<!--\/\1-->\n?/g, ''); } catch {}  // check the home page as visitors get it (not home + /features together)
  return { connected: { google: !!S.gsc.sa, bing: !!S.bing.key, psiKey: !!S.psi.key }, clientEmail: seo.clientEmail(), site: S.gsc.sa ? seo.site() : '', base: SITE_URL, host: SEO_HOST, verify: S.verify, check: seo.check(html, SEO_WORDS), last: seo.last(), geo: VA.geoReady() };
}
function hqUsers() {
  const lastOrder = {}; for (const o of db.orders) if (!lastOrder[o.restaurantId] || o.createdAt > lastOrder[o.restaurantId]) lastOrder[o.restaurantId] = o.createdAt;
  return { users: db.restaurants.map(r => { const ft = r.vid ? VA.first(r.vid) : null; const a = access(r);
    return { id: r.id, name: r.ownerName || r.name, email: r.email || '', phone: r.ownerPhone || r.phone || '', restaurant: r.name, slug: r.slug, createdAt: Date.parse(r.createdAt) || 0, lastLogin: Date.parse(r.lastLoginAt || '') || 0, seen: Math.max(Date.parse(r.lastLoginAt || '') || 0, Date.parse(lastOrder[r.id] || '') || 0), logins: r.logins || 0, signIn: r.google ? 'Google' : 'Email', plan: a.plan, until: a.until || '', active: !r.suspended && a.plan !== 'expired', suspended: !!r.suspended,
      source: ft ? { src: ft.src, ref: ft.ref, utm: ft.utm, city: ft.ct, device: ft.dv, page: ft.p, first: ft.f } : null }; }).sort((x, y) => y.createdAt - x.createdAt) };
}
function reminderDue(r) {
  if (r.suspended || r.demo || !r.email || apOn(r)) return null; // auto-debit sends its own reminder before each debit
  const a = access(r);
  let until, stages, kind;
  if (a.plan === 'lifetime') { until = r.updatesUntil ? r.updatesUntil + 'T23:59:59Z' : null; stages = [7, 0]; kind = 'updates'; }
  else { until = a.plan === 'trial' ? r.trialEnds : r.paidUntil; stages = a.plan === 'trial' ? [3, 1, 0] : [7, 3, 1, 0]; kind = a.plan; }
  if (!until || !kind) return null;
  const left = Math.ceil((Date.parse(until) - Date.now()) / DAY);
  if (left < -2) return null; // ended more than 2 days ago: no mail (also stops old accounts getting one on the first run)
  const stage = stages.filter(d => left <= d).sort((x, y) => x - y)[0];
  if (stage == null) return null;
  const sent = (r.reminded && r.reminded.until === until) ? r.reminded.stages : [];
  if (sent.includes(stage)) return null;
  return { until, stage, kind, left: Math.max(0, left), stages };
}
function reminderMail(r, d) {
  const P = PLANS, on = !!rzpCfg(), when = d.left <= 0 ? 'today' : d.left === 1 ? 'tomorrow' : `in ${d.left} days`;
  const ended = Date.parse(d.until) <= Date.now();
  const link = (plan) => `${SITE_URL}/admin/${encodeURIComponent(r.slug)}${plan && on ? '?buy=' + plan : ''}`;
  let subject, lead, btns;
  if (d.kind === 'updates') {
    subject = ended ? 'Your Veyra Dine In updates have ended' : `Your Veyra Dine In updates end ${when}`;
    lead = `${ended ? 'Your year of updates for ' + r.name + ' has ended.' : 'Your year of updates for ' + r.name + ' ends ' + when + ' (' + fmtDate(d.until) + ').'} Your app keeps working as it is. To keep getting new features and fixes, renew updates for one more year for ${inrTxt(P.updates)} in Settings › Plan and license.`;
    btns = [[`Renew updates ${inrTxt(P.updates)}`, link('')]];
  } else {
    const what = d.kind === 'trial' ? 'free trial' : (PLAN_NAMES[d.kind] || d.kind + ' plan').toLowerCase();
    subject = ended ? `Your Veyra Dine In ${what} has ended` : `Your Veyra Dine In ${what} ends ${when}`;
    lead = ended ? `Your ${what} for ${r.name} has ended, so guests can't order from the QR menu right now. Your menu, tables and QR codes are all saved. Choose a plan and you're taking orders again in a minute.`
      : `Your ${what} for ${r.name} ends ${when} (${fmtDate(d.until)}). ${d.kind === 'trial' ? 'Choose a plan to keep taking orders. Everything you set up stays as it is.' : 'Renew now so orders keep coming in. Paying early adds the new time after your current plan ends.'}`;
    btns = d.kind === 'trial' ? [[`Monthly ${inrTxt(P.monthly)}`, link('monthly')], [`6 months ${inrTxt(P.halfyearly)}`, link('halfyearly')], [`Yearly ${inrTxt(P.yearly)}`, link('yearly')]]
      : [[`Renew ${{ monthly: 'for a month', halfyearly: 'for 6 months', yearly: 'for a year' }[d.kind] || d.kind} ${inrTxt(P[d.kind])}`, link(d.kind)]].concat(d.kind !== 'yearly' ? [[`Switch to yearly ${inrTxt(P.yearly)}`, link('yearly')]] : []);
  }
  const payTxt = on ? 'Pay online by UPI, card or netbanking. Your plan starts the moment you pay, with no key to enter. No GST.' : 'Reply to this email and we will send you the payment details.';
  const text = `Hi ${r.ownerName || r.name},\n\n${lead}\n\n${btns.map(([l, u]) => l + ': ' + u).join('\n')}\n\n${payTxt}\nQuestions? Write to ${CONTACT_EMAIL}.\n\nVeyra Creative & Digital Lab`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;color:#1f1a14"><h2 style="margin:0 0 10px">${escH(subject.replace(/^Your Veyra Dine In /, 'Your '))}</h2><p>Hi ${escH(r.ownerName || r.name)},</p><p>${escH(lead)}</p>
<p>${btns.map(([l, u], i) => `<a href="${escH(u)}" style="display:inline-block;margin:0 8px 8px 0;background:${i ? '#1f1a14' : '#E4572E'};color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">${escH(l)}</a>`).join('')}</p>
<p style="color:#7a6f63;font-size:13px">${escH(payTxt)}<br>Questions? Write to ${escH(CONTACT_EMAIL)}.<br>Veyra Creative &amp; Digital Lab</p></div>`;
  return { to: r.email, subject, text, html };
}
let remindBusy = false;
async function sendReminders() {
  const cfg = smtpCfg(); if (!cfg || remindBusy || HUB || process.env.REMINDERS === '0') return;
  remindBusy = true;
  try {
    for (const r of db.restaurants) {
      const d = reminderDue(r); if (!d) continue;
      try {
        await mailer.send(cfg, reminderMail(r, d));
        const prev = r.reminded && r.reminded.until === d.until ? r.reminded.stages : [];
        r.reminded = { until: d.until, stages: [...new Set([...prev, ...d.stages.filter(x => x >= d.stage)])], at: now() }; // skip earlier stages that were missed
        r.reminders = [{ at: now(), kind: d.kind, stage: d.stage }, ...(r.reminders || [])].slice(0, 20);
        save(); console.log(`[remind] ${r.name}: ${d.kind}, ${d.stage} day stage`);
      } catch (e) { console.log('[remind] failed for', r.name, e.message); }
    }
  } finally { remindBusy = false; }
}
if (!HUB && !process.versions.electron && process.env.REMINDERS !== '0') { setTimeout(() => sendReminders().catch(() => {}), 60000).unref(); setInterval(() => sendReminders().catch(() => {}), 60 * 60000).unref(); }

// ---------- Auto-debit for the Monthly plan (Razorpay Subscriptions: UPI AutoPay or card e-mandate) ----------
// The owner turns it on once; Razorpay then takes the Monthly price every month. 6 months and Yearly stay one-time payments.
// We email the owner AP_REMIND_DAYS days before every debit with a "turn this off" link. The owner (Settings), Veyra HQ, or that link can turn it off.
// Works without webhooks too: every few hours we read the subscription and its paid invoices from Razorpay.
const AP_LIVE = ['authenticated', 'active', 'pending', 'paused'];
const AP_REMIND_DAYS = 3;
const apOn = r => !!(r && r.autopay && AP_LIVE.includes(r.autopay.status));
const secIso = s => s ? new Date(Number(s) * 1000).toISOString() : null;
const apErr = (msg, status = 400) => Object.assign(new Error(msg), { status });
function apView(r) {
  const a = r.autopay; if (!a) return null;
  return { on: apOn(r), status: a.status, amount: a.amount, chargeAt: apOn(r) ? a.chargeAt || null : null, startAt: a.startAt || null, paidCount: a.paidCount || 0, since: a.activatedAt || null, createdAt: a.createdAt, offAt: a.offAt || null, offBy: a.offBy || null, remindDays: AP_REMIND_DAYS, lastReminder: a.remindedAt || null, mode: a.mode || '' };
}
function apCheck(r) {
  if (r.suspended) return 'This account is paused. Please email Veyra at ' + CONTACT_EMAIL + '.';
  if (access(r).plan === 'lifetime') return 'You already have a lifetime license';
  if (apOn(r)) return 'Auto-debit is already on';
  if (!(Number(PLANS.monthly) > 0)) return 'The Monthly plan has no price yet';
  return null;
}
async function apPlanId(cfg, amount) {
  db.config.rzpPlans = db.config.rzpPlans || {};
  const k = cfg.keyId + ':' + amount; if (db.config.rzpPlans[k]) return db.config.rzpPlans[k];
  const pl = await rzp.call(cfg, 'POST', '/v1/plans', { period: 'monthly', interval: 1, item: { name: 'Veyra Dine In Monthly', amount: Math.round(amount * 100), currency: 'INR', description: 'Monthly plan with auto-debit' }, notes: { product: 'dinein' } });
  db.config.rzpPlans[k] = pl.id; save(); return pl.id;
}
// Step 1: make the subscription. The first debit is when the trial or current plan ends (if that is more than a day away), otherwise right now.
async function apStart(r) {
  const cfg = rzpCfg(); if (!cfg) throw apErr('Online payment is not set up yet');
  const why = apCheck(r); if (why) throw apErr(why);
  const amount = Number(PLANS.monthly), a = access(r);
  const until = a.active && a.until ? Date.parse(a.until) : 0;
  const startAt = until > Date.now() + DAY ? Math.floor(until / 1000) : null;
  const old = r.autopay;
  if (old && old.status === 'created' && old.amount === amount && old.subId && Date.now() - Date.parse(old.createdAt) < 6 * 3600000 && (old.startAt || null) === secIso(startAt)) return apCheckout(r, cfg); // reuse an unfinished one
  const planId = await apPlanId(cfg, amount);
  const s = await rzp.call(cfg, 'POST', '/v1/subscriptions', Object.assign({ plan_id: planId, total_count: 120, quantity: 1, customer_notify: 1, notes: { restaurant: r.name.slice(0, 200), restaurant_id: r.id, slug: r.slug, product: 'dinein' } }, startAt ? { start_at: startAt } : {}));
  r.autopay = { subId: s.id, status: s.status || 'created', amount, planId, startAt: secIso(startAt), chargeAt: secIso(s.charge_at) || secIso(startAt), paidCount: 0, applied: [], createdAt: now(), mode: cfg.mode, log: [{ at: now(), what: 'created' }].concat(old && old.log ? old.log : []).slice(0, 30) };
  save();
  return apCheckout(r, cfg);
}
const apCheckout = (r, cfg) => ({ keyId: cfg.keyId, subscriptionId: r.autopay.subId, mode: cfg.mode, amount: r.autopay.amount, startAt: r.autopay.startAt, name: 'Veyra Dine In', description: `Monthly plan, auto-debit ${inrTxt(r.autopay.amount)} a month for ${r.name}`, prefill: { name: r.ownerName || '', email: r.email || '', contact: (r.ownerPhone || '').replace(/[^\d+]/g, '') } });
// Step 2: checkout finished. Signature = HMAC_SHA256(payment_id + "|" + subscription_id, key_secret)
async function apVerify(r, b) {
  const cfg = rzpCfg(); if (!cfg) throw apErr('Online payment is not set up');
  const a = r.autopay; if (!a || a.subId !== b.razorpay_subscription_id) throw apErr('Auto-debit not found. Please try again.', 404);
  if (!rzp.checkPayment(cfg, b.razorpay_payment_id, a.subId, b.razorpay_signature)) throw apErr('We could not confirm the auto-debit. If money was taken, it is applied automatically within a few minutes, or refunded.');
  if (a.status === 'created') apStatus(r, 'authenticated');
  try { await apSync(r); } catch (e) { console.log('[autopay] sync after checkout failed:', e.message); }
  return r.autopay;
}
// Status change, with the emails that go with it
function apStatus(r, st, by) {
  const a = r.autopay; if (!a || !st || a.status === st) return;
  const was = a.status; a.status = st; a.log = [{ at: now(), what: st, by: by || '' }].concat(a.log || []).slice(0, 30);
  if ((st === 'authenticated' || st === 'active') && !a.activatedAt) { a.activatedAt = now(); apMail(r, 'on').catch(e => console.log('[autopay] mail failed:', e.message)); }
  if (st === 'halted' && was !== 'halted') apMail(r, 'halted').catch(e => console.log('[autopay] mail failed:', e.message));
  if (st === 'cancelled' && !a.offAt) { a.offAt = now(); a.offBy = by || 'razorpay'; }
  save(); emit(r.id, 'plan', { restaurant: adminRestaurant(r) });
}
// One monthly debit went through: add a month to the plan (same as paying by hand), receipt + email as usual
function apCharge(r, pe, nextChargeSec) {
  const a = r.autopay, pid = str(pe.id, 60); if (!a || !pid) return false;
  a.applied = a.applied || [];
  if (a.applied.includes(pid) || (db.payments || []).some(x => x.paymentId === pid && x.status === 'paid')) return false;
  const amount = Math.round(Number(pe.amount) || 0) / 100; if (!(amount > 0)) return false;
  db.payments = db.payments || [];
  const pay = { id: id(12), rid: r.id, name: r.name, plan: 'monthly', amount, orderId: str(pe.order_id, 60), subId: a.subId, auto: true, status: 'created', mode: a.mode || (rzpCfg() || {}).mode || 'live', createdAt: now() };
  db.payments.push(pay);
  a.applied = [pid].concat(a.applied).slice(0, 200);
  applyPayment(pay, { paymentId: pid, method: str(pe.method, 20), via: 'autopay' });
  const nx = nextChargeSec ? Number(nextChargeSec) * 1000 : 0;
  if (nx && r.paidUntil && nx + DAY > Date.parse(r.paidUntil)) r.paidUntil = new Date(nx + DAY).toISOString(); // never ends before the next debit
  a.lastChargeAt = now(); a.remindedFor = null; save();
  return true;
}
// Read the subscription and its paid invoices from Razorpay (works even if webhooks are not set up)
async function apSync(r) {
  const cfg = rzpCfg(), a = r.autopay; if (!cfg || !a || !a.subId) return;
  const s = await rzp.call(cfg, 'GET', '/v1/subscriptions/' + encodeURIComponent(a.subId));
  a.lastSync = now();
  if (s.charge_at) a.chargeAt = secIso(s.charge_at);
  if ((Number(s.paid_count) || 0) > (a.applied || []).length) {
    const inv = await rzp.call(cfg, 'GET', '/v1/invoices?subscription_id=' + encodeURIComponent(a.subId) + '&count=100');
    for (const v of (inv.items || []).filter(x => x.status === 'paid' && x.payment_id).sort((x, y) => (x.paid_at || 0) - (y.paid_at || 0))) {
      let pe = { id: v.payment_id, amount: v.amount_paid || v.amount, order_id: v.order_id, method: '' };
      try { const pp = await rzp.call(cfg, 'GET', '/v1/payments/' + encodeURIComponent(v.payment_id)); if (pp.status === 'captured') pe = pp; else continue; } catch {}
      apCharge(r, pe, s.charge_at);
    }
  }
  a.paidCount = Number(s.paid_count) || a.paidCount || 0;
  if (!(s.status === 'created' && a.status !== 'created')) apStatus(r, s.status); // checkout already confirmed it; Razorpay can lag a few seconds
  save();
}
// Turn auto-debit off (owner, HQ, or the link in the reminder email). The time already paid for stays.
async function apOff(r, by) {
  const a = r.autopay; if (!a || !a.subId) throw apErr('Auto-debit is not on', 404);
  if (!['cancelled', 'completed', 'expired'].includes(a.status)) {
    const cfg = rzpCfg(); if (!cfg) throw apErr('Online payment is not set up, so auto-debit cannot be changed here. Email ' + CONTACT_EMAIL + '.');
    try { const s = await rzp.call(cfg, 'POST', '/v1/subscriptions/' + encodeURIComponent(a.subId) + '/cancel', { cancel_at_cycle_end: 0 }); a.status = s.status || 'cancelled'; }
    catch (e) { let s = null; try { s = await rzp.call(cfg, 'GET', '/v1/subscriptions/' + encodeURIComponent(a.subId)); } catch {} if (!s || !['cancelled', 'completed', 'expired'].includes(s.status)) throw apErr('Razorpay did not turn it off: ' + e.message, e.status || 502); a.status = s.status; }
  }
  const wasOn = !a.offAt;
  a.status = a.status === 'completed' || a.status === 'expired' ? a.status : 'cancelled';
  if (wasOn) { a.offAt = now(); a.offBy = by; a.log = [{ at: now(), what: 'off', by }].concat(a.log || []).slice(0, 30); }
  a.chargeAt = null; save(); emit(r.id, 'plan', { restaurant: adminRestaurant(r) });
  if (wasOn && a.activatedAt) apMail(r, 'off').catch(e => console.log('[autopay] mail failed:', e.message));
  console.log(`[autopay] ${r.name}: turned off by ${by}`);
  return a;
}
const apOffLink = r => `${SITE_URL}/autopay/off?t=${encodeURIComponent(sign('apoff|' + r.id + '|' + r.autopay.subId))}`;
function apOffToken(t) { const v = unsign(String(t || '')); if (!v) return null; const [k, rid, sub] = v.split('|'); const r = k === 'apoff' && db.restaurants.find(x => x.id === rid); return r ? { r, sub } : null; }
// Emails: before each debit, when it is turned on, off, or stopped because debits failed
async function apMail(r, kind) {
  const cfg = smtpCfg(), a = r.autopay; if (!cfg || !r.email || !a) return false;
  const admin = `${SITE_URL}/admin/${encodeURIComponent(r.slug)}`, amt = inrTxt(a.amount), when = a.chargeAt ? fmtDate(a.chargeAt) : '';
  let subject, lead, off = false, extra = '';
  if (kind === 'remind') { subject = `${amt} will be auto-debited on ${when}: Veyra Dine In`; lead = `This is a reminder that your Veyra Dine In Monthly plan for ${r.name} renews automatically. ${amt} will be debited on ${when} by the UPI AutoPay or card you set up. You don't need to do anything.`; off = true; }
  else if (kind === 'on') { subject = 'Auto-debit is on: Veyra Dine In Monthly plan'; lead = `Auto-debit is now on for ${r.name}. ${amt} is debited every month${when ? `, next on ${when}` : ''}. We email you ${AP_REMIND_DAYS} days before every debit.`; off = true; }
  else if (kind === 'off') { subject = 'Auto-debit is off: Veyra Dine In'; lead = `Auto-debit for ${r.name} is now off. No more money will be taken. Your plan stays active until ${r.paidUntil ? fmtDate(r.paidUntil) : r.trialEnds ? fmtDate(r.trialEnds) : 'the end of the time already paid for'}. To keep taking orders after that, pay from your admin or turn auto-debit on again.`; }
  else if (kind === 'halted') { subject = 'Auto-debit failed: Veyra Dine In'; lead = `We could not take the monthly payment for ${r.name} after a few tries, so auto-debit has stopped. Please open your admin and pay, or turn auto-debit on again with another UPI app or card.`; }
  else return false;
  const offUrl = off ? apOffLink(r) : '';
  const rows = [['Restaurant', r.name], ['Plan', 'Monthly, auto-debit'], ['Amount', amt + ' a month']].concat(kind === 'remind' || (kind === 'on' && when) ? [['Next debit', when]] : []);
  if (off) extra = `If you want to turn this off, click here: ${offUrl}`;
  const text = `Hi ${r.ownerName || r.name},\n\n${lead}\n\n${rows.map(([x, y]) => x + ': ' + y).join('\n')}\n\n${extra ? extra + '\n\n' : ''}Open your admin: ${admin}\n\nNo GST is charged. Questions? Write to ${CONTACT_EMAIL}.\n\nVeyra Creative & Digital Lab`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;color:#1f1a14"><h2 style="margin:0 0 10px">${escH(subject.replace(/: Veyra Dine In.*$/, '').replace(/^Auto-debit is (on|off).*/, m => m.split(':')[0]))}</h2><p>Hi ${escH(r.ownerName || r.name)},</p><p style="line-height:1.5">${escH(lead)}</p>
<table style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([x, y], i) => `<tr><td style="padding:6px 0;color:#7a6f63;${i ? 'border-top:1px solid #eee' : ''}">${escH(x)}</td><td style="padding:6px 0;font-weight:bold;${i ? 'border-top:1px solid #eee' : ''}">${escH(y)}</td></tr>`).join('')}</table>
<p style="margin:18px 0"><a href="${escH(admin)}" style="display:inline-block;background:#E4572E;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Open my admin</a></p>
${off ? `<p style="background:#FBF6EE;border-radius:10px;padding:12px 14px;font-size:14px">If you want to turn this off, <a href="${escH(offUrl)}" style="color:#C2410C;font-weight:bold">click here</a>. You can also turn it off in your admin: Settings › Plan and license.</p>` : ''}
<p style="color:#7a6f63;font-size:13px">No GST is charged. Questions? Write to ${escH(CONTACT_EMAIL)}.<br>Veyra Creative &amp; Digital Lab</p></div>`;
  await mailer.send(cfg, { to: r.email, replyTo: CONTACT_EMAIL, subject, text, html });
  a.mails = [{ at: now(), kind }].concat(a.mails || []).slice(0, 30); save();
  return true;
}
// Hourly: refresh live subscriptions every 6 hours and send the reminder AP_REMIND_DAYS days before each debit
let apBusy = false;
async function apTick() {
  if (apBusy || HUB || !rzpCfg()) return; apBusy = true;
  try {
    for (const r of db.restaurants) {
      const a = r.autopay; if (!a || !a.subId || ['cancelled', 'completed', 'expired'].includes(a.status)) continue;
      if (a.status === 'created' && Date.now() - Date.parse(a.createdAt) > 3 * DAY) continue; // never finished checkout
      if (!a.lastSync || Date.now() - Date.parse(a.lastSync) > 6 * 3600000) { try { await apSync(r); } catch (e) { console.log('[autopay] sync failed for', r.name, e.message); } }
      if (!apOn(r) || !a.chargeAt || r.suspended) continue;
      const left = Date.parse(a.chargeAt) - Date.now();
      if (left > 0 && left <= AP_REMIND_DAYS * DAY && a.remindedFor !== a.chargeAt) {
        try { if (await apMail(r, 'remind')) { a.remindedFor = a.chargeAt; a.remindedAt = now(); save(); console.log(`[autopay] reminder sent to ${r.name} for ${a.chargeAt}`); } } catch (e) { console.log('[autopay] reminder failed for', r.name, e.message); }
      }
    }
  } finally { apBusy = false; }
}
if (!HUB && !process.versions.electron && process.env.REMINDERS !== '0') { const ms = Number(process.env.AP_TICK_MS) || 0; setTimeout(() => apTick().catch(() => {}), ms || 90000).unref(); setInterval(() => apTick().catch(() => {}), ms || 60 * 60000).unref(); }
function apPage(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escH(title)} · Veyra Dine In</title>
<style>body{font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#FBF6EE;color:#1f1a14;margin:0;min-height:100vh;display:grid;place-items:center;padding:24px 16px;box-sizing:border-box}.c{width:100%;max-width:460px;background:#fff;border-radius:22px;padding:32px 28px;box-shadow:0 20px 60px rgba(60,40,20,.12);box-sizing:border-box}.b{font-weight:800;margin-bottom:20px;display:flex;gap:10px;align-items:center}.b i{width:32px;height:32px;border-radius:10px;background:#E4572E;color:#fff;display:grid;place-items:center;font-style:normal}h1{font-size:24px;margin:0 0 8px}p{color:#4B443C;margin:0 0 18px}.box{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;background:#FBF6EE;border-radius:14px;padding:14px 16px;margin-bottom:20px;font-size:15px}.box span{color:#8A8580}.box b{word-break:break-word}button,.btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;border:0;border-radius:14px;background:#E4572E;color:#fff;font:inherit;font-weight:800;cursor:pointer;text-decoration:none;box-sizing:border-box}.btn.l{background:#fff;color:#1f1a14;border:1.5px solid #E7E5E1;margin-top:10px}small{display:block;color:#8A8580;margin-top:14px;text-align:center;font-size:13.5px}</style></head><body><div class="c"><div class="b"><i>V</i> Veyra Dine In</div>${body}</div></body></html>`;
}

// Lifetime keys include 1 year of updates (payload.u, or 1 year from the issue date for older keys). Yearly plans get updates while paid.
function updatesUntilOf(pl) {
  if (!pl) return null;
  if (pl.u) return pl.u;
  if (TERM_PLANS.includes(pl.p)) return pl.exp || null;
  const d = new Date((pl.iat || new Date().toISOString().slice(0, 10)) + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() + 1); return d.toISOString().slice(0, 10);
}
const BILL_DEFAULT = { width: '80', gstin: '', fssai: '', footer: 'Thank you! Please visit again.', autoKot: false, showUpi: true };
function adminRestaurant(r) { return { ...publicRestaurant(r), listed: r.listed === true, platforms: platformsOf(r), hasWaiterPin: !!r.waiterPin, upiId: r.upiId || '', upiName: r.upiName || '', email: r.email || '', ownerName: r.ownerName || '', access: access(r), license: r.licenseKey ? { code: r.licenseCode || null, key: r.licenseKey, to: r.licensedTo || '', at: r.activatedAt || null, updatesUntil: r.updatesUntil || (r.licenseKey && verifyKey(r.licenseKey).ok ? updatesUntilOf(verifyKey(r.licenseKey).payload) : null) } : r.paidVia === 'razorpay' && r.plan !== 'trial' ? { code: null, key: '', online: true, to: r.name, at: r.activatedAt || null, updatesUntil: r.updatesUntil || (r.plan === 'lifetime' ? null : r.paidUntil ? r.paidUntil.slice(0, 10) : null) } : null, bill: Object.assign({}, BILL_DEFAULT, r.bill || {}), service: Object.assign({ autoAccept: false, payFirst: false }, r.service || {}), loyaltyCfg: Object.assign({}, LOYALTY_DEFAULT, r.loyalty || {}), wifiCfg: Object.assign({ on: false, ssid: '', pass: '' }, r.wifi || {}), gamesCfg: Object.assign({}, GAMES_DEFAULT, r.games || {}), displayCfg: displayCfg(r), kitchenCfg: kitchenCfg(r), geoCfg: geoCfg(r), autopay: apView(r), refCode: r.refCode && (() => { const v = planCodeCheck(r.refCode); return v.c ? v.c.code : ''; })() || '' }; }
function newRestaurant({ name, slug, password, email, ownerName, phone, plan = 'trial' }) {
  let s = slugify(slug || name), n = 2;
  while (db.restaurants.some(r => r.slug === s)) s = slugify(slug || name) + '-' + n++;
  const r = {
    id: id(), slug: s, name: str(name, 80) || 'My Restaurant', tagline: '', logo: '', cover: '',
    brandColor: '#E4572E', currency: '₹', phone: '', address: '', socials: {}, acceptingOrders: true,
    footerNote: '', poweredBy: true, passwordHash: hashPassword(password), orderSeq: 100, createdAt: now(),
    email: str(email, 120).toLowerCase(), ownerName: str(ownerName, 80), ownerPhone: str(phone, 30), plan,
    trialEnds: plan === 'trial' ? new Date(Date.now() + PLANS.trialDays * DAY).toISOString() : null, paidUntil: null,
  };
  db.restaurants.push(r);
  return r;
}

// ---------- live events (Server-Sent Events) ----------
const streams = new Map(); // restaurantId -> Set(res)
function emit(rid, type, data) {
  if (type === 'order' || type === 'order-removed') { pushBoard(rid); pushKitchen(rid); } // the counter display shows order numbers
  const set = streams.get(rid); if (!set) return;
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) res.write(msg);
}
// Kitchen online: the admin (counter laptop or phone) pings every 30 s while it is open. Guests see this on the menu.
const adminSeen = new Map(); // restaurantId -> last admin request time
const kitchenOnline = r => !!r.demo || Date.now() - (adminSeen.get(r.id) || 0) < 90000 || !!(streams.get(r.id) && streams.get(r.id).size && Date.now() - (adminSeen.get(r.id) || 0) < 180000);
const orderStreams = new Map(); // orderId -> Set(res)
function emitOrder(order) {
  const set = orderStreams.get(order.id); if (!set) return;
  const msg = `event: order\ndata: ${JSON.stringify(publicOrder(order))}\n\n`;
  for (const res of set) res.write(msg);
}
// ---------- Table Together: everyone at a table adds to one shared order, then splits the bill ----------
const tableCarts = new Map();   // tableId -> { lines: [{ gid, name, itemId, qty }] }
const settleUndo = new Map(); // tableId -> what "clear table" changed, kept 15 minutes so a wrong table can be put back (1.0.21)
const tableStreams = new Map(); // tableId -> Set(res)
const tableShares = new Map();  // tableId -> Set(lineKey) dishes the table shares equally
const BILL_WINDOW = 8 * 3600e3;
const CART_IDLE = 2 * 3600e3;
const gidOk = g => /^[A-Za-z0-9_-]{6,40}$/.test(g || '');
function cartOf(tableId) { if (!tableCarts.has(tableId)) tableCarts.set(tableId, { lines: [] }); return tableCarts.get(tableId); }
function cartView(table) {
  const c = cartOf(table.id);
  // a guest who added dishes and left without sending them: their dishes drop off after 2 hours, so the next people at the table don't see them
  const last = {}; for (const l of c.lines) last[l.gid] = Math.max(last[l.gid] || 0, l.at || 0);
  c.lines = c.lines.filter(l => { const it = db.items.find(i => i.id === l.itemId && i.restaurantId === table.restaurantId && !i.hidden); return it && it.available !== false && l.qty > 0 && Date.now() - (last[l.gid] || Date.now()) < CART_IDLE; });
  const people = []; for (const l of c.lines) if (!people.some(x => x.gid === l.gid)) people.push({ gid: l.gid, name: l.name });
  return { lines: c.lines.map(l => ({ gid: l.gid, name: l.name, itemId: l.itemId, qty: l.qty, ...(l.opt && l.opt.length ? { opt: l.opt } : {}) })), people };
}
function billView(r, table) {
  const since = Date.now() - BILL_WINDOW;
  const orders = db.orders.filter(o => o.tableId === table.id && o.status !== 'cancelled' && !o.settled && Date.parse(o.createdAt) > since).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const shared = tableShares.get(table.id) || new Set();
  const lines = [];
  for (const o of orders) o.items.forEach((l, i) => {
    const gid = l.gid || ('o-' + o.id), key = o.id + ':' + i, scale = o.subtotal ? o.total / o.subtotal : 1;
    lines.push({ key, name: l.name, qty: l.qty, price: l.price, amount: money(l.qty * l.price * scale), gid, by: l.by || o.customerName || 'Order #' + o.number, shared: shared.has(key) });
  });
  const people = [];
  for (const l of lines) if (!l.shared && !people.some(x => x.gid === l.gid)) people.push({ gid: l.gid, name: l.by, own: 0 });
  if (!people.length && lines.length) people.push({ gid: 'table', name: 'Table', own: 0 });
  const sharedTotal = money(lines.filter(l => l.shared).reduce((a, l) => a + l.amount, 0));
  for (const l of lines) if (!l.shared) people.find(x => x.gid === l.gid).own += l.amount;
  for (const x of people) { x.sharedPart = money(sharedTotal / people.length); x.amount = Math.round(x.own + sharedTotal / people.length); x.own = money(x.own); }
  const first = orders[0] ? orders[0].createdAt : now();
  const paid = db.requests.filter(q => q.tableId === table.id && q.type === 'paid' && q.createdAt >= first && !q.settled).map(q => ({ id: q.id, gid: q.gid, name: q.name, amount: q.amount, method: q.method || 'upi', counter: !!q.counter, at: q.createdAt }));
  const discount = money(orders.reduce((a, o) => a + (o.discount || 0), 0));
  return { total: money(orders.reduce((a, o) => a + o.total, 0)), discount, coupons: [...new Set(orders.map(o => o.coupon).filter(Boolean))], lines, people, paid, orders: orders.map(o => ({ id: o.id, number: o.number, status: o.status })), upi: r.upiId ? { id: r.upiId, name: r.upiName || r.name } : null };
}
// bills + plan receipts as PDF, one email look (lib/bills.js)
const BILLS = require('./lib/bills.js')({ db, escH, id, now, money, save, billView, payLines, fmtDate, PLAN_NAMES, mailer, UPLOAD_DIR, PUBLIC_DIR, SITE_URL, CONTACT_EMAIL });
{ const raw = mailer.send; mailer.send = (cfg, msg) => raw(cfg, msg && msg.html && !msg.framed && !/^<!doctype/i.test(msg.html) ? Object.assign({}, msg, { html: BILLS.veyraFrame(msg.html, msg.subject) }) : msg); } // Veyra's own emails get the Veyra Dine In band
const billLink = (base, b) => `${base}/bill.pdf?t=${encodeURIComponent(sign('bill|' + b.id))}`;
function emitTable(tableId, type, data) {
  const set = tableStreams.get(tableId); if (!set) return;
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) res.write(msg);
}
function tableChanged(r, table, cart = true) {
  if (cart) emitTable(table.id, 'cart', cartView(table));
  emitTable(table.id, 'bill', billView(r, table));
}
function upiLink(r, amount, note) {
  return 'upi://pay?' + new URLSearchParams({ pa: r.upiId, pn: r.upiName || r.name, am: Number(amount).toFixed(2), cu: 'INR', tn: note.slice(0, 50) }).toString();
}

// ---------- Counter display: a customer-facing screen at the counter (second monitor, TV or tablet) ----------
// Idle it shows the order board (preparing / ready to collect), the menu QR, guest WiFi and offers.
// While the cashier builds an order or opens a bill, it shows the items, the total and a UPI QR for the exact amount.
const DISPLAY_DEFAULT = { on: false, welcome: '', board: true, wifi: true, offers: true, menuQr: true, sound: true };
const displayStreams = new Map(); // restaurantId -> Set(res)
const displayScreens = new Map(); // restaurantId -> { view, at } (memory only: a restart shows the idle screen)
const displayCfg = r => { const d = Object.assign({}, DISPLAY_DEFAULT, r.display || {}); delete d.key; return d; };
function displayOf(slug, key) {
  const r = db.restaurants.find(x => x.slug === slug), d = r && r.display;
  if (!r || !d || !d.on || !d.key || typeof key !== 'string' || key.length !== d.key.length) return null;
  return crypto.timingSafeEqual(Buffer.from(key), Buffer.from(d.key)) ? r : null;
}
function displayBoard(r) {
  const since = Date.now() - 8 * 3600e3, readyFor = 30 * 60e3, t = Date.now();
  const list = db.orders.filter(o => o.restaurantId === r.id && Date.parse(o.createdAt) > since && !o.settled && ['new', 'preparing', 'ready'].includes(o.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const row = o => ({ id: o.id, number: o.number, table: o.tableName || '', readyBy: o.readyBy || null, readyAt: o.readyAt || null });
  return {
    preparing: list.filter(o => o.status !== 'ready').slice(-40).map(row),
    ready: list.filter(o => o.status === 'ready' && t - Date.parse(o.readyAt || o.updatedAt || o.createdAt) < readyFor).reverse().slice(0, 24).map(row),
  };
}
async function displayInfo(r, req) {
  const cfg = displayCfg(r), today = new Date().toISOString().slice(0, 10), menuUrl = baseUrl(req) + '/m/' + r.slug;
  return {
    restaurant: { name: r.name, tagline: r.tagline || '', logo: r.logo || '', brandColor: r.brandColor || '#E4572E', currency: r.currency || '₹', slug: r.slug },
    cfg, upi: !!r.upiId,
    menuQr: cfg.menuQr ? { url: menuUrl.replace(/^https?:\/\//, ''), svg: await QRCode.toString(menuUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) } : null,
    wifi: cfg.wifi && r.wifi && r.wifi.on && r.wifi.ssid ? { ssid: r.wifi.ssid, pass: r.wifi.pass || '' } : null,
    offers: cfg.offers ? db.coupons.filter(c => c.restaurantId === r.id && c.active && c.showOnMenu && (!c.expires || c.expires >= today) && !(c.maxUses && (c.uses || 0) >= c.maxUses)).slice(0, 4).map(c => publicCoupon(c, r)) : [],
  };
}
function displayScreen(r) {
  const s = displayScreens.get(r.id);
  if (!s || Date.now() - s.at > (s.view.mode === 'thanks' ? 12000 : 20 * 60e3)) return { mode: 'idle' };
  return s.view;
}
function emitDisplay(rid, type, data) {
  const set = displayStreams.get(rid); if (!set) return;
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) res.write(msg);
}
const boardTimers = new Map();
function pushBoard(rid) { // many order changes can come at once; send the board once
  if (!displayStreams.has(rid) || boardTimers.has(rid)) return;
  boardTimers.set(rid, setTimeout(() => { boardTimers.delete(rid); const r = db.restaurants.find(x => x.id === rid); if (r) emitDisplay(rid, 'board', displayBoard(r)); }, 400));
}
function closeDisplays(rid) { const set = displayStreams.get(rid); if (!set) return; for (const res of set) { try { res.write('event: off\ndata: {}\n\n'); res.end(); } catch {} } displayStreams.delete(rid); }
async function setDisplayScreen(r, b) {
  const mode = ['idle', 'cart', 'order', 'bill', 'thanks'].includes(b.mode) ? b.mode : 'idle';
  let view = { mode: 'idle' };
  const group = items => { const out = []; for (const l of items) { const name = str(l.name, 80), qty = Math.max(1, Math.min(999, Math.round(Number(l.qty) || 1))), price = money(Number(l.price) || 0); if (!name) continue; const x = out.find(y => y.name === name && y.price === price); if (x) x.qty += qty; else out.push({ name, qty, price }); } return out.slice(0, 80); };
  if (mode === 'cart') {
    const lines = group(Array.isArray(b.lines) ? b.lines.slice(0, 200) : []);
    if (lines.length) { const total = money(lines.reduce((a, l) => a + l.qty * l.price, 0)); view = { mode, title: str(b.title, 60) || 'Your order', lines, total, pay: total }; }
  } else if (mode === 'order') {
    const o = db.orders.find(x => x.id === b.orderId && x.restaurantId === r.id);
    if (o) view = { mode, title: (o.tableName || 'Counter'), number: o.number, lines: group(o.items), total: o.total, discount: o.discount || 0, pay: o.total };
  } else if (mode === 'bill') {
    const t = db.tables.find(x => x.id === b.tableId && x.restaurantId === r.id);
    if (t) {
      const B = billView(r, t), paid = money(B.paid.reduce((a, p) => a + p.amount, 0)), left = Math.max(0, Math.round(B.total - paid));
      const split = Math.max(1, Math.min(30, Math.round(Number(b.split) || 1))), ask = Number(b.amount);
      const pay = left ? (ask > 0 ? Math.min(left, Math.round(ask)) : left) : 0;
      if (B.lines.length) view = { mode, title: t.name, lines: group(B.lines.map(l => ({ name: l.name, qty: l.qty, price: l.price }))), total: B.total, discount: B.discount, paid, left, pay, split: split > 1 ? split : 0, who: str(b.who, 40), number: B.orders.length === 1 ? B.orders[0].number : null };
      if (B.lines.length && !left) view = { mode: 'thanks', title: t.name, amount: B.total };
    }
  } else if (mode === 'thanks') view = { mode, amount: money(Number(b.amount) || 0), title: str(b.title, 60) };
  if (view.pay > 0 && r.upiId) {
    const link = upiLink(r, view.pay, `${r.name} ${view.number ? '#' + view.number : view.title || ''}`.trim());
    view.qr = await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    view.upiName = r.upiName || r.name; view.upiId = r.upiId;
  }
  view.at = now();
  if (view.mode === 'idle') displayScreens.delete(r.id); else displayScreens.set(r.id, { view, at: Date.now() });
  emitDisplay(r.id, 'screen', view);
  return view;
}

// ---------- Kitchen display (KDS): a screen in the kitchen with the orders to cook ----------
// Opened with a secret link (no login). Cooks tap Start and Ready; the counter, waiters and guests see it at once.
const KITCHEN_DEFAULT = { on: false, sound: true, readyShow: true };
const kitchenStreams = new Map(); // restaurantId -> Set(res)
const kitchenCfg = r => { const d = Object.assign({}, KITCHEN_DEFAULT, r.kitchen || {}); delete d.key; return d; };
function kitchenOf(slug, key) {
  const r = db.restaurants.find(x => x.slug === slug), d = r && r.kitchen;
  if (!r || !d || !d.on || !d.key || typeof key !== 'string' || key.length !== d.key.length) return null;
  return crypto.timingSafeEqual(Buffer.from(key), Buffer.from(d.key)) ? r : null;
}
function kitchenOrders(r) {
  const since = Date.now() - 12 * 3600e3, t = Date.now();
  const row = o => ({ id: o.id, number: o.number, table: o.tableName || '', status: o.status, source: o.source || 'qr', channel: o.channel || '', waiter: o.waiter || '', name: o.customerName || '', note: o.note || '', createdAt: o.createdAt, preparingAt: o.preparingAt || null, readyAt: o.readyAt || null, readyBy: o.readyBy || null,
    items: (o.items || []).map(l => ({ name: l.name, qty: l.qty, diet: l.diet || '', note: l.note || '' })) });
  const list = db.orders.filter(o => o.restaurantId === r.id && Date.parse(o.createdAt) > since);
  return {
    cooking: list.filter(o => (o.status === 'new' && !(o.geo && o.geo.none)) || o.status === 'preparing').sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(row),
    ready: list.filter(o => o.status === 'ready' && t - Date.parse(o.readyAt || o.updatedAt) < 15 * 60e3).sort((a, b) => (b.readyAt || '').localeCompare(a.readyAt || '')).slice(0, 12).map(row),
  };
}
function emitKitchen(rid, type, data) {
  const set = kitchenStreams.get(rid); if (!set) return;
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) res.write(msg);
}
const kitchenTimers = new Map();
function pushKitchen(rid) { // many order changes can come at once; send the list once
  if (!kitchenStreams.has(rid) || kitchenTimers.has(rid)) return;
  kitchenTimers.set(rid, setTimeout(() => { kitchenTimers.delete(rid); const r = db.restaurants.find(x => x.id === rid); if (r) emitKitchen(rid, 'orders', kitchenOrders(r)); }, 250));
}
function closeKitchens(rid) { const set = kitchenStreams.get(rid); if (!set) return; for (const res of set) { try { res.write('event: off\ndata: {}\n\n'); res.end(); } catch {} } kitchenStreams.delete(rid); }
// one place that moves an order along, used by the admin, waiters and the kitchen screen
function setOrderStatus(r, o, status) {
  if (status === 'ready' && !o.readyAt) o.readyAt = now();
  if (status === 'preparing' && !o.preparingAt) o.preparingAt = now();
  if (status === 'served' && !o.readyAt) o.readyAt = now();
  const was = o.status; o.status = status; o.updatedAt = now(); if (HUB) o.dirty = true;
  if (o.status === 'served') earnFor(r, o); else if (was === 'served' && !o.settled || status === 'cancelled') unearn(r, o);
  if (status === 'cancelled' && was !== 'cancelled') o.cancelledFrom = was; 
  save();
  { const t = db.tables.find(x => x.id === o.tableId); if (t) tableChanged(r, t, false); }
  emit(r.id, 'order', adminOrder(o)); emitOrder(o);
}

setInterval(() => {
  for (const set of [...streams.values(), ...orderStreams.values(), ...tableStreams.values(), ...displayStreams.values(), ...kitchenStreams.values()]) for (const res of set) res.write(': ping\n\n');
}, 25000).unref();
function openStream(req, res, map, key) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(res);
  req.on('close', () => { const s = map.get(key); if (s) { s.delete(res); if (!s.size) map.delete(key); } });
}

const adminOrder = o => ({ ...publicOrder(o), tableId: o.tableId || null, source: o.source || 'qr', waiter: o.waiter || '', offline: !!o.offline, points: o.points || 0, phone: o.loyaltyPhone || '', ...(o.geo ? { geo: o.geo } : {}) }); // the counter needs the table to open its bill
const publicOrder = o => ({ id: o.id, number: o.number, tableName: o.tableName, items: o.items, note: o.note, customerName: o.customerName, total: o.total, subtotal: o.subtotal || o.total, discount: o.discount || 0, coupon: o.coupon || '', status: o.status, createdAt: o.createdAt, updatedAt: o.updatedAt, readyBy: o.readyBy || null, readyAt: o.readyAt || null, ...(o.channel ? { channel: o.channel, platformRef: o.platformRef || '' } : {}), ...(o.geo && o.geo.none && o.status === 'new' ? { staffCheck: true } : {}) });

// ---------- wait-time promise: learn how long each dish really takes in this kitchen ----------
const DEFAULT_PREP = 15; // minutes, until the kitchen has history
function prepMinutes(restaurantId) {
  // median minutes from order placed to "ready", per dish, from the last 60 days
  const since = Date.now() - 60 * DAY, per = {};
  for (const o of db.orders) {
    if (o.restaurantId !== restaurantId || !o.readyAt || Date.parse(o.createdAt) < since) continue;
    const mins = (Date.parse(o.readyAt) - Date.parse(o.createdAt)) / 60000;
    if (mins <= 0 || mins > 120) continue;
    for (const l of o.items) (per[l.itemId] = per[l.itemId] || []).push(mins);
  }
  const out = {};
  for (const [k, list] of Object.entries(per)) { list.sort((a, b) => a - b); out[k] = { mins: Math.max(3, Math.round(list[Math.floor(list.length / 2)])), n: list.length }; }
  return out;
}
function estimateReady(r, items) {
  const prep = prepMinutes(r.id);
  const longest = Math.max(...items.map(l => (prep[l.itemId] && prep[l.itemId].n >= 3 ? prep[l.itemId].mins : DEFAULT_PREP)));
  const queue = db.orders.filter(o => o.restaurantId === r.id && (o.status === 'new' || o.status === 'preparing')).length;
  const mins = Math.round(longest + Math.min(15, queue * 1.5)); // a busy kitchen adds a little time
  return new Date(Date.now() + mins * 60000).toISOString();
}

// ---------- coupons ----------
function couponCheck(r, code, subtotal) {
  code = String(code || '').trim().toUpperCase();
  if (!code) return { error: 'Please type a coupon code' };
  const c = db.coupons.find(x => x.restaurantId === r.id && x.code === code);
  if (!c || !c.active) return { error: 'This coupon code is not valid' };
  const today = new Date().toISOString().slice(0, 10);
  if (c.expires && c.expires < today) return { error: 'This coupon has expired' };
  if (c.maxUses && (c.uses || 0) >= c.maxUses) return { error: 'This coupon has been fully used' };
  if (c.minOrder && subtotal < c.minOrder) return { error: `Add ${r.currency || '₹'}${money(c.minOrder - subtotal)} more to use ${c.code} (minimum order ${r.currency || '₹'}${c.minOrder})` };
  let off = c.type === 'percent' ? subtotal * c.value / 100 : c.value;
  if (c.maxOff) off = Math.min(off, c.maxOff);
  off = Math.round(Math.min(off, subtotal));
  return { coupon: c, discount: off, label: couponLabel(c, r) };
}
function couponLabel(c, r) {
  const cur = r.currency || '₹';
  return (c.type === 'percent' ? `${c.value}% off` : `${cur}${c.value} off`) + (c.maxOff && c.type === 'percent' ? ` up to ${cur}${c.maxOff}` : '') + (c.minOrder ? ` on orders above ${cur}${c.minOrder}` : '');
}
const publicCoupon = (c, r) => ({ code: c.code, label: couponLabel(c, r), note: c.note || '' });

// ---------- base URL for QR codes ----------
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  return out;
}
// ---- Sign in with Google: the browser gets an ID token from Google, we check it with Google and read the email ----
// Veyra's Google sign-in client (public id, works only on https://dinein.veyracreatives.com). /platform > Google sign-in can replace it.
const deviceLinks = new Map(); // Windows app Google sign-in: secret code -> { short, at, rid }
const DEFAULT_GOOGLE_CLIENT_ID = '726577267171-aot0ttr7q8e636cug5jnbe5jacu0af1c.apps.googleusercontent.com';
const googleClientId = req => (process.env.GOOGLE_CLIENT_ID || (db.config && db.config.googleClientId) || (!req || /(^|\.)dinein\.veyracreatives\.com$/.test(String(req.headers.host || '').split(':')[0])) && !process.versions.electron && DEFAULT_GOOGLE_CLIENT_ID || '').trim();
function verifyGoogle(credential) {
  return new Promise((resolve, reject) => {
    const cid = googleClientId(); if (!cid) return reject(Object.assign(new Error('Google sign-in is not set up yet.'), { status: 400 }));
    require('https').get('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(String(credential || '')), r => {
      let s = ''; r.on('data', c => s += c); r.on('end', () => {
        let j = {}; try { j = JSON.parse(s); } catch {}
        const ok = r.statusCode === 200 && j.aud === cid && /accounts\.google\.com$/.test(j.iss || '') && (j.email_verified === true || j.email_verified === 'true') && Number(j.exp) * 1000 > Date.now();
        ok ? resolve({ email: String(j.email).toLowerCase(), name: j.name || j.given_name || '' }) : reject(Object.assign(new Error('Google sign-in failed. Please try again.'), { status: 401 }));
      });
    }).on('error', () => reject(Object.assign(new Error('Could not reach Google. Check the internet.'), { status: 503 })));
  });
}
// ---- Website stats (our own, privacy-friendly): daily totals only. No cookies; visitors are counted with a
// hash of IP + browser + a salt that changes every day, so nobody can be followed from one day to the next.
const BOT_RE = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|whatsapp|curl|wget|python|monitor/i;
const statSalt = { day: '', salt: '', seen: new Set() };
function statDay() {
  const d = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10); // days in India time
  const A = db.analytics = db.analytics || {};
  if (!A[d]) { A[d] = { views: 0, visitors: 0, pages: {}, refs: {}, src: {}, dev: {}, events: {} }; for (const k of Object.keys(A).sort().slice(0, -400)) delete A[k]; }
  if (statSalt.day !== d) { statSalt.day = d; statSalt.salt = crypto.randomBytes(16).toString('hex'); statSalt.seen = new Set(); }
  return A[d];
}
const bump = (o, k, n = 1) => { if (!k) return; k = String(k).slice(0, 120); if (!(k in o) && Object.keys(o).length >= 300) k = '(other)'; o[k] = (o[k] || 0) + n; };
function trackEvent(name) { bump(statDay().events, name); }
function trackView(req, b) {
  const ua = String(req.headers['user-agent'] || ''); if (BOT_RE.test(ua)) return;
  const D = statDay(), page = String(b.p || '/').replace(/\/(m|admin)\/[^/]+.*/, '/$1/…').slice(0, 80);
  if (b.e) return bump(D.events, String(b.e).replace(/[^a-z_]/g, '').slice(0, 30));
  D.views++; bump(D.pages, page);
  const h = crypto.createHash('sha256').update(statSalt.salt + clientIp(req) + ua).digest('hex').slice(0, 16);
  if (!statSalt.seen.has(h)) {
    statSalt.seen.add(h); D.visitors++;
    let ref = ''; try { ref = b.r ? new URL(b.r).hostname.replace(/^www\./, '') : ''; } catch {}
    const host = String(req.headers.host || '').replace(/:\d+$/, '');
    bump(D.refs, !ref || ref === host ? (b.s ? '' : 'Direct') : ref);
    if (b.s) bump(D.src, String(b.s).toLowerCase().slice(0, 40));
    bump(D.dev, /Mobi|Android|iPhone/i.test(ua) ? 'Phone' : /iPad|Tablet/i.test(ua) ? 'Tablet' : 'Computer');
  }
}
let statSaveT = null; const saveSoon = () => { if (!statSaveT) statSaveT = setTimeout(() => { statSaveT = null; save(); }, 15000); };
const clientIp = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
function baseUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] || 'http';
  return `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`;
}
const tableUrl = (req, r, t) => `${baseUrl(req)}/m/${r.slug}?t=${t.token}`;

// ---------- static files ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
function serveFile(res, file, cache = 'no-cache', range) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return fail(res, 404, 'Not found');
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    // byte ranges let a stopped download resume, and let download managers fetch in parallel
    const r = /^bytes=(\d*)-(\d*)$/.exec(range || '');
    if (r && (r[1] || r[2])) {
      let a = r[1] ? +r[1] : Math.max(0, st.size - +r[2]), b = r[1] && r[2] ? Math.min(+r[2], st.size - 1) : st.size - 1;
      if (a >= st.size || a > b) { res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Content-Length': b - a + 1, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Accept-Ranges': 'bytes', 'Cache-Control': cache });
      return fs.createReadStream(file, { start: a, end: b, highWaterMark: 1 << 20 }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': cache });
    fs.createReadStream(file, { highWaterMark: 1 << 20 }).pipe(res);
  });
}
// Public menu page with search-friendly title, description, share preview and Restaurant + Menu structured data.
// Table links (?t=...) are kept out of search results; the plain /m/<slug> link is the one Google should show.
function serveMenuPage(req, res, url, slug) {
  const r = db.restaurants.find(x => x.slug === slug);
  let page = fs.readFileSync(path.join(PUBLIC_DIR, 'menu.html'), 'utf8');
  if (r) {
    const e = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const base = baseUrl(req), canon = `${base}/m/${r.slug}`, abs = u => !u ? '' : /^https?:/.test(u) ? u : base + u;
    const items = db.items.filter(i => i.restaurantId === r.id && !i.hidden);
    const cats = db.categories.filter(c => c.restaurantId === r.id).sort((a, b) => a.sort - b.sort);
    const top = items.filter(i => i.bestseller).concat(items.filter(i => !i.bestseller)).slice(0, 4).map(i => i.name);
    const title = `${r.name}${r.address ? ' · ' + r.address.split(',').slice(-2).join(',').trim() : ''} · Menu & Order Online`;
    const desc = (r.tagline ? r.tagline + '. ' : '') + `See the full menu of ${r.name} with photos and prices${top.length ? ': ' + top.join(', ') : ''}. Scan the QR on your table to order.`;
    const img = abs(r.cover || r.logo);
    const ld = { '@context': 'https://schema.org', '@type': 'Restaurant', name: r.name, url: canon, ...(r.tagline ? { description: r.tagline } : {}), ...(r.phone ? { telephone: r.phone } : {}),
      ...(r.address ? { address: { '@type': 'PostalAddress', streetAddress: r.address, addressCountry: 'IN' } } : {}), ...(img ? { image: img } : {}), ...(r.logo ? { logo: abs(r.logo) } : {}),
      priceRange: '₹₹', currenciesAccepted: 'INR', paymentAccepted: r.upiId ? 'Cash, UPI' : 'Cash',
      sameAs: Object.values(r.socials || {}).filter(v => /^https?:/.test(v)),
      hasMenu: { '@type': 'Menu', name: `${r.name} menu`, hasMenuSection: cats.map(c => ({ '@type': 'MenuSection', name: c.name,
        hasMenuItem: items.filter(i => i.categoryId === c.id).slice(0, 60).map(i => ({ '@type': 'MenuItem', name: i.name, ...(i.description ? { description: i.description } : {}), ...(i.photo ? { image: abs(i.photo) } : {}),
          ...(i.diet === 'veg' ? { suitableForDiet: 'https://schema.org/VegetarianDiet' } : {}), offers: { '@type': 'Offer', price: String(i.price), priceCurrency: 'INR' } })) })) } };
    const head = `<title>${e(title)}</title>
<meta name="description" content="${e(desc.slice(0, 300))}">
<link rel="canonical" href="${e(canon)}">
<link rel="manifest" href="/m/${e(r.slug)}/app.webmanifest"><meta name="apple-mobile-web-app-capable" content="yes"><link rel="apple-touch-icon" href="${e(r.logo && /^\/uploads\//.test(r.logo) ? r.logo : '/icon-192.png')}">
<meta name="robots" content="${url.searchParams.get('t') || !menuIndexable(r) ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
<meta property="og:type" content="restaurant.restaurant"><meta property="og:url" content="${e(canon)}"><meta property="og:title" content="${e(r.name + ' · Menu')}"><meta property="og:description" content="${e(desc.slice(0, 200))}">${img ? `<meta property="og:image" content="${e(img)}"><meta name="twitter:card" content="summary_large_image">` : ''}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
    page = page.replace('<title>Menu</title>', head).replace('<html lang="en">', '<html lang="en-IN">')
      .replace('<div id="app" class="app"><div class="loading"><div class="spinner"></div></div></div>', `<div id="app" class="app"><div class="loading"><div class="spinner"></div><noscript><h1>${e(r.name)} menu</h1>${cats.map(c => `<h2>${e(c.name)}</h2><ul>${items.filter(i => i.categoryId === c.id).map(i => `<li>${e(i.name)} · ₹${e(i.price)}</li>`).join('')}</ul>`).join('')}</noscript></div></div>`);
  }
  res.writeHead(r ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(page);
}
function safeJoin(base, p) {
  const full = path.normalize(path.join(base, p));
  return full.startsWith(base) ? full : null;
}

// ---------- image upload ----------
function saveImage(dataUrl) {
  const m = /^data:image\/(png|jpe?g|webp|svg\+xml);base64,(.+)$/.exec(dataUrl || '');
  if (!m) throw new Error('Please choose a PNG, JPG, WEBP or SVG image');
  const ext = m[1] === 'svg+xml' ? 'svg' : (m[1] === 'jpeg' ? 'jpg' : m[1]);
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 5 * 1024 * 1024) throw new Error('Image is larger than 5 MB');
  if (ext === 'svg' && /<script|<foreignobject|<iframe|<embed|<object|\son[a-z]+\s*=|javascript:|data:text\/html/i.test(buf.toString('utf8'))) throw new Error('This SVG has code inside it, so it cannot be used. Please use a PNG or JPG, or a plain SVG logo.'); // 1.0.20
  const name = id(14) + '.' + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return '/uploads/' + name;
}


// ---------- public demo (/demo) ----------
// "The Masala Table": anyone can order from its menu, open its admin (view only), the waiter app and the kitchen screen.
// It is rebuilt every day, so orders people place there are cleared. Not made in the Windows app or WiFi backup.
const { fillDemo } = require('./lib/demo');
const DEMO_ON = !HUB && !process.versions.electron && process.env.PUBLIC_DEMO !== '0';
const demoR = () => db.restaurants.find(r => r.demo);
function ensureDemo(force) {
  if (!DEMO_ON) return null;
  let r = demoR();
  if (!r) {
    r = newRestaurant({ name: 'The Masala Table', slug: 'demo', password: id(24), email: '', ownerName: 'Demo', plan: 'lifetime' });
    Object.assign(r, { demo: true, tagline: 'Demo restaurant · try ordering, nothing is cooked', brandColor: '#C2410C', address: 'Vashi, Navi Mumbai',
      footerNote: 'This is a demo of Veyra Dine In. Orders here are not real and are cleared every day.', guestLogin: false, socials: {},
      games: { on: true, reward: 'Free dessert (demo)' }, kitchen: { ...KITCHEN_DEFAULT, on: true, key: crypto.randomBytes(12).toString('base64url') } });
  }
  const tooBusy = db.orders.filter(o => o.restaurantId === r.id && ['new', 'preparing', 'ready'].includes(o.status)).length > 60;
  if (force || tooBusy || !r.demoBuilt || Date.now() - Date.parse(r.demoBuilt) > DAY) {
    fillDemo(r, { db, id, uploadDir: UPLOAD_DIR });
    r.waiterPin = hashPassword('1234'); r.demoBuilt = now(); r.acceptingOrders = true; save();
    console.log('[demo] public demo rebuilt');
  }
  return r;
}
if (DEMO_ON) { setTimeout(() => { try { ensureDemo(); } catch (e) { console.log('[demo]', e.message); } }, 3000).unref(); setInterval(() => { try { ensureDemo(); } catch (e) {} }, 60 * 60 * 1000).unref(); }
// The demo admin is view only. These still work, so people can see an order go from the table to the kitchen:
const DEMO_OK = [['POST', /^\/api\/admin\/ping$/], ['POST', /^\/api\/admin\/orders$/], ['PATCH', /^\/api\/admin\/orders\/[A-Za-z0-9]+$/], ['POST', /^\/api\/admin\/orders\/[A-Za-z0-9]+\/lines$/], ['PATCH', /^\/api\/admin\/requests\/[A-Za-z0-9]+$/], ['POST', /^\/api\/admin\/tables\/[A-Za-z0-9]+\/(settle|payment)$/], ['PUT', /^\/api\/admin\/settings$/]];
const DEMO_SETTINGS = ['lang']; // in the demo, Settings can only change the language
function demoPage(r, base) {
  const t = db.tables.filter(x => x.restaurantId === r.id).sort((a, b) => a.sort - b.sort)[2];
  const card = (href, ic, title, text, cta) => `<a class="c" href="${href}"><span class="i">${ic}</span><b>${title}</b><span>${text}</span><em>${cta} →</em></a>`;
  return `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Try the demo · Veyra Dine In</title><meta name="description" content="Try Veyra Dine In free, no sign-up: order from a demo restaurant's QR menu, then see the order on the owner's screen, the waiter app and the kitchen screen."><link rel="canonical" href="${base}/demo">
<meta property="og:title" content="Try the demo · Veyra Dine In"><meta property="og:image" content="${base}/og.jpg">
<link rel="icon" href="/favicon-32.png"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap"><style>
:root{--cream:#FBF6EE;--ink:#1B1714;--ink-2:#5B524A;--line:#E6DCCB;--brand:#E4572E}
*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--ink);font:16px/1.6 "Plus Jakarta Sans",system-ui,sans-serif}
header,main,footer{max-width:1040px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-block:20px}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:19px;color:var(--ink);text-decoration:none}.logo img{width:34px;height:34px;border-radius:9px}
header nav{display:flex;gap:16px;flex-wrap:wrap}header nav a{color:var(--ink-2);font-weight:600;text-decoration:none;font-size:15px}
h1{font-family:Fraunces,Georgia,serif;font-size:clamp(34px,6vw,54px);line-height:1.08;margin:28px 0 10px}
.lead{color:var(--ink-2);font-size:18px;max-width:640px;margin:0 0 30px}
.g{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
.c{display:flex;flex-direction:column;gap:6px;background:#fff;border:1px solid var(--line);border-radius:20px;padding:22px;color:inherit;text-decoration:none;transition:transform .2s,box-shadow .2s}
.c:hover{transform:translateY(-3px);box-shadow:0 18px 36px -18px rgba(27,23,20,.3)}
.c .i{width:46px;height:46px;border-radius:14px;background:var(--ink);color:#fff;display:grid;place-items:center;margin-bottom:6px}
.c:first-child .i{background:var(--brand)}.c b{font-size:19px}.c span:not(.i){color:var(--ink-2)}.c em{font-style:normal;font-weight:700;color:#C2410C;margin-top:auto;padding-top:8px}
.tip{background:#fff;border:1px dashed var(--line);border-radius:16px;padding:14px 18px;margin:22px 0 0;color:var(--ink-2);font-size:15px}
.cta{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:34px 0 0}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 24px;border-radius:999px;font-weight:700;text-decoration:none;background:var(--brand);color:#fff}
.btn.l{background:transparent;color:var(--ink);border:1.5px solid var(--ink)}
footer{border-top:1px solid var(--line);margin-top:50px;padding-block:24px 40px;color:var(--ink-2);font-size:14px}footer a{color:var(--ink-2);margin-right:16px;display:inline-block}
@media (max-width:700px){.g{grid-template-columns:1fr}header nav a.h{display:none}.lead{font-size:16.5px}.btn{width:100%}}
</style></head><body>
<header><a class="logo" href="/"><img src="/icon-180.png" alt="">Veyra Dine In</a><nav><a class="h" href="/features">Features</a><a class="h" href="/#pricing">Pricing</a><a href="/signup">Start free</a></nav></header>
<main><h1>Try Veyra Dine In</h1><p class="lead">A demo restaurant, The Masala Table, is open for you. Place an order from a table, then watch it arrive on the owner's screen, the waiter app and the kitchen screen. No sign-up needed.</p>
<div class="g">
${card(`/m/${r.slug}?t=${t ? t.token : ''}`, '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4"/></svg>', '1. Order as a guest', 'Open the menu of Table 3, like a guest who scanned the QR. Pick a dish, choose the spice level and send the order.', 'Open the menu')}
${card('/demo/admin', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>', "2. See the owner's screen", 'Live orders, tables, menu, bills and sales reports. You can accept orders and mark them ready. Other changes are off in the demo.', 'Open the admin')}
${card('/demo/waiter', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>', '3. Try the waiter app', 'What your waiters see on their phones: every table, calls from guests, and taking an order in a few taps.', 'Open the waiter app')}
${card('/demo/kitchen', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 13.9A4 4 0 0 1 7 6a5 5 0 0 1 10 0 4 4 0 0 1 1 7.9V20H6z"/><path d="M6 17h12"/></svg>', '4. Open the kitchen screen', 'Orders as big tickets with timers and a bell, for a TV or tablet in the kitchen. Tap Ready when food is done.', 'Open the kitchen screen')}
</div>
<p class="tip">Tip: open the menu on your phone and the admin on a computer to see orders arrive live. The app is also in Hindi and Marathi: tap the language button. Demo orders are cleared every day.</p>
<div class="cta"><a class="btn" href="/signup">Start free for 10 days</a><a class="btn l" href="mailto:marketing@veyracreatives.com?subject=Free%20setup%20visit%20for%20my%20restaurant">Ask for a free setup visit</a></div>
</main><footer><a href="/">Home</a><a href="/features">Features</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><br><br>© 2026 Veyra Creative &amp; Digital Lab</footer><script src="/assets/t.js" defer></script></body></html>`;
}

// ---------- auth guards ----------
function adminOf(req) {
  const v = unsign(cookies(req).vd_admin);
  if (!v) return null;
  const [rid, ver] = v.split('|');
  const r = db.restaurants.find(x => x.id === rid);
  return r && String(r.sessionVer || 0) === ver ? r : null;
}
// Waiters log in on their own phones with the restaurant's waiter PIN. They can take orders, see tables and calls, and mark food served.
function waiterOf(req) {
  const v = unsign(cookies(req).vd_waiter); if (!v) return null;
  const [w, rid, ver, ...nm] = v.split('|'); if (w !== 'w') return null;
  const r = db.restaurants.find(x => x.id === rid);
  return r && r.waiterPin && String(r.waiterVer || 0) === ver ? { r, name: nm.join('|') || 'Waiter' } : null;
}
const WAITER_OK = [['GET', /^\/api\/admin\/orders$/], ['POST', /^\/api\/admin\/orders$/], ['PATCH', /^\/api\/admin\/orders\/[A-Za-z0-9]+$/], ['POST', /^\/api\/admin\/orders\/[A-Za-z0-9]+\/lines$/], ['GET', /^\/api\/admin\/requests$/], ['PATCH', /^\/api\/admin\/requests\/[A-Za-z0-9]+$/], ['GET', /^\/api\/admin\/menu$/], ['GET', /^\/api\/admin\/stream$/], ['POST', /^\/api\/admin\/ping$/], ['GET', /^\/api\/admin\/waiter\/me$/]];
function isPlatform(req) { return unsign(cookies(req).vd_platform) === 'platform|' + (db.config.platformVer || 0); }

// ---------- routes ----------
async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  // 1.0.20 safety headers: browsers never guess file types; the owner, waiter, platform and pay pages can't be hidden inside another website
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (/^\/(admin|waiter|platform|pay)(\/|$)/.test(p)) { res.setHeader('X-Frame-Options', 'SAMEORIGIN'); res.setHeader('Content-Security-Policy', "frame-ancestors 'self'"); }
  // uploaded pictures (logos, covers, dish photos) are shown as pictures only: an SVG opened on its own can never run code
  if (p.startsWith('/uploads/')) res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
  const m = req.method === 'HEAD' && !req.url.startsWith('/api/') ? 'GET' : req.method; // HEAD (used by crawlers and SEO checkers) answers like GET; Node leaves out the body

  // ---- pages ----
  // product website (landing page) at the root; restaurants use /admin and /signup
  const SITE_DIR = path.join(PUBLIC_DIR, 'site');
  // The home page is short (hero, 3 steps, 6 key features, pricing, help, FAQ); /features has the long sections.
  // Both come from the same index.html, so HQ edits apply to both: <!--HOME-->, <!--MORE--> and <!--FEAT--> mark the parts.
  if (m === 'GET' && (p === '/' || p === '/index.html' || p === '/features' || p === '/features/')) {
    const page = p.startsWith('/features') ? 'features' : 'home';
    siteCache = siteCache || {};
    if (!siteCache[page]) {
      const stockFile = path.join(SITE_DIR, 'content.json'); let raw = fs.readFileSync(path.join(SITE_DIR, 'index.html'), 'utf8');
      raw = page === 'home' ? raw.replace(/<!--(MORE|FEAT)-->[\s\S]*?<!--\/\1-->\n?/g, '') : raw.replace(/<!--HOME-->[\s\S]*?<!--\/HOME-->\n?/g, '');
      if (page === 'features') {
        const t = 'All features: waiter app, QR ordering, kitchen screen | Veyra Dine In', d = 'Everything in Veyra Dine In: waiter app, QR code ordering, KOT and kitchen screen, counter display, split bills by UPI, offline mode, loyalty, games and Hindi and Marathi.';
        raw = raw.replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`).replace(/(<meta (?:name|property)="(?:og:|twitter:)?title" content=")[^"]*"/g, `$1${t}"`).replace(/(<meta (?:name|property)="(?:og:|twitter:)?description" content=")[^"]*"/g, `$1${d}"`)
          .replace('<link rel="canonical" href="https://dinein.veyracreatives.com/">', '<link rel="canonical" href="https://dinein.veyracreatives.com/features">').replace('<meta property="og:url" content="https://dinein.veyracreatives.com/">', '<meta property="og:url" content="https://dinein.veyracreatives.com/features">')
          .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/, '');
      }
      let html = withTracking(db.siteContent ? siteContent.render(raw, db.siteContent, fs.existsSync(stockFile) ? JSON.parse(fs.readFileSync(stockFile, 'utf8')) : null) : raw);
      // picture links carry ?v=<file time>, so browsers fetch a picture again as soon as it changes on an update
      siteCache[page] = html.replace(/(src|content|href)="((?:https:\/\/[^"\/]+)?\/?(?:img\/[A-Za-z0-9._-]+|og\.jpg))"/g, (m, a, u) => { try { const f = path.join(SITE_DIR, u.replace(/^https:\/\/[^\/]+/, '').replace(/^\//, '')); return a + '="' + u + '?v=' + Math.round(fs.statSync(f).mtimeMs).toString(36) + '"'; } catch (e) { return m; } });
    }
    const body = siteCache[page], etag = '"' + crypto.createHash('sha1').update(body).digest('base64url').slice(0, 20) + '"';
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-cache' }); return res.end(); } // browsers and crawlers that already have the page get a tiny 304
    return send(res, 200, body, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ETag: etag });
  }
  if (m === 'GET' && /^\/(privacy|terms|refund|contact)\/?$/.test(p)) return send(res, 200, withTracking(fs.readFileSync(path.join(SITE_DIR, p.replace(/\//g, ''), 'index.html'), 'utf8')), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  if (m === 'POST' && p === '/api/va') { if (TRACK) { try { VA.track(req, await readBody(req, 30000)); } catch {} } res.writeHead(204, { 'Cache-Control': 'no-store' }); return res.end(); }
  if (m === 'GET' && /^\/site-media\/[A-Za-z0-9]+\.(png|jpg|webp|svg)$/.test(p)) { const f = safeJoin(path.join(DATA_DIR, 'site-media'), p.slice(11)); return f ? serveFile(res, f, 'public, max-age=31536000, immutable') : fail(res, 404, 'Not found'); }
  if (m === 'GET' && (/^\/img\/[A-Za-z0-9._-]+$/.test(p) || /^\/(og\.jpg|favicon-32\.png|icon-180\.png|icon-192\.png|icon-512\.png)$/.test(p))) { const f = safeJoin(SITE_DIR, p); return f ? serveFile(res, f, 'public, max-age=86400') : fail(res, 404, 'Not found'); }
  // Windows installer: served from this server (fast in India, with a real file size) when the local copy is ready, else from GitHub Pages.
  if (m === 'GET' && /^\/download\/(Veyra-Dine-In-Setup\.exe|latest\.yml|Veyra-Dine-In-Setup\.exe\.blockmap)$/.test(p)) {
    const name = p.slice(10), f = path.join(DL_DIR, name);
    if (name.endsWith('.exe') && !/^bytes=[1-9]/.test(req.headers.range || '')) { const d = new Date().toISOString().slice(0, 10), D = db.config.downloads = db.config.downloads || {}; D[d] = (D[d] || 0) + 1; for (const k of Object.keys(D).sort().slice(0, -400)) delete D[k]; save(); }
    if (name.endsWith('.blockmap')) return fail(res, 404, 'Not found'); // no partial updates: the app downloads the whole installer once
    let stale = false; const want = url.searchParams.get('v');
    if (want && name.endsWith('.exe')) { try { stale = !new RegExp('^version: ' + want.replace(/[^0-9.]/g, '').replace(/\./g, '\\.') + '\\s*$', 'm').test(fs.readFileSync(path.join(DL_DIR, 'latest.yml'), 'utf8')); } catch { stale = true; } if (stale) syncSoon(); }
    if (stale || !fs.existsSync(f)) { res.writeHead(302, { Location: DL_REMOTE + '/' + name }); return res.end(); }
    if (name.endsWith('.exe')) res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"');

    return serveFile(res, f, name.endsWith('.yml') ? 'no-cache' : 'public, max-age=3600', req.headers.range);
  }
  // Restaurant admin as a phone app: web app manifest + a small service worker (needed for install and for order pop-ups on Android)
  if (m === 'GET' && p === '/admin.webmanifest') return send(res, 200, JSON.stringify({
    name: 'Veyra Dine In Admin', short_name: 'Dine In Admin', description: 'Live orders, bills, KOT and sales for your restaurant',
    id: '/admin', start_url: '/admin?app=1', scope: '/', display: 'standalone', orientation: 'any', background_color: '#FBF6EE', theme_color: '#E4572E',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  }), { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' });
  if (m === 'GET' && p === '/admin-sw.js') return send(res, 200, `// Veyra Dine In admin: shows order pop-ups and an offline page. It never stores orders or menus.
const C = 'vd-admin-v5', SHELL = ['/admin', '/assets/base.css', '/assets/admin.css', '/assets/shell.css', '/assets/admin.js', '/assets/tour.js', '/assets/icons.js', '/assets/opts.js', '/assets/i18n.js', '/assets/google.js', '/icon-192.png', '/favicon-32.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('vd-admin') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Network first, so updates show straight away. Without internet the admin still opens from the saved copy.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const shell = u.origin === location.origin && (u.pathname.startsWith('/assets/') || /^\\/(icon-192|favicon-32)\\.png$/.test(u.pathname));
  const font = /fonts\\.(googleapis|gstatic)\\.com$/.test(u.hostname);
  if (shell || font) { e.respondWith(fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const c2 = r.clone(); caches.open(C).then(c => c.put(e.request, c2)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); return; }
  if (e.request.mode !== 'navigate') return;
  const adminPage = u.pathname === '/admin' || u.pathname.startsWith('/admin/');
  e.respondWith(fetch(e.request).then(r => { if (adminPage && r.ok) { const c2 = r.clone(); caches.open(C).then(c => c.put('/admin', c2)); } return r; }).catch(async () => (adminPage && await caches.match('/admin')) || new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><body style="font:16px system-ui;padding:40px 24px;text-align:center;background:#FBF6EE;color:#2b211b"><h2>No internet</h2><p>Orders will show again when your phone is back online.</p><button onclick="location.reload()" style="font:inherit;padding:12px 22px;border:0;border-radius:12px;background:#E4572E;color:#fff">Try again</button>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const w = l.find(c => c.url.includes('/admin')); return w ? w.focus() : self.clients.openWindow('/admin'); }));
});
`, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' });
  const mt0 = m === 'GET' && /^\/m\/([a-z0-9-]+)\/app\.webmanifest$/.exec(p);
  if (mt0) { // lets iPhone guests add the menu to the home screen (needed there for offer notifications)
    const r = db.restaurants.find(x => x.slug === mt0[1]); if (!r) return fail(res, 404, 'Not found');
    return send(res, 200, JSON.stringify({ name: r.name, short_name: String(r.name).slice(0, 12), id: '/m/' + r.slug, start_url: '/m/' + r.slug, scope: '/m/', display: 'standalone', background_color: '#ffffff', theme_color: /^#[0-9a-f]{6}$/i.test(r.brandColor || '') ? r.brandColor : '#E4572E',
      icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }] }), { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' });
  }
  if (m === 'GET' && p === '/m/offers-sw.js') return send(res, 200, `// Veyra Dine In menu: shows new-offer notifications from the restaurant. It never stores pages or data.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'New offer', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'New offer', { body: d.body || '', icon: d.icon || '/icon-192.png', badge: '/icon-192.png', tag: d.tag || 'offer', data: d,
    actions: [{ action: 'open', title: 'See offer' }, { action: 'stop', title: 'Stop offers' }] }));
});
self.addEventListener('notificationclick', e => {
  const d = e.notification.data || {}; e.notification.close();
  if (e.action === 'stop') return e.waitUntil(self.registration.pushManager.getSubscription().then(s => fetch('/api/offers/push-off', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g: d.g, s: d.s, endpoint: s ? s.endpoint : '' }) })).catch(() => {}));
  const url = d.url || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const w = l.find(c => d.rid && c.url.includes('/m/' + d.rid)); if (w) { w.navigate(url).catch(() => {}); return w.focus(); } return self.clients.openWindow(url); }));
});
`, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/m/' });
  if (m === 'GET' && p === '/favicon.ico') return serveFile(res, path.join(SITE_DIR, 'favicon-32.png'), 'public, max-age=86400');
  if (m === 'GET' && /^\/m\/[a-z0-9-]+\/?$/.test(p)) return serveMenuPage(req, res, url, p.split('/')[2]);
  if (m === 'GET' && p === '/robots.txt') return send(res, 200, `User-agent: *\nDisallow: /admin\nDisallow: /platform\nDisallow: /api/\nDisallow: /print-qr\nDisallow: /display/\nDisallow: /kitchen/\nAllow: /m/\n\nSitemap: ${baseUrl(req)}/sitemap.xml\n`, { 'Content-Type': 'text/plain; charset=utf-8' });
  if (m === 'GET' && p === '/sitemap.xml') { const b = baseUrl(req), d = new Date().toISOString().slice(0, 10), u = (loc, freq, pri) => `  <url><loc>${b}${loc}</loc><lastmod>${d}</lastmod><changefreq>${freq}</changefreq><priority>${pri}</priority></url>`;
    return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[u('/', 'weekly', '1.0'), u('/features', 'weekly', '0.9'), u('/demo', 'monthly', '0.8'), u('/signup', 'monthly', '0.8'), ...['contact', 'privacy', 'terms', 'refund'].map(x => u('/' + x, 'yearly', '0.3')), ...db.restaurants.filter(menuIndexable).map(r => u('/m/' + r.slug, 'weekly', '0.6'))].join('\n')}\n</urlset>\n`, { 'Content-Type': 'application/xml; charset=utf-8' }); }
  if (m === 'GET' && p === '/admin/google-link') {
    const cid = googleClientId(req);
    return send(res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in to Veyra Dine In</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap"><link rel="stylesheet" href="/assets/base.css">
<style>body{background:#FBF6EE;margin:0;font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#1B1714}.c{max-width:440px;margin:8vh auto;padding:28px;background:#fff;border:1px solid #E6DCCB;border-radius:22px}.k{font:800 26px/1 ui-monospace,Consolas,monospace;letter-spacing:.12em;background:#FDE7DC;color:#C2410C;padding:12px 16px;border-radius:12px;text-align:center;margin:10px 0 18px}h1{font-size:24px;margin:0 0 8px}p{color:#5B524A}#g{display:flex;justify-content:center;min-height:44px}.ok{background:#DCFCE7;color:#166534;padding:16px;border-radius:14px;font-weight:700}.form{display:grid;gap:10px}</style></head><body><div class="c" id="c">
<h1>Sign in to the Windows app</h1><p>Check that this code matches the one in your Veyra Dine In app, then continue with Google.</p><div class="k" id="k">…</div><div id="g"></div>
<p style="font-size:13px">Only continue if you just clicked "Continue with Google" in the app. Never use a link someone sent you.</p></div>
<script>(function(){var q=new URLSearchParams(location.search),c=q.get('c')||'',box=document.getElementById('c');
var esc=function(v){return String(v).replace(/[&<>"]/g,function(x){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]})};
fetch('/api/admin/google/device/info?c='+encodeURIComponent(c)).then(function(r){return r.json()}).then(function(d){if(d.error){box.innerHTML='<h1>Link expired</h1><p>'+esc(d.error)+'</p>';return}document.getElementById('k').textContent=d.short;start(d.reset)});
function post(b){return fetch('/api/admin/google/device/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Something went wrong');return j})})}
function done(n){box.innerHTML='<div class="ok">You are signed in'+(n?' to '+esc(n):'')+'.</div><p>Go back to the Veyra Dine In app. It opens by itself in a few seconds. You can close this tab.</p>'}
function start(reset){var s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=function(){google.accounts.id.initialize({client_id:${JSON.stringify(cid)},ux_mode:'popup',callback:function(r){var cred=r.credential;post({c:c,credential:cred}).then(function(j){if(!j.needSignup)return done(j.name);
box.innerHTML='<h1>One more step</h1><p>Signed in as <b>'+esc(j.email)+'</b>. Tell us about your restaurant to start the 10-day free trial.</p><form class="form" id="f"><input class="input" name="name" required maxlength="80" placeholder="Restaurant name"><input class="input" name="phone" required inputmode="tel" maxlength="16" placeholder="Mobile number"><button class="btn btn-primary btn-lg btn-block">Start free trial</button></form>';
document.getElementById('f').onsubmit=function(e){e.preventDefault();var f=new FormData(e.target);post({c:c,credential:cred,name:f.get('name'),phone:f.get('phone')}).then(function(j){done(j.name)}).catch(function(er){alert(er.message)})}}).catch(function(er){box.insertAdjacentHTML('beforeend','<p style="color:#B91C1C">'+esc(er.message)+'</p>')})}});
google.accounts.id.renderButton(document.getElementById('g'),{theme:'outline',size:'large',shape:'pill',text:reset?'continue_with':'signin_with',width:320})};document.head.appendChild(s)}})();</script></body></html>`, { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer' });
  }
  if (m === 'GET' && p === '/signup') { // the sign-up page is public, so search engines may index it (the admin pages stay hidden)
    const b = baseUrl(req), h = fs.readFileSync(path.join(PUBLIC_DIR, 'admin.html'), 'utf8')
      .replace('<meta name="robots" content="noindex, nofollow">', `<meta name="robots" content="index, follow"><meta name="description" content="Start your free 10-day trial of Veyra Dine In, the QR code menu and table ordering system for restaurants, cafés and dhabas in India. No card needed."><link rel="canonical" href="${b}/signup"><meta property="og:title" content="Start your free trial · Veyra Dine In"><meta property="og:image" content="${b}/og.jpg">`)
      .replace(/<title>[^<]*<\/title>/, '<title>Free trial: QR Code Ordering for Restaurants · Veyra Dine In</title>');
    return send(res, 200, withTracking(h), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  }
  if (m === 'GET' && p !== '/admin/google-link' && /^\/admin(\/[a-z0-9-]+)?\/?$/.test(p)) return serveFile(res, path.join(PUBLIC_DIR, 'admin.html'));
  if (m === 'GET' && /^\/demo(\/(admin|waiter|kitchen))?\/?$/.test(p)) {
    const r = ensureDemo(); if (!r) return fail(res, 404, 'Not found');
    const part = p.split('/')[2];
    if (!part) return send(res, 200, withTracking(demoPage(r, baseUrl(req))), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    if (part === 'admin') { setCookie(res, 'vd_admin', sign(r.id + '|' + (r.sessionVer || 0))); res.writeHead(302, { Location: '/admin' }); return res.end(); }
    if (part === 'waiter') { setCookie(res, 'vd_waiter', sign(['w', r.id, r.waiterVer || 0, 'Demo waiter'].join('|'))); res.writeHead(302, { Location: '/waiter/' + r.slug }); return res.end(); }
    res.writeHead(302, { Location: '/kitchen/' + r.slug + '?k=' + ((r.kitchen && r.kitchen.key) || '') }); return res.end();
  }
  if (m === 'GET' && /^\/waiter(\/[a-z0-9-]+)?\/?$/.test(p)) return serveFile(res, path.join(PUBLIC_DIR, 'waiter.html'));
  if (m === 'GET' && /^\/display\/[a-z0-9-]+\/?$/.test(p)) return serveFile(res, path.join(PUBLIC_DIR, 'display.html'));
  if (m === 'GET' && /^\/kitchen\/[a-z0-9-]+\/?$/.test(p)) return serveFile(res, path.join(PUBLIC_DIR, 'kitchen.html'));
  if (m === 'GET' && p === '/platform') return serveFile(res, path.join(PUBLIC_DIR, 'platform.html'));
  if (m === 'GET' && p === '/print-qr') return serveFile(res, path.join(PUBLIC_DIR, 'print-qr.html'));
  if (m === 'GET' && p === '/pay') return serveFile(res, path.join(PUBLIC_DIR, 'pay.html'));
  if ((m === 'GET' || m === 'POST') && p === '/autopay/off') { // "If you want to turn this off, click here" in the auto-debit emails. GET only asks; the button POSTs (so mail scanners can't turn it off).
    const html = (t, b) => send(res, 200, apPage(t, b), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    const tk = url.searchParams.get('t') || '', T = apOffToken(tk);
    if (!T) return html('Link not valid', '<h1>This link is not valid</h1><p>Open your Veyra Dine In admin and go to Settings › Plan and license to turn auto-debit off, or email ' + CONTACT_EMAIL + '.</p>');
    const { r } = T, a = r.autopay, admin = `${SITE_URL}/admin/${encodeURIComponent(r.slug)}`;
    const box = `<div class="box"><span>Restaurant</span><b>${escH(r.name)}</b><span>Auto-debit</span><b>${a ? inrTxt(a.amount) + ' a month' : '-'}</b>${a && apOn(r) && a.chargeAt ? `<span>Next debit</span><b>${escH(fmtDate(a.chargeAt))}</b>` : ''}</div>`;
    if (!a || a.subId !== T.sub || !apOn(r)) return html('Auto-debit is off', `<h1>Auto-debit is already off</h1><p>No more money will be taken for ${escH(r.name)}.</p>${box}<a class="btn" href="${escH(admin)}">Open my admin</a>`);
    if (m === 'GET') return html('Turn off auto-debit', `<h1>Turn off auto-debit?</h1><p>No more money will be taken. Your plan stays active until ${escH(fmtDate(r.paidUntil || r.trialEnds))}. After that, you can pay from your admin when you want.</p>${box}<form method="post" action="/autopay/off?t=${encodeURIComponent(tk)}"><button>Turn off auto-debit</button></form><a class="btn l" href="${escH(admin)}">Keep it on</a>`);
    try { await apOff(r, 'email link'); } catch (e) { return html('Could not turn off', `<h1>We could not turn it off</h1><p>${escH(e.message)}</p><p>Please try again in a minute, or email ${CONTACT_EMAIL} and we will do it for you.</p>`); }
    return html('Auto-debit is off', `<h1>Auto-debit is off</h1><p>Done. No more money will be taken for ${escH(r.name)}. Your plan stays active until ${escH(fmtDate(r.paidUntil || r.trialEnds))}. We sent you an email to confirm.</p><a class="btn" href="${escH(admin)}">Open my admin</a>`);
  }
  if (m === 'GET' && p === '/bill.pdf') { // a guest's bill: signed link from the table page or the email
    const v = unsign(url.searchParams.get('t') || ''), b = v && v.startsWith('bill|') && db.bills.find(x => x.id === v.slice(5)), r = b && db.restaurants.find(x => x.id === b.rid);
    if (!b || !r) return send(res, 404, 'Bill not found');
    const pdf = BILLS.billPdf(r, b); if (!pdf) return send(res, 500, 'Could not make the PDF');
    return send(res, 200, pdf, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="Bill-${b.no}.pdf"`, 'Cache-Control': 'private, no-store' });
  }
  if (m === 'GET' && /^\/receipt\/[A-Za-z0-9]+\.pdf$/.test(p)) { // plan payment receipt as PDF (same rules as the page below)
    const pay = (db.payments || []).find(x => x.id === p.slice(9, -4) && x.status === 'paid');
    const me = adminOf(req), r = pay && db.restaurants.find(x => x.id === pay.rid);
    if (!pay || !r || !((me && me.id === pay.rid) || isPlatform(req) || unsign(url.searchParams.get('t') || '') === 'rcpt|' + pay.id)) return send(res, 404, 'Receipt not found. Log in to your Veyra Dine In admin first.');
    const pdf = BILLS.planPdf(r, pay); if (!pdf) return send(res, 500, 'Could not make the PDF');
    return send(res, 200, pdf, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="Receipt-${pay.receipt}.pdf"`, 'Cache-Control': 'private, no-store' });
  }
  if (m === 'GET' && /^\/receipt\/[A-Za-z0-9]+$/.test(p)) { // plan payment receipt: for the restaurant's admin, the platform, or the pay page (signed link)
    const pay = (db.payments || []).find(x => x.id === p.slice(9) && x.status === 'paid');
    const me = adminOf(req), r = pay && db.restaurants.find(x => x.id === pay.rid);
    if (!pay || !r || !((me && me.id === pay.rid) || isPlatform(req) || unsign(url.searchParams.get('t') || '') === 'rcpt|' + pay.id)) return send(res, 404, 'Receipt not found. Log in to your Veyra Dine In admin first.');
    return send(res, 200, receiptHtml(r, pay), { 'Content-Type': 'text/html; charset=utf-8' });
  }
  if (m === 'GET' && p.startsWith('/uploads/')) { const f = safeJoin(UPLOAD_DIR, p.slice(9)); return f ? serveFile(res, f, 'public, max-age=31536000, immutable') : fail(res, 404, 'Not found'); }
  if (m === 'GET' && p.startsWith('/assets/')) { const f = safeJoin(PUBLIC_DIR, p); return f ? serveFile(res, f) : fail(res, 404, 'Not found'); }

  if ((p === '/offers/stop' || p === '/offers/start') && (m === 'GET' || m === 'POST')) { // link in offer emails (also Gmail's one-click unsubscribe)
    if (m === 'POST') req.resume();
    const gid = str(url.searchParams.get('g'), 20), sg = str(url.searchParams.get('s'), 40), g = offerSigOk(gid, sg) && db.guests.find(x => x.id === gid);
    const r = g && db.restaurants.find(x => x.id === g.restaurantId);
    const H = { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };
    if (!g || !r) return send(res, 404, stopPage('Link not valid', 'This link is not valid any more. Write to ' + escH(CONTACT_EMAIL) + ' and we will help.'), H);
    const q = `?g=${encodeURIComponent(gid)}&s=${encodeURIComponent(sg)}`;
    if (m === 'POST') { g.mailOff = p === '/offers/stop'; g.mailOffAt = now(); save(); }
    if (g.mailOff) return send(res, 200, stopPage(m === 'POST' ? 'Done. No more offer emails' : 'Offer emails are off', `${escH(r.name)} will not email you offers any more. Your account and points stay as they are.`, `<form method="post" action="/offers/start${q}"><button class="g">Turn offer emails back on</button></form>`), H);
    if (m === 'POST') return send(res, 200, stopPage('Offer emails are on again', `You will get new offers from ${escH(r.name)} at ${escH(maskEmail(g.email))}.`), H);
    return send(res, 200, stopPage('Stop offer emails?', `You will stop getting new offers from ${escH(r.name)} at ${escH(maskEmail(g.email))}. Your account and points stay as they are.`, `<form method="post" action="/offers/stop${q}"><button>Stop offer emails</button></form>`), H);
  }
  if (!p.startsWith('/api/')) return fail(res, 404, 'Not found');
  if (m === 'POST' && p === '/api/razorpay/webhook') { // Razorpay calls this when a payment is captured, so the plan starts even if the buyer closed the window
    const chunks = []; let size = 0;
    try { await new Promise((ok, no) => { req.on('data', c => { size += c.length; if (size > 1e6) { no(new Error('too big')); req.destroy(); } else chunks.push(c); }); req.on('end', ok); req.on('error', no); }); } catch { return fail(res, 400, 'Bad request'); }
    const raw = Buffer.concat(chunks), cfg = rzpCfg();
    if (!cfg || !rzp.checkWebhook(cfg.webhookSecret, raw, req.headers['x-razorpay-signature'])) return fail(res, 400, 'Bad signature');
    let ev = {}; try { ev = JSON.parse(raw.toString('utf8')); } catch {}
    if (/^subscription\./.test(ev.event || '')) { // monthly auto-debit
      const se = ev.payload && ev.payload.subscription && ev.payload.subscription.entity, pe2 = ev.payload && ev.payload.payment && ev.payload.payment.entity;
      const r = se && db.restaurants.find(x => x.autopay && x.autopay.subId === se.id);
      if (r) {
        if (se.charge_at) r.autopay.chargeAt = secIso(se.charge_at);
        if (ev.event === 'subscription.charged' && pe2 && pe2.status === 'captured') apCharge(r, pe2, se.charge_at);
        if (se.paid_count != null) r.autopay.paidCount = Number(se.paid_count) || 0;
        apStatus(r, se.status); save();
      }
      return send(res, 200, { ok: true });
    }
    const pe = ev.payload && ev.payload.payment && ev.payload.payment.entity, oe = ev.payload && ev.payload.order && ev.payload.order.entity;
    const orderId = (oe && oe.id) || (pe && pe.order_id);
    const pay = orderId && (db.payments || []).find(x => x.orderId === orderId);
    if (pay && pay.status === 'paid' && pe && pe.method && !pay.method) { pay.method = str(pe.method, 20); save(); } // checkout already applied it; just note how they paid
    else if (pay && (ev.event === 'order.paid' || ev.event === 'payment.captured') && (!pe || pe.status === 'captured') && (!pe || Number(pe.amount) === Math.round(pay.amount * 100))) applyPayment(pay, { paymentId: pe ? str(pe.id, 60) : '', method: pe ? str(pe.method, 20) : '', via: 'webhook' });
    if (pay && ev.event === 'payment.failed' && pay.status === 'created') { pay.lastError = str(pe && pe.error_description, 200); save(); }
    return send(res, 200, { ok: true });
  }
  let body = {};
  if (m === 'POST' || m === 'PUT' || m === 'PATCH') {
    try { body = await readBody(req); } catch (e) { return fail(res, 400, e.message); }
  }
  if (m === 'POST' && p === '/api/offers/push-off') { // "Stop offers" button on an offer notification
    const g = offerSigOk(body.g, body.s) && db.guests.find(x => x.id === str(body.g, 20));
    if (g && body.endpoint) { g.push = (g.push || []).filter(x => x.endpoint !== str(body.endpoint, 800)); save(); }
    return send(res, 200, { ok: true });
  }
  if (m === 'POST' && p === '/api/requests') { // "Suggest a feature" and "Custom build" from the website and the admin
    const ip = clientIp(req), tk = 'req|' + ip;
    if (tooMany(tk)) return fail(res, 429, 'Too many messages. Please try again later.');
    failCount(tk); // max 8 per 10 minutes from one address
    const type = body.type === 'custom' ? 'custom' : 'feature', ra = adminOf(req);
    const lead = { id: id(10), type, status: 'new', name: str(body.name, 60) || (ra && ra.ownerName) || '', restaurant: str(body.restaurant, 80) || (ra && ra.name) || '', phone: str(body.phone, 20) || (ra && (ra.ownerPhone || ra.phone)) || '', email: str(body.email, 120) || (ra && ra.email) || '', city: str(body.city, 60), message: str(body.message, 2000), budget: str(body.budget, 40), restaurantId: ra ? ra.id : null, from: ra ? 'admin' : 'website', createdAt: now(), note: '' };
    if (!lead.message) return fail(res, 400, 'Please write your message.');
    if (!lead.phone && !lead.email) return fail(res, 400, 'Please add your mobile number.');
    db.leads = db.leads || []; db.leads.push(lead); if (db.leads.length > 5000) db.leads = db.leads.slice(-5000);
    trackEvent(type === 'custom' ? 'custom_enquiry' : 'feature_idea'); save();
    return send(res, 201, { ok: true });
  }
  if (m === 'POST' && (p === '/api/pay/info' || p === '/api/pay/order' || p === '/api/pay/verify')) { // pay page opened from the Windows app (signed link, no login)
    const t = payTokenOf(body.t); if (!t) return fail(res, 401, 'This payment link has expired. Go back to the app and tap Buy again.');
    const { r, plan, dcode } = t;
    if (plan === 'autopay') try { // monthly auto-debit, set up in the browser
      if (p === '/api/pay/info') { const a = access(r), until = a.active && a.until && Date.parse(a.until) > Date.now() + DAY ? a.until : null; return send(res, 200, { autopay: true, restaurant: r.name, plan, planName: 'Monthly plan with auto-debit', amount: PLANS.monthly, firstDebit: until, on: !!rzpCfg(), why: apCheck(r), access: a }); }
      if (p === '/api/pay/order') return send(res, 200, await apStart(r));
      const ap = await apVerify(r, body); return send(res, 200, { ok: true, autopay: apView(r), access: access(r), ap: !!ap });
    } catch (e) { return fail(res, e.status || 400, e.message); }
    try {
      if (p === '/api/pay/info') { const a = access(r), v = dcode ? planCodeCheck(dcode, plan) : null, off = v && v.c ? codeOff(v.c, PLANS[plan]) : 0; return send(res, 200, { restaurant: r.name, plan, planName: PLAN_NAMES[plan], amount: Number(PLANS[plan]) - off, listPrice: Number(PLANS[plan]), discount: off, dcode: off ? v.c.code : '', codeError: v && v.error ? v.error : '', on: !!rzpCfg(), why: payCheck(r, plan), access: a }); }
      if (p === '/api/pay/order') { const v = dcode ? planCodeCheck(dcode, plan) : null; return send(res, 200, await payOrder(r, plan, req, v && v.c ? dcode : '')); }
      const pay = payVerify(r, body);
      return send(res, 200, { ok: true, payment: payView(pay), receiptUrl: '/receipt/' + pay.id + '?t=' + encodeURIComponent(sign('rcpt|' + pay.id)), access: access(r) });
    } catch (e) { return fail(res, e.status || 400, e.message); }
  }
  if (m === 'POST' && p === '/api/t') { trackView(req, body && typeof body === 'object' ? body : {}); saveSoon(); res.writeHead(204); return res.end(); }
  let mt;
  if (m === 'POST' && (mt = /^\/api\/menu\/([a-z0-9-]+)\/bill-email$/.exec(p))) { // guest asks for the bill by email after the table is cleared
    const r = db.restaurants.find(x => x.slug === mt[1]); const v = unsign(String(body.t || '')), b = r && v && v.startsWith('bill|') && db.bills.find(x => x.id === v.slice(5) && x.rid === r.id);
    if (!b) return fail(res, 404, 'Bill not found');
    if (b.void) return fail(res, 409, 'This bill was cancelled. Ask the staff for the new bill.');
    const k = 'gbill|' + clientIp(req); if (tooMany(k)) return fail(res, 429, 'Too many tries. Please wait 10 minutes.'); failCount(k);
    if ((b.sent || []).length >= 6) return fail(res, 429, 'This bill was already sent a few times.');
    const to = normLogin(body.email); if (!to || to.type !== 'email') return fail(res, 400, 'Enter your email address');
    const cfg = smtpCfg(); if (!cfg) return fail(res, 409, 'Email is not set up here. Download the PDF instead.');
    try { await BILLS.emailBill(r, b, to.value, baseUrl(req), cfg); } catch (e) { return fail(res, 502, 'Could not send the email right now. Download the PDF instead.'); }
    return send(res, 200, { ok: true });
  }

  // ===== guest accounts (log in before ordering) =====
  if ((mt = /^\/api\/menu\/([a-z0-9-]+)\/guest\/(me|signup|login|logout|google|offers)$/.exec(p))) {
    const r = db.restaurants.find(x => x.slug === mt[1]);
    if (!r) return fail(res, 404, 'Restaurant not found');
    const act = mt[2];
    if (m === 'GET' && act === 'me') { const g = guestOf(req, r); return send(res, 200, { guest: g ? publicGuest(g) : null }); }
    if (act === 'offers') { // the diner's own offer settings at this restaurant: notifications on this phone + emails
      const g = guestOf(req, r); if (!g) return fail(res, 401, 'Please log in first.');
      const view = ep => ({ email: g.email ? maskEmail(g.email) : '', mail: !!(g.email && !g.mailOff), push: !!(ep && (g.push || []).some(x => x.endpoint === ep)), devices: (g.push || []).length, vapid: vapidKeys().publicKey });
      if (m === 'GET') return send(res, 200, view(str(url.searchParams.get('ep'), 800)));
      if (m !== 'POST') return fail(res, 404, 'Not found');
      if (body.mail != null) { if (!g.email) return fail(res, 400, 'Add an email to your account to get offers by email.'); g.mailOff = !body.mail; g.mailOffAt = now(); }
      let ep = str(body.endpoint, 800);
      if (body.sub) { const s = webpush.validSub(body.sub); if (!s) return fail(res, 400, 'This phone could not turn on notifications. Try Chrome, or add the menu to your home screen.'); ep = s.endpoint; g.push = [s, ...(g.push || []).filter(x => x.endpoint !== s.endpoint)].slice(0, 5); }
      else if (body.push === false && ep) g.push = (g.push || []).filter(x => x.endpoint !== ep);
      save(); return send(res, 200, view(ep));
    }
    if (m !== 'POST') return fail(res, 404, 'Not found');
    if (act === 'logout') { setCookie(res, 'vd_guest_' + r.id, '', 0); return send(res, 200, { ok: true }); }
    if (act === 'google') {
      let gu; try { gu = await verifyGoogle(body.credential); } catch (e) { return fail(res, e.status || 400, e.message); }
      let g = db.guests.find(x => x.restaurantId === r.id && x.email === gu.email);
      if (!g) { g = { id: id(12), restaurantId: r.id, name: str(gu.name, 40) || gu.email.split('@')[0], phone: '', email: gu.email, passwordHash: hashPassword(crypto.randomBytes(12).toString('hex')), ver: 0, google: true, createdAt: now(), lastAt: now() }; db.guests.push(g); }
      g.lastAt = now(); save();
      setCookie(res, 'vd_guest_' + r.id, sign(g.id + '|' + (g.ver || 0)), 60 * 60 * 24 * 180);
      return send(res, 200, { guest: publicGuest(g) });
    }
    const login = normLogin(body.login);
    if (!login) return fail(res, 400, 'Enter a 10-digit mobile number or an email address.');
    const key = (req.socket.remoteAddress || '') + '|' + r.id + '|' + login.value;
    if (tooMany(key)) return fail(res, 429, 'Too many tries. Please wait 10 minutes or ask the staff.');
    const pw = String(body.password || '');
    let g = db.guests.find(x => x.restaurantId === r.id && x[login.type] === login.value);
    if (act === 'signup') {
      if (g) return fail(res, 409, `You already have an account with this ${login.type === 'phone' ? 'number' : 'email'}. Please log in.`);
      const name = str(body.name, 40);
      if (!name) return fail(res, 400, 'Please enter your name.');
      if (pw.length < 4) return fail(res, 400, 'Password needs at least 4 characters.');
      g = { id: id(12), restaurantId: r.id, name, phone: login.type === 'phone' ? login.value : '', email: login.type === 'email' ? login.value : '', passwordHash: hashPassword(pw), ver: 0, createdAt: now(), lastAt: now() };
      db.guests.push(g);
    } else {
      if (!g || !checkPassword(pw, g.passwordHash)) { failCount(key); return fail(res, 401, g ? 'Wrong password. Forgot it? Ask the staff to reset it.' : `No account with this ${login.type === 'phone' ? 'number' : 'email'} yet. Tap "Create account".`); }
      g.lastAt = now();
    }
    save();
    setCookie(res, 'vd_guest_' + r.id, sign(g.id + '|' + (g.ver || 0)), 60 * 60 * 24 * 180);
    return send(res, 200, { guest: publicGuest(g) });
  }

  // ===== customer (public) =====
  if (m === 'GET' && (mt = /^\/api\/menu\/([a-z0-9-]+)$/.exec(p))) {
    const r = db.restaurants.find(x => x.slug === mt[1]);
    if (!r) return fail(res, 404, 'Restaurant not found');
    const token = url.searchParams.get('t');
    const table = token ? db.tables.find(t => t.restaurantId === r.id && t.token === token && t.active !== false) : null;
    return send(res, 200, {
      restaurant: publicRestaurant(r), kitchenOnline: kitchenOnline(r),
      table: table ? { name: table.name, token: table.token } : null,
      offers: db.coupons.filter(c => c.restaurantId === r.id && c.active && c.showOnMenu && (!c.expires || c.expires >= new Date().toISOString().slice(0, 10)) && !(c.maxUses && (c.uses || 0) >= c.maxUses)).map(c => publicCoupon(c, r)),
      prep: (() => { const pm = prepMinutes(r.id), out = {}; for (const [k, v] of Object.entries(pm)) if (v.n >= 3) out[k] = v.mins; return out; })(),
      categories: db.categories.filter(c => c.restaurantId === r.id).sort((a, b) => a.sort - b.sort).map(c => ({ id: c.id, name: c.name })),
      items: db.items.filter(i => i.restaurantId === r.id && !i.hidden).sort((a, b) => a.sort - b.sort).map(i => ({ id: i.id, categoryId: i.categoryId, name: i.name, description: i.description, price: i.price, photo: i.photo, diet: i.diet, available: i.available !== false, bestseller: !!i.bestseller, spicy: !!i.spicy, chef: !!i.chef, isNew: !!i.isNew, options: Array.isArray(i.options) ? i.options : [] })),
    });
  }
  if (m === 'POST' && (mt = /^\/api\/menu\/([a-z0-9-]+)\/coupon$/.exec(p))) {
    const r = db.restaurants.find(x => x.slug === mt[1]);
    if (!r) return fail(res, 404, 'Restaurant not found');
    const v = couponCheck(r, body.code, Number(body.subtotal) || 0);
    if (v.error) return fail(res, 400, v.error);
    return send(res, 200, { code: v.coupon.code, discount: v.discount, label: v.label });
  }
  if ((mt = /^\/api\/menu\/([a-z0-9-]+)\/table(\/[a-z-]+)?$/.exec(p))) {
    const r = db.restaurants.find(x => x.slug === mt[1]);
    const token = m === 'GET' ? url.searchParams.get('t') : body.t;
    const table = r && db.tables.find(t => t.restaurantId === r.id && t.token === token && t.active !== false);
    if (!table) return fail(res, 400, 'Please scan the QR code on your table.');
    const sub = mt[2] || '';
    if (m === 'GET' && sub === '') return send(res, 200, { cart: cartView(table), bill: billView(r, table) });
    if (m === 'GET' && sub === '/stream') {
      openStream(req, res, tableStreams, table.id);
      res.write(`event: cart\ndata: ${JSON.stringify(cartView(table))}\n\n`);
      return res.write(`event: bill\ndata: ${JSON.stringify(billView(r, table))}\n\n`);
    }
    if (m === 'GET' && sub === '/upi-qr') {
      if (!r.upiId) return fail(res, 404, 'No UPI ID');
      const amount = Math.max(1, Math.min(500000, Number(url.searchParams.get('am')) || 0));
      const svg = await QRCode.toString(upiLink(r, amount, `${table.name} ${str(url.searchParams.get('n'), 30)}`.trim()), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }); return res.end(svg);
    }
    if (m !== 'POST') return fail(res, 404, 'Not found');
    if (!gidOk(body.gid)) return fail(res, 400, 'Please reload the page.');
    const cart = cartOf(table.id);
    const name = str(body.name, 40);
    if (sub === '/cart') {
      if (r.acceptingOrders === false || !access(r).active) return fail(res, 409, 'Sorry, the restaurant is not taking orders right now. Please ask the staff.');
      const item = db.items.find(i => i.id === body.itemId && i.restaurantId === r.id && !i.hidden);
      if (!item) return fail(res, 404, 'Dish not found');
      if (item.available === false) return fail(res, 409, `${item.name} just sold out.`);
      const qty = Math.min(50, Math.max(0, parseInt(body.qty, 10) || 0));
      const op = optPick(item, body.opt); if (op.error && qty) return fail(res, 400, op.error);
      const ok = op.error ? optKey((Array.isArray(body.opt) ? body.opt : []).map(String)) : optKey(op.ids);
      let line = cart.lines.find(l => l.gid === body.gid && l.itemId === item.id && optKey(l.opt) === ok);
      const others = [...new Set(cart.lines.filter(l => l.gid !== body.gid).map(l => l.gid))].length;
      const myName = name || (cart.lines.find(l => l.gid === body.gid) || {}).name || `Guest ${others + 1}`;
      if (qty && !line) cart.lines.push(line = { gid: body.gid, name: myName, itemId: item.id, qty, at: Date.now(), ...(op.ids && op.ids.length ? { opt: op.ids } : {}) });
      else if (line) line.qty = qty;
      cart.lines.forEach(l => { if (l.gid === body.gid) l.at = Date.now(); });
      cart.lines.forEach(l => { if (l.gid === body.gid) l.name = myName; });
      cart.lines = cart.lines.filter(l => l.qty > 0);
      emitTable(table.id, 'cart', cartView(table));
      return send(res, 200, cartView(table));
    }
    if (sub === '/name') {
      if (!name) return fail(res, 400, 'Please type your name');
      cart.lines.forEach(l => { if (l.gid === body.gid) l.name = name; });
      emitTable(table.id, 'cart', cartView(table));
      return send(res, 200, cartView(table));
    }
    if (sub === '/share') {
      const set = tableShares.get(table.id) || new Set(); tableShares.set(table.id, set);
      if (body.shared) set.add(str(body.key, 40)); else set.delete(str(body.key, 40));
      tableChanged(r, table, false);
      return send(res, 200, billView(r, table));
    }
    if (sub === '/paid') {
      const amount = Math.round(Number(body.amount) || 0);
      if (amount <= 0) return fail(res, 400, 'Amount missing');
      const q = { id: id(12), restaurantId: r.id, tableId: table.id, tableName: table.name, type: 'paid', gid: body.gid, name: name || 'A guest', amount, done: false, createdAt: now() };
      db.requests.push(q); save();
      emit(r.id, 'request', q); tableChanged(r, table, false);
      return send(res, 201, billView(r, table));
    }
    return fail(res, 404, 'Not found');
  }
  // Game Zone opens only while this table has an order being made (new or preparing). Once the food is ready, it locks until the next order.
  const cookingOrder = (r, table) => table && (db.orders || []).filter(o => o.restaurantId === r.id && o.tableId === table.id && ['new', 'preparing'].includes(o.status) && Date.now() - Date.parse(o.createdAt) < 6 * 3600e3).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if ((mt = /^\/api\/menu\/([a-z0-9-]+)\/games\/(start|score|top|status)$/.exec(p))) {
    const r = db.restaurants.find(x => x.slug === mt[1]); if (!r || !gamesOn(r)) return fail(res, 404, 'Games are off');
    if (!db.scores) db.scores = [];
    if (m === 'GET' && mt[2] === 'top') {
      const wk = weekKey(), mine = db.scores.filter(x => x.restaurantId === r.id && !x.hidden), out = {};
      for (const g of Object.keys(GAME_RULES)) { const l = mine.filter(x => x.game === g); out[g] = { week: topScores(l.filter(x => x.week === wk)).map(pubScore), all: topScores(l, 5).map(pubScore) }; }
      return send(res, 200, { games: out, reward: r.games.reward || '', points: loyaltyOn(r) ? (r.games.points || 0) : 0 });
    }
    if (m === 'GET' && mt[2] === 'status') {
      const table = db.tables.find(t => t.restaurantId === r.id && t.token === url.searchParams.get('t') && t.active !== false);
      const o = cookingOrder(r, table);
      return send(res, 200, { open: !!o, table: !!table, order: o ? { id: o.id, number: o.number, status: o.status, readyBy: o.readyBy || null } : null });
    }
    if (m === 'POST' && mt[2] === 'start') {
      if (!GAME_RULES[body.game]) return fail(res, 400, 'Unknown game');
      const table = db.tables.find(t => t.restaurantId === r.id && t.token === body.table && t.active !== false);
      if (!table) return fail(res, 400, 'Scan the QR code on your table, order, and the Game Zone opens.');
      if (!cookingOrder(r, table)) return fail(res, 403, 'The Game Zone opens when you order and stays open until your food is ready.');
      const tk = 'game|' + clientIp(req); const t = tries.get(tk) || { n: 0, at: Date.now() }; if (Date.now() - t.at > 3600000) { t.n = 0; t.at = Date.now(); } t.n++; tries.set(tk, t);
      if (t.n > 120) return fail(res, 429, 'That is a lot of games! Take a break and try again in a while.');
      if (gameRuns.size > 5000) { const cut = Date.now() - 3600000; for (const [k, v] of gameRuns) if (v.at < cut) gameRuns.delete(k); }
      const sid = id(18); gameRuns.set(sid, { rid: r.id, game: body.game, at: Date.now(), table: table.id });
      return send(res, 200, { sid });
    }
    if (m === 'POST' && mt[2] === 'score') {
      const run = gameRuns.get(str(body.sid, 40)); if (!run || run.rid !== r.id) return fail(res, 400, 'This game has expired. Play again to post a score.');
      gameRuns.delete(str(body.sid, 40));
      const rule = GAME_RULES[run.game], score = Math.floor(Number(body.score) || 0), took = Date.now() - run.at;
      if (score < 1) return fail(res, 400, 'Score at least 1 point to get on the board.');
      if (score > rule.max || took < score * rule.msPer || took > 3 * 3600000) return fail(res, 400, 'That score could not be checked. Play again.');
      const name = gameName(body.name); if (!name) return fail(res, 400, 'Enter a name or nickname (letters and numbers).');
      const ph = normPhone(body.phone) || '';
      const x = { id: id(12), restaurantId: r.id, game: run.game, name, phone: ph, score, at: now(), week: weekKey(), tableId: run.table };
      db.scores.push(x);
      const same = db.scores.filter(y => y.restaurantId === r.id && y.game === run.game);
      if (same.length > 400) { const keep = new Set(same.sort((a, b) => b.score - a.score).slice(0, 250).map(y => y.id)); const wk = weekKey(); db.scores = db.scores.filter(y => y.restaurantId !== r.id || y.game !== run.game || keep.has(y.id) || y.week === wk); }
      save();
      const wk = weekKey(), list = topScores(db.scores.filter(y => y.restaurantId === r.id && y.game === run.game && y.week === wk && !y.hidden), 1000);
      const rank = list.findIndex(y => y.name.toLowerCase() === name.toLowerCase()) + 1;
      emit(r.id, 'game', { game: run.game, name, score });
      return send(res, 201, { rank, best: list[rank - 1] ? list[rank - 1].score : score });
    }
    return fail(res, 404, 'Not found');
  }
  if (m === 'GET' && p === '/api/public/top-scores') { // live "Top players" on the Veyra Dine In website: names, restaurant and score only
    const on = new Map(db.restaurants.filter(r => gamesOn(r) && !r.demo).map(r => [r.id, r]));
    const wk = weekKey(); let list = (db.scores || []).filter(x => on.has(x.restaurantId) && !x.hidden);
    const week = list.filter(x => x.week === wk);
    const pick = l => { const best = new Map(); for (const x of l) { const k = x.restaurantId + '|' + x.game + '|' + x.name.toLowerCase(); const b = best.get(k); if (!b || x.score > b.score) best.set(k, x); } return [...best.values()].sort((a, b) => b.score / GAME_RULES[b.game].max - a.score / GAME_RULES[a.game].max).slice(0, 10); };
    const rows = pick(week.length >= 3 ? week : list).map(x => ({ name: x.name, restaurant: on.get(x.restaurantId).name, game: GAME_RULES[x.game].name, gameId: x.game, score: x.score, at: x.at }));
    const totals = Object.fromEntries(Object.keys(GAME_RULES).map(g => [g, pick(list.filter(x => x.game === g)).slice(0, 1).map(x => ({ name: x.name, restaurant: on.get(x.restaurantId).name, score: x.score }))[0] || null]));
    return send(res, 200, { thisWeek: week.length >= 3, rows, best: totals, restaurants: on.size, plays: (db.scores || []).filter(x => on.has(x.restaurantId)).length }, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=30' });
  }
  if (m === 'GET' && (p === '/api/display/state' || p === '/api/display/stream')) { // the counter display: opened with its secret link, no login
    const r = displayOf(url.searchParams.get('s'), url.searchParams.get('k'));
    if (!r) return fail(res, 401, 'This display link is turned off or was changed. Open the new link from Settings › Counter display.');
    const state = { ...(await displayInfo(r, req)), board: displayBoard(r), screen: displayScreen(r), kitchenOnline: kitchenOnline(r) };
    if (p === '/api/display/state') return send(res, 200, state, { 'Cache-Control': 'no-store' });
    openStream(req, res, displayStreams, r.id);
    return res.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);
  }
  if (p.startsWith('/api/kitchen/')) { // the kitchen screen: opened with its secret link, no login
    const q = m === 'GET' ? { s: url.searchParams.get('s'), k: url.searchParams.get('k') } : body;
    const r = kitchenOf(q.s, q.k);
    if (!r) return fail(res, 401, 'This kitchen screen link is turned off or was changed. Open the new link from Settings › Kitchen display.');
    adminSeen.set(r.id, Date.now()); // the kitchen screen is open, so guests see "Kitchen online"
    const state = () => ({ restaurant: { name: r.name, logo: r.logo || '', brandColor: r.brandColor || '#E4572E', slug: r.slug }, cfg: kitchenCfg(r), accepting: r.acceptingOrders !== false, ...kitchenOrders(r) });
    if (m === 'GET' && p === '/api/kitchen/state') return send(res, 200, state(), { 'Cache-Control': 'no-store' });
    if (m === 'GET' && p === '/api/kitchen/stream') { openStream(req, res, kitchenStreams, r.id); return res.write(`event: state\ndata: ${JSON.stringify(state())}\n\n`); }
    if (m === 'POST' && p === '/api/kitchen/ping') return send(res, 200, { ok: true });
    if (m === 'POST' && p === '/api/kitchen/order') { // Start, Ready, or bring a ready order back to cooking
      const o = db.orders.find(x => x.id === body.id && x.restaurantId === r.id);
      if (!o) return fail(res, 404, 'Order not found');
      const ok = { preparing: ['new', 'ready'], ready: ['new', 'preparing'] }[body.status];
      if (!ok) return fail(res, 400, 'Unknown status');
      if (o.status === 'new' && o.geo && o.geo.none) return fail(res, 409, 'A waiter or the counter must accept this order first.');
      if (!ok.includes(o.status)) return fail(res, 409, o.status === 'cancelled' ? 'This order was cancelled at the counter.' : 'Someone already moved this order.');
      setOrderStatus(r, o, body.status);
      return send(res, 200, kitchenOrders(r));
    }
    return fail(res, 404, 'Not found');
  }
  if (m === 'GET' && (mt = /^\/api\/menu\/([a-z0-9-]+)\/kitchen$/.exec(p))) { // guests check every 20 s whether the counter is online
    const r = db.restaurants.find(x => x.slug === mt[1]); if (!r) return fail(res, 404, 'Restaurant not found');
    return send(res, 200, { online: kitchenOnline(r), accepting: r.acceptingOrders !== false && access(r).active });
  }
  if (m === 'GET' && (mt = /^\/api\/menu\/([a-z0-9-]+)\/wifi-qr$/.exec(p))) { // other guests can scan this to join the WiFi
    const r = db.restaurants.find(x => x.slug === mt[1]); if (!r || !r.wifi || !r.wifi.on || !r.wifi.ssid) return fail(res, 404, 'Not found');
    const e = v => String(v).replace(/([\\;,:"])/g, '\\$1');
    const svg = await QRCode.toString(`WIFI:T:${r.wifi.pass ? 'WPA' : 'nopass'};S:${e(r.wifi.ssid)};${r.wifi.pass ? `P:${e(r.wifi.pass)};` : ''};`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    return send(res, 200, svg, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache' });
  }
  if (m === 'GET' && (mt = /^\/api\/menu\/([a-z0-9-]+)\/points$/.exec(p))) { // guests check their points with their number
    const r = db.restaurants.find(x => x.slug === mt[1]); if (!r || !loyaltyOn(r)) return fail(res, 404, 'Not found');
    const ph = normPhone(url.searchParams.get('phone')); if (!ph) return fail(res, 400, 'Enter your 10-digit mobile number');
    const c = customerOf(r, ph); return send(res, 200, { points: c ? c.points : 0, worth: Math.round((c ? c.points : 0) * r.loyalty.value), min: r.loyalty.min, spend: r.loyalty.spend, value: r.loyalty.value });
  }
  if (m === 'GET' && (mt = /^\/api\/menu\/([a-z0-9-]+)\/onsite$/.exec(p))) { // is this phone on the restaurant WiFi? then no location is needed
    const r = db.restaurants.find(x => x.slug === mt[1]); if (!r) return fail(res, 404, 'Not found');
    return send(res, 200, { check: geoOn(r), wifi: geoOn(r) && onShopWifi(r, req) });
  }
  if (m === 'POST' && (mt = /^\/api\/menu\/([a-z0-9-]+)\/orders$/.exec(p))) {
    const r = db.restaurants.find(x => x.slug === mt[1]);
    if (!r) return fail(res, 404, 'Restaurant not found');
    if (r.acceptingOrders === false || !access(r).active) return fail(res, 409, 'Sorry, the restaurant is not taking orders right now. Please ask the staff.');
    const table = db.tables.find(t => t.restaurantId === r.id && t.token === body.table && t.active !== false);
    if (!table) return fail(res, 400, 'Please scan the QR code on your table to order.');
    // the phone sends the same key when it retries on a slow connection, so one tap never makes two orders
    const okey = str(body.key, 40);
    if (okey) { const dup = db.orders.find(o => o.restaurantId === r.id && o.key === okey && Date.parse(o.createdAt) > Date.now() - 6 * 3600e3); if (dup) return send(res, 201, publicOrder(dup)); }
    if (!kitchenOnline(r)) return fail(res, 409, 'The kitchen is offline right now, so orders from the menu are paused. Please ask a staff member to take your order.');
    const guest = guestOf(req, r);
    if (!HUB && r.guestLogin !== false && !guest) return fail(res, 401, 'Please log in to place your order.');
    let geoSeen = null;
    if (geoOn(r)) {
      const gc = onShopWifi(r, req) ? { wifi: true, ok: true } : geoCheck(r, body.loc);
      if (gc.wifi) geoSeen = { wifi: true };
      // no location (turned off, refused or the phone can't tell): the order still goes, but staff must confirm it before it reaches the kitchen
      else if (gc.need) geoSeen = { none: true };
      else if (!gc.ok) return send(res, 403, { error: `You need to be at ${r.name} to order. Your phone shows you about ${gc.d >= 1000 ? (gc.d / 1000).toFixed(1) + ' km' : gc.d + ' m'} away. If you are inside, step near a window and try again, or ask a staff member.`, geo: 'far', metres: gc.d });
      else geoSeen = { d: gc.d, acc: gc.acc };
    }
    const lines = [];
    const shared = !!body.shared && gidOk(body.gid);
    if (shared) {
      const cv = cartView(table);
      if (!cv.lines.length) return fail(res, 400, 'Your table order is empty. Someone may have just sent it.');
      for (const l of cv.lines) {
        const item = db.items.find(i => i.id === l.itemId && i.restaurantId === r.id && !i.hidden);
        if (!item) return fail(res, 409, 'A dish in your table order was just taken off the menu. Please remove it and send again.'); // 1.0.20
        if (item.available === false) return fail(res, 409, `${item.name} just sold out. Please remove it and send again.`); // 1.0.20: same rule as a normal order
        const ol = optLine(item, l.opt); if (ol.error) return fail(res, 409, ol.error + ' Open your order and add it again.');
        lines.push({ itemId: item.id, ...ol, qty: l.qty, diet: item.diet, note: '', gid: l.gid, by: l.name });
      }
    }
    for (const line of shared ? [] : Array.isArray(body.items) ? body.items.slice(0, 60) : []) {
      const item = db.items.find(i => i.id === line.id && i.restaurantId === r.id && !i.hidden);
      const qty = Math.min(50, Math.max(0, parseInt(line.qty, 10) || 0));
      if (!item || !qty) continue;
      if (item.available === false) return fail(res, 409, `${item.name} just sold out. Please remove it and try again.`);
      const ol = optLine(item, line.opt); if (ol.error) return fail(res, 409, ol.error);
      lines.push({ itemId: item.id, ...ol, qty, diet: item.diet, note: str(line.note, 140), ...(gidOk(body.gid) ? { gid: body.gid, by: str(body.name, 40) || 'Guest' } : {}) });
    }
    if (!lines.length) return fail(res, 400, 'Your order is empty.');
    const subtotal = money(lines.reduce((s, l) => s + l.price * l.qty, 0));
    let discount = 0, couponCode = '';
    if (str(body.coupon)) {
      const v = couponCheck(r, body.coupon, subtotal);
      if (v.error) return fail(res, 409, v.error);
      discount = v.discount; couponCode = v.coupon.code; v.coupon.uses = (v.coupon.uses || 0) + 1;
    }
    const total = money(subtotal - discount);
    const lp = loyaltyOn(r) ? (normPhone(body.phone) || (guest && normPhone(guest.phone)) || '') : '';
    const auto = !!(r.service && r.service.autoAccept) && !(geoSeen && geoSeen.none);
    r.orderSeq = (r.orderSeq || 100) + 1;
    const order = {
      id: id(16), restaurantId: r.id, number: r.orderSeq, tableId: table.id, tableName: table.name,
      items: lines, note: str(body.note, 300), customerName: str(body.name, 60), total, subtotal, discount, coupon: couponCode,
      status: auto ? 'preparing' : 'new', ...(auto ? { preparingAt: now(), autoAccepted: true } : {}), createdAt: now(), updatedAt: now(), readyBy: estimateReady(r, lines),
      ...(okey ? { key: okey } : {}),
      ...(guest ? { guestId: guest.id, customerPhone: guest.phone || guest.email } : {}),
      ...(lp ? { loyaltyPhone: lp } : {}),
      ...(geoSeen ? { geo: geoSeen } : {}),
    };
    if (lp) customerOf(r, lp, true, body.name);
    if (guest) guest.lastAt = now();
    if (shared) {
      const people = [...new Set(lines.map(l => l.by))];
      if (!order.customerName) order.customerName = people.length > 1 ? people.join(', ').slice(0, 60) : people[0];
      cartOf(table.id).lines = [];
    }
    if (HUB) order.hub = true;
    db.orders.push(order); save();
    emit(r.id, 'order', adminOrder(order));
    if (shared) emitTable(table.id, 'placed', { id: order.id, number: order.number, createdAt: order.createdAt, by: str(body.name, 40) || 'Someone', gid: body.gid });
    tableChanged(r, table, shared);
    return send(res, 201, publicOrder(order));
  }
  if (m === 'GET' && (mt = /^\/api\/orders\/([A-Za-z0-9]+)$/.exec(p))) {
    const o = db.orders.find(x => x.id === mt[1]);
    return o ? send(res, 200, publicOrder(o)) : fail(res, 404, 'Order not found');
  }
  if (m === 'GET' && (mt = /^\/api\/orders\/([A-Za-z0-9]+)\/stream$/.exec(p))) {
    const o = db.orders.find(x => x.id === mt[1]);
    if (!o) return fail(res, 404, 'Order not found');
    openStream(req, res, orderStreams, o.id);
    return res.write(`event: order\ndata: ${JSON.stringify(publicOrder(o))}\n\n`);
  }
  if (m === 'POST' && (mt = /^\/api\/menu\/([a-z0-9-]+)\/requests$/.exec(p))) {
    const r = db.restaurants.find(x => x.slug === mt[1]);
    const table = r && db.tables.find(t => t.restaurantId === r.id && t.token === body.table);
    if (!table) return fail(res, 400, 'Please scan the QR code on your table.');
    const type = ['waiter', 'bill', 'water'].includes(body.type) ? body.type : 'waiter';
    const recent = db.requests.find(q => q.tableId === table.id && q.type === type && !q.done && Date.now() - Date.parse(q.createdAt) < 120000);
    if (recent) return send(res, 200, { ok: true, duplicate: true });
    const q = { id: id(12), restaurantId: r.id, tableId: table.id, tableName: table.name, type, done: false, createdAt: now() };
    db.requests.push(q); save();
    emit(r.id, 'request', q);
    return send(res, 201, { ok: true });
  }

  // ===== restaurant admin =====
  if (m === 'POST' && p === '/api/plan-code') { // website: check a discount code from a ?code= link or the sign-up form
    const ip = 'pc|' + clientIp(req); if (tooMany(ip)) return fail(res, 429, 'Too many tries. Please wait 10 minutes.');
    const v = planCodeCheck(body.code); if (v.error) { failCount(ip); return fail(res, 400, v.error); }
    return send(res, 200, codeQuote(v.c));
  }
  if (m === 'POST' && p === '/api/signup') {
    if (!str(body.name)) return fail(res, 400, 'Please enter your restaurant name');
    let refCode = ''; if (cleanCode(body.code)) { const v = planCodeCheck(body.code); if (v.error) return fail(res, 400, v.error + '. Check it, or clear the code box to sign up without one.'); refCode = v.c.code; }
    const email = str(body.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, 'Please enter a valid email');
    if (db.restaurants.some(x => x.email === email)) return fail(res, 409, 'An account with this email already exists. Please log in.');
    if (str(body.password).length < 6) return fail(res, 400, 'Password needs at least 6 characters');
    if (!/^[0-9+\s-]{8,16}$/.test(str(body.phone))) return fail(res, 400, 'Please enter a valid mobile number');
    const r = newRestaurant({ name: body.name, password: body.password, email, ownerName: body.ownerName, phone: body.phone, plan: 'trial' });
    r.phone = str(body.phone, 30); if (refCode) r.refCode = refCode;
    for (const name of ['Starters', 'Main Course', 'Desserts', 'Drinks']) db.categories.push({ id: id(), restaurantId: r.id, name, sort: db.categories.length });
    save();
    r.vid = vidOf(body.vid); r.lastLoginAt = now(); r.logins = 1; VA.server(r.vid, 'signup', { n: r.name, x: email, id: r.id });
    setCookie(res, 'vd_admin', sign(r.id + '|0')); trackEvent('signup'); save();
    return send(res, 201, { ok: true, slug: r.slug });
  }
  if (m === 'POST' && p === '/api/admin/login') {
    const lk = 'adm|' + clientIp(req); if (tooMany(lk)) return fail(res, 429, 'Too many wrong tries. Please wait 10 minutes, or use Forgot password.'); // 1.0.20: 8 wrong tries, then a 10-minute wait
    const who = str(body.slug, 120).toLowerCase();
    const r = db.restaurants.find(x => (who.includes('@') ? x.email === who : x.slug === slugify(who)));
    if (!r || !checkPassword(body.password || '', r.passwordHash)) { failCount(lk); return fail(res, 401, 'Wrong email / restaurant ID or password'); }
    tries.delete(lk);
    setCookie(res, 'vd_admin', sign(r.id + '|' + (r.sessionVer || 0))); trackEvent('login'); r.lastLoginAt = now(); r.logins = (r.logins || 0) + 1; if (!r.vid && body.vid) r.vid = vidOf(body.vid); saveSoon();
    return send(res, 200, { ok: true, slug: r.slug });
  }
  if (m === 'GET' && p === '/api/auth/config') return send(res, 200, { googleClientId: googleClientId(req), emailReset: !!smtpCfg() });
  if (m === 'POST' && p === '/api/admin/reset/start') { // forgot password: email a 6-digit code to the restaurant's email
    const cfg = smtpCfg(); if (!cfg) return fail(res, 400, 'Email codes are not set up yet. Email us at ' + CONTACT_EMAIL + ' and we will reset it.');
    const ip = 'rst|' + clientIp(req); if (tooMany(ip)) return fail(res, 429, 'Too many tries. Please wait 10 minutes.'); failCount(ip);
    const who = str(body.who, 120).toLowerCase(); if (!who) return fail(res, 400, 'Type your email or restaurant ID');
    const r = db.restaurants.find(x => (who.includes('@') ? (x.email || '').toLowerCase() === who : x.slug === slugify(who)));
    if (!r || !r.email) { if (who.includes('@')) return fail(res, 404, 'No account uses this email, so no code was sent. Check the spelling, try your restaurant ID, or sign up.'); return fail(res, 404, r ? 'This restaurant has no email saved. Email us at ' + CONTACT_EMAIL + ' and we will reset it.' : 'No restaurant with that ID. Try your email instead.'); }
    const old = resetCodes.get(r.id); if (old && old.sent > Date.now() - 45000) return fail(res, 429, 'A code was sent a moment ago. Check your inbox and spam folder, or wait a minute to send again.');
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    try {
      await mailer.send(cfg, { to: r.email, subject: `${code} is your Veyra Dine In code`,
        text: `Your code to reset the password for ${r.name} is ${code}\n\nIt works for 10 minutes. If you did not ask for this, ignore this email; your password stays the same.\n\nVeyra Dine In`,
        html: `<div style="font-family:Arial,sans-serif;max-width:460px;margin:auto;padding:24px;color:#1B1714"><h2 style="margin:0 0 8px">Reset your password</h2><p style="margin:0 0 18px;color:#5b524b">For <b>${escH(r.name)}</b> on Veyra Dine In. Type this code in the app:</p><div style="font:700 34px/1 Consolas,monospace;letter-spacing:8px;background:#FDE7DC;color:#C2410C;padding:16px;border-radius:12px;text-align:center">${code}</div><p style="color:#5b524b;font-size:14px;margin:18px 0 0">It works for 10 minutes. If you did not ask for this, ignore this email; your password stays the same.</p></div>` });
    } catch (e) { console.log('[reset] email failed:', e.message); return fail(res, 502, 'Could not send the email right now. Please try again, or email us at ' + CONTACT_EMAIL + '.'); }
    resetCodes.set(r.id, { hash: codeHash(r.id, code), exp: Date.now() + 10 * 60000, tries: 0, sent: Date.now() });
    trackEvent('reset_code_sent'); return send(res, 200, { ok: true, to: maskEmail(r.email) });
  }
  if (m === 'POST' && p === '/api/admin/reset/finish') {
    const who = str(body.who, 120).toLowerCase();
    const r = db.restaurants.find(x => (who.includes('@') ? (x.email || '').toLowerCase() === who : x.slug === slugify(who)));
    const c = r && resetCodes.get(r.id);
    if (!c || c.exp < Date.now()) return fail(res, 400, 'This code has expired. Ask for a new one.');
    if (c.tries >= 5) { resetCodes.delete(r.id); return fail(res, 429, 'Too many wrong codes. Ask for a new one.'); }
    if (codeHash(r.id, str(body.code, 10).replace(/\D/g, '')) !== c.hash) { c.tries++; return fail(res, 400, `That code is not right. ${5 - c.tries} tries left.`); }
    if (str(body.password).length < 6) return fail(res, 400, 'New password needs at least 6 characters');
    resetCodes.delete(r.id);
    r.passwordHash = hashPassword(body.password); r.sessionVer = (r.sessionVer || 0) + 1; delete r.resetUntil; save();
    setCookie(res, 'vd_admin', sign(r.id + '|' + r.sessionVer)); trackEvent('reset_done');
    return send(res, 200, { ok: true, slug: r.slug });
  }
  if (m === 'POST' && p === '/api/admin/google') { // log in, or start a free trial, with a Google account
    let gu; try { gu = await verifyGoogle(body.credential); } catch (e) { return fail(res, e.status || 400, e.message); }
    let r = db.restaurants.find(x => x.email === gu.email);
    if (!r) {
      if (!str(body.name)) return send(res, 200, { needSignup: true, email: gu.email, ownerName: gu.name });
      if (!/^[0-9+\s-]{8,16}$/.test(str(body.phone))) return fail(res, 400, 'Please enter a valid mobile number');
      let refCode = ''; if (cleanCode(body.code)) { const v = planCodeCheck(body.code); if (v.error) return fail(res, 400, v.error + '. Check it, or clear the code box to sign up without one.'); refCode = v.c.code; }
      r = newRestaurant({ name: body.name, password: crypto.randomBytes(12).toString('hex'), email: gu.email, ownerName: gu.name, phone: body.phone, plan: 'trial' });
      r.phone = str(body.phone, 30); r.google = true; r.vid = vidOf(body.vid); if (refCode) r.refCode = refCode; VA.server(r.vid, 'signup', { n: r.name, x: gu.email, id: r.id });
      for (const name of ['Starters', 'Main Course', 'Desserts', 'Drinks']) db.categories.push({ id: id(), restaurantId: r.id, name, sort: db.categories.length });
      save();
      setCookie(res, 'vd_admin', sign(r.id + '|' + (r.sessionVer || 0)));
      trackEvent('signup_google'); save();
      return send(res, 201, { ok: true, slug: r.slug, created: true });
    }
    if (body.reset) r.resetUntil = Date.now() + 15 * 60000;
    setCookie(res, 'vd_admin', sign(r.id + '|' + (r.sessionVer || 0))); trackEvent('login_google'); saveSoon();
    return send(res, 200, { ok: true, slug: r.slug, reset: !!body.reset });
  }
  // ---- Google sign-in for the Windows app: Google blocks sign-in inside app windows, so the app opens the
  // normal browser, the owner signs in there, and the app (polling with a secret code) gets logged in. ----
  if (m === 'POST' && p === '/api/admin/google/device') {
    if (!googleClientId(req)) return fail(res, 400, 'Google sign-in is not set up on this server.');
    const tk = 'gdev|' + clientIp(req); if (tooMany(tk)) return fail(res, 429, 'Too many tries. Please wait 10 minutes.'); failCount(tk);
    if (deviceLinks.size > 2000) for (const [k, v] of deviceLinks) if (Date.now() - v.at > 15 * 60000) deviceLinks.delete(k);
    const code = id(32), short = Array.from(crypto.randomBytes(6), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('').replace(/^(...)/, '$1-');
    deviceLinks.set(code, { short, at: Date.now(), rid: null, reset: !!body.reset });
    return send(res, 200, { code, short, url: baseUrl(req) + '/admin/google-link?c=' + code });
  }
  if (m === 'GET' && p === '/api/admin/google/device/poll') {
    const code = str(url.searchParams.get('c'), 40), L = deviceLinks.get(code);
    if (!L || Date.now() - L.at > 15 * 60000) { deviceLinks.delete(code); return fail(res, 410, 'This sign-in has expired. Please try again.'); }
    if (!L.rid) return send(res, 200, { waiting: true });
    const r = db.restaurants.find(x => x.id === L.rid); deviceLinks.delete(code); if (!r) return fail(res, 404, 'Restaurant not found');
    if (L.reset) { r.resetUntil = Date.now() + 15 * 60000; saveSoon(); }
    setCookie(res, 'vd_admin', sign(r.id + '|' + (r.sessionVer || 0)));
    return send(res, 200, { ok: true, slug: r.slug, created: !!L.created, reset: L.reset });
  }
  if (m === 'POST' && p === '/api/admin/google/device/confirm') {
    const L = deviceLinks.get(str(body.c, 40)); if (!L || Date.now() - L.at > 15 * 60000 || L.rid) return fail(res, 410, 'This sign-in link has expired. Start again from the app.');
    let gu; try { gu = await verifyGoogle(body.credential); } catch (e) { return fail(res, e.status || 400, e.message); }
    let r = db.restaurants.find(x => x.email === gu.email);
    if (!r) {
      if (L.reset) return fail(res, 404, `No restaurant uses ${gu.email}. Pick the Google account you signed up with, or email us at ${CONTACT_EMAIL}.`);
      if (!str(body.name)) return send(res, 200, { needSignup: true, email: gu.email });
      if (!/^[0-9+\s-]{8,16}$/.test(str(body.phone))) return fail(res, 400, 'Please enter a valid mobile number');
      r = newRestaurant({ name: body.name, password: crypto.randomBytes(12).toString('hex'), email: gu.email, ownerName: gu.name, phone: body.phone, plan: 'trial' });
      r.phone = str(body.phone, 30); r.google = true;
      for (const name of ['Starters', 'Main Course', 'Desserts', 'Drinks']) db.categories.push({ id: id(), restaurantId: r.id, name, sort: db.categories.length });
      trackEvent('signup_google'); L.created = true; save();
    } else trackEvent('login_google');
    L.rid = r.id; return send(res, 200, { ok: true, name: r.name });
  }
  if (m === 'GET' && p === '/api/admin/google/device/info') {
    const L = deviceLinks.get(str(url.searchParams.get('c'), 40));
    if (!L || Date.now() - L.at > 15 * 60000 || L.rid) return fail(res, 410, 'This sign-in link has expired or was already used. Start again from the app.');
    return send(res, 200, { short: L.short, reset: L.reset });
  }
  if (m === 'POST' && p === '/api/admin/logout') { setCookie(res, 'vd_admin', '', 0); return send(res, 200, { ok: true }); }

  // ---- license server (used by Veyra HQ and by Windows apps running in local mode) ----
  if (m === 'POST' && p === '/api/licenses/register') { // HQ registers a new short code; only keys signed by Veyra are accepted
    const v = verifyKey(body.key), code = v.ok && normShort(v.payload.s);
    if (!v.ok || !code) return fail(res, 400, v.ok ? 'This key has no short code.' : v.error);
    db.licenseCodes = db.licenseCodes || {};
    const L = db.licenseCodes[code];
    if (L && L.id !== v.payload.id) return fail(res, 409, 'That short code is already taken.');
    if (!L) { db.licenseCodes[code] = { key: v.key, id: v.payload.id, n: v.payload.n, p: v.payload.p, exp: v.payload.exp || null, at: now(), activations: [] }; save(); }
    return send(res, 200, { ok: true, code });
  }
  if (m === 'POST' && p === '/api/licenses/claim') {
    const code = normShort(body.code), ip = clientIp(req), tk = 'lic|' + ip;
    if (tooMany(tk)) return fail(res, 429, 'Too many tries. Please wait 10 minutes.');
    if (!code) { failCount(tk); return fail(res, 400, 'That does not look like a license key. Keys look like VEYRA-XXXX-XXXX-XXXX.'); }
    try { return send(res, 200, { key: claimLocal(code, 'pc:' + str(body.rid, 80), body.name, 'windows', ip) }); }
    catch (e) { if (e.status === 404) failCount(tk); return fail(res, e.status || 400, e.message); }
  }
  // ---- Veyra HQ only: every request is signed with Veyra's private license key ----
  if (m === 'POST' && (p.startsWith('/api/licenses/') || p.startsWith('/api/hq/')) && ['/api/licenses/status', '/api/licenses/reset', '/api/licenses/revoke', '/api/licenses/unrevoke', '/api/hq/overview', '/api/hq/restaurant', '/api/hq/payment', '/api/hq/payment-undo', '/api/hq/lead', '/api/hq/site', '/api/hq/site/save', '/api/hq/site/preview', '/api/hq/site/media', '/api/hq/analytics', '/api/hq/users', '/api/hq/seo', '/api/hq/seo-run', '/api/hq/license-email', '/api/hq/autopay', '/api/hq/codes', '/api/hq/codes/save', '/api/hq/codes/delete'].includes(p)) {
    const ts = Number(body.ts), raw = String(body.code || '');
    const { code: _c, ts: _t, sig: _s, ...rest } = body;
    const bh = crypto.createHash('sha256').update(JSON.stringify(rest)).digest('hex');
    if (!(Math.abs(Date.now() - ts) < 10 * 60000) || !hqSigned(`${p}|${raw}|${ts}|${bh}`, body.sig)) return fail(res, 403, 'Not allowed');
    db.licenseCodes = db.licenseCodes || {};
    const code = normShort(raw) || '', L = db.licenseCodes[code];
    const codeView = (c, L) => ({ id: L.id, n: L.n, at: L.at, revoked: L.revoked || null, activations: (L.activations || []).map(a => ({ name: a.name, via: a.via, at: a.at, lastAt: a.lastAt })) });
    if (p === '/api/licenses/status') { const out = {}; for (const [c, x] of Object.entries(db.licenseCodes)) out[c] = codeView(c, x); return send(res, 200, { codes: out }); }
    if (p === '/api/licenses/reset' || p === '/api/licenses/revoke' || p === '/api/licenses/unrevoke') {
      if (!L) return fail(res, 404, 'This key is not on the server yet.');
      if (p === '/api/licenses/reset') L.activations = [];
      else {
        L.revoked = p === '/api/licenses/revoke' ? { at: now(), reason: str(body.reason, 200) } : null;
        for (const r of db.restaurants) if (r.licenseCode === code) r.suspended = !!L.revoked; // online restaurants stop (or start) taking orders straight away
      }
      save(); return send(res, 200, { ok: true });
    }
    if (p.startsWith('/api/hq/site')) {
      const stockFile = path.join(PUBLIC_DIR, 'site', 'content.json');
      const stock = fs.existsSync(stockFile) ? JSON.parse(fs.readFileSync(stockFile, 'utf8')) : { items: [], prices: {} };
      if (p === '/api/hq/site') return send(res, 200, { stock, content: db.siteContent || {}, site: baseUrl(req) });
      if (p === '/api/hq/site/preview') return send(res, 200, { html: siteContent.render(fs.readFileSync(path.join(PUBLIC_DIR, 'site', 'index.html'), 'utf8'), body.content || {}, stock).replace('<head>', `<head><base href="${baseUrl(req)}/">`) });
      if (p === '/api/hq/site/save') {
        const c = body.content || {};
        db.siteContent = { texts: c.texts || {}, images: c.images || {}, prices: c.prices || {}, banner: c.banner || {}, testimonials: (c.testimonials || []).slice(0, 30), testimonialsTitle: str(c.testimonialsTitle, 80), faqs: (c.faqs || []).slice(0, 40), logo: c.logo || '', updatedAt: now() };
        for (const k of PRICE_KEYS) if (Number(db.siteContent.prices[k]) > 0) PLANS[k] = Number(db.siteContent.prices[k]); // admin "Buy" buttons use the same prices
        siteCache = null; save(); return send(res, 200, { ok: true });
      }
      if (p === '/api/hq/site/media') { // logo or picture for the landing page
        const mt2 = /^data:image\/(png|jpe?g|webp|svg\+xml);base64,(.+)$/.exec(String(body.data || ''));
        if (!mt2) return fail(res, 400, 'Upload a PNG, JPG, WebP or SVG image.');
        const buf = Buffer.from(mt2[2], 'base64'); if (buf.length > 5 * 1024 * 1024) return fail(res, 400, 'Image is too big (5 MB max).');
        const dir = path.join(DATA_DIR, 'site-media'); fs.mkdirSync(dir, { recursive: true });
        const name = id(12) + '.' + ({ 'jpeg': 'jpg', 'svg+xml': 'svg' }[mt2[1]] || mt2[1]);
        fs.writeFileSync(path.join(dir, name), buf);
        return send(res, 200, { url: '/site-media/' + name });
      }
    }
    if (p === '/api/hq/analytics') return send(res, 200, VA.report({ days: body.days }));
    if (p === '/api/hq/users') return send(res, 200, hqUsers());
    if (p === '/api/hq/seo') return send(res, 200, seoState());
    if (p === '/api/hq/seo-run') { try { const r2 = await seoRun(body); return send(res, 200, Object.assign({ seo: seoState() }, r2)); } catch (e) { return fail(res, e.status && e.status < 500 ? e.status : 502, e.message); } }
    if (p === '/api/hq/lead') {
      const l = (db.leads || []).find(x => x.id === raw); if (!l) return fail(res, 404, 'Not found');
      if (['new', 'contacted', 'planned', 'won', 'closed'].includes(body.status)) l.status = body.status;
      if ('note' in body) l.note = str(body.note, 1000);
      l.updatedAt = now(); save(); return send(res, 200, { ok: true });
    }
    if (p === '/api/hq/license-email') { // Veyra HQ made a key for a UPI/cash/bank payment: email it to the owner with the steps
      if (!L) return fail(res, 404, 'This key is not on the server yet. Check the internet and try again.');
      const to = str(body.to, 160).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return fail(res, 400, 'Check the email address');
      const cfg = smtpCfg(); if (!cfg) return fail(res, 400, 'Email is not set up on the server. Open /platform > Email codes.');
      try { await mailer.send(cfg, keyMail(code, to, body)); } catch (e) { return fail(res, 502, 'Email failed: ' + e.message); }
      L.emailed = { to, at: now() }; save(); return send(res, 200, { ok: true, to });
    }
    if (p === '/api/hq/codes') return send(res, 200, { codes: db.planCodes.map(planCodeView).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))), prices: PLANS, plans: PAY_PLANS.map(k => ({ k, name: PLAN_NAMES[k] })), site: SITE_URL });
    if (p === '/api/hq/codes/save') { try { const c = codeSave(body.item || {}); return send(res, 200, { ok: true, code: planCodeView(c), codes: db.planCodes.map(planCodeView) }); } catch (e) { return fail(res, 400, e.message); } }
    if (p === '/api/hq/codes/delete') {
      const c = db.planCodes.find(x => x.id === str(body.id, 20)); if (!c) return fail(res, 404, 'Code not found');
      if (codeSales(c).length || db.restaurants.some(r => r.refCode === c.code)) return fail(res, 400, 'This code already brought sign-ups or sales, so it is kept for your records. Turn it off instead.');
      db.planCodes = db.planCodes.filter(x => x !== c); save(); return send(res, 200, { ok: true, codes: db.planCodes.map(planCodeView) });
    }
    if (p === '/api/hq/payment') { // Veyra HQ "Mark as paid": UPI, cash or bank transfer taken by hand (code = restaurant id)
      const r = db.restaurants.find(x => x.id === raw); if (!r) return fail(res, 404, 'Restaurant not found');
      const plan = str(body.plan, 20), why = payCheck(Object.assign({}, r, { suspended: false }), plan); if (why) return fail(res, 400, why);
      let dc = null; if (cleanCode(body.dcode)) { const v = planCodeCheck(body.dcode, plan); if (v.error) return fail(res, 400, v.error); dc = v.c; }
      const off = dc ? codeOff(dc, PLANS[plan]) : 0;
      const amount = body.amount === '' || body.amount == null ? Number(PLANS[plan]) - off : money(body.amount);
      const method = ['upi', 'cash', 'bank transfer', 'cheque', 'other'].includes(str(body.method, 20).toLowerCase()) ? str(body.method, 20).toLowerCase() : 'upi';
      db.payments = db.payments || [];
      const pay = Object.assign({ id: id(12), rid: r.id, name: r.name, plan, amount, orderId: '', status: 'created', mode: 'manual', createdAt: now(), note: str(body.note, 200), by: 'hq' }, dc ? { code: dc.code, listPrice: Number(PLANS[plan]), discount: Math.max(0, Number(PLANS[plan]) - amount) } : {});
      db.payments.push(pay); if (r.suspended) r.suspended = false;
      applyPayment(pay, { paymentId: str(body.reference, 80), method, via: 'hq' });
      return send(res, 200, { ok: true, payment: { ...payView(pay), rid: r.id, restaurant: r.name }, access: access(r), emailed: !!(smtpCfg() && r.email), receiptUrl: baseUrl(req) + '/receipt/' + pay.id + '?t=' + encodeURIComponent(sign('rcpt|' + pay.id)) });
    }
    if (p === '/api/hq/payment-undo') { // Veyra HQ: undo a "Mark as paid" made by mistake (code = payment id)
      const pay = (db.payments || []).find(x => x.id === raw); try { const r = undoManualPayment(pay); return send(res, 200, { ok: true, restaurant: r.name, access: access(r) }); } catch (e) { return fail(res, e.status || 400, e.message); }
    }
    if (p === '/api/hq/autopay') { // Veyra HQ: turn a restaurant's monthly auto-debit off, or refresh it from Razorpay (code = restaurant id)
      const r = db.restaurants.find(x => x.id === raw); if (!r) return fail(res, 404, 'Restaurant not found');
      try { if (body.off) await apOff(r, 'Veyra HQ'); else await apSync(r); } catch (e) { return fail(res, e.status && e.status < 500 ? e.status : 502, e.message); }
      return send(res, 200, { ok: true, autopay: apView(r), access: access(r) });
    }
    if (p === '/api/hq/restaurant') {
      const r = db.restaurants.find(x => x.id === raw); if (!r) return fail(res, 404, 'Restaurant not found');
      if (Number(body.extendTrialDays) > 0) { const base = Math.max(Date.now(), Date.parse(r.trialEnds || 0) || 0); if (r.plan !== 'lifetime' && !TERM_PLANS.includes(r.plan)) { r.plan = 'trial'; r.trialEnds = new Date(base + Number(body.extendTrialDays) * DAY).toISOString(); } }
      if ('suspended' in body) r.suspended = !!body.suspended;
      if ('note' in body) r.hqNote = str(body.note, 500);
      save(); return send(res, 200, { ok: true });
    }
    // overview: restaurants on the online server, activations and installer downloads
    const lastOrder = {}, orders = {};
    for (const o of db.orders) { orders[o.restaurantId] = (orders[o.restaurantId] || 0) + 1; if (!lastOrder[o.restaurantId] || o.createdAt > lastOrder[o.restaurantId]) lastOrder[o.restaurantId] = o.createdAt; }
    const restaurants = db.restaurants.map(r => ({ id: r.id, slug: r.slug, name: r.name, ownerName: r.ownerName || '', phone: r.ownerPhone || r.phone || '', email: r.email || '', createdAt: r.createdAt, access: access(r), suspended: !!r.suspended, licenseCode: r.licenseCode || null, licensedTo: r.licensedTo || '', updatesUntil: r.updatesUntil || null, google: !!r.google, items: db.items.filter(i => i.restaurantId === r.id).length, tables: db.tables.filter(t => t.restaurantId === r.id).length, orders: orders[r.id] || 0, lastOrderAt: lastOrder[r.id] || null, hqNote: r.hqNote || '', lastReminder: (r.reminders || [])[0] || null, kitchenOnline: kitchenOnline(r), seenAt: adminSeen.get(r.id) ? new Date(adminSeen.get(r.id)).toISOString() : null, waiterPin: !!r.waiterPin, wifiBackupAt: r.hubAt || null, loyalty: !!(r.loyalty && r.loyalty.on), games: !!(r.games && r.games.on), guestWifi: !!(r.wifi && r.wifi.on), autopay: apView(r), refCode: r.refCode || '' }));
    const codes = {}; for (const [c, x] of Object.entries(db.licenseCodes)) codes[c] = codeView(c, x);
    const A = db.analytics || {}, analytics = {}; for (const k of Object.keys(A).sort().slice(-120)) analytics[k] = A[k];
    let appVersion = null; try { appVersion = (/^version:\s*(\S+)/m.exec(fs.readFileSync(path.join(DL_DIR, 'latest.yml'), 'utf8')) || [])[1] || null; } catch {}
    return send(res, 200, { at: now(), restaurants, codes, downloads: db.config.downloads || {}, analytics, leads: (db.leads || []).slice(-1000), appVersion, emailCodes: !!smtpCfg(), payments: (db.payments || []).filter(x => x.status === 'paid').map(x => ({ ...payView(x), rid: x.rid, restaurant: x.name, receiptUrl: baseUrl(req) + '/receipt/' + x.id + '?t=' + encodeURIComponent(sign('rcpt|' + x.id)) })), onlinePay: rzpCfg() ? { mode: rzpCfg().mode, webhook: !!rzpCfg().webhookSecret, email: !!smtpCfg() } : null, prices: PLANS });
  }

  if (HUB && p.startsWith('/api/hub/')) { // only the Windows app on this computer may call these
    const ra = req.socket.remoteAddress || '';
    if (!/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(ra) || req.headers['x-forwarded-for']) return fail(res, 403, 'Only this computer');
    if (m === 'POST' && p === '/api/hub/import') { // fresh copy from the online server
      const snap = body; const rr = snap && snap.restaurant; if (!rr || !rr.id) return fail(res, 400, 'Bad copy');
      const keep = db.restaurants.find(x => x.id === rr.id);
      const merged = { ...rr, orderSeq: Math.max(rr.orderSeq || 100, keep ? keep.orderSeq || 100 : 0) };
      db.restaurants = db.restaurants.filter(x => x.id !== rr.id).concat(merged);
      for (const k of ['categories', 'items', 'tables', 'coupons']) db[k] = db[k].filter(x => x.restaurantId !== rr.id).concat(Array.isArray(snap[k]) ? snap[k] : []);
      // online orders still cooking: show them here too, but keep anything changed on this computer
      const cloud = Array.isArray(snap.orders) ? snap.orders : [];
      db.orders = db.orders.filter(o => o.restaurantId !== rr.id || (o.hub && (!o.synced || o.dirty)) || o.dirty || (!o.fromCloud && !o.hub));
      for (const o of cloud) if (!db.orders.some(x => x.id === o.id || (o.clientId && o.clientId === 'hub-' + x.id))) db.orders.push({ ...o, fromCloud: true });
      db.config.hubSlug = rr.slug; db.config.hubAt = snap.at || now(); save();
      return send(res, 200, { ok: true, slug: rr.slug });
    }
    if (m === 'GET' && p === '/api/hub/pending') return send(res, 200, { orders: db.orders.filter(o => (o.hub && (!o.synced || o.dirty)) || (o.fromCloud && o.dirty)) });
    if (m === 'POST' && p === '/api/hub/synced') {
      const ids = new Set(Array.isArray(body.ids) ? body.ids : []);
      for (const o of db.orders) if (ids.has(o.id)) { if (o.hub) o.synced = true; o.dirty = false; }
      // once online again, finished and synced orders are no longer needed here
      db.orders = db.orders.filter(o => !(o.synced && ['served', 'cancelled'].includes(o.status)));
      save(); return send(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/hub/login') { // open the admin of the copied restaurant on this computer
      const r = db.restaurants.find(x => x.slug === (url.searchParams.get('slug') || db.config.hubSlug));
      if (!r) return fail(res, 404, 'No copy yet');
      setCookie(res, 'vd_admin', sign(r.id + '|' + (r.sessionVer || 0)));
      const to = /^\/[a-z0-9/_?=&-]*$/i.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : '/admin/' + r.slug;
      res.writeHead(302, { Location: to }); return res.end();
    }
    if (m === 'GET' && p === '/api/hub/status') return send(res, 200, { slug: db.config.hubSlug || '', at: db.config.hubAt || null, lan: lanAddresses(), pending: db.orders.filter(o => (o.hub && (!o.synced || o.dirty)) || (o.fromCloud && o.dirty)).length });
    return fail(res, 404, 'Not found');
  }
  if (m === 'POST' && p === '/api/waiter/login') {
    const r = db.restaurants.find(x => x.slug === slugify(str(body.slug, 80)));
    const tk = 'wpin|' + clientIp(req); if (tooMany(tk)) return fail(res, 429, 'Too many tries. Please wait 10 minutes.');
    if (!r || !r.waiterPin) return fail(res, 400, r ? 'The owner has not set a waiter PIN yet. Ask them to set it in Settings › Waiters.' : 'Restaurant not found');
    if (!checkPassword(str(body.pin, 12), r.waiterPin)) { failCount(tk); return fail(res, 401, 'Wrong PIN'); }
    const name = str(body.name, 30).replace(/\|/g, ' ') || 'Waiter';
    setCookie(res, 'vd_waiter', sign(['w', r.id, r.waiterVer || 0, name].join('|')));
    return send(res, 200, { ok: true });
  }
  if (m === 'POST' && p === '/api/waiter/logout') { setCookie(res, 'vd_waiter', '', 0); return send(res, 200, { ok: true }); }
  if (p.startsWith('/api/admin/')) {
    // The waiter app sends the restaurant from its link (/waiter/<slug>). A login for a different restaurant on the
    // same browser (an owner logged in to another account, or an old waiter PIN) must not be used for this one.
    const wantRaw = str(req.headers['x-vd-slug'] || url.searchParams.get('vdslug') || '', 80), want = wantRaw ? slugify(wantRaw) : '';
    let r = adminOf(req), waiter = null;
    if (r && want && r.slug !== want) r = null;
    if (!r) { waiter = waiterOf(req); if (waiter && want && waiter.r.slug !== want) waiter = null; if (waiter && WAITER_OK.some(([mm, rx]) => mm === m && rx.test(p))) r = waiter.r; }
    if (!r) return fail(res, 401, 'Please log in');
    if (r.demo && m !== 'GET' && (!DEMO_OK.some(([mm, rx]) => mm === m && rx.test(p)) || (m === 'PUT' && Object.keys(body || {}).some(k => !DEMO_SETTINGS.includes(k)))))
      return fail(res, 403, 'This is the demo, so changes are turned off. Start your free trial to set up your own restaurant.');
    adminSeen.set(r.id, Date.now()); // any staff request means someone is at work, so guests see "Kitchen online"
    if (m === 'GET' && p === '/api/admin/waiter/me') {
      const tables = db.tables.filter(t => t.restaurantId === r.id && t.active !== false).sort((a, b) => a.sort - b.sort).map(t => ({ id: t.id, name: t.name }));
      return send(res, 200, { name: waiter ? waiter.name : 'Owner', owner: !waiter, restaurant: { name: r.name, slug: r.slug, logo: r.logo || '', currency: r.currency || '₹', brandColor: r.brandColor }, tables });
    }
    const mine = list => list.filter(x => x.restaurantId === r.id);

    if (m === 'GET' && p === '/api/admin/me') {
      return send(res, 200, { restaurant: adminRestaurant(r), hubMode: HUB, localApp: !!process.versions.electron && !HUB, baseUrl: baseUrl(req), lan: lanAddresses(), port: PORT, publicUrlSet: !!process.env.PUBLIC_URL, plans: PLANS, buyUrl: BUY_URL, pay: rzpCfg() ? { on: true, mode: rzpCfg().mode, email: !!smtpCfg() } : { on: false } });
    }
    if (m === 'POST' && p === '/api/admin/activate') {
      const code = normShort(body.key);
      let raw = body.key;
      if (code) { try { raw = await claimShort(code, r, req); } catch (e) { return fail(res, e.status || 400, e.message); } }
      const v = verifyKey(raw);
      if (!v.ok) return fail(res, 400, v.error);
      db.config.usedLicenses = db.config.usedLicenses || {};
      const owner = db.config.usedLicenses[v.payload.id];
      if (owner && owner !== r.id) return fail(res, 409, 'This license key is already used by another restaurant.');
      db.config.usedLicenses[v.payload.id] = r.id;
      r.plan = TERM_PLANS.includes(v.payload.p) ? v.payload.p : 'lifetime';
      r.paidUntil = v.payload.exp ? new Date(v.payload.exp + 'T23:59:59Z').toISOString() : null;
      r.licenseKey = v.key; r.licenseCode = code || v.payload.s || null; r.licensedTo = v.payload.n; r.activatedAt = now();
      r.updatesUntil = updatesUntilOf(v.payload);
      save();
      return send(res, 200, { ok: true, restaurant: adminRestaurant(r) });
    }
    // ---- buy a plan online (Razorpay) ----
    if (m === 'POST' && p === '/api/admin/pay/order') { try { return send(res, 200, await payOrder(r, str(body.plan, 20), req, body.code)); } catch (e) { return fail(res, e.status || 400, e.message); } }
    if (m === 'POST' && p === '/api/admin/pay/code') { // "Have a discount code?" on the plan cards
      const ip = 'pc|' + clientIp(req); if (tooMany(ip)) return fail(res, 429, 'Too many tries. Please wait 10 minutes.');
      const v = planCodeCheck(body.code); if (v.error) { failCount(ip); return fail(res, 400, v.error); }
      const q = codeQuote(v.c, r); if (!Object.keys(q.prices).length) return fail(res, 400, 'This code does not work on the plans you can buy now');
      return send(res, 200, q);
    }
    if (m === 'POST' && p === '/api/admin/pay/verify') { try { payVerify(r, body); return send(res, 200, { ok: true, restaurant: adminRestaurant(r), payment: payView((db.payments || []).find(x => x.orderId === body.razorpay_order_id)) }); } catch (e) { return fail(res, e.status || 400, e.message); } }
    if (m === 'POST' && p === '/api/admin/pay/link') { // Windows app: open the payment in the normal browser
      if (!rzpCfg()) return fail(res, 400, 'Online payment is not set up yet');
      const why = body.plan === 'autopay' ? apCheck(r) : payCheck(r, str(body.plan, 20)); if (why) return fail(res, 400, why);
      if (body.code && body.plan !== 'autopay') { const v = planCodeCheck(body.code, str(body.plan, 20)); if (v.error) return fail(res, 400, v.error); }
      return send(res, 200, { url: baseUrl(req) + '/pay?t=' + encodeURIComponent(payToken(r, str(body.plan, 20), body.plan === 'autopay' ? '' : body.code)) });
    }
    // ---- monthly auto-debit ----
    if (m === 'POST' && p === '/api/admin/autopay/start') { try { return send(res, 200, await apStart(r)); } catch (e) { return fail(res, e.status || 400, e.message); } }
    if (m === 'POST' && p === '/api/admin/autopay/verify') { try { await apVerify(r, body); return send(res, 200, { ok: true, restaurant: adminRestaurant(r) }); } catch (e) { return fail(res, e.status || 400, e.message); } }
    if (m === 'POST' && p === '/api/admin/autopay/off') { try { await apOff(r, 'owner'); return send(res, 200, { ok: true, restaurant: adminRestaurant(r) }); } catch (e) { return fail(res, e.status || 400, e.message); } }
    if (m === 'POST' && p === '/api/admin/autopay/refresh') { try { await apSync(r); } catch {} return send(res, 200, { ok: true, restaurant: adminRestaurant(r) }); }
    // ---- bills (PDF + email) ----
    if (m === 'GET' && p === '/api/admin/bills') return send(res, 200, db.bills.filter(b => b.rid === r.id).slice(-200).reverse().map(BILLS.billView));
    if (m === 'GET' && (mt = /^\/api\/admin\/bills\/([A-Za-z0-9]+)\.pdf$/.exec(p))) { const b = db.bills.find(x => x.id === mt[1] && x.rid === r.id); if (!b) return fail(res, 404, 'Bill not found');
      const pdf = BILLS.billPdf(r, b); if (!pdf) return fail(res, 500, 'Could not make the PDF'); return send(res, 200, pdf, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="Bill-${b.no}.pdf"`, 'Cache-Control': 'private, no-store' }); }
    if (m === 'POST' && (mt = /^\/api\/admin\/bills\/([A-Za-z0-9]+)\/email$/.exec(p))) { const b = db.bills.find(x => x.id === mt[1] && x.rid === r.id); if (!b) return fail(res, 404, 'Bill not found');
      if (b.void) return fail(res, 409, 'This bill was cancelled when the table was opened again');
      const to = normLogin(body.to); if (!to || to.type !== 'email') return fail(res, 400, 'Enter the customer\'s email address');
      const cfg = smtpCfg(); if (!cfg) return fail(res, 409, 'Email is not set up on this server yet');
      const k = 'billmail|' + r.id; if (tooMany(k)) return fail(res, 429, 'Too many bill emails just now. Please wait a few minutes.'); failCount(k);
      try { await BILLS.emailBill(r, b, to.value, baseUrl(req), cfg); } catch (e) { return fail(res, 502, 'Could not send the email: ' + e.message); }
      return send(res, 200, { ok: true, bill: BILLS.billView(b) }); }
    if (m === 'GET' && p === '/api/admin/pay/history') return send(res, 200, (db.payments || []).filter(x => x.rid === r.id && x.status === 'paid').sort((a, b) => b.paidAt.localeCompare(a.paidAt)).map(payView));
    if (m === 'POST' && p === '/api/admin/ping') {
      if (r.geo && r.geo.on && r.geo.wifiAuto !== false && /Electron\//.test(req.headers['user-agent'] || '') && !isPrivateIp(clientIp(req))) { // the counter computer is on the restaurant WiFi
        const k = ipKey(clientIp(req)); if (k && (!r.geo.autoIp || r.geo.autoIp.ip !== k || Date.now() - Date.parse(r.geo.autoIp.at) > 3600e3)) { r.geo.autoIp = { ip: k, at: now() }; save(); }
      }
      return send(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/admin/geo/here') return send(res, 200, { ip: ipKey(clientIp(req)), private: isPrivateIp(clientIp(req)), saved: geoWifiKeys(r).includes(ipKey(clientIp(req))) });
    if (m === 'GET' && p === '/api/admin/stream') return openStream(req, res, streams, r.id);

    // orders
    // guest accounts
    if (m === 'GET' && p === '/api/admin/guests') {
      const stats = {};
      for (const o of db.orders) if (o.restaurantId === r.id && o.guestId && o.status !== 'cancelled') { const x = stats[o.guestId] || (stats[o.guestId] = { orders: 0, spent: 0 }); x.orders++; x.spent += o.total; }
      return send(res, 200, db.guests.filter(g => g.restaurantId === r.id).map(g => ({ id: g.id, name: g.name, phone: g.phone, email: g.email, createdAt: g.createdAt, lastAt: g.lastAt, orders: (stats[g.id] || {}).orders || 0, spent: money((stats[g.id] || {}).spent || 0), offers: { push: (g.push || []).length, mail: !!(g.email && !g.mailOff) } })).sort((a, b) => b.lastAt.localeCompare(a.lastAt)));
    }
    if (m === 'POST' && (mt = /^\/api\/admin\/guests\/([A-Za-z0-9]+)\/password$/.exec(p))) {
      const g = db.guests.find(x => x.id === mt[1] && x.restaurantId === r.id);
      if (!g) return fail(res, 404, 'Guest not found');
      if (String(body.password || '').length < 4) return fail(res, 400, 'Password needs at least 4 characters.');
      g.passwordHash = hashPassword(body.password); g.ver = (g.ver || 0) + 1; save();
      return send(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/admin/orders') {
      const scope = url.searchParams.get('scope') || 'active';
      let list = mine(db.orders);
      if (scope === 'active') list = list.filter(o => ['new', 'preparing', 'ready'].includes(o.status));
      else {
        const day = url.searchParams.get('date'); // YYYY-MM-DD (local date of browser, passed with tz offset)
        const tz = Number(url.searchParams.get('tz')) || 0; // minutes, from getTimezoneOffset()
        if (day) list = list.filter(o => new Date(Date.parse(o.createdAt) - tz * 60000).toISOString().slice(0, 10) === day);
      }
      return send(res, 200, list.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 500).map(adminOrder));
    }
    if (m === 'GET' && p === '/api/admin/stats') {
      const tz = Number(url.searchParams.get('tz')) || 0;
      const day = new Date(Date.now() - tz * 60000).toISOString().slice(0, 10);
      const today = mine(db.orders).filter(o => o.status !== 'cancelled' && new Date(Date.parse(o.createdAt) - tz * 60000).toISOString().slice(0, 10) === day);
      const active = mine(db.orders).filter(o => ['new', 'preparing', 'ready'].includes(o.status));
      return send(res, 200, { ordersToday: today.length, salesToday: money(today.reduce((s, o) => s + o.total, 0)), activeTables: new Set(active.map(o => o.tableId)).size, activeOrders: active.length });
    }
    if (m === 'GET' && p === '/api/admin/report') {
      // Sales and orders for any day or date range (dates are the restaurant's local dates).
      const tz = Number(url.searchParams.get('tz')) || 0;
      const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
      const todayKey = new Date(Date.now() - tz * 60000).toISOString().slice(0, 10);
      let from = isDay(url.searchParams.get('from')) ? url.searchParams.get('from') : todayKey;
      let to = isDay(url.searchParams.get('to')) ? url.searchParams.get('to') : from;
      if (to < from) [from, to] = [to, from];
      const dayOf = o => new Date(Date.parse(o.createdAt) - tz * 60000).toISOString().slice(0, 10);
      const all = mine(db.orders).filter(o => { const d = dayOf(o); return d >= from && d <= to; });
      const done = all.filter(o => o.status !== 'cancelled');
      const sales = money(done.reduce((s, o) => s + o.total, 0));
      const days = [];
      for (let t = Date.parse(from + 'T00:00:00Z'), end = Date.parse(to + 'T00:00:00Z'); t <= end && days.length < 400; t += 86400000) {
        const k = new Date(t).toISOString().slice(0, 10);
        const list = done.filter(o => dayOf(o) === k);
        days.push({ date: k, orders: list.length, sales: money(list.reduce((s, o) => s + o.total, 0)) });
      }
      const dishes = {}, tables = {}, hours = Array(24).fill(0);
      for (const o of done) {
        const seen = new Set();
        for (const l of o.items) {
          const it = db.items.find(i => i.id === l.itemId), cat = it && db.categories.find(k => k.id === it.categoryId);
          const d = dishes[l.name] || (dishes[l.name] = { name: l.name, itemId: l.itemId || null, category: cat ? cat.name : 'Other', diet: l.diet || (it && it.diet) || '', qty: 0, sales: 0, orders: 0 });
          d.qty += l.qty; d.sales = money(d.sales + l.qty * l.price); if (!seen.has(l.name)) { seen.add(l.name); d.orders++; }
        }
        const t = tables[o.tableName] || (tables[o.tableName] = { name: o.tableName, orders: 0, sales: 0 }); t.orders++; t.sales = money(t.sales + o.total);
        hours[new Date(Date.parse(o.createdAt) - tz * 60000).getUTCHours()]++;
      }
      // sales by where the order came from; Swiggy / Zomato show the commission kept and what the restaurant earns
      const CH = { dine: 'Dine-in', takeaway: 'Takeaway', ...PLATFORMS }, chans = {};
      for (const o of done) {
        const k = channelOf(o), c = chans[k] || (chans[k] = { key: k, name: CH[k], orders: 0, sales: 0, commission: 0, net: 0 });
        const cm = k in PLATFORMS ? money(o.total * (o.commissionPct || 0) / 100) : 0;
        c.orders++; c.sales = money(c.sales + o.total); c.commission = money(c.commission + cm); c.net = money(c.sales - c.commission);
      }
      const channels = Object.keys(CH).filter(k => chans[k]).map(k => chans[k]);
      return send(res, 200, {
        channels, commission: money(channels.reduce((a, c) => a + c.commission, 0)),
        from, to, discounts: money(done.reduce((s, o) => s + (o.discount || 0), 0)), orders: done.length, sales, average: done.length ? Math.round(sales / done.length) : 0,
        cancelled: all.length - done.length, items: done.reduce((s, o) => s + o.items.reduce((a, l) => a + l.qty, 0), 0),
        days, hours,
        dishes: Object.values(dishes).sort((a, b) => b.qty - a.qty || b.sales - a.sales),
        // What sells: share of item sales and items sold per category, and menu dishes nobody ordered in this period
        categories: (() => { const C = {}; for (const d of Object.values(dishes)) { const k = C[d.category] || (C[d.category] = { name: d.category, qty: 0, sales: 0, dishes: 0 }); k.qty += d.qty; k.sales = money(k.sales + d.sales); k.dishes++; } return Object.values(C).sort((a, b) => b.sales - a.sales); })(),
        itemSales: money(Object.values(dishes).reduce((t, d) => t + d.sales, 0)),
        notSold: db.items.filter(i => i.restaurantId === r.id && !i.hidden && !Object.values(dishes).some(d => d.itemId === i.id || d.name === i.name)).map(i => { const cat = db.categories.find(k => k.id === i.categoryId); return { name: i.name, category: cat ? cat.name : 'Other', price: i.price }; }),
        tables: Object.values(tables).sort((a, b) => b.sales - a.sales),
        list: all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 1000).map(publicOrder),
      });
    }
    // 1.0.21: fix a sent order: lower the quantity or remove a dish taken by mistake (the bill follows)
    if (m === 'POST' && (mt = /^\/api\/admin\/orders\/([A-Za-z0-9]+)\/lines$/.exec(p))) {
      const o = db.orders.find(x => x.id === mt[1] && x.restaurantId === r.id); if (!o) return fail(res, 404, 'Order not found');
      if (o.settled) return fail(res, 409, 'This table is already cleared. Undo "clear table" first, or fix it on a new bill.');
      if (o.status === 'cancelled') return fail(res, 409, 'This order is cancelled');
      const q = Array.isArray(body.qty) ? body.qty : []; if (q.length !== o.items.length) return fail(res, 400, 'The order changed. Close and try again.');
      const nq = o.items.map((l, i) => { const n = Math.floor(Number(q[i])); return Number.isFinite(n) ? Math.max(0, Math.min(l.qty, n)) : l.qty; });
      if (nq.every((n, i) => n === o.items[i].qty)) return fail(res, 400, 'Nothing changed');
      const removed = o.items.map((l, i) => l.qty - nq[i] > 0 ? `${l.qty - nq[i]}× ${l.name}` : '').filter(Boolean).join(', ');
      if (nq.every(n => n === 0)) { setOrderStatus(r, o, 'cancelled'); (o.edits = o.edits || []).push({ at: now(), by: waiter ? waiter.name : 'Counter', removed }); save(); return send(res, 200, publicOrder(o)); }
      const wasPts = !!o.pointsAt; if (wasPts) unearn(r, o);
      const oldSub = o.subtotal || o.total; o.items = o.items.map((l, i) => Object.assign({}, l, { qty: nq[i] })).filter(l => l.qty > 0);
      const sub = money(o.items.reduce((t, l) => t + l.price * l.qty, 0)); const disc = o.discount ? Math.round(Math.min(sub, o.discount * sub / Math.max(1, oldSub))) : 0;
      o.subtotal = sub; o.discount = disc; o.total = money(sub - disc); o.updatedAt = now(); if (HUB) o.dirty = true;
      (o.edits = o.edits || []).push({ at: now(), by: waiter ? waiter.name : 'Counter', removed });
      if (wasPts) earnFor(r, o);
      save(); { const t = db.tables.find(x => x.id === o.tableId); if (t) tableChanged(r, t, false); }
      emit(r.id, 'order', adminOrder(o)); emitOrder(o); pushKitchen(r.id);
      return send(res, 200, publicOrder(o));
    }
    if (m === 'PATCH' && (mt = /^\/api\/admin\/orders\/([A-Za-z0-9]+)$/.exec(p))) {
      const o = db.orders.find(x => x.id === mt[1] && x.restaurantId === r.id);
      if (!o) return fail(res, 404, 'Order not found');
      if (!['new', 'preparing', 'ready', 'served', 'cancelled'].includes(body.status)) return fail(res, 400, 'Unknown status');
      setOrderStatus(r, o, body.status);
      return send(res, 200, publicOrder(o));
    }
    // 1.0.21: put back a dish, table, category or coupon deleted by mistake
    if (m === 'POST' && p === '/api/admin/restore') {
      const t = (db.trash || []).find(x => x.id === str(body.id, 20) && x.rid === r.id); if (!t) return fail(res, 404, 'It can no longer be put back');
      const o = t.obj, list = { item: 'items', table: 'tables', category: 'categories', coupon: 'coupons' }[t.kind]; if (!list) return fail(res, 400, 'Unknown');
      if (db[list].some(x => x.id === o.id)) return fail(res, 409, 'It is already back');
      if (t.kind === 'item' && !db.categories.some(c => c.id === o.categoryId && c.restaurantId === r.id)) { const c0 = mine(db.categories).sort((a, b) => (a.sort || 0) - (b.sort || 0))[0]; if (!c0) return fail(res, 409, 'Add a category first'); o.categoryId = c0.id; }
      if (t.kind === 'coupon' && db.coupons.some(c => c.restaurantId === r.id && c.code === o.code)) return fail(res, 409, `A coupon with the code ${o.code} already exists`);
      db[list].push(o); db.trash = db.trash.filter(x => x !== t); save(); if (t.kind === 'table') pushBoard(r.id);
      return send(res, 200, { ok: true, kind: t.kind, name: o.name || o.code || '' });
    }
    // service requests
    if (m === 'GET' && p === '/api/admin/requests') return send(res, 200, mine(db.requests).filter(q => !q.done).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
    if (m === 'GET' && p === '/api/admin/offers/audience') return send(res, 200, { ...offerAudience(r), guestLogin: r.guestLogin !== false, perDay: OFFER_SENDS_DAY });
    if (m === 'POST' && (mt = /^\/api\/admin\/coupons\/([A-Za-z0-9]+)\/announce$/.exec(p))) {
      const c = db.coupons.find(x => x.id === mt[1] && x.restaurantId === r.id); if (!c) return fail(res, 404, 'Coupon not found');
      const why = offerWhy(r, c); if (why) return fail(res, 400, why);
      return send(res, 200, { ok: true, announce: startOffer(r, c, baseUrl(req)) });
    }
    if (p === '/api/admin/coupons' || /^\/api\/admin\/coupons\/[A-Za-z0-9]+$/.test(p)) {
      const cid = p.split('/')[4];
      const view = c => ({ ...c, label: couponLabel(c, r) });
      if (m === 'GET' && !cid) return send(res, 200, db.coupons.filter(c => c.restaurantId === r.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(view));
      const fill = (c, b) => {
        if (b.code !== undefined) {
          const code = str(b.code, 20).toUpperCase().replace(/\s/g, '');
          if (!/^[A-Z0-9_-]{3,20}$/.test(code)) throw new Error('Coupon code: 3 to 20 letters or numbers, like WELCOME10');
          if (db.coupons.some(x => x.restaurantId === r.id && x.code === code && x.id !== c.id)) throw new Error('You already have a coupon with this code');
          c.code = code;
        }
        if (b.type !== undefined) c.type = b.type === 'flat' ? 'flat' : 'percent';
        if (b.value !== undefined) { c.value = Math.round(Number(b.value) || 0); if (c.value <= 0 || (c.type === 'percent' && c.value > 100)) throw new Error(c.type === 'percent' ? 'Discount must be between 1 and 100%' : 'Discount amount must be more than 0'); }
        for (const k of ['minOrder', 'maxOff', 'maxUses']) if (b[k] !== undefined) c[k] = Math.max(0, Math.round(Number(b[k]) || 0)) || null;
        if (b.expires !== undefined) c.expires = /^\d{4}-\d{2}-\d{2}$/.test(b.expires || '') ? b.expires : null;
        for (const k of ['active', 'showOnMenu']) if (b[k] !== undefined) c[k] = !!b[k];
        if (b.note !== undefined) c.note = str(b.note, 80);
      };
      try {
        if (m === 'POST' && !cid) {
          const c = { id: id(), restaurantId: r.id, code: '', type: 'percent', value: 10, minOrder: null, maxOff: null, maxUses: null, expires: null, active: true, showOnMenu: true, note: '', uses: 0, createdAt: now() };
          fill(c, { type: 'percent', ...body }); if (!c.code) throw new Error('Please type a coupon code');
          db.coupons.push(c); save();
          let sent = null, notSent = '';
          if (body.announce) { notSent = offerWhy(r, c); if (!notSent) sent = startOffer(r, c, baseUrl(req)); }
          return send(res, 201, { ...view(c), sent, notSent });
        }
        const c = db.coupons.find(x => x.id === cid && x.restaurantId === r.id);
        if (!c) return fail(res, 404, 'Coupon not found');
        if (m === 'PUT') { fill(c, body); save(); return send(res, 200, view(c)); }
        if (m === 'DELETE') { const undo = toTrash(r, 'coupon', c); db.coupons = db.coupons.filter(x => x !== c); save(); return send(res, 200, { ok: true, undo }); }
      } catch (e) { return fail(res, 400, e.message); }
    }
    // UPI QR for the printed bill
    if (m === 'GET' && p === '/api/admin/phone-qr') { // QR the owner scans to open this admin on their phone
      let b = baseUrl(req); if (/\/\/(localhost|127\.0\.0\.1)(:|$)/.test(b) && !process.env.PUBLIC_URL) { const ip = lanAddresses()[0]; if (ip) b = `http://${ip}:${PORT}`; }
      const link = `${b}/admin/${r.slug}`;
      return send(res, 200, { url: link, svg: await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1f1612', light: '#ffffff' } }) });
    }
    if (m === 'GET' && p === '/api/admin/upi-qr') {
      if (!r.upiId) return fail(res, 404, 'No UPI ID');
      const amount = Math.max(1, Math.min(500000, Number(url.searchParams.get('am')) || 0));
      const svg = await QRCode.toString(upiLink(r, amount, str(url.searchParams.get('n'), 40)), { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }); return res.end(svg);
    }
    // the counter can see a table's bill and take payments person by person
    if ((mt = /^\/api\/admin\/tables\/([A-Za-z0-9]+)\/(bill|payment|loyalty|redeem)$/.exec(p))) {
      const table = db.tables.find(t => t.id === mt[1] && t.restaurantId === r.id);
      if (!table) return fail(res, 404, 'Table not found');
      if (m === 'GET' && mt[2] === 'bill') return send(res, 200, { table: { id: table.id, name: table.name }, ...billView(r, table) });
      if (m === 'POST' && mt[2] === 'loyalty') { // attach a customer's phone so this table's bill earns points
        if (!loyaltyOn(r)) return fail(res, 409, 'Turn on loyalty points in Settings first');
        const ph = normPhone(body.phone); if (!ph) return fail(res, 400, 'Enter a 10-digit mobile number');
        customerOf(r, ph, true, body.name);
        for (const o of billView(r, table).orders) { const oo = db.orders.find(x => x.id === o.id); if (oo && !oo.loyaltyPhone) oo.loyaltyPhone = ph; }
        save(); return send(res, 200, { table: { id: table.id, name: table.name }, ...billView(r, table), customer: customerView(customerOf(r, ph)) });
      }
      if (m === 'POST' && mt[2] === 'redeem') { // pay part of the bill with points
        if (!loyaltyOn(r)) return fail(res, 409, 'Loyalty points are off');
        const ph = normPhone(body.phone), c = ph && customerOf(r, ph); if (!c) return fail(res, 404, 'No points for this number yet');
        const L = r.loyalty, B = billView(r, table), left = Math.max(0, Math.round(B.total - B.paid.reduce((a, x) => a + x.amount, 0)));
        let pts = Math.floor(Number(body.points) || 0);
        if (c.points < L.min) return fail(res, 409, `Needs at least ${L.min} points to use them. This customer has ${c.points}.`);
        pts = Math.min(pts, c.points, Math.floor(left / L.value)); if (pts <= 0) return fail(res, 400, 'Nothing left to pay with points');
        const amount = Math.round(pts * L.value);
        c.points -= pts; pointsLog(c, 'redeem', -pts, `${table.name} bill, ₹${amount} off`);
        db.requests.push({ id: id(12), restaurantId: r.id, tableId: table.id, tableName: table.name, type: 'paid', gid: 'points', name: (c.name || 'Customer') + ' · ' + pts + ' pts', amount, method: 'points', counter: true, done: true, createdAt: now() });
        save(); tableChanged(r, table, false);
        return send(res, 201, { table: { id: table.id, name: table.name }, ...billView(r, table), customer: customerView(c) });
      }
      if (m === 'POST' && mt[2] === 'payment') {
        const amount = Math.round(Number(body.amount) || 0);
        if (amount <= 0) return fail(res, 400, 'Enter the amount paid');
        const method = ['cash', 'upi', 'card'].includes(body.method) ? body.method : 'cash';
        const q = { id: id(12), restaurantId: r.id, tableId: table.id, tableName: table.name, type: 'paid', gid: str(body.gid, 40) || 'counter', name: str(body.name, 40) || 'Guest', amount, method, counter: true, done: true, createdAt: now() };
        db.requests.push(q); save(); tableChanged(r, table, false);
        return send(res, 201, { table: { id: table.id, name: table.name }, ...billView(r, table) });
      }
    }
    // 1.0.21: remove a payment entered wrong on a table bill (wrong amount, cash instead of UPI)
    if (m === 'DELETE' && (mt = /^\/api\/admin\/tables\/([A-Za-z0-9]+)\/payments\/([A-Za-z0-9]+)$/.exec(p))) {
      const table = db.tables.find(t => t.id === mt[1] && t.restaurantId === r.id); if (!table) return fail(res, 404, 'Table not found');
      const q = db.requests.find(x => x.id === mt[2] && x.tableId === table.id && x.type === 'paid'); if (!q) return fail(res, 404, 'Payment not found');
      if (q.settled) return fail(res, 409, 'This table is already cleared. Undo "clear table" first.');
      db.requests = db.requests.filter(x => x !== q); save(); emit(r.id, 'request-done', { id: q.id }); tableChanged(r, table, false);
      return send(res, 200, { table: { id: table.id, name: table.name }, ...billView(r, table) });
    }
    // 1.0.21: undo "Bill paid, clear table" for 15 minutes (wrong table)
    if (m === 'POST' && (mt = /^\/api\/admin\/tables\/([A-Za-z0-9]+)\/unsettle$/.exec(p))) {
      const table = db.tables.find(t => t.id === mt[1] && t.restaurantId === r.id); if (!table) return fail(res, 404, 'Table not found');
      const u = settleUndo.get(table.id); if (!u || Date.now() - u.at > 15 * 60e3) return fail(res, 410, 'Too late to undo. A table can be put back for 15 minutes after clearing.');
      if (db.orders.some(o => o.tableId === table.id && !o.settled && o.status !== 'cancelled' && Date.parse(o.createdAt) > u.at)) return fail(res, 409, 'New guests already ordered at this table, so it cannot be put back.');
      for (const o of db.orders) if (u.orders.includes(o.id)) { o.settled = false; if (u.earned.includes(o.id)) unearn(r, o); }
      for (const q of db.requests) { const w = u.reqs[q.id]; if (w) { q.done = w.done; q.settled = w.settled; } }
      if (u.cart) tableCarts.set(table.id, u.cart); if (u.share) tableShares.set(table.id, u.share);
      if (u.bill) { const b = db.bills.find(x => x.id === u.bill); if (b) { b.void = true; b.voidAt = now(); } }
      settleUndo.delete(table.id); save(); pushBoard(r.id); pushKitchen(r.id); tableChanged(r, table, false);
      return send(res, 200, { ok: true, table: { id: table.id, name: table.name }, ...billView(r, table) });
    }
    if (m === 'POST' && (mt = /^\/api\/admin\/tables\/([A-Za-z0-9]+)\/settle$/.exec(p))) {
      const table = db.tables.find(t => t.id === mt[1] && t.restaurantId === r.id);
      if (!table) return fail(res, 404, 'Table not found');
      const bill = BILLS.make(r, table); // the final bill (PDF + email) is made from what the table had, before it is cleared
      const snap = { at: Date.now(), orders: [], earned: [], reqs: {}, cart: tableCarts.get(table.id) || null, share: tableShares.get(table.id) || null, bill: bill ? bill.id : null };
      for (const o of db.orders) if (o.tableId === table.id && !o.settled) { snap.orders.push(o.id); if (!o.pointsAt) snap.earned.push(o.id); }
      for (const q of db.requests) if (q.tableId === table.id && (q.type === 'bill' || q.type === 'paid') && !q.settled) snap.reqs[q.id] = { done: !!q.done, settled: !!q.settled };
      settleUndo.set(table.id, snap);
      tableCarts.delete(table.id); // the table is cleared for the next guests: no leftover dishes in the shared order
      for (const o of db.orders) if (o.tableId === table.id && !o.settled) { o.settled = true; earnFor(r, o); }
      for (const q of db.requests) if (q.tableId === table.id && (q.type === 'bill' || q.type === 'paid') && !q.done) { q.done = true; q.settled = true; emit(r.id, 'request-done', { id: q.id }); }
      for (const q of db.requests) if (q.tableId === table.id && q.type === 'paid') q.settled = true;
      snap.earned = snap.earned.filter(oid => { const o = db.orders.find(x => x.id === oid); return o && o.pointsAt; });
      tableShares.delete(table.id); save(); pushBoard(r.id); pushKitchen(r.id);
      emitTable(table.id, 'settled', { at: now(), ...(bill ? { bill: { no: bill.no, total: bill.total, t: sign('bill|' + bill.id) } } : {}) }); tableChanged(r, table, false);
      return send(res, 200, { ok: true, ...(bill ? { bill: BILLS.billView(bill) } : {}) });
    }
    if (m === 'PATCH' && (mt = /^\/api\/admin\/requests\/([A-Za-z0-9]+)$/.exec(p))) {
      const q = db.requests.find(x => x.id === mt[1] && x.restaurantId === r.id);
      if (!q) return fail(res, 404, 'Not found');
      q.done = true; save(); emit(r.id, 'request-done', { id: q.id });
      return send(res, 200, { ok: true });
    }

    // menu: categories
    if (m === 'GET' && p === '/api/admin/menu') {
      return send(res, 200, {
        categories: mine(db.categories).sort((a, b) => a.sort - b.sort),
        items: mine(db.items).sort((a, b) => a.sort - b.sort),
      });
    }
    if (m === 'POST' && p === '/api/admin/categories') {
      const name = str(body.name, 60); if (!name) return fail(res, 400, 'Category name is required');
      const c = { id: id(), restaurantId: r.id, name, sort: Math.max(0, ...mine(db.categories).map(x => x.sort)) + 1 };
      db.categories.push(c); save(); return send(res, 201, c);
    }
    if ((mt = /^\/api\/admin\/categories\/([A-Za-z0-9]+)$/.exec(p))) {
      const c = db.categories.find(x => x.id === mt[1] && x.restaurantId === r.id);
      if (!c) return fail(res, 404, 'Category not found');
      if (m === 'PUT') { if (body.name != null) c.name = str(body.name, 60) || c.name; if (body.sort != null) c.sort = Number(body.sort) || 0; save(); return send(res, 200, c); }
      if (m === 'DELETE') {
        if (mine(db.items).some(i => i.categoryId === c.id)) return fail(res, 409, 'Move or delete the dishes in this category first');
        const undo = toTrash(r, 'category', c); db.categories = db.categories.filter(x => x !== c); save(); return send(res, 200, { ok: true, undo });
      }
    }
    if (m === 'POST' && p === '/api/admin/categories/reorder') {
      (body.ids || []).forEach((cid, i) => { const c = db.categories.find(x => x.id === cid && x.restaurantId === r.id); if (c) c.sort = i; });
      save(); return send(res, 200, { ok: true });
    }
    // menu: bulk import (paste or CSV). Adds new categories and dishes, never deletes. A dish with the same name in the same category is updated, not duplicated.
    if (m === 'POST' && p === '/api/admin/menu/import') {
      const rows = Array.isArray(body.rows) ? body.rows.slice(0, 2000) : [];
      if (!rows.length) return fail(res, 400, 'Nothing to import');
      const key = x => String(x || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const out = { categories: 0, added: 0, updated: 0, same: 0, skipped: [] };
      let sort = Math.max(0, ...mine(db.items).map(x => x.sort));
      for (const [i, row] of rows.entries()) {
        const name = str(row.name, 80), cname = str(row.category, 60) || 'Menu';
        let price; try { price = money(row.price); } catch (e) { price = NaN; }
        if (!name || !(price >= 0)) { out.skipped.push(i + 1); continue; }
        let c = mine(db.categories).find(x => key(x.name) === key(cname));
        if (!c) { c = { id: id(), restaurantId: r.id, name: cname, sort: Math.max(0, ...mine(db.categories).map(x => x.sort)) + 1 }; db.categories.push(c); out.categories++; }
        const d = String(row.diet || '').toLowerCase();
        const diet = /non|chicken|mutton|fish|meat/.test(d) ? 'nonveg' : /egg/.test(d) ? 'egg' : /none|drink/.test(d) ? 'none' : 'veg';
        const ex = mine(db.items).find(x => x.categoryId === c.id && key(x.name) === key(name));
        if (ex) {
          const desc = row.description != null && str(row.description, 300) ? str(row.description, 300) : ex.description;
          if (ex.price === price && ex.description === desc) { out.same++; continue; }
          ex.price = price; ex.description = desc; out.updated++; continue;
        }
        db.items.push({ id: id(), restaurantId: r.id, name, description: str(row.description, 300) || '', price, categoryId: c.id, diet, available: true, bestseller: false, spicy: /spicy|schezwan/i.test(String(row.spicy || '')) || row.spicy === true, photo: '', sort: ++sort });
        out.added++;
      }
      save(); return send(res, 200, out);
    }
    // menu: items
    const itemFields = (it, b) => {
      if (b.name != null) it.name = str(b.name, 80);
      if (b.description != null) it.description = str(b.description, 300);
      if (b.price != null) it.price = money(b.price);
      if (b.categoryId != null && mine(db.categories).some(c => c.id === b.categoryId)) it.categoryId = b.categoryId;
      if (b.diet != null) it.diet = ['veg', 'nonveg', 'egg', 'none'].includes(b.diet) ? b.diet : 'none';
      if (b.available != null) it.available = !!b.available;
      if (b.bestseller != null) it.bestseller = !!b.bestseller;
      if (b.spicy != null) it.spicy = !!b.spicy;
      if (b.chef != null) it.chef = !!b.chef;
      if (b.isNew != null) it.isNew = !!b.isNew;
      if (b.options !== undefined) it.options = cleanOptions(b.options);
      if (b.prices && typeof b.prices === 'object') { it.prices = {}; for (const k of Object.keys(PLATFORMS)) { const v = money(b.prices[k]); if (v > 0) it.prices[k] = v; } }
      if (b.photo !== undefined) it.photo = b.photo && String(b.photo).startsWith('data:') ? saveImage(b.photo) : str(b.photo, 300);
    };
    if (m === 'POST' && p === '/api/admin/items') {
      if (!str(body.name)) return fail(res, 400, 'Dish name is required');
      if (!mine(db.categories).some(c => c.id === body.categoryId)) return fail(res, 400, 'Choose a category');
      const it = { id: id(), restaurantId: r.id, name: '', description: '', price: 0, categoryId: body.categoryId, diet: 'veg', available: true, bestseller: false, spicy: false, photo: '', sort: Math.max(0, ...mine(db.items).map(x => x.sort)) + 1 };
      try { itemFields(it, body); } catch (e) { return fail(res, 400, e.message); }
      db.items.push(it); save(); return send(res, 201, it);
    }
    if ((mt = /^\/api\/admin\/items\/([A-Za-z0-9]+)$/.exec(p))) {
      const it = db.items.find(x => x.id === mt[1] && x.restaurantId === r.id);
      if (!it) return fail(res, 404, 'Dish not found');
      if (m === 'PUT') { try { itemFields(it, body); } catch (e) { return fail(res, 400, e.message); } save(); return send(res, 200, it); }
      if (m === 'DELETE') { const undo = toTrash(r, 'item', it); db.items = db.items.filter(x => x !== it); save(); return send(res, 200, { ok: true, undo }); }
    }

    // tables
    if (m === 'GET' && p === '/api/admin/tables') {
      const list = mine(db.tables).sort((a, b) => a.sort - b.sort);
      const out = await Promise.all(list.map(async t => ({ ...t, url: tableUrl(req, r, t), qr: await QRCode.toString(tableUrl(req, r, t), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) })));
      return send(res, 200, out);
    }
    if (m === 'POST' && p === '/api/admin/tables') {
      const existing = mine(db.tables);
      const created = [];
      const names = Array.isArray(body.names) ? body.names : [body.name];
      let sort = Math.max(0, ...existing.map(x => x.sort));
      for (const raw of names.slice(0, 100)) {
        const name = str(raw, 40); if (!name) continue;
        if (existing.concat(created).some(t => t.name.toLowerCase() === name.toLowerCase())) continue;
        const t = { id: id(), restaurantId: r.id, name, token: id(10), active: true, sort: ++sort, createdAt: now() };
        db.tables.push(t); created.push(t);
      }
      if (!created.length) return fail(res, 400, 'Those table names already exist');
      save(); return send(res, 201, created);
    }
    if ((mt = /^\/api\/admin\/tables\/([A-Za-z0-9]+)$/.exec(p))) {
      const t = db.tables.find(x => x.id === mt[1] && x.restaurantId === r.id);
      if (!t) return fail(res, 404, 'Table not found');
      if (m === 'PUT') {
        if (body.name != null) { const n = str(body.name, 40); if (n && !mine(db.tables).some(x => x !== t && x.name.toLowerCase() === n.toLowerCase())) t.name = n; }
        if (body.active != null) t.active = !!body.active;
        if (body.newCode) t.token = id(10);
        save(); return send(res, 200, t);
      }
      if (m === 'DELETE') { const undo = toTrash(r, 'table', t); db.tables = db.tables.filter(x => x !== t); save(); return send(res, 200, { ok: true, undo }); }
    }
    if (m === 'GET' && (mt = /^\/api\/admin\/tables\/([A-Za-z0-9]+)\/qr\.png$/.exec(p))) {
      const t = db.tables.find(x => x.id === mt[1] && x.restaurantId === r.id);
      if (!t) return fail(res, 404, 'Table not found');
      const buf = await QRCode.toBuffer(tableUrl(req, r, t), { width: 1024, margin: 2, errorCorrectionLevel: 'M' });
      return send(res, 200, buf, { 'Content-Type': 'image/png', 'Content-Disposition': `attachment; filename="${slugify(r.name)}-${slugify(t.name)}-qr.png"` });
    }

    // branding & settings
    if (m === 'GET' && p === '/api/admin/customers') return send(res, 200, (db.customers || []).filter(c => c.restaurantId === r.id).sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || '')).map(customerView));
    if (m === 'GET' && p === '/api/admin/customers/lookup') { const ph = normPhone(url.searchParams.get('phone')); if (!ph) return fail(res, 400, 'Enter a 10-digit mobile number'); const c = customerOf(r, ph); return send(res, 200, c ? customerView(c) : { phone: ph, name: '', points: 0, spent: 0, visits: 0, history: [], isNew: true }); }
    if (m === 'GET' && p === '/api/admin/games') {
      const wk = weekKey(), prev = weekKey(Date.now() - 7 * DAY), mine = (db.scores || []).filter(x => x.restaurantId === r.id && !x.hidden), out = {};
      const view = x => ({ id: x.id, name: x.name, phone: x.phone || '', score: x.score, at: x.at, rewarded: x.rewarded || null });
      for (const g of Object.keys(GAME_RULES)) { const l = mine.filter(x => x.game === g); out[g] = { name: GAME_RULES[g].name, week: topScores(l.filter(x => x.week === wk)).map(view), last: topScores(l.filter(x => x.week === prev), 3).map(view), plays: l.filter(x => x.week === wk).length }; }
      return send(res, 200, { cfg: Object.assign({}, GAMES_DEFAULT, r.games || {}), loyalty: loyaltyOn(r), games: out });
    }
    if (m === 'POST' && p === '/api/admin/games/reward') {
      const x = (db.scores || []).find(y => y.id === body.id && y.restaurantId === r.id); if (!x) return fail(res, 404, 'Score not found');
      if (x.rewarded) return fail(res, 400, 'Already rewarded');
      const pts = Math.round(Number(body.points) || 0);
      if (pts > 0) { if (!loyaltyOn(r)) return fail(res, 400, 'Turn on loyalty points first'); if (!x.phone) return fail(res, 400, 'This player did not give a mobile number. Give the reward at the counter.'); const c = customerOf(r, x.phone, true, x.name); c.points += pts; pointsLog(c, 'adjust', pts, `Game winner, ${GAME_RULES[x.game].name}`); }
      x.rewarded = { at: now(), points: pts > 0 ? pts : 0 }; save(); return send(res, 200, { ok: true });
    }
    if (m === 'POST' && p === '/api/admin/games/hide') { const x = (db.scores || []).find(y => y.id === body.id && y.restaurantId === r.id); if (!x) return fail(res, 404, 'Score not found'); x.hidden = true; save(); return send(res, 200, { ok: true }); }
    if (m === 'POST' && p === '/api/admin/customers/adjust') {
      const ph = normPhone(body.phone); if (!ph) return fail(res, 400, 'Enter a 10-digit mobile number');
      const c = customerOf(r, ph, true, body.name), d = Math.round(Number(body.points) || 0);
      if (body.name) c.name = str(body.name, 60);
      if (d) { if (c.points + d < 0) return fail(res, 400, `This customer only has ${c.points} points`); c.points += d; pointsLog(c, 'adjust', d, str(body.note, 80) || 'Changed by the restaurant'); }
      save(); return send(res, 200, customerView(c));
    }
    if (m === 'POST' && p === '/api/admin/orders') { // order taken at the counter (also used to sync orders made while offline)
      const cid = str(body.clientId, 40);
      if (cid) { const dup = db.orders.find(o => o.restaurantId === r.id && o.clientId === cid); if (dup) return send(res, 200, adminOrder(dup)); }
      const ch = PLATFORMS[body.channel] ? body.channel : '', pref = ch ? str(body.platformRef, 30).replace(/^#/, '') : '';
      const table = ch ? null : db.tables.find(t => t.id === body.tableId && t.restaurantId === r.id);
      const lines = [];
      for (const line of Array.isArray(body.items) ? body.items.slice(0, 80) : []) {
        const item = db.items.find(i => i.id === line.id && i.restaurantId === r.id);
        const qty = Math.min(99, Math.max(0, parseInt(line.qty, 10) || 0));
        if (!item || !qty) continue;
        const ol = optLine(item, line.opt); if (ol.error && !body.offline) return fail(res, 400, ol.error);
        const base = ol.error ? { name: item.name, price: item.price } : ol;
        const pp = ch && item.prices && item.prices[ch]; if (pp) base.price = money(pp + (ol.error ? 0 : optPick(item, line.opt).extra)); // the dish's own Swiggy / Zomato price
        lines.push({ itemId: item.id, ...base, price: line.price != null && body.offline ? money(Number(line.price) || base.price) : base.price, qty, diet: item.diet, note: str(line.note, 140) });
      }
      if (!lines.length) return fail(res, 400, 'Add at least one dish');
      const total = money(lines.reduce((a, l) => a + l.price * l.qty, 0));
      let at = Date.parse(body.createdAt); if (!body.offline || !(at > Date.now() - 7 * DAY && at <= Date.now() + 60000)) at = Date.now();
      const st = ['new', 'preparing', 'ready', 'served', 'cancelled'].includes(body.status) ? body.status : 'preparing';
      const lp = loyaltyOn(r) && !ch ? normPhone(body.phone) : '';
      r.orderSeq = (r.orderSeq || 100) + 1;
      const order = { id: id(16), restaurantId: r.id, number: r.orderSeq, tableId: table ? table.id : null, tableName: ch ? PLATFORMS[ch] + (pref ? ' #' + pref : '') : table ? table.name : (str(body.label, 40) || 'Counter'),
        ...(ch ? { channel: ch, platformRef: pref, commissionPct: platformsOf(r)[ch].commission || 0 } : {}),
        items: lines, note: str(body.note, 300), customerName: str(body.name, 60), total, subtotal: total, discount: 0, coupon: '', status: st, source: waiter ? 'waiter' : 'counter', ...(waiter ? { waiter: waiter.name } : {}),
        createdAt: new Date(at).toISOString(), updatedAt: now(), readyBy: estimateReady(r, lines), ...(st !== 'new' ? { preparingAt: now() } : {}),
        ...(cid ? { clientId: cid } : {}), ...(body.offline ? { offline: true } : {}), ...(lp ? { loyaltyPhone: lp } : {}) };
      if (lp) customerOf(r, lp, true, body.name);
      if (HUB) order.hub = true;
      db.orders.push(order); if (st === 'served') earnFor(r, order); save();
      emit(r.id, 'order', adminOrder(order)); if (table) tableChanged(r, table, false);
      return send(res, 201, adminOrder(order));
    }
    // ---- WiFi backup hub: the laptop keeps a copy, and sends back what was ordered while the internet was down ----
    if (m === 'GET' && p === '/api/admin/hub/snapshot' && !HUB) {
      r.hubAt = now(); saveSoon();
      const day = Date.now() - 12 * 3600e3;
      return send(res, 200, { at: now(), restaurant: r, categories: mine(db.categories), items: mine(db.items), tables: mine(db.tables), coupons: mine(db.coupons),
        orders: mine(db.orders).filter(o => ['new', 'preparing', 'ready'].includes(o.status) && Date.parse(o.createdAt) > day) });
    }
    if (m === 'POST' && p === '/api/admin/hub/sync' && !HUB) {
      const done = [];
      for (const h of Array.isArray(body.orders) ? body.orders.slice(0, 500) : []) {
        if (!h || !h.id) continue;
        const st = ['new', 'preparing', 'ready', 'served', 'cancelled'].includes(h.status) ? h.status : 'preparing';
        let o = db.orders.find(x => x.restaurantId === r.id && (x.id === h.id || x.clientId === 'hub-' + h.id));
        if (o) { // known order: bring its status forward
          if (o.status !== st && !['served', 'cancelled'].includes(o.status)) { o.status = st; o.updatedAt = now(); if (st === 'served') earnFor(r, o); emit(r.id, 'order', adminOrder(o)); emitOrder(o); }
          done.push(h.id); continue;
        }
        const table = db.tables.find(t => t.id === h.tableId && t.restaurantId === r.id);
        const lines = (Array.isArray(h.items) ? h.items : []).slice(0, 80).map(l => ({ itemId: str(l.itemId, 20), name: str(l.name, 120), price: money(Number(l.price) || 0), qty: Math.min(99, Math.max(1, parseInt(l.qty, 10) || 1)), diet: str(l.diet, 10), note: str(l.note, 140), ...(l.by ? { by: str(l.by, 40) } : {}) })).filter(l => l.name);
        if (!lines.length) { done.push(h.id); continue; }
        let at = Date.parse(h.createdAt); if (!(at > Date.now() - 7 * DAY && at <= Date.now() + 60000)) at = Date.now();
        const total = money(lines.reduce((a, l) => a + l.price * l.qty, 0));
        r.orderSeq = (r.orderSeq || 100) + 1;
        o = { id: id(16), restaurantId: r.id, number: r.orderSeq, tableId: table ? table.id : null, tableName: table ? table.name : str(h.tableName, 40) || 'Counter', items: lines, note: str(h.note, 300), customerName: str(h.customerName, 60),
          total, subtotal: total, discount: 0, coupon: '', status: st, source: 'wifi', ...(h.waiter ? { waiter: str(h.waiter, 30) } : {}), ...(PLATFORMS[h.channel] ? { channel: h.channel, platformRef: str(h.platformRef, 30), commissionPct: platformsOf(r)[h.channel].commission || 0 } : {}), createdAt: new Date(at).toISOString(), updatedAt: now(), clientId: 'hub-' + h.id, hubNumber: h.number, offline: true };
        db.orders.push(o); if (st === 'served') earnFor(r, o);
        emit(r.id, 'order', adminOrder(o)); done.push(h.id);
      }
      save(); return send(res, 200, { ok: true, done });
    }
    if (m === 'GET' && p === '/api/admin/display-link') { // counter display: secret link + QR to open it on a tablet or TV
      const d = r.display || {}; if (!d.key) return send(res, 200, { link: '', on: !!d.on });
      const link = baseUrl(req) + '/display/' + r.slug + '?k=' + d.key;
      return send(res, 200, { link, on: !!d.on, screens: (displayStreams.get(r.id) || new Set()).size, qr: await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) });
    }
    if (m === 'POST' && p === '/api/admin/display/new-link') { // a new link stops every screen that used the old one
      r.display = Object.assign({}, DISPLAY_DEFAULT, r.display || {}, { key: crypto.randomBytes(12).toString('base64url') }); save(); closeDisplays(r.id); displayScreens.delete(r.id);
      return send(res, 200, adminRestaurant(r));
    }
    if (m === 'POST' && p === '/api/admin/display/show') { // what the customer sees right now: idle, cart, order, bill or thanks
      if (!r.display || !r.display.on) return send(res, 200, { mode: 'off' });
      return send(res, 200, await setDisplayScreen(r, body));
    }
    if (m === 'GET' && p === '/api/admin/kitchen-link') { // kitchen screen: secret link + QR to open it on a TV or tablet in the kitchen
      const d = r.kitchen || {}; if (!d.key) return send(res, 200, { link: '', on: !!d.on });
      const link = baseUrl(req) + '/kitchen/' + r.slug + '?k=' + d.key;
      return send(res, 200, { link, on: !!d.on, screens: (kitchenStreams.get(r.id) || new Set()).size, qr: await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) });
    }
    if (m === 'POST' && p === '/api/admin/kitchen/new-link') { // a new link stops every screen that used the old one
      r.kitchen = Object.assign({}, KITCHEN_DEFAULT, r.kitchen || {}, { key: crypto.randomBytes(12).toString('base64url') }); save(); closeKitchens(r.id);
      return send(res, 200, adminRestaurant(r));
    }
    if (m === 'GET' && p === '/api/admin/waiter-link') { const link = baseUrl(req) + '/waiter/' + r.slug; return send(res, 200, { link, qr: await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) }); }
    if (m === 'POST' && p === '/api/admin/waiter-pin') { // owner sets the PIN waiters use; a new PIN logs every waiter phone out
      const pin = str(body.pin, 12);
      if (!pin) { delete r.waiterPin; r.waiterVer = (r.waiterVer || 0) + 1; save(); return send(res, 200, adminRestaurant(r)); }
      if (!/^\d{4,6}$/.test(pin)) return fail(res, 400, 'Use 4 to 6 numbers for the PIN');
      r.waiterPin = hashPassword(pin); r.waiterVer = (r.waiterVer || 0) + 1; save();
      return send(res, 200, adminRestaurant(r));
    }
    if (m === 'PUT' && p === '/api/admin/settings') {
      try {
        for (const k of ['name', 'tagline', 'phone', 'address', 'footerNote']) if (body[k] != null) r[k] = str(body[k], k === 'address' ? 200 : 120);
        if (!r.name) r.name = 'My Restaurant';
        if (body.currency != null) r.currency = str(body.currency, 4) || '₹';
        if (body.brandColor && /^#[0-9a-fA-F]{6}$/.test(body.brandColor)) r.brandColor = body.brandColor;
        if (body.acceptingOrders != null) r.acceptingOrders = !!body.acceptingOrders;
        if (body.guestLogin != null) r.guestLogin = !!body.guestLogin;
        if (body.listed != null) r.listed = !!body.listed;
        if (body.logo !== undefined) r.logo = body.logo && body.logo.startsWith('data:') ? saveImage(body.logo) : str(body.logo, 300);
        if (body.cover !== undefined) r.cover = body.cover && body.cover.startsWith('data:') ? saveImage(body.cover) : str(body.cover, 300);
        if (body.upiId !== undefined) {
          const u = str(body.upiId, 60).replace(/\s/g, '');
          if (u && !/^[A-Za-z0-9._-]{2,}@[A-Za-z0-9]{2,}$/.test(u)) throw new Error('That UPI ID does not look right. It should look like name@okaxis');
          r.upiId = u;
        }
        if (body.upiName !== undefined) r.upiName = str(body.upiName, 60);
        if (body.bill && typeof body.bill === 'object') {
          const b = Object.assign({}, BILL_DEFAULT, r.bill || {});
          if (['58', '80'].includes(String(body.bill.width))) b.width = String(body.bill.width);
          for (const k of ['gstin', 'fssai']) if (body.bill[k] != null) b[k] = str(body.bill[k], 30).toUpperCase();
          if (body.bill.footer != null) b.footer = str(body.bill.footer, 120);
          for (const k of ['autoKot', 'showUpi']) if (body.bill[k] != null) b[k] = !!body.bill[k];
          r.bill = b;
        }
        if (body.wifi && typeof body.wifi === 'object') {
          const W = Object.assign({ on: false, ssid: '', pass: '' }, r.wifi || {});
          if (body.wifi.ssid != null) W.ssid = str(body.wifi.ssid, 32); if (body.wifi.pass != null) W.pass = String(body.wifi.pass).slice(0, 63);
          if (body.wifi.on != null) W.on = !!body.wifi.on; if (W.on && !W.ssid) throw new Error('Enter the WiFi name');
          r.wifi = W;
        }
        if (body.platforms && typeof body.platforms === 'object') {
          const P = platformsOf(r);
          for (const k of Object.keys(PLATFORMS)) { const x = body.platforms[k]; if (!x || typeof x !== 'object') continue; if (x.on != null) P[k].on = !!x.on; if (x.commission != null) P[k].commission = Math.min(60, Math.max(0, Math.round(Number(x.commission) * 10) / 10 || 0)); }
          r.platforms = P;
        }
        if (body.service && typeof body.service === 'object') { r.service = Object.assign({ autoAccept: false, payFirst: false }, r.service || {}); for (const k of ['autoAccept', 'payFirst']) if (body.service[k] != null) r.service[k] = !!body.service[k]; }
        if (body.loyalty && typeof body.loyalty === 'object') {
          const L = Object.assign({}, LOYALTY_DEFAULT, r.loyalty || {}), n = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) * 100) / 100 || 0));
          if (body.loyalty.on != null) L.on = !!body.loyalty.on;
          if (body.loyalty.spend != null) { L.spend = n(body.loyalty.spend, 1, 100000); if (!L.spend) throw new Error('Enter how many rupees earn 1 point'); }
          if (body.loyalty.value != null) L.value = n(body.loyalty.value, 0.01, 10000);
          if (body.loyalty.min != null) L.min = Math.round(n(body.loyalty.min, 0, 1000000));
          r.loyalty = L;
        }
        if (body.geo && typeof body.geo === 'object') {
          const Gg = geoCfg(r), num = v => v === '' || v == null ? null : Number(v);
          if (body.geo.lat !== undefined || body.geo.lng !== undefined) {
            const la = num(body.geo.lat), ln = num(body.geo.lng);
            if (la == null && ln == null) { Gg.lat = null; Gg.lng = null; }
            else if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) throw new Error('Tap the map to place the pin on your restaurant');
            else { Gg.lat = Math.round(la * 1e6) / 1e6; Gg.lng = Math.round(ln * 1e6) / 1e6; }
          }
          if (body.geo.radius != null) { const rd = Math.round(Number(body.geo.radius)); if (!Number.isFinite(rd) || rd < 20 || rd > 5000) throw new Error('Pick a distance between 20 and 5000 metres'); Gg.radius = rd; }
          if (body.geo.on != null) Gg.on = !!body.geo.on;
          if (body.geo.wifiAuto != null) Gg.wifiAuto = !!body.geo.wifiAuto;
          if (body.geo.addWifi) { const k = ipKey(clientIp(req)); if (!k || isPrivateIp(clientIp(req))) throw new Error('Open this page on the restaurant WiFi over the internet, then try again'); const L = (Gg.wifiIps || []).filter(x => x.ip !== k); L.unshift({ ip: k, at: now(), name: str(body.geo.wifiName, 40) || 'Restaurant WiFi' }); Gg.wifiIps = L.slice(0, 4); }
          if (body.geo.removeWifi != null) Gg.wifiIps = (Gg.wifiIps || []).filter(x => x.ip !== String(body.geo.removeWifi));
          if (Gg.on && (Gg.lat == null || Gg.lng == null)) throw new Error('Tap the map to place the pin on your restaurant first');
          r.geo = Gg;
        }
        if (body.games && typeof body.games === 'object') {
          const Gm = Object.assign({}, GAMES_DEFAULT, r.games || {});
          if (body.games.on != null) Gm.on = !!body.games.on;
          if (body.games.reward != null) Gm.reward = str(body.games.reward, 80);
          if (body.games.points != null) Gm.points = Math.min(100000, Math.max(0, Math.round(Number(body.games.points) || 0)));
          r.games = Gm;
        }
        if (body.display && typeof body.display === 'object') {
          const D = Object.assign({}, DISPLAY_DEFAULT, r.display || {});
          for (const k of ['on', 'board', 'wifi', 'offers', 'menuQr', 'sound']) if (body.display[k] != null) D[k] = !!body.display[k];
          if (body.display.welcome != null) D.welcome = str(body.display.welcome, 120);
          if (!D.key) D.key = crypto.randomBytes(12).toString('base64url');
          r.display = D;
        }
        if (body.kitchen && typeof body.kitchen === 'object') {
          const K = Object.assign({}, KITCHEN_DEFAULT, r.kitchen || {});
          for (const k of ['on', 'sound', 'readyShow']) if (body.kitchen[k] != null) K[k] = !!body.kitchen[k];
          if (!K.key) K.key = crypto.randomBytes(12).toString('base64url');
          r.kitchen = K;
        }
        if (body.socials) { r.socials = {}; for (const k of SOCIAL_KEYS) if (str(body.socials[k], 300)) r.socials[k] = str(body.socials[k], 300); }
      } catch (e) { return fail(res, 400, e.message); }
      save(); emit(r.id, 'settings', adminRestaurant(r));
      if (r.kitchen && !r.kitchen.on) closeKitchens(r.id); else emitKitchen(r.id, 'cfg', { cfg: kitchenCfg(r), accepting: r.acceptingOrders !== false, restaurant: { name: r.name, logo: r.logo || '', brandColor: r.brandColor || '#E4572E', slug: r.slug } });
      if (r.display && !r.display.on) closeDisplays(r.id); else if (displayStreams.has(r.id)) displayInfo(r, req).then(x => emitDisplay(r.id, 'info', x)).catch(() => {});
      return send(res, 200, adminRestaurant(r));
    }
    if (m === 'POST' && p === '/api/admin/password') {
      const viaGoogle = r.resetUntil && r.resetUntil > Date.now();
      if (!viaGoogle && !checkPassword(body.current || '', r.passwordHash)) return fail(res, 400, 'Current password is wrong');
      if (str(body.next).length < 6) return fail(res, 400, 'New password needs at least 6 characters');
      r.passwordHash = hashPassword(body.next); r.sessionVer = (r.sessionVer || 0) + 1; delete r.resetUntil; save();
      setCookie(res, 'vd_admin', sign(r.id + '|' + r.sessionVer));
      return send(res, 200, { ok: true });
    }
    return fail(res, 404, 'Not found');
  }

  // ===== platform (Veyra) =====
  if (m === 'POST' && p === '/api/platform/login') {
    const lk = 'plat|' + clientIp(req); if (tooMany(lk)) return fail(res, 429, 'Too many wrong tries. Please wait 10 minutes.'); // 1.0.20
    if (!checkPassword(body.password || '', db.config.platformHash)) { failCount(lk); return fail(res, 401, 'Wrong password'); }
    tries.delete(lk);
    setCookie(res, 'vd_platform', sign('platform|' + (db.config.platformVer || 0)));
    return send(res, 200, { ok: true });
  }
  if (p.startsWith('/api/platform/')) {
    if (!isPlatform(req)) return fail(res, 401, 'Please log in');
    if (m === 'GET' && p === '/api/platform/restaurants') {
      return send(res, 200, db.restaurants.map(r => ({
        ...publicRestaurant(r), createdAt: r.createdAt, email: r.email || '', ownerName: r.ownerName || '', ownerPhone: r.ownerPhone || '', access: access(r),
        tables: db.tables.filter(t => t.restaurantId === r.id).length,
        items: db.items.filter(i => i.restaurantId === r.id).length,
        orders: db.orders.filter(o => o.restaurantId === r.id).length,
      })));
    }
    if (m === 'POST' && p === '/api/platform/restaurants') {
      if (!str(body.name)) return fail(res, 400, 'Restaurant name is required');
      if (str(body.password).length < 6) return fail(res, 400, 'Password needs at least 6 characters');
      const r = newRestaurant(body);
      for (const name of ['Starters', 'Main Course', 'Desserts', 'Drinks']) db.categories.push({ id: id(), restaurantId: r.id, name, sort: db.categories.length });
      save(); return send(res, 201, publicRestaurant(r));
    }
    if (m === 'POST' && (mt = /^\/api\/platform\/restaurants\/([A-Za-z0-9]+)\/password$/.exec(p))) {
      const r = db.restaurants.find(x => x.id === mt[1]);
      if (!r) return fail(res, 404, 'Not found');
      if (str(body.password).length < 6) return fail(res, 400, 'Password needs at least 6 characters');
      r.passwordHash = hashPassword(body.password); r.sessionVer = (r.sessionVer || 0) + 1; save();
      return send(res, 200, { ok: true });
    }
    if (m === 'PUT' && (mt = /^\/api\/platform\/restaurants\/([A-Za-z0-9]+)$/.exec(p))) {
      const r = db.restaurants.find(x => x.id === mt[1]);
      if (!r) return fail(res, 404, 'Not found');
      if (body.poweredBy != null) r.poweredBy = !!body.poweredBy;
      if (body.extendTrialDays && r.plan !== 'lifetime' && !TERM_PLANS.includes(r.plan)) { const base = Math.max(Date.now(), Date.parse(r.trialEnds || 0) || 0); r.plan = 'trial'; r.trialEnds = new Date(base + Number(body.extendTrialDays) * DAY).toISOString(); }
      save(); return send(res, 200, publicRestaurant(r));
    }
    if (m === 'GET' && p === '/api/platform/email') { const c = (db.config && db.config.smtp) || {}; return send(res, 200, { host: c.host || '', port: c.port || 465, user: c.user || '', from: c.from || '', hasPass: !!c.pass, fromEnv: !!process.env.SMTP_HOST }); }
    if (m === 'POST' && p === '/api/platform/email') {
      const c = db.config.smtp || {}; const n = { host: str(body.host, 120), port: Number(body.port) || 465, user: str(body.user, 160), from: str(body.from, 200), pass: body.pass ? String(body.pass).replace(/\s+/g, '').slice(0, 200) : c.pass };
      if (!n.host) { delete db.config.smtp; save(); return send(res, 200, { ok: true, off: true }); }
      if (!n.user || !n.pass) return fail(res, 400, 'Email address and app password are needed');
      if (body.test) { try { await mailer.send(n, { to: str(body.test, 160), subject: 'Veyra Dine In test email', text: 'Email codes for password reset are working.' }); } catch (e) { return fail(res, 400, e.message); } }
      db.config.smtp = n; save(); return send(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/platform/razorpay') { const c = rzpCfg() || {}; return send(res, 200, { keyId: c.keyId || '', hasSecret: !!c.keySecret, hasWebhook: !!c.webhookSecret, mode: c.mode || '', fromEnv: !!c.fromEnv, webhookUrl: baseUrl(req) + '/api/razorpay/webhook', prices: PLANS }); }
    if (m === 'POST' && p === '/api/platform/razorpay') {
      const c = db.config.razorpay || {};
      const keyId = str(body.keyId, 60);
      if (!keyId) { delete db.config.razorpay; save(); return send(res, 200, { ok: true, off: true }); }
      if (!/^rzp_(test|live)_[A-Za-z0-9]{8,}$/.test(keyId)) return fail(res, 400, 'The Key ID starts with rzp_test_ or rzp_live_');
      const n = { keyId, keySecret: body.keySecret ? str(body.keySecret, 100) : (c.keyId === keyId ? c.keySecret : ''), webhookSecret: body.webhookSecret ? str(body.webhookSecret, 200) : c.webhookSecret || '' };
      if (!n.keySecret) return fail(res, 400, 'Paste the Key Secret too');
      try { await rzp.call(n, 'GET', '/v1/orders?count=1'); } catch (e) { return fail(res, e.status || 400, e.message); }
      db.config.razorpay = n; save(); return send(res, 200, { ok: true, mode: /^rzp_live_/.test(keyId) ? 'live' : 'test' });
    }
    if (m === 'POST' && (mt = /^\/api\/platform\/restaurants\/([A-Za-z0-9]+)\/payment$/.exec(p))) { // "Mark as paid": UPI, cash or bank transfer taken by hand
      const r = db.restaurants.find(x => x.id === mt[1]); if (!r) return fail(res, 404, 'Not found');
      const plan = str(body.plan, 20), why = payCheck(Object.assign({}, r, { suspended: false }), plan); if (why) return fail(res, 400, why);
      const amount = body.amount === '' || body.amount == null ? Number(PLANS[plan]) : money(body.amount);
      const method = ['upi', 'cash', 'bank transfer', 'cheque', 'other'].includes(str(body.method, 20).toLowerCase()) ? str(body.method, 20).toLowerCase() : 'upi';
      db.payments = db.payments || [];
      const pay = { id: id(12), rid: r.id, name: r.name, plan, amount, orderId: '', status: 'created', mode: 'manual', createdAt: now(), note: str(body.note, 200) };
      db.payments.push(pay);
      if (r.suspended) r.suspended = false;
      applyPayment(pay, { paymentId: str(body.reference, 80), method, via: 'manual' });
      return send(res, 200, { ok: true, payment: payView(pay), access: access(r), emailed: !!(smtpCfg() && r.email) });
    }
    if (m === 'POST' && (mt = /^\/api\/platform\/payments\/([A-Za-z0-9]+)\/undo$/.exec(p))) { // undo a "Mark as paid" made by mistake
      try { const r = undoManualPayment((db.payments || []).find(x => x.id === mt[1])); return send(res, 200, { ok: true, access: access(r) }); } catch (e) { return fail(res, e.status || 400, e.message); }
    }
    if (m === 'POST' && p === '/api/platform/razorpay/test') { // "Try a ₹1 payment": checks the live keys end to end, then refunds the ₹1
      const cfg = rzpCfg(); if (!cfg) return fail(res, 400, 'Save the Razorpay keys first');
      db.payments = db.payments || [];
      if (!body.razorpay_order_id) {
        let o; try { o = await rzp.call(cfg, 'POST', '/v1/orders', { amount: 100, currency: 'INR', receipt: 'selftest-' + id(8), notes: { purpose: 'Veyra Dine In ₹1 test, refunded automatically' } }); } catch (e) { return fail(res, e.status || 400, e.message); }
        db.payments.push({ id: id(12), rid: null, name: 'Test', plan: 'selftest', amount: 1, orderId: o.id, status: 'selftest', mode: cfg.mode, createdAt: now() }); save();
        return send(res, 200, { keyId: cfg.keyId, orderId: o.id, amount: 100, currency: 'INR', mode: cfg.mode, name: 'Veyra Dine In', description: '₹1 test payment (refunded automatically)' });
      }
      const t = db.payments.find(x => x.orderId === body.razorpay_order_id && x.plan === 'selftest');
      if (!t) return fail(res, 404, 'Test payment not found');
      if (!rzp.checkPayment(cfg, body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature)) return fail(res, 400, 'The payment signature did not match. Check that the Key Secret is right.');
      const pid = str(body.razorpay_payment_id, 60); t.paymentId = pid;
      let refunded = false, note = '';
      try {
        const pm = await rzp.call(cfg, 'GET', '/v1/payments/' + encodeURIComponent(pid));
        if (pm.status === 'authorized') await rzp.call(cfg, 'POST', '/v1/payments/' + encodeURIComponent(pid) + '/capture', { amount: 100, currency: 'INR' });
        const rf = await rzp.call(cfg, 'POST', '/v1/payments/' + encodeURIComponent(pid) + '/refund', { amount: 100 });
        refunded = !!rf.id; t.refundId = rf.id || '';
      } catch (e) { note = e.message; }
      t.checkedAt = now(); save();
      return send(res, 200, { ok: true, refunded, note, paymentId: pid, webhook: !!cfg.webhookSecret });
    }
    if (m === 'GET' && p === '/api/platform/payments') return send(res, 200, (db.payments || []).filter(x => x.status === 'paid' || url.searchParams.get('all')).sort((a, b) => (b.paidAt || b.createdAt).localeCompare(a.paidAt || a.createdAt)).slice(0, 500).map(x => ({ ...payView(x), restaurant: (db.restaurants.find(y => y.id === x.rid) || {}).name || x.name, slug: (db.restaurants.find(y => y.id === x.rid) || {}).slug || '' })));
    if (m === 'GET' && p === '/api/platform/google') return send(res, 200, { clientId: googleClientId(), fromEnv: !!process.env.GOOGLE_CLIENT_ID });
    if (m === 'POST' && p === '/api/platform/google') {
      const cid = str(body.clientId, 200);
      if (cid && !/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(cid)) return fail(res, 400, 'That does not look like a Google Client ID. It ends with .apps.googleusercontent.com');
      db.config.googleClientId = cid; save(); return send(res, 200, { ok: true, clientId: cid });
    }
    if (m === 'POST' && p === '/api/platform/password') {
      if (str(body.next).length < 8) return fail(res, 400, 'Use at least 8 characters');
      db.config.platformHash = hashPassword(body.next); delete db.config.platformFirstPassword;
      db.config.platformVer = (db.config.platformVer || 0) + 1; save();
      setCookie(res, 'vd_platform', sign('platform|' + db.config.platformVer));
      return send(res, 200, { ok: true });
    }
  }
  return fail(res, 404, 'Not found');
}

// Start the HTTP server. Used by `npm start` and by the Windows desktop app.
function start(port = PORT, host) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      handle(req, res).catch(err => { console.error(err); if (!res.headersSent) fail(res, 500, 'Something went wrong'); });
    });
    srv.once('error', reject);
    srv.listen(port, host, () => resolve(srv));
  });
}

module.exports = { db, save, saveNow, newRestaurant, id, hashPassword, sign, start, lanAddresses, access, sendReminders };

if (require.main === module) {
  start().then(() => {
    console.log(`\n  Veyra Dine In is running.\n`);
    console.log(`  On this computer:   http://localhost:${PORT}`);
    for (const ip of lanAddresses()) console.log(`  On your Wi-Fi:      http://${ip}:${PORT}   <- open the admin with this so table QR codes work on phones`);
    if (db.config.platformFirstPassword) console.log(`\n  Platform login (/platform) password: ${db.config.platformFirstPassword}\n  Change it after you log in.`);
    console.log('');
  });
}
