/* Veyra Academy marketplace (1.13.0): ten ways the platform earns beyond the plan price.
   1 Parent discovery + trial booking (free leads each month, then paid lead packs; featured spots)
   2 Bulk kit store (partners like sports shops; Veyra earns a commission the partner pays)
   3 Coach jobs (optional post / featured fee)          4 Certified coach courses (paid or free, certificate)
   5 Ground booking (academies rent out free slots; Veyra fee % on each booking)
   6 Event tickets (academy's own events; Veyra fee per paid ticket)
   7 Sponsorship matching (brands pay a matching fee)  8 Scout profiles (only with a parent's consent; scouts are approved by HQ and buy a pass)
   9 Sports cover referrals (licensed insurer partner only; Veyra never sells insurance)  10 Anonymous data reports (groups under 5 hidden)
   Money rules: Veyra's own fees are paid online by Razorpay (notes.product = 'market'). Money for a ground or a ticket goes straight
   to the academy's UPI ID, like parent fees; Veyra never holds anyone else's money. Academies settle Veyra fees from the app.
   Storage: lib/store.js (data/market/*.json), never db.json, so this can move to a real database without touching the academy data. */
const path = require('path'), crypto = require('crypto'), fs = require('fs');
const { Store } = require('./store.js');
const Pages = require('./market-pages.js');

let X = null, S = null, PG = null;
const DAY = 864e5;
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 200);
const txt = (v, n) => String(v == null ? '' : v).replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, n || 2000);
const int = (v, lo, hi) => { const n = Math.round(Number(String(v == null ? '' : v).replace(/[^\d.-]/g, ''))); if (!Number.isFinite(n) || String(v).trim() === '') return null; return Math.min(hi == null ? 1e9 : hi, Math.max(lo || 0, n)); };
const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const okPhone = p => /^\+?[\d][\d\s-]{7,16}$/.test(p);
const err = (m, c) => { throw Object.assign(new Error(m), { code: c || 400 }); };
const need = (v, m) => v ? v : err(m);
const httpsUrl = u => { u = str(u, 400); if (!u) return ''; try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch (_) { return ''; } };
const inr = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const tok = () => crypto.randomBytes(18).toString('base64url');
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code8 = () => Array.from(crypto.randomBytes(8), b => CODE[b % CODE.length]).join('');
const kebab = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const ckey = c => String(c || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && !isNaN(Date.parse(d));
const isTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '');
const istNow = () => new Date(Date.now() + 19800000);
const today = () => istNow().toISOString().slice(0, 10);
const thisMonth = () => today().slice(0, 7);
const round5 = n => n < 5 ? '<5' : n < 20 ? n + '' : n < 50 ? '20+' : n < 100 ? '50+' : n < 200 ? '100+' : n < 500 ? '200+' : '500+';

/* ---------- settings (HQ › Marketplace › Settings) ---------- */
const DEF = {
  on: { find: true, kit: true, jobs: true, courses: true, grounds: true, events: true, sponsor: true, scouts: true, insurance: false, reports: true },
  price: { leadFree: 10, leadPackN: 10, leadPack: 299, feat7: 299, feat30: 899, jobPost: 0, jobFeat: 199, ticketFee: 10, groundPct: 5, scoutPass: 999, premium: 299, matchFee: 499, kitPct: 7 },
  insurance: { partner: '', email: '', reg: '', note: '' }
};
function cfg() { const d = S.doc('settings') || {}; return { on: Object.assign({}, DEF.on, d.on || {}), price: Object.assign({}, DEF.price, d.price || {}), insurance: Object.assign({}, DEF.insurance, d.insurance || {}) }; }
const on = k => cfg().on[k];
const needOn = k => on(k) || err('This is switched off right now.', 404);

/* ---------- academies ---------- */
const DB = () => X.db();
const acOf = id => X.own(DB().academies, id);
const ownerOf = ac => ac && DB().users[(ac.admins || [])[0]];
const parts = ac => String((ac && ac.place) || '').split(',').map(s => s.trim()).filter(Boolean);
const placeCity = ac => { const p = parts(ac); return p.length ? p[p.length - 1] : ''; };
const placeArea = ac => { const p = parts(ac); return p.length > 1 ? p[0] : ''; };
const sportsOf = ac => X.C.sportsUsed(ac);
const spName = (ac, k) => X.C.spName(ac, k);
const isLive = ac => !!ac && !ac.suspended && X.C.planActive(ac, Date.now());
const cityOf = ac => { const L = listing(ac); return (L && L.city) || placeCity(ac); };
const areaOf = ac => { const L = listing(ac); return (L && L.area) || placeArea(ac); };
const SPORTS = () => X.C.SPORT_ORDER.filter(k => k !== 'other').map(k => [k, X.C.SPORTS[k].name]);
function listing(ac, make) {
  let L = S.get('listings', 'l_' + ac.id);
  if (!L && make) L = S.put('listings', { id: 'l_' + ac.id, aid: ac.id, on: false, about: '', city: placeCity(ac), area: placeArea(ac), trial: { on: true, price: 0 }, credits: 0, used: {}, featured: [], views: 0, slug: kebab(ac.name + ' ' + placeCity(ac)) + '-' + ac.id.slice(-4).toLowerCase(), at: Date.now() });
  return L;
}
/* Find pictures (1.19.0): owner cover + up to 6 photos (DATA/market/photos/<id>.jpg), else a picture for the academy's sport (public/sport-img) */
const PHOTOS = () => path.join(X.DATA, 'market', 'photos');
const photoUrl = id => `/find-img/${id}.jpg`;
const sportImg = ac => { const k = (sportsOf(ac)[0]) || ac.sport || 'football'; return `/sport-img/${fs.existsSync(path.join(__dirname, '..', 'public', 'sport-img', k + '.jpg')) ? k : 'other'}.jpg`; };
const coverOf = ac => { const L = listing(ac) || {}; return L.cover ? photoUrl(L.cover) : sportImg(ac); };
function savePhoto(data) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(data || '')); if (!m) err('Pick a photo (JPG or PNG)');
  const buf = Buffer.from(m[1], 'base64'); if (buf[0] !== 0xff || buf[1] !== 0xd8) err('This file is not a photo we can use'); if (buf.length > 1.2e6) err('This photo is too big. Try a smaller one.');
  const id = crypto.randomBytes(10).toString('hex'); fs.mkdirSync(PHOTOS(), { recursive: true }); fs.writeFileSync(path.join(PHOTOS(), id + '.jpg'), buf); return id;
}
const dropPhoto = id => { try { if (/^[a-f0-9]{20}$/.test(id)) fs.unlinkSync(path.join(PHOTOS(), id + '.jpg')); } catch (_) {} };
function feed(ac, e) {
  ac.feed = ac.feed || []; ac.feed.unshift({ id: X.C.id('f'), at: Date.now(), by: 'Veyra', ico: e.ico || 'bell', title: e.title, sub: e.sub || '', href: e.href || {}, aud: e.aud || { roles: ['admin'] } });
  if (ac.feed.length > 400) ac.feed.length = 400; ac.v = (ac.v || 0) + 1; X.save(); X.ping(ac.id);
}
/* tell the academy: bell entry, phone notification to staff who turned them on, and an email to the owner */
const t12 = t => { if (!t) return ''; let h = +t.slice(0, 2); const m = t.slice(3, 5); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${m} ${ap}`; };
function pushTo(uids, role, e) { if (!uids.length) return; const tab = (e.href && e.href[role]) || 'home'; try { const r = X.push(uids, { title: e.title, body: e.sub || '', url: `${X.BASE}/#${role}-${tab}`, tag: 'mk-' + tab }); if (r && r.catch) r.catch(() => {}); } catch (_) {} }
function pushRoles(ac, roles, e) { roles.forEach(role => pushTo(DB().mem.filter(m => m.aid === ac.id && m.role === role).map(m => m.uid), role, e)); }
function tell(ac, roles, e, mailSubj, mailRows, btn) {
  feed(ac, Object.assign({}, e, { aud: { roles } }));
  pushRoles(ac, roles, e);
  const o = ownerOf(ac); if (o && mailSubj) X.mail(o.email, mailSubj, `Hi ${o.name},\n\n${e.title}\n${e.sub || ''}\n\n${(mailRows || []).map(r => r.join(': ')).join('\n')}\n\nOpen the app: ${X.BASE}/#admin-${(e.href && e.href.admin) || 'home'}`, html(e.title, X.escH(e.sub || ''), mailRows || [], btn || 'Open Veyra Academy', `${X.BASE}/#admin-${(e.href && e.href.admin) || 'home'}`));
}
function html(h, intro, rows, btn, url, foot) {
  const e = X.escH;
  return `<div style="font-family:Arial,sans-serif;max-width:540px;color:#14202e"><h2 style="margin:0 0 8px;color:#0B5EAA">${e(h)}</h2><p style="line-height:1.55">${intro}</p>`
    + (rows && rows.length ? `<table style="border-collapse:collapse;width:100%;font-size:14px">${rows.map(([a, b], i) => `<tr><td style="padding:6px 10px 6px 0;color:#5b6b7c;vertical-align:top;${i ? 'border-top:1px solid #eee' : ''}">${e(a)}</td><td style="padding:6px 0;font-weight:bold;${i ? 'border-top:1px solid #eee' : ''}">${e(b)}</td></tr>`).join('')}</table>` : '')
    + (btn ? `<p style="margin:18px 0"><a href="${e(url)}" style="display:inline-block;background:#0B5EAA;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${e(btn)}</a></p>` : '')
    + `<p style="color:#5b6b7c;font-size:13px">${foot || 'Questions? Reply to this email or write to marketing@veyracreatives.com.'}<br>Veyra Academy · Veyra Creative &amp; Digital Lab</p></div>`;
}
const mailTo = (to, subj, h, intro, rows, btn, url) => to && okEmail(to) ? X.mail(to, subj, `${h}\n\n${intro.replace(/<[^>]+>/g, '')}\n\n${(rows || []).map(r => r.join(': ')).join('\n')}${url ? '\n\n' + (btn || 'Open') + ': ' + url : ''}`, html(h, intro, rows, btn, url)) : Promise.resolve(false);

/* ---------- Veyra fees owed by an academy (tickets, ground bookings); unpaid for 30+ days pauses its public pages ---------- */
function charge(ac, kind, ref, amount, label) { amount = Math.round(amount); if (amount < 1) return; S.put('fees', { id: S.id('fe'), aid: ac.id, kind, ref, amount, label, at: Date.now(), paid: false }); }
const feesDue = aid => S.find('fees', f => f.aid === aid && !f.paid);
const paused = aid => feesDue(aid).some(f => Date.now() - f.at > 30 * DAY);

/* ---------- payments (Razorpay, Veyra's own fees only) ---------- */
async function order(kind, ref, amount, desc, meta, who) {
  const R = DB().hq.settings.razorpay; if (!R.keyId || !R.keySecret) err('Online payment is not switched on yet. Write to marketing@veyracreatives.com and we will help.');
  amount = Math.round(amount); if (!(amount >= 1)) err('Nothing to pay');
  const py = S.put('payments', { id: S.id('py'), kind, ref, amount, desc, meta: meta || {}, status: 'created', at: Date.now(), who: who ? { name: who.name || '', email: who.email || '' } : null });
  const o = await X.rzp('POST', '/orders', { amount: amount * 100, currency: 'INR', receipt: py.id, notes: { product: 'market', pid: py.id, kind } });
  py.orderId = o.id; S.save('payments');
  return { pay: { orderId: o.id, amount: o.amount, keyId: R.keyId, description: desc, name: (who && who.name) || '', email: (who && who.email) || '' } };
}
function captured(pid, paise, paymentId, orderId) {
  const py = S.get('payments', pid); if (!py) return null;
  if (py.status === 'paid') return py;
  if (orderId && py.orderId && py.orderId !== orderId) return null;
  if (Math.round(paise / 100) < py.amount) return null;
  py.status = 'paid'; py.paymentId = paymentId; py.paidAt = Date.now(); S.save('payments');
  try { py.result = apply(py) || {}; } catch (e) { py.result = { msg: 'Paid. ' + e.message }; console.error('market apply', e.message); }
  S.save('payments'); X.hqLog(`Marketplace: ${py.desc} · ${inr(py.amount)} paid`); X.save();
  return py;
}
async function verify(b) {
  const R = DB().hq.settings.razorpay; if (!R.keySecret) err('Online payment is not set up');
  const exp = crypto.createHmac('sha256', R.keySecret).update(String(b.razorpay_order_id) + '|' + String(b.razorpay_payment_id)).digest('hex');
  if (!X.safeEq(exp, b.razorpay_signature)) err('Payment could not be checked. If money left your account, write to marketing@veyracreatives.com.');
  const o = await X.rzp('GET', '/orders/' + encodeURIComponent(String(b.razorpay_order_id)));
  if (!o.notes || o.notes.product !== 'market') err('This is not a Veyra marketplace payment');
  const py = captured(o.notes.pid, o.amount, String(b.razorpay_payment_id), o.id); if (!py) err('Payment not found');
  return py;
}
/* what each paid thing unlocks */
function apply(py) {
  const P = cfg().price, m = py.meta || {};
  switch (py.kind) {
    case 'leads': { const ac = acOf(py.ref); const L = ac && listing(ac, true); if (!L) return {}; L.credits = (L.credits || 0) + (m.n || P.leadPackN); S.save('listings'); const opened = unlockWaiting(ac); return { msg: `${m.n || P.leadPackN} trial requests added${opened ? `. ${opened} waiting request${opened > 1 ? 's are' : ' is'} now open in Admissions.` : '.'}` }; }
    case 'featured': { const ac = acOf(py.ref); const L = ac && listing(ac, true); if (!L) return {}; const cur = (L.featured || []).find(f => f.sport === m.sport && f.until > Date.now()); if (cur) cur.until += m.days * DAY; else (L.featured = (L.featured || []).filter(f => f.until > Date.now())).push({ sport: m.sport, until: Date.now() + m.days * DAY }); S.save('listings'); return { msg: `Featured at the top of ${spName(ac, m.sport)} searches for ${m.days} days.` }; }
    case 'job': { const j = S.get('jobs', py.ref); if (!j) return {}; j.paid = true; if (j.status === 'unpaid') j.status = 'open'; S.save('jobs'); return { msg: 'Job is live on Veyra Coach Jobs.' }; }
    case 'jobfeat': { const j = S.get('jobs', py.ref); if (!j) return {}; j.featUntil = Math.max(Date.now(), j.featUntil || 0) + 14 * DAY; S.save('jobs'); return { msg: 'Job featured at the top for 14 days.' }; }
    case 'fees': { let n = 0; (m.ids || []).forEach(id => { const f = S.get('fees', id); if (f && !f.paid) { f.paid = true; f.paidAt = Date.now(); f.pay = py.id; n++; } }); S.save('fees'); return { msg: `Veyra fees paid (${n} item${n === 1 ? '' : 's'}). Thank you.` }; }
    case 'course': { const e = S.get('enrol', py.ref); if (!e) return {}; e.paid = true; S.save('enrol'); const c = S.get('courses', e.courseId) || {}; mailTo(e.email, `Your course: ${c.title}`, 'You are in', `Thank you, ${X.escH(e.name)}. Open your course any time from this link. Pass the quiz at the end to get your certificate.`, [['Course', c.title || ''], ['Paid', inr(py.amount)]], 'Start the course', `${X.BASE}/learn/${e.token}`); return { msg: 'Payment received. Your course is open.', go: `/learn/${e.token}` }; }
    case 'scoutpass': { const s = S.get('scouts', py.ref); if (!s) return {}; s.passUntil = Math.max(Date.now(), s.passUntil || 0) + 30 * DAY; S.save('scouts'); return { msg: 'Scout pass is on for 30 days.', go: `/scouts?t=${s.token}` }; }
    case 'premium': { const pr = S.get('profiles', py.ref); if (!pr) return {}; pr.premUntil = Math.max(Date.now(), pr.premUntil || 0) + 365 * DAY; S.save('profiles'); const ac = acOf(pr.aid); if (ac) { ac.v = (ac.v || 0) + 1; X.ping(ac.id); } return { msg: 'Premium scout profile is on for one year.' }; }
    case 'match': { const d = S.get('sdeals', py.ref); if (!d) return {}; d.paid = true; d.status = 'sent'; S.save('sdeals'); sponsorSent(d); return { msg: 'Thank you. The academy has your details and will reply by email.' }; }
    case 'report': { const r = S.get('rsales', py.ref); if (!r) return {}; r.paid = true; S.save('rsales'); const rep = S.get('reports', r.reportId) || {}; mailTo(r.email, `Your report: ${rep.title}`, 'Your report is ready', 'Open it any time from this link. You can print it or save it as PDF.', [['Report', rep.title || ''], ['Paid', inr(py.amount)]], 'Open the report', `${X.BASE}/report/${r.token}`); return { msg: 'Payment received.', go: `/report/${r.token}` }; }
  }
  return {};
}

/* ================= 1. parent discovery + trial booking ================= */
function findList(q) {
  const sport = X.C.SPORTS[q.sport] && q.sport !== 'other' ? q.sport : '', city = ckey(q.city), text = ckey(q.q), now = Date.now();
  const out = [];
  for (const L of S.all('listings')) {
    if (!L.on) continue; const ac = acOf(L.aid); if (!isLive(ac) || !ac.batches.length || paused(ac.id)) continue;
    const sp = sportsOf(ac); if (sport && !sp.includes(sport)) continue;
    const c = ckey(L.city || placeCity(ac)), a = ckey(L.area || placeArea(ac));
    if (city && !(c.includes(city) || a.includes(city) || city.includes(c) && c)) continue;
    if (text && !ckey(ac.name + ' ' + a + ' ' + c + ' ' + sp.map(k => spName(ac, k)).join(' ')).includes(text)) continue;
    const feat = (L.featured || []).some(f => f.until > now && (!sport || f.sport === sport));
    out.push({ L, ac, feat, sp });
  }
  const seed = today(); const h = s => { let x = 0; for (const ch of seed + s) x = (x * 31 + ch.charCodeAt(0)) | 0; return x; };
  out.sort((a, b) => (b.feat - a.feat) || (h(a.ac.id) - h(b.ac.id))); // fair daily shuffle after featured
  if (sport || city) { const st = S.doc('stats') || { search: {} }; const m = thisMonth(); const k = (sport || '*') + '|' + (city || '*'); st.search[m] = st.search[m] || {}; st.search[m][k] = (st.search[m][k] || 0) + 1; S.setDoc('stats', st); }
  return out;
}
function acPublic(ac) {
  const L = listing(ac) || {}; const G = new Map(ac.grounds.map(g => [g.id, g]));
  return { id: ac.id, name: ac.name, logo: X.logoUrl ? X.logoUrl(ac) : '', cover: L.cover ? photoUrl(L.cover) : sportImg(ac), ownCover: !!L.cover, photos: (L.photos || []).map(photoUrl), slug: L.slug, about: L.about || '', city: cityOf(ac), area: areaOf(ac), sports: sportsOf(ac).map(k => [k, spName(ac, k)]), trial: L.trial || { on: true, price: 0 },
    batches: ac.batches.map(b => ({ id: b.id, name: b.name, sport: spName(ac, X.C.batchSport(ac, b.id)), sk: X.C.batchSport(ac, b.id), age: b.age || '', days: X.C.daysText ? X.C.daysText(b.days) : '', time: b.time, fee: b.fee, venue: (G.get(b.ground) || {}).name || '' })),
    venues: ac.grounds.map(g => ({ name: g.name, map: httpsUrl(g.map) })), players: round5(ac.players.filter(p => !p.left).length) };
}
function leadsUsed(L) { return (L.used || {})[thisMonth()] || 0; }
function deliverLead(ac, ld) {
  const b = ac.batches.find(x => x.id === ld.batch);
  ac.adm = ac.adm || []; ac.adm.push({ id: X.C.id('e'), n: ld.child || ('Trial for ' + ld.parent), age: ld.age, parent: ld.parent, phone: ld.phone, src: 'Veyra Find', fee: b ? b.fee : 0, s: 'trial', note: str(`${spName(ac, ld.sport)}${b ? ' · ' + b.name : ''} · ${ld.email}${ld.when ? ' · prefers ' + ld.when : ''}${ld.note ? ' · ' + ld.note : ''}`, 200), at: Date.now(), trial: ld.when || '' });
  ld.status = 'sent'; ld.sentAt = Date.now(); S.save('leads');
  tell(ac, ['admin', 'manager'], { ico: 'board', title: `New trial request: ${ld.child || ld.parent}`, sub: `${spName(ac, ld.sport)} · age ${ld.age || '?'} · from Veyra Find`, href: { admin: 'admissions', manager: 'admissions' } },
    `New trial request from Veyra Find: ${ld.child || ld.parent}`, [['Sport', spName(ac, ld.sport)], ['Batch', b ? b.name : 'Any'], ['Child', `${ld.child || '-'} (age ${ld.age || '?'})`], ['Parent', ld.parent], ['Phone', ld.phone], ['Email', ld.email], ['Prefers', ld.when || '-'], ['Note', ld.note || '-']], 'Open Admissions');
}
function unlockWaiting(ac) {
  const L = listing(ac, true); let n = 0;
  S.find('leads', l => l.aid === ac.id && l.status === 'locked').sort((a, b) => a.at - b.at).forEach(l => { if ((L.credits || 0) > 0) { L.credits--; deliverLead(ac, l); n++; } });
  S.save('listings'); return n;
}
function trialRequest(b) {
  needOn('find'); const ac = acOf(b.aid); const L = ac && listing(ac);
  if (!L || !L.on || !isLive(ac) || paused(ac.id)) err('This academy is not taking trial requests right now.');
  if (L.trial && L.trial.on === false) err('This academy is not taking trial requests right now.');
  const sp = sportsOf(ac); const sport = sp.includes(b.sport) ? b.sport : sp[0];
  const ld = { id: S.id('ld'), aid: ac.id, at: Date.now(), sport, batch: ac.batches.some(x => x.id === b.batch) ? b.batch : '', parent: need(str(b.parent, 60), 'Add your name'), phone: str(b.phone, 20), email: str(b.email, 120).toLowerCase(),
    child: str(b.child, 30).split(' ')[0], age: str(int(b.age, 2, 60) || '', 3), when: str(b.when, 60), note: str(b.note, 200), status: 'new' };
  if (!okPhone(ld.phone)) err('Add a phone number the academy can call'); if (!okEmail(ld.email)) err('Add your email');
  if (!b.consent) err('Tick the box so we can share your details with this academy');
  if (S.find('leads', l => l.aid === ac.id && l.email === ld.email && Date.now() - l.at < 2 * DAY).length) err('You already asked this academy for a trial. They will contact you soon.');
  S.put('leads', ld); const P = cfg().price; const used = leadsUsed(L);
  L.used = L.used || {}; L.used[thisMonth()] = used + 1;
  if (used < P.leadFree) deliverLead(ac, ld);
  else if ((L.credits || 0) > 0) { L.credits--; deliverLead(ac, ld); }
  else { ld.status = 'locked'; S.save('leads'); tell(ac, ['admin'], { ico: 'board', title: 'A parent asked for a trial', sub: `${spName(ac, sport)} · age ${ld.age || '?'}. Open it in Get new parents.`, href: { admin: 'find' } }, 'A parent asked your academy for a trial', [['Sport', spName(ac, sport)], ['Child age', ld.age || '?'], ['Free requests this month', `${P.leadFree} used`]], 'Open the request'); }
  S.save('listings');
  mailTo(ld.email, `Trial request sent to ${ac.name}`, 'Your trial request is sent', `${X.escH(ac.name)} will call or message you to fix the day. If you do not hear back in 2 days, reply to this email and we will help.`, [['Academy', ac.name], ['Sport', spName(ac, sport)], ['Area', [areaOf(ac), cityOf(ac)].filter(Boolean).join(', ')]], 'See more academies', `${X.BASE}/find?sport=${sport}&city=${encodeURIComponent(cityOf(ac))}`);
  return { msg: `Sent. ${ac.name} will contact you soon. We emailed you a copy.` };
}

/* ================= 2. bulk kit store ================= */
const tierPrice = (pr, qty) => { let p = pr.price; (pr.tiers || []).forEach(t => { if (qty >= t.min && t.price < p) p = t.price; }); return p; };
const parseTiers = s => String(s || '').split(/[,;\n]/).map(x => x.match(/(\d+)\s*\+?\s*[:=@]\s*₹?\s*(\d+)/)).filter(Boolean).map(m => ({ min: +m[1], price: +m[2] })).sort((a, b) => a.min - b.min).slice(0, 6);
function kitFor(ac) {
  const sp = sportsOf(ac), now = Date.now(), city = ckey(cityOf(ac));
  const partners = new Map(S.find('partners', p => p.on).filter(p => !p.cities || !city || ckey(p.cities).split(' ').some(w => w && city.includes(w)) || /all india|india/i.test(p.cities)).map(p => [p.id, p]));
  return S.find('products', x => x.on && partners.has(x.partnerId) && (!x.sport || sp.includes(x.sport))).map(x => ({ id: x.id, name: x.name, sport: x.sport ? spName(ac, x.sport) : 'All sports', img: x.img, desc: x.desc, mrp: x.mrp, price: x.price, tiers: x.tiers || [], minQty: x.minQty || 1, sizes: x.sizes || '', partner: partners.get(x.partnerId).name, deal: x.deal && (!x.dealUntil || x.dealUntil >= today()) ? x.deal : '', dealUntil: x.dealUntil || '' }))
    .sort((a, b) => (!!b.deal - !!a.deal) || a.name.localeCompare(b.name));
}
function kitOrder(ac, ctx, b) {
  needOn('kit'); const items = (Array.isArray(b.items) ? b.items : []).slice(0, 60); if (!items.length) err('Add something to the order first');
  const addr = need(str(b.address, 300), 'Add the delivery address'); const phone = str(b.phone, 20); if (!okPhone(phone)) err('Add a phone number for delivery');
  const byP = new Map();
  for (const it of items) { const pr = S.get('products', it.pid); if (!pr || !pr.on) err('Something in the order is no longer sold. Refresh the page.'); const qty = int(it.qty, 1, 5000) || 0; if (qty < (pr.minQty || 1)) err(`${pr.name}: order at least ${pr.minQty}`);
    const l = byP.get(pr.partnerId) || []; l.push({ pid: pr.id, name: pr.name, size: str(it.size, 20), qty, price: tierPrice(pr, qty) }); byP.set(pr.partnerId, l); }
  const made = [];
  for (const [pid, lines] of byP) {
    const pa = S.get('partners', pid); if (!pa) continue; const total = lines.reduce((t, l) => t + l.qty * l.price, 0); const pct = pa.pct != null ? pa.pct : cfg().price.kitPct;
    const o = S.put('orders', { id: S.id('or'), no: 'VK-' + code8().slice(0, 6), aid: ac.id, academy: ac.name, partnerId: pid, lines, total, pct, commission: Math.round(total * pct / 100), status: 'placed', address: addr, contact: str(b.contact, 60) || ctx.name, phone, note: str(b.note, 300), at: Date.now(), by: ctx.name, log: [{ at: Date.now(), s: 'placed', by: ctx.name }] });
    made.push(o);
    mailTo(pa.email, `New Veyra Academy order ${o.no} from ${ac.name}`, `New order ${o.no}`, `${X.escH(ac.name)} placed a bulk order. Please confirm it and send your invoice to the academy. Payment is between you and the academy.`, lines.map(l => [`${l.name}${l.size ? ' (' + l.size + ')' : ''}`, `${l.qty} × ${inr(l.price)}`]).concat([['Total', inr(total)], ['Deliver to', addr], ['Contact', `${o.contact} · ${phone}`]]), 'Open your partner page', `${X.BASE}/partner/${pa.token}`);
  }
  feed(ac, { ico: 'gift', title: `Kit order placed (${made.length})`, sub: made.map(o => o.no + ' · ' + inr(o.total)).join(', '), aud: { roles: ['admin', 'manager'] }, href: { admin: 'store', manager: 'store' } });
  return { msg: `Order sent to ${made.length} partner${made.length > 1 ? 's' : ''}. They confirm by email and send you the invoice.` };
}
function orderView(o) { const pa = S.get('partners', o.partnerId) || {}; return Object.assign({}, o, { partner: pa.name || '' }); }

/* ================= 3. coach jobs ================= */
const jobPublic = j => { const ac = acOf(j.aid); return { id: j.id, title: j.title, sport: ac ? spName(ac, j.sport) : j.sport, sk: j.sport, role: j.role, city: j.city, area: j.area, pay: j.pay, type: j.type, timings: j.timings, desc: j.desc, academy: ac ? ac.name : '', at: j.at, feat: (j.featUntil || 0) > Date.now() }; };
const jobsOpen = () => S.find('jobs', j => j.status === 'open' && (j.until || 0) > Date.now()).filter(j => isLive(acOf(j.aid)));
// A coaching certificate is the ONE mandatory proof in Veyra Academy (user, 2026-12-06): every application carries either
// a photo/PDF of a coaching certificate or licence, or a Veyra course certificate number (checked automatically).
// Only the academy's admin can open the file (/api/mk/cert/<application id>).
const CERT_DIR = () => path.join(X.DATA, 'market', 'certs');
function jobApply(b) {
  needOn('jobs'); const j = S.get('jobs', b.jobId); if (!j || j.status !== 'open') err('This job is closed.');
  const a = { id: S.id('ap'), jobId: j.id, aid: j.aid, name: need(str(b.name, 60), 'Add your name'), email: str(b.email, 120).toLowerCase(), phone: str(b.phone, 20), exp: str(b.exp, 40), certs: str(b.certs, 200), msg: txt(b.msg, 1000), status: 'new', at: Date.now() };
  if (!okEmail(a.email)) err('Add your email'); if (!okPhone(a.phone)) err('Add your phone number');
  const vac = str(b.vac, 20).toUpperCase().replace(/\s/g, ''); let en = null, buf = null;
  if (vac) { en = S.one('enrol', x => x.certId === vac); if (!en) err('That Veyra certificate number was not found. Check it on your certificate page, or upload a photo of your certificate.'); }
  if (b.certData) {
    if (!/^(image\/(png|jpe?g|webp|heic)|application\/pdf)$/.test(b.certType || '')) err('Upload the certificate as a photo or a PDF');
    buf = Buffer.from(String(b.certData), 'base64'); if (!buf.length) err('That certificate file is empty'); if (buf.length > 4 * 1024 * 1024) err('Please pick a certificate file under 4 MB');
  }
  if (!buf && !en) err('Add your coaching certificate: upload a photo or PDF of it (or type your Veyra certificate number).');
  if (!b.consent) err('Tick the box to share your details with this academy');
  if (S.find('apps', x => x.jobId === j.id && x.email === a.email).length) err('You already applied for this job.');
  if (buf) { fs.mkdirSync(CERT_DIR(), { recursive: true }); fs.writeFileSync(path.join(CERT_DIR(), a.id), buf); a.cert = { type: b.certType, name: str(b.certName, 80) || 'certificate', size: buf.length }; }
  if (en) { const c = S.get('courses', en.courseId); a.vac = { id: vac, course: c ? c.title : 'Veyra course', name: en.name, score: en.score || 0 }; }
  const certLine = [a.cert ? 'Certificate file attached (open it in the app)' : '', a.vac ? `Veyra certificate ${a.vac.id} (${a.vac.course}), checked` : '', a.certs].filter(Boolean).join(' · ');
  S.put('apps', a); const ac = acOf(j.aid);
  tell(ac, ['admin'], { ico: 'whistle', title: `New coach application: ${a.name}`, sub: `${j.title} · ${a.exp || 'experience not given'}`, href: { admin: 'hire' } }, `New application for ${j.title}: ${a.name}`, [['Name', a.name], ['Email', a.email], ['Phone', a.phone], ['Experience', a.exp], ['Certificate', certLine], ['Message', a.msg]], 'See applicants');
  mailTo(a.email, `Application sent: ${j.title}`, 'Application sent', `${X.escH(ac.name)} has your application and your certificate. They reply directly if they want to talk.`, [['Job', j.title], ['Academy', ac.name], ['City', j.city]], a.vac ? 'See more courses' : 'Get a Veyra coaching certificate', `${X.BASE}/courses`);
  return { msg: 'Application sent with your certificate. The academy will contact you if it is a fit.' };
}

/* ================= 4. coach courses ================= */
function parseLessons(s) { const out = []; let cur = null; String(s || '').replace(/\r/g, '').split('\n').forEach(line => { const m = line.match(/^##\s*(.+)/); if (m) { cur = { title: str(m[1], 120), text: '', video: '' }; out.push(cur); return; } if (!cur) return; const v = line.match(/^video:\s*(\S+)/i); if (v) { cur.video = httpsUrl(v[1]); return; } cur.text += line + '\n'; }); out.forEach(l => { l.text = txt(l.text, 6000); }); return out.slice(0, 40); }
function parseQuiz(s) { const out = []; let cur = null; String(s || '').replace(/\r/g, '').split('\n').forEach(line => { const q = line.match(/^Q:\s*(.+)/i); if (q) { cur = { q: str(q[1], 300), opts: [], a: -1 }; out.push(cur); return; } const o = line.match(/^\s*([-*])\s*(.+)/); if (o && cur) { if (o[1] === '*') cur.a = cur.opts.length; cur.opts.push(str(o[2], 200)); } }); return out.filter(x => x.opts.length >= 2 && x.a >= 0).slice(0, 40); }
const lessonsText = c => (c.lessons || []).map(l => `## ${l.title}\n${l.video ? 'video: ' + l.video + '\n' : ''}${l.text}`).join('\n\n');
const quizText = c => (c.quiz || []).map(q => `Q: ${q.q}\n${q.opts.map((o, i) => (i === q.a ? '* ' : '- ') + o).join('\n')}`).join('\n\n');
function seedCourses() {
  if (S.all('courses').length) return;
  S.put('courses', { id: 'co_safe', title: 'Safe and fun sessions for young players', sport: '', level: 'Starter', price: 0, pass: 70, on: true, at: Date.now(), mins: 40,
    desc: 'A short starter course for every coach: plan a session, keep children safe, and keep them coming back. Free, with a Veyra Academy certificate of completion.',
    lessons: parseLessons(`## Plan before you arrive
Write down the goal of the session, three activities and how long each takes. Keep a short warm-up, a main part and a cool-down. Check the ground or court for stones, wet patches and broken equipment before children arrive.
## Warm-up and cool-down
Start with 8 to 10 minutes of easy movement: jogging, skipping, side steps and dynamic stretches that match your sport. End with slow movement and light stretches. Give water breaks every 15 to 20 minutes, more in hot weather.
## Keep every child moving
Long queues kill interest. Use small groups, more balls or targets, and short turns. Change the activity before boredom sets in. Praise effort and name the exact thing done well.
## Safety and safeguarding basics
Know each child's medical notes and emergency contact. Keep a first-aid kit at the session. Never be alone and out of sight with one child. Use the academy's group channels, not private chats, to talk to children. Report any worry to the academy head the same day.
## After the session
Note attendance and one line per child on what to work on. Tell parents about injuries the same day. In Veyra Academy, mark attendance and progress so parents see it.`),
    quiz: parseQuiz(`Q: How often should children get a water break in normal weather?
- Only at the end
* Every 15 to 20 minutes
- Once an hour
Q: What is the best way to keep every child engaged?
- One long queue so you can watch each child
* Small groups, more equipment and short turns
- Let the best players play while others watch
Q: A child gets hurt at practice. When should the parents know?
* The same day
- At the next fee reminder
- Only if it is serious
Q: Which is a safe way to message players?
- Private chats with one child
* The academy's group channels, with parents included
- Social media DMs
Q: What should a session plan have?
- Only the main game
* A goal, a warm-up, a main part and a cool-down
- Nothing, coaches should improvise`) });
}
const coursePublic = c => ({ id: c.id, title: c.title, sport: c.sport && X.C.SPORTS[c.sport] ? X.C.SPORTS[c.sport].name : 'All sports', sk: c.sport, level: c.level, price: c.price, desc: c.desc, lessons: (c.lessons || []).map(l => l.title), nq: (c.quiz || []).length, pass: c.pass, mins: c.mins || 0 });
async function enrol(b) {
  needOn('courses'); const c = S.get('courses', b.courseId); if (!c || !c.on) err('This course is not open right now.');
  const name = need(str(b.name, 60), 'Add your full name (it goes on the certificate)'), email = str(b.email, 120).toLowerCase(); if (!okEmail(email)) err('Add your email');
  let e = S.one('enrol', x => x.courseId === c.id && x.email === email);
  if (e && (e.paid || !c.price)) { mailTo(email, `Your course: ${c.title}`, 'Your course link', 'Here is your link again.', [['Course', c.title]], 'Open the course', `${X.BASE}/learn/${e.token}`); return { msg: 'You already have this course. We emailed your link again.', go: `/learn/${e.token}` }; }
  if (!e) e = S.put('enrol', { id: S.id('en'), courseId: c.id, name, email, token: tok(), paid: !c.price, at: Date.now(), tries: 0 });
  if (!c.price) { mailTo(email, `Your course: ${c.title}`, 'You are in', 'Open your course any time from this link. Pass the quiz at the end to get your certificate.', [['Course', c.title]], 'Start the course', `${X.BASE}/learn/${e.token}`); return { msg: 'You are in.', go: `/learn/${e.token}` }; }
  return order('course', e.id, c.price, `Course: ${c.title}`, {}, { name, email });
}
function quiz(b) {
  const e = S.one('enrol', x => x.token === String(b.token || '')); if (!e || !e.paid) err('Course link not valid', 404); const c = S.get('courses', e.courseId) || err('Course not found', 404);
  if ((e.tries || 0) >= 10) err('Too many tries. Write to marketing@veyracreatives.com.');
  const ans = b.answers || {}; let ok = 0; (c.quiz || []).forEach((q, i) => { if (+ans[i] === q.a) ok++; });
  const score = c.quiz.length ? Math.round(ok * 100 / c.quiz.length) : 100; e.tries = (e.tries || 0) + 1; e.score = Math.max(e.score || 0, score);
  if (score >= (c.pass || 70) && !e.certId) { e.certId = 'VAC-' + code8(); e.passedAt = Date.now(); mailTo(e.email, `Certificate: ${c.title}`, 'Well done, you passed', `You scored ${score}%. Your certificate has its own page anyone can check.`, [['Course', c.title], ['Certificate no.', e.certId]], 'Open your certificate', `${X.BASE}/cert/${e.certId}`); }
  S.save('enrol');
  return score >= (c.pass || 70) ? { msg: `You scored ${score}%. You passed!`, go: `/cert/${e.certId}` } : { msg: `You scored ${score}%. You need ${c.pass || 70}% to pass. Read the lessons again and retry.` };
}

/* ================= 5. ground booking (academies rent out free slots) ================= */
const gHours = (g, date) => { const out = []; if (!g.days.includes(new Date(date + 'T00:00:00Z').getUTCDay())) return out; for (let h = +g.open.slice(0, 2); h < +g.close.slice(0, 2); h++) out.push(String(h).padStart(2, '0') + ':00'); return out; };
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
function gFree(r, date) {
  const ac = acOf(r.aid); if (!ac) return []; const g = ac.grounds.find(x => x.id === r.gid); if (!g) return [];
  const busy = []; ac.batches.filter(b => b.ground === g.id && X.C.isOn(b, date)).forEach(b => busy.push([mins(b.time), mins(b.time) + (b.mins || 60)]));
  (ac.bookings || []).filter(k => k.gid === g.id && k.date === date).forEach(k => busy.push([mins(k.time), mins(k.time) + 60]));
  S.find('gbook', k => k.rid === r.id && k.date === date && k.status !== 'cancelled').forEach(k => busy.push([mins(k.time), mins(k.time) + 60 * k.hours]));
  const nowIst = istNow(), isToday = date === today(), nowM = nowIst.getUTCHours() * 60 + nowIst.getUTCMinutes();
  return gHours(r, date).filter(t => { const s = mins(t), e = s + 60; return !(isToday && s <= nowM + 30) && !busy.some(([a, b]) => s < b && a < e); });
}
const rentPublic = r => { const ac = acOf(r.aid) || {}; const g = (ac.grounds || []).find(x => x.id === r.gid) || {}; return { id: r.id, name: g.name || 'Ground', academy: ac.name, sport: r.sport && X.C.SPORTS[r.sport] ? spName(ac, r.sport) : 'Any sport', sk: r.sport, price: r.price, open: r.open, close: r.close, days: r.days, desc: r.desc, address: r.address, map: httpsUrl(r.map || g.map), city: cityOf(ac), area: areaOf(ac), upi: !!ac.upi }; };
const rentsOpen = () => S.find('rents', r => r.on).filter(r => { const ac = acOf(r.aid); return isLive(ac) && !paused(r.aid) && ac.grounds.some(g => g.id === r.gid); });
function gBook(b) {
  needOn('grounds'); const r = S.get('rents', b.rid); if (!r || !r.on) err('This ground is not taking bookings.'); const ac = acOf(r.aid); if (!isLive(ac) || paused(ac.id)) err('This ground is not taking bookings.');
  if (!isDate(b.date) || b.date < today() || b.date > new Date(Date.now() + 60 * DAY).toISOString().slice(0, 10)) err('Pick a date in the next 60 days');
  const hours = int(b.hours, 1, 4) || 1; const free = gFree(r, b.date); if (!isTime(b.time)) err('Pick a time');
  for (let i = 0; i < hours; i++) if (!free.includes(String(+b.time.slice(0, 2) + i).padStart(2, '0') + ':00')) err('That time is not free any more. Pick another slot.');
  const k = { id: S.id('gb'), code: code8(), rid: r.id, aid: ac.id, gid: r.gid, date: b.date, time: b.time, hours, name: need(str(b.name, 60), 'Add your name'), phone: str(b.phone, 20), email: str(b.email, 120).toLowerCase(), team: str(b.team, 60), amount: r.price * hours, status: 'requested', at: Date.now() };
  if (!okPhone(k.phone)) err('Add your phone number'); if (!okEmail(k.email)) err('Add your email');
  S.put('gbook', k); const g = ac.grounds.find(x => x.id === r.gid) || {};
  tell(ac, ['admin', 'manager'], { ico: 'pin', title: `Ground booking request: ${g.name}`, sub: `${k.date} at ${k.time} for ${hours} h · ${k.name}${k.team ? ' (' + k.team + ')' : ''} · ${inr(k.amount)}`, href: { admin: 'rent', manager: 'rent' } }, `Booking request for ${g.name}`, [['When', `${k.date}, ${k.time}, ${hours} hour${hours > 1 ? 's' : ''}`], ['Who', `${k.name} · ${k.phone} · ${k.email}`], ['Team', k.team || '-'], ['Amount', inr(k.amount)]], 'Confirm or decline');
  mailTo(k.email, `Booking request: ${g.name}, ${k.date}`, 'Booking requested', ac.upi ? `Pay ${inr(k.amount)} to the academy by UPI and add the transaction ID on your booking page. The academy then confirms it.` : 'The academy will confirm your slot. You pay at the ground.', [['Ground', `${g.name}, ${ac.name}`], ['When', `${k.date} at ${k.time} (${hours} h)`], ['Amount', inr(k.amount)], ['Booking code', k.code]], 'Open your booking', `${X.BASE}/booking/${k.code}`);
  return { msg: 'Requested.', go: `/booking/${k.code}` };
}

/* ================= 6. event tickets ================= */
const evPublic = e => { const ac = acOf(e.aid) || {}; return { id: e.id, title: e.title, sport: e.sport && X.C.SPORTS[e.sport] ? spName(ac, e.sport) : 'Sports', sk: e.sport, date: e.date, time: e.time, venue: e.venue, map: httpsUrl(e.map), desc: e.desc, academy: ac.name, city: cityOf(ac), area: areaOf(ac), types: e.types.map(t => ({ id: t.id, name: t.name, price: t.price, left: Math.max(0, t.qty - sold(e, t.id)) })), upi: !!ac.upi }; };
const sold = (e, tid) => S.find('tickets', t => t.eventId === e.id && t.typeId === tid && t.status !== 'cancelled').reduce((n, t) => n + t.qty, 0);
const eventsOpen = () => S.find('events', e => e.on && e.date >= today()).filter(e => isLive(acOf(e.aid)) && !paused(e.aid));
function buyTicket(b) {
  needOn('events'); const e = S.get('events', b.eventId); if (!e || !e.on || e.date < today()) err('Tickets for this event are closed.'); const ac = acOf(e.aid); if (!isLive(ac) || paused(ac.id)) err('Tickets for this event are closed.');
  const ty = e.types.find(t => t.id === b.typeId) || err('Pick a ticket type'); const qty = int(b.qty, 1, 10) || 1; if (sold(e, ty.id) + qty > ty.qty) err('Not enough tickets left of this type');
  const t = { id: S.id('tk'), code: code8(), eventId: e.id, aid: ac.id, typeId: ty.id, type: ty.name, qty, price: ty.price, amount: ty.price * qty, name: need(str(b.name, 60), 'Add your name'), email: str(b.email, 120).toLowerCase(), phone: str(b.phone, 20), status: ty.price ? 'pending' : 'confirmed', at: Date.now() };
  if (!okEmail(t.email)) err('Add your email (your ticket goes there)'); if (t.phone && !okPhone(t.phone)) err('Check the phone number');
  S.put('tickets', t);
  if (!ty.price) { ticketMail(t, e, ac); feed(ac, { ico: 'trophy', title: `${qty} free ticket${qty > 1 ? 's' : ''}: ${e.title}`, sub: `${t.name}`, aud: { roles: ['admin', 'manager'] }, href: { admin: 'events', manager: 'events' } }); return { msg: 'Your ticket is ready.', go: `/ticket/${t.code}` }; }
  tell(ac, ['admin', 'manager'], { ico: 'trophy', title: `Ticket request: ${e.title}`, sub: `${qty} × ${ty.name} · ${t.name} · ${inr(t.amount)} by UPI`, href: { admin: 'events', manager: 'events' } }, null);
  mailTo(t.email, `Tickets requested: ${e.title}`, 'Almost done', ac.upi ? `Pay ${inr(t.amount)} to the academy by UPI and add the transaction ID on your ticket page. Your ticket is confirmed when the academy sees the payment.` : 'The academy will confirm your ticket.', [['Event', e.title], ['When', `${e.date} ${e.time}`], ['Tickets', `${qty} × ${ty.name}`], ['Amount', inr(t.amount)], ['Ticket code', t.code]], 'Open your ticket', `${X.BASE}/ticket/${t.code}`);
  return { msg: 'Requested.', go: `/ticket/${t.code}` };
}
function ticketMail(t, e, ac) { mailTo(t.email, `Your ticket: ${e.title}`, 'Your ticket is confirmed', 'Show this code at the gate. The academy scans or types it to let you in.', [['Event', e.title], ['When', `${e.date} ${e.time}`], ['Where', e.venue], ['Tickets', `${t.qty} × ${t.type}`], ['Ticket code', t.code]], 'Open your ticket', `${X.BASE}/ticket/${t.code}`); }
function utr(kind, b) {
  const col = kind === 'ticket' ? 'tickets' : 'gbook'; const x = S.one(col, k => k.code === String(b.code || '').toUpperCase()); if (!x) err('Not found', 404);
  if (!['pending', 'requested', 'paid'].includes(x.status)) err('This is already ' + x.status);
  const u = String(b.utr || '').replace(/\D/g, ''); if (u.length !== 12) err('The UPI transaction ID has 12 digits. Find it in your UPI app under the payment.');
  x.utr = u; x.status = 'paid'; x.utrAt = Date.now(); S.save(col);
  const ac = acOf(x.aid); if (ac) tell(ac, ['admin', 'manager'], { ico: 'upi', title: kind === 'ticket' ? 'Ticket paid by UPI: check it' : 'Ground booking paid by UPI: check it', sub: `${x.name} · ${inr(x.amount)} · UTR ${u}`, href: kind === 'ticket' ? { admin: 'events', manager: 'events' } : { admin: 'rent', manager: 'rent' } }, null);
  return { msg: 'Thank you. The academy will confirm once they see the payment.' };
}

/* ================= 7. sponsorship matching ================= */
const reach = ac => round5(ac.players.filter(p => !p.left).length);
const sponPublic = s => { const ac = acOf(s.aid) || {}; return { id: s.id, title: s.title, sport: s.sport && X.C.SPORTS[s.sport] ? spName(ac, s.sport) : 'All sports', sk: s.sport, what: s.what, price: s.price, desc: s.desc, academy: ac.name, city: cityOf(ac), area: areaOf(ac), reach: reach(ac), sports: (l => l.slice(0, 4).join(', ') + (l.length > 4 ? ' +' + (l.length - 4) + ' more' : ''))(sportsOf(ac).map(k => spName(ac, k))), at: s.at }; };
/* 1.22.1: some academies have no matching fee. Veyra HQ turns it off per academy (ac.freeMatch), or the server owner lists the
   academy's name or id, one per line, in DATA/free-sponsor.txt (read on each request, so no restart is needed). */
const freeList = () => { try { return fs.readFileSync(path.join(X.DATA, 'free-sponsor.txt'), 'utf8').split(/\r?\n/).map(x => x.trim().toLowerCase()).filter(Boolean); } catch (_) { return []; } };
const matchFeeFor = aid => { const ac = acOf(aid); if (ac && (ac.freeMatch || freeList().some(x => x === String(ac.name || '').trim().toLowerCase() || x === String(ac.id).toLowerCase()))) return 0; return cfg().price.matchFee; };
const sponsOpen = () => S.find('spons', s => s.on).filter(s => isLive(acOf(s.aid)));
async function sponsorInterest(b) {
  needOn('sponsor'); const s = S.get('spons', b.sid); if (!s || !s.on) err('This sponsorship is closed.');
  const d = { id: S.id('sd'), sid: s.id, aid: s.aid, brand: need(str(b.brand, 80), 'Add your brand name'), contact: need(str(b.contact, 60), 'Add your name'), email: str(b.email, 120).toLowerCase(), phone: str(b.phone, 20), budget: str(b.budget, 40), msg: txt(b.msg, 800), status: 'pending', at: Date.now() };
  if (!okEmail(d.email)) err('Add your work email'); S.put('sdeals', d);
  const fee = matchFeeFor(s.aid);
  if (!fee) { d.paid = true; d.status = 'sent'; S.save('sdeals'); sponsorSent(d); return { msg: 'Sent. The academy will reply by email.' }; }
  return order('match', d.id, fee, `Sponsorship match: ${s.title}`, {}, { name: d.contact, email: d.email });
}
function sponsorSent(d) {
  const s = S.get('spons', d.sid) || {}, ac = acOf(d.aid); if (!ac) return;
  tell(ac, ['admin'], { ico: 'star', title: `Sponsor interest: ${d.brand}`, sub: `${s.title}${d.budget ? ' · budget ' + d.budget : ''}`, href: { admin: 'sponsors' } }, `${d.brand} wants to sponsor your academy`, [['Brand', d.brand], ['For', s.title], ['Budget', d.budget || '-'], ['Message', d.msg || '-']], 'Accept or decline');
  mailTo(d.email, `Sent to ${ac.name}`, 'Your interest is with the academy', 'When the academy accepts, we email you their contact so you can close the deal.', [['Academy', ac.name], ['For', s.title]]);
}

/* ================= 8. scout profiles (parent consent only) ================= */
const CONSENT = 'I am the parent or guardian. I agree that Veyra Academy shows my child\'s first name, last initial, age group, sport, level, records, match stats, the coach\'s comment and what I add here to scouts and clubs approved by Veyra. No photo, school, phone, email or address is shown. Scouts can only reach me through the academy. I can switch this off any time and the profile disappears at once.';
function profileCard(pr, full) {
  const ac = acOf(pr.aid); if (!ac) return null; const pl = ac.players.find(p => p.id === pr.pid && !p.left); if (!pl) return null;
  const sk = X.C.batchSport(ac, pl.batch), sx = (X.C.SX || {})[sk] || {}; const t = today();
  let level = '', pos = '', bests = [], stats = {};
  try { const pf = ((ac.sx || {}).prof || {})[pl.id] || {}; if (sx.lv && pf.lv != null) level = `${sx.lw || 'Level'}: ${sx.lv[pf.lv] || ''}`; pos = pf.pos || ''; } catch (_) {}
  try { bests = Object.values(X.C.bests(ac, pl.id, sk)).slice(0, 6).map(b => [b.label, X.C.fmtVal ? X.C.fmtVal(b.best, b.unit) : String(b.best)]); } catch (_) {}
  try { const tt = X.C.statTotals(ac, pl.id); (sx.st || []).forEach(([k, l]) => { if (tt[k]) stats[l] = tt[k]; }); if (tt.mp) stats['Matches'] = tt.mp; } catch (_) {}
  const nm = String(pl.name || '').trim().split(/\s+/); const prem = (pr.premUntil || 0) > Date.now();
  return { id: pr.id, name: nm[0] + (nm.length > 1 ? ' ' + nm[nm.length - 1][0] + '.' : ''), ageGroup: X.C.ageGroup(pl.dob, t) || '', sport: spName(ac, sk), sk, level, pos, bests, stats, coach: pr.coach || '', coachBy: pr.coachBy || '', bio: pr.bio || '', links: (pr.links || []).slice(0, prem ? 5 : 1), premium: prem, academy: ac.name, city: cityOf(ac), verified: !!pr.coach, ...(full ? { aid: ac.id, pid: pl.id } : {}) };
}
function scoutOf(t) { const s = S.one('scouts', x => x.token === String(t || '')); return s && s.status === 'approved' ? s : null; }
const passOn = s => !cfg().price.scoutPass || (s.passUntil || 0) > Date.now();
function scoutSearch(s, q) {
  const sport = q.sport || '', city = ckey(q.city), ag = q.age || '';
  return S.find('profiles', p => p.on).map(p => profileCard(p)).filter(Boolean).filter(c => (!sport || c.sk === sport) && (!city || ckey(c.city).includes(city)) && (!ag || c.ageGroup === ag)).sort((a, b) => (b.premium - a.premium) || (b.verified - a.verified)).slice(0, 60);
}
function scoutContact(s, b) {
  const pr = S.get('profiles', b.profileId); if (!pr || !pr.on) err('This profile is not available.'); const ac = acOf(pr.aid); const pl = ac && ac.players.find(p => p.id === pr.pid);
  if (S.find('sreq', r => r.scoutId === s.id && r.profileId === pr.id && Date.now() - r.at < 14 * DAY).length) err('You already asked about this player. The academy will reply.');
  const r = S.put('sreq', { id: S.id('sr'), scoutId: s.id, profileId: pr.id, aid: pr.aid, msg: txt(b.msg, 600), at: Date.now(), status: 'sent' });
  const card = profileCard(pr) || {};
  const fe = { ico: 'eye', title: `Scout interest: ${card.name}`, sub: `${s.name}, ${s.org} (${s.kind})`, href: { admin: 'scouts', parent: 'scout' } }; feed(ac, Object.assign({ aud: { roles: ['admin'], pids: [pr.pid] } }, fe));
  const parent = pl && DB().users[pl.parentUid]; pushRoles(ac, ['admin'], fe); if (parent) pushTo([pl.parentUid], 'parent', fe); const rows = [['Player', card.name], ['Scout', `${s.name}, ${s.org}`], ['Type', s.kind], ['Scout email', s.email], ['Message', r.msg || '-']];
  if (parent) mailTo(parent.email, `A scout asked about ${card.name}`, 'A scout is interested', `An approved scout on Veyra Academy wants to talk about your child. You decide: reply to them yourself, or ask ${X.escH(ac.name)} to talk for you. Veyra never shares your phone or email.`, rows, 'Open the profile', `${X.BASE}/#parent-scout`);
  const o = ownerOf(ac); if (o) mailTo(o.email, `A scout asked about ${card.name}`, 'Scout interest', 'An approved scout asked about one of your players. The parent got the same email.', rows, 'Open Scouts', `${X.BASE}/#admin-scouts`);
  return { msg: 'Sent to the academy and the parent. They reply to you by email.' };
}

/* ================= 9. sports cover referrals ================= */
function cover(b, who) {
  const I = cfg().insurance; if (!on('insurance') || !I.partner) err('Sports cover is not open yet.', 404);
  const l = S.put('ins', { id: S.id('in'), who: who || 'public', aid: str(b.aid, 40), name: need(str(b.name, 60), 'Add your name'), email: str(b.email, 120).toLowerCase(), phone: str(b.phone, 20), city: str(b.city, 60), sport: str(b.sport, 30), players: int(b.players, 1, 5000) || 1, msg: txt(b.msg, 500), status: 'new', at: Date.now() });
  if (!okEmail(l.email)) err('Add your email'); if (!okPhone(l.phone)) err('Add your phone number'); if (!b.consent) err(`Tick the box so we can share your details with ${I.partner}`);
  if (I.email) { mailTo(I.email, `Sports cover enquiry via Veyra Academy: ${l.name}`, 'New enquiry', 'Referred by Veyra Academy under our referral arrangement.', [['Name', l.name], ['Email', l.email], ['Phone', l.phone], ['City', l.city], ['Sport', l.sport], ['People to cover', String(l.players)], ['Note', l.msg || '-']]); l.status = 'sent'; S.save('ins'); }
  X.hqLog(`Sports cover enquiry: ${l.name} (${l.players})`); X.save();
  return { msg: `Thank you. ${I.partner} will contact you.` };
}

/* ================= 10. anonymous data reports ================= */
function reportData(sport, city) {
  const now = Date.now(), t = today(), c = ckey(city);
  const acs = Object.values(DB().academies).filter(ac => isLive(ac) && (!c || ckey(placeCity(ac) + ' ' + placeArea(ac) + ' ' + cityOf(ac)).includes(c)) && (!sport || sportsOf(ac).includes(sport)));
  const n = acs.length; const fees = []; const ages = {}; let players = 0, batches = 0; const days = [0, 0, 0, 0, 0, 0, 0], slots = { Morning: 0, Afternoon: 0, Evening: 0 };
  acs.forEach(ac => { ac.batches.filter(b => !sport || X.C.batchSport(ac, b.id) === sport).forEach(b => { batches++; if (b.fee) fees.push(b.fee); (b.days || []).forEach(d => days[d]++); const h = +String(b.time || '00').slice(0, 2); slots[h < 12 ? 'Morning' : h < 16 ? 'Afternoon' : 'Evening']++;
    ac.players.filter(p => !p.left && p.batch === b.id).forEach(p => { players++; const g = X.C.ageGroup(p.dob, t) || 'Not given'; ages[g] = (ages[g] || 0) + 1; }); }); });
  fees.sort((a, b) => a - b); const q = f => fees.length ? fees[Math.min(fees.length - 1, Math.floor(f * fees.length))] : 0;
  const st = (S.doc('stats') || { search: {} }).search; const demand = {}; Object.entries(st).forEach(([m, o]) => { Object.entries(o).forEach(([k, v]) => { const [s2, c2] = k.split('|'); if ((!sport || s2 === sport) && (!c || (c2 !== '*' && (c2.includes(c) || c.includes(c2))))) demand[m] = (demand[m] || 0) + v; }); });
  const leads = S.find('leads', l => (!sport || l.sport === sport) && (!c || ckey(cityOf(acOf(l.aid) || {})).includes(c))).length;
  const small = k => k < 5 ? '<5' : k;
  return { sport: sport ? X.C.SPORTS[sport].name : 'All sports', city: city || 'All India', at: now, academies: small(n), batches: n < 5 ? '<5' : batches, players: n < 5 ? '<5' : small(players),
    fee: n >= 5 && fees.length >= 5 ? { low: q(0.25), mid: q(0.5), high: q(0.75) } : null,
    ages: n >= 5 ? Object.entries(ages).sort().map(([k, v]) => [k, small(v)]) : [], days: n >= 5 ? X.C.DOW.map((d, i) => [d, days[i]]) : [], slots: n >= 5 ? Object.entries(slots) : [],
    demand: Object.entries(demand).sort().slice(-12).map(([m, v]) => [m, v]), trials: small(leads), jobs: S.find('jobs', j => (!sport || j.sport === sport) && (!c || ckey(j.city).includes(c))).length, rule: 'Any group under 5 shows as <5. No names, no contacts, no child-level data.' };
}

/* ================= academy app (logged in) ================= */
function appState(s) {
  const ac = DB().academies[s.aid], role = s.role, P = cfg().price, O = cfg().on, out = { on: O, price: P, city: cityOf(ac), area: areaOf(ac), paused: paused(ac.id), base: X.BASE, sports: sportsOf(ac).map(k => [k, spName(ac, k)]), ins: on('insurance') && cfg().insurance.partner ? { partner: cfg().insurance.partner, reg: cfg().insurance.reg, note: cfg().insurance.note } : null };
  const staffish = role === 'admin' || role === 'manager';
  if (role === 'admin') {
    const L = listing(ac); out.listing = L ? { on: L.on, about: L.about, city: L.city, area: L.area, trial: L.trial, credits: L.credits || 0, used: leadsUsed(L), views: L.views || 0, slug: L.slug, featured: (L.featured || []).filter(f => f.until > Date.now()), cover: L.cover ? photoUrl(L.cover) : '', coverId: L.cover || '', photos: (L.photos || []).map(id => ({ id, url: photoUrl(id) })) } : null; if (role === 'admin') out.sportImg = sportImg(ac);
    out.locked = S.find('leads', l => l.aid === ac.id && l.status === 'locked').map(l => ({ id: l.id, at: l.at, sport: spName(ac, l.sport), age: l.age }));
    out.leads = S.find('leads', l => l.aid === ac.id && l.status === 'sent').sort((a, b) => b.at - a.at).slice(0, 30).map(l => ({ at: l.at, sport: spName(ac, l.sport), child: l.child, age: l.age, parent: l.parent }));
    out.jobs = S.find('jobs', j => j.aid === ac.id).sort((a, b) => b.at - a.at).map(j => Object.assign({}, j, { apps: S.find('apps', a => a.jobId === j.id).sort((a, b) => b.at - a.at), sportName: spName(ac, j.sport), feat: (j.featUntil || 0) > Date.now() }));
    out.spons = S.find('spons', x => x.aid === ac.id).map(x => Object.assign({}, x, { deals: S.find('sdeals', d => d.sid === x.id && d.paid).map(d => d.status === 'accepted' || d.status === 'sent' || d.status === 'declined' ? d : null).filter(Boolean) }));
    out.reach = reach(ac);
    out.profiles = S.find('profiles', p => p.aid === ac.id && p.on).map(p => profileCard(p, true)).filter(Boolean);
    out.sreq = S.find('sreq', r => r.aid === ac.id).sort((a, b) => b.at - a.at).slice(0, 40).map(r => { const sc = S.get('scouts', r.scoutId) || {}; const c = profileCard(S.get('profiles', r.profileId) || {}) || {}; return { at: r.at, player: c.name || '(profile off)', scout: `${sc.name || ''}, ${sc.org || ''}`, kind: sc.kind || '', email: sc.email || '', msg: r.msg }; });
    out.fees = feesDue(ac.id); out.feesPaid = S.find('fees', f => f.aid === ac.id && f.paid).sort((a, b) => b.paidAt - a.paidAt).slice(0, 20);
  }
  if (role === 'coach' || role === 'admin' || role === 'manager') { const mine = role === 'coach' ? new Set(ac.batches.filter(b => X.C.coaches(b, s.sid)).map(b => b.id)) : null; out.profileCoach = S.find('profiles', p => p.aid === ac.id && p.on).filter(p => { if (!mine) return true; const pl = ac.players.find(x => x.id === p.pid); return pl && mine.has(pl.batch); }).map(p => ({ id: p.id, pid: p.pid, coach: p.coach || '' })); }
  if (staffish) {
    out.kit = on('kit') ? kitFor(ac) : []; out.orders = S.find('orders', o => o.aid === ac.id).sort((a, b) => b.at - a.at).slice(0, 50).map(orderView);
    out.events = S.find('events', e => e.aid === ac.id).sort((a, b) => a.date < b.date ? 1 : -1).map(e => Object.assign({}, e, { tickets: S.find('tickets', t => t.eventId === e.id).sort((a, b) => b.at - a.at), types: e.types.map(t => Object.assign({}, t, { sold: sold(e, t.id) })) }));
    out.rents = S.find('rents', r => r.aid === ac.id); out.gbook = S.find('gbook', k => k.aid === ac.id && (k.date >= today() || Date.now() - k.at < 30 * DAY)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    out.upi = !!ac.upi;
  }
  if (role === 'parent') {
    const kids = ac.players.filter(p => !p.left && p.parentUid === s.uid);
    out.kids = kids.map(p => { const pr = S.one('profiles', x => x.aid === ac.id && x.pid === p.id); const card = pr && pr.on ? profileCard(pr) : null; return { pid: p.id, name: p.name, on: !!(pr && pr.on), bio: pr ? pr.bio || '' : '', links: pr ? pr.links || [] : [], prem: pr ? (pr.premUntil || 0) > Date.now() : false, premUntil: pr ? pr.premUntil || 0 : 0, card, asks: pr ? S.find('sreq', r => r.profileId === pr.id).sort((a, b) => b.at - a.at).map(r => { const sc = S.get('scouts', r.scoutId) || {}; return { at: r.at, scout: sc.name, org: sc.org, kind: sc.kind, email: sc.email, msg: r.msg }; }) : [] }; });
    out.consent = CONSENT;
  }
  out.myEvents = S.find('events', e => e.aid === ac.id && e.on && e.date >= today()).map(evPublic);
  out.courses = on('courses') ? S.find('courses', c => c.on).map(coursePublic) : [];
  return out;
}
async function appOp(s, b) {
  const ac = DB().academies[s.aid], role = s.role, op = String(b.op || ''), P = cfg().price, U = DB().users[s.uid];
  const only = (...r) => r.includes(role) || err('Not allowed for your role', 403);
  const ctx = { name: U.name, uid: s.uid };
  switch (op) {
    case 'state': return {};
    /* discovery */
    case 'find.photo': { only('admin'); const L = listing(ac, true); if (b.kind === 'cover') { const id = savePhoto(b.data); if (L.cover) dropPhoto(L.cover); L.cover = id; S.save('listings'); return { msg: 'Cover photo saved' }; }
      L.photos = L.photos || []; if (L.photos.length >= 6) err('You can add up to 6 photos. Remove one first.'); L.photos.push(savePhoto(b.data)); S.save('listings'); return { msg: 'Photo added' }; }
    case 'find.photoDel': { only('admin'); const L = listing(ac, true); const id = String(b.id || ''); if (L.cover === id) { L.cover = ''; dropPhoto(id); } else if ((L.photos || []).includes(id)) { L.photos = L.photos.filter(x => x !== id); dropPhoto(id); } else err('Photo not found'); S.save('listings'); return { msg: 'Photo removed' }; }
    case 'find.photoCover': { only('admin'); const L = listing(ac, true); const id = String(b.id || ''); if (!(L.photos || []).includes(id)) err('Photo not found'); L.photos = L.photos.filter(x => x !== id); if (L.cover) L.photos.unshift(L.cover); L.cover = id; S.save('listings'); return { msg: 'Cover photo changed' }; }
    case 'find.save': { only('admin'); const L = listing(ac, true); L.on = !!b.on; L.about = txt(b.about, 1200); L.city = str(b.city, 40) || placeCity(ac); L.area = str(b.area, 40) || placeArea(ac); L.trial = { on: b.trialOn !== false, price: int(b.trialPrice, 0, 5000) || 0 }; S.save('listings'); if (L.on && !ac.batches.length) return { msg: 'Saved. Add at least one batch so parents can see you.' }; return { msg: L.on ? 'Your academy is listed on Veyra Find' : 'Saved. Your academy is hidden from Veyra Find.' }; }
    case 'buy.leads': only('admin'); return order('leads', ac.id, P.leadPack, `${P.leadPackN} trial requests · ${ac.name}`, { n: P.leadPackN }, U);
    case 'buy.featured': { only('admin'); const days = b.days === 30 ? 30 : 7; const sp = sportsOf(ac).includes(b.sport) ? b.sport : sportsOf(ac)[0]; return order('featured', ac.id, days === 30 ? P.feat30 : P.feat7, `Featured ${days} days · ${spName(ac, sp)} · ${ac.name}`, { sport: sp, days }, U); }
    case 'lead.unlock': { only('admin'); const L = listing(ac, true); if (!(L.credits > 0)) err('Buy a pack of trial requests first'); return { msg: unlockWaiting(ac) ? 'Opened. See them in Admissions.' : 'Nothing waiting.' }; }
    /* kit */
    case 'kit.order': only('admin', 'manager'); return kitOrder(ac, ctx, b);
    case 'kit.cancel': { only('admin', 'manager'); const o = S.get('orders', b.id); if (!o || o.aid !== ac.id) err('Order not found'); if (o.status !== 'placed') err('The partner already confirmed it. Write to them to cancel.'); o.status = 'cancelled'; o.log.push({ at: Date.now(), s: 'cancelled', by: U.name }); S.save('orders'); const pa = S.get('partners', o.partnerId); if (pa) mailTo(pa.email, `Order ${o.no} cancelled by ${ac.name}`, `Order ${o.no} cancelled`, 'The academy cancelled this order before you confirmed it.', [['Academy', ac.name], ['Total', inr(o.total)]]); return { msg: 'Order cancelled' }; }
    /* jobs */
    case 'job.save': { only('admin'); needOn('jobs'); const j = b.id ? S.get('jobs', b.id) : null; if (b.id && (!j || j.aid !== ac.id)) err('Job not found');
      const sp = sportsOf(ac).includes(b.sport) || X.C.SPORTS[b.sport] ? b.sport : sportsOf(ac)[0];
      const d = { title: need(str(b.title, 80), 'Add the job title'), sport: sp, role: str(b.role, 40) || 'Coach', city: str(b.city, 40) || cityOf(ac), area: str(b.area, 40) || areaOf(ac), pay: str(b.pay, 60), type: str(b.type, 20) || 'Part-time', timings: str(b.timings, 80), desc: need(txt(b.desc, 2000), 'Describe the job') };
      if (j) { Object.assign(j, d); S.save('jobs'); return { msg: 'Job updated' }; }
      const nj = S.put('jobs', Object.assign(d, { id: S.id('jb'), aid: ac.id, at: Date.now(), until: Date.now() + 45 * DAY, status: P.jobPost ? 'unpaid' : 'open', paid: !P.jobPost }));
      if (P.jobPost) return Object.assign(await order('job', nj.id, P.jobPost, `Coach job post · ${nj.title}`, {}, U), { msg: 'Saved. Pay to put it live.' });
      return { msg: 'Job is live on Veyra Coach Jobs' }; }
    case 'job.pay': { only('admin'); const j = S.get('jobs', b.id); if (!j || j.aid !== ac.id) err('Job not found'); return order('job', j.id, P.jobPost, `Coach job post · ${j.title}`, {}, U); }
    case 'job.feature': { only('admin'); const j = S.get('jobs', b.id); if (!j || j.aid !== ac.id) err('Job not found'); return order('jobfeat', j.id, P.jobFeat, `Featured job 14 days · ${j.title}`, {}, U); }
    case 'job.close': { only('admin'); const j = S.get('jobs', b.id); if (!j || j.aid !== ac.id) err('Job not found'); j.status = j.status === 'closed' ? 'open' : 'closed'; if (j.status === 'open') j.until = Date.now() + 45 * DAY; S.save('jobs'); return { msg: j.status === 'closed' ? 'Job closed' : 'Job open again for 45 days' }; }
    case 'app.status': { only('admin'); const a = S.get('apps', b.id); if (!a || a.aid !== ac.id) err('Not found'); if (!['new', 'short', 'hired', 'no'].includes(b.status)) err('Bad status'); const was = a.status; a.status = b.status; S.save('apps');
      const j = S.get('jobs', a.jobId) || {}; const o = ownerOf(ac) || {}; const T = { short: ['You are shortlisted', `${X.escH(ac.name)} shortlisted you for ${X.escH(j.title || 'the coach job')}. They will contact you by email or phone to fix a trial session.`], hired: ['Good news', `${X.escH(ac.name)} marked you as hired for ${X.escH(j.title || 'the coach job')}. They will share the joining details.`], no: ['Thank you for applying', `${X.escH(ac.name)} has gone ahead with other coaches for ${X.escH(j.title || 'this job')}. More coach jobs are on Veyra Academy.`] }[b.status];
      let sent = false; if (T && was !== b.status && a.email) { mailTo(a.email, `${T[0]}: ${j.title || 'coach job'} at ${ac.name}`, T[0], T[1], [['Academy', ac.name], ['Job', j.title || ''], ['Academy email', o.email || '']], b.status === 'no' ? 'See more coach jobs' : 'See the job', b.status === 'no' ? `${X.BASE}/jobs` : `${X.BASE}/jobs/${j.id || ''}`); sent = true; }
      return { msg: { short: 'Shortlisted', hired: 'Marked as hired', no: 'Marked as not now', new: 'Moved back to new' }[b.status] + (sent ? '. The coach got an email.' : '') }; }
    /* events */
    case 'event.save': { only('admin', 'manager'); needOn('events'); const e = b.id ? S.get('events', b.id) : null; if (b.id && (!e || e.aid !== ac.id)) err('Event not found');
      if (!isDate(b.date) || b.date < today()) err('Pick the event date (today or later)'); if (!isTime(b.time)) err('Pick the start time');
      const types = (Array.isArray(b.types) ? b.types : []).slice(0, 5).map((t, i) => ({ id: (e && e.types[i] && e.types[i].id) || 't' + i + crypto.randomBytes(2).toString('hex'), name: str(t.name, 40), price: int(t.price, 0, 100000) || 0, qty: int(t.qty, 1, 20000) || 0 })).filter(t => t.name && t.qty);
      if (!types.length) err('Add at least one ticket type with how many are available');
      if (e) types.forEach(t => { const s0 = sold(e, t.id); if (t.qty < s0) err(`${t.name}: ${s0} already sold, so the total cannot be lower`); });
      const d = { title: need(str(b.title, 80), 'Add the event name'), sport: X.C.SPORTS[b.sport] ? b.sport : '', date: b.date, time: b.time, venue: need(str(b.venue, 120), 'Add the venue'), map: httpsUrl(b.map), desc: txt(b.desc, 1500), types, on: b.on !== false };
      if (e) { Object.assign(e, d); S.save('events'); return { msg: 'Event updated' }; }
      const ev = S.put('events', Object.assign(d, { id: S.id('ev'), aid: ac.id, at: Date.now() }));
      if (ev.on) { const fe = { ico: 'trophy', title: `New event: ${ev.title}`, sub: `${ev.date} at ${t12(ev.time)} · ${ev.venue}. Tickets in the app.`, href: { parent: 'events', coach: 'home' } }; feed(ac, Object.assign({ aud: { roles: ['parent', 'coach'] } }, fe)); pushRoles(ac, ['parent', 'coach'], fe); }
      return { msg: 'Event is live. Parents and coaches got a notification. Share its page with fans too.' }; }
    case 'event.toggle': { only('admin', 'manager'); const e = S.get('events', b.id); if (!e || e.aid !== ac.id) err('Event not found'); e.on = !e.on; S.save('events'); return { msg: e.on ? 'Ticket sales open' : 'Ticket sales stopped' }; }
    case 'ticket.confirm': case 'ticket.cancel': case 'ticket.checkin': { only('admin', 'manager');
      const t = op === 'ticket.checkin' ? S.one('tickets', x => x.aid === ac.id && x.code === String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')) : S.get('tickets', b.id); if (!t || t.aid !== ac.id) err(op === 'ticket.checkin' ? 'No ticket with this code' : 'Ticket not found'); const e = S.get('events', t.eventId) || {};
      if (op === 'ticket.confirm') { if (t.status === 'confirmed' || t.status === 'used') return { msg: 'Already confirmed' }; t.status = 'confirmed'; t.okAt = Date.now(); S.save('tickets'); if (t.amount) charge(ac, 'ticket', t.id, P.ticketFee * t.qty, `${t.qty} ticket${t.qty > 1 ? 's' : ''} · ${e.title}`); ticketMail(t, e, ac); return { msg: 'Confirmed. The ticket is emailed.' }; }
      if (op === 'ticket.cancel') { t.status = 'cancelled'; S.save('tickets'); mailTo(t.email, `Ticket cancelled: ${e.title}`, 'Ticket not confirmed', `${X.escH(ac.name)} could not confirm this ticket. If you paid, they will refund you directly.`, [['Event', e.title], ['Code', t.code]]); return { msg: 'Cancelled. The buyer is told by email.' }; }
      if (t.status === 'used') err(`Already used at ${new Date(t.usedAt + 19800000).toISOString().slice(11, 16)}`); if (t.status !== 'confirmed') err(t.status === 'cancelled' ? 'This ticket was cancelled' : 'Not confirmed yet: check the UPI payment first');
      t.status = 'used'; t.usedAt = Date.now(); S.save('tickets'); return { msg: `Welcome: ${t.name}, ${t.qty} × ${t.type}` }; }
    /* grounds */
    case 'rent.save': { only('admin'); needOn('grounds'); const g = ac.grounds.find(x => x.id === b.gid) || err('Pick a ground'); let r = S.one('rents', x => x.aid === ac.id && x.gid === g.id);
      if (!isTime(b.open) || !isTime(b.close) || b.open >= b.close) err('Check the opening hours'); const days = (b.days || []).map(Number).filter(d => d >= 0 && d <= 6); if (!days.length) err('Pick the days it can be booked');
      const d = { on: !!b.on, sport: X.C.SPORTS[b.sport] ? b.sport : '', price: need(int(b.price, 1, 100000), 'Add the price per hour'), open: b.open, close: b.close, days: [...new Set(days)], desc: txt(b.desc, 600), address: str(b.address, 200), map: httpsUrl(b.map) };
      if (r) Object.assign(r, d); else r = S.put('rents', Object.assign(d, { id: S.id('rt'), aid: ac.id, gid: g.id, at: Date.now() })); S.save('rents'); return { msg: r.on ? `${g.name} is open for bookings. Your batch times stay blocked.` : 'Saved. Not open for bookings.' }; }
    case 'gbook.confirm': case 'gbook.cancel': { only('admin', 'manager'); const k = S.get('gbook', b.id); if (!k || k.aid !== ac.id) err('Booking not found'); const g = ac.grounds.find(x => x.id === k.gid) || {};
      if (op === 'gbook.confirm') { if (k.status === 'confirmed') return { msg: 'Already confirmed' }; k.status = 'confirmed'; k.okAt = Date.now(); S.save('gbook'); charge(ac, 'ground', k.id, k.amount * P.groundPct / 100, `${g.name} · ${k.date} ${k.time}`);
        ac.bookings = ac.bookings || []; for (let i = 0; i < k.hours; i++) ac.bookings.push({ id: X.C.id('k'), gid: k.gid, date: k.date, time: String(+k.time.slice(0, 2) + i).padStart(2, '0') + ':00', what: `Rented: ${k.team || k.name}`, by: 'Veyra Grounds' }); ac.v = (ac.v || 0) + 1; X.save(); X.ping(ac.id);
        mailTo(k.email, `Confirmed: ${g.name}, ${k.date} ${k.time}`, 'Your slot is confirmed', 'See you at the ground. Show your booking code if asked.', [['Ground', `${g.name}, ${ac.name}`], ['When', `${k.date} at ${k.time} (${k.hours} h)`], ['Code', k.code]], 'Open your booking', `${X.BASE}/booking/${k.code}`); return { msg: 'Confirmed. It is on your ground calendar and the team is emailed.' }; }
      k.status = 'cancelled'; S.save('gbook'); mailTo(k.email, `Booking not confirmed: ${g.name}`, 'Booking not confirmed', `${X.escH(ac.name)} could not confirm this slot. If you paid, they refund you directly.`, [['When', `${k.date} at ${k.time}`], ['Code', k.code]], 'Find another ground', `${X.BASE}/grounds`); return { msg: 'Declined. The team is told by email.' }; }
    /* sponsors */
    case 'spon.save': { only('admin'); needOn('sponsor'); const x = b.id ? S.get('spons', b.id) : null; if (b.id && (!x || x.aid !== ac.id)) err('Not found');
      const d = { title: need(str(b.title, 80), 'Add a title, e.g. Jersey sponsor 2027'), sport: X.C.SPORTS[b.sport] ? b.sport : '', what: (Array.isArray(b.what) ? b.what : []).map(w => str(w, 40)).filter(Boolean).slice(0, 8), price: str(b.price, 40), desc: txt(b.desc, 1200), on: b.on !== false };
      if (!d.what.length) err('Pick what the sponsor gets'); if (x) { Object.assign(x, d); S.save('spons'); return { msg: 'Saved' }; } S.put('spons', Object.assign(d, { id: S.id('sp'), aid: ac.id, at: Date.now() })); return { msg: 'Live on Veyra Sponsors. Brands can now find you.' }; }
    case 'spon.reply': { only('admin'); const d = S.get('sdeals', b.id); if (!d || d.aid !== ac.id || !d.paid) err('Not found'); const o = ownerOf(ac) || U; const s0 = S.get('spons', d.sid) || {};
      if (b.yes) { d.status = 'accepted'; mailTo(d.email, `${ac.name} accepted your sponsorship interest`, 'Good news', `${X.escH(ac.name)} wants to talk. Write to them directly.`, [['Academy', ac.name], ['Contact', `${o.name} · ${o.email}`], ['For', s0.title || '']], 'Write to the academy', `mailto:${o.email}`); }
      else { d.status = 'declined'; mailTo(d.email, `Reply from ${ac.name}`, 'Not this time', `${X.escH(ac.name)} is not taking this one forward. See other academies looking for sponsors.`, [['For', s0.title || '']], 'See other academies', `${X.BASE}/sponsor`); }
      S.save('sdeals'); return { msg: b.yes ? 'Accepted. The brand has your email now.' : 'Declined. The brand is told.' }; }
    /* scouts */
    case 'scout.set': { only('parent'); needOn('scouts'); const pl = ac.players.find(p => p.id === b.pid && !p.left && p.parentUid === s.uid) || err('Child not found');
      let pr = S.one('profiles', x => x.aid === ac.id && x.pid === pl.id);
      if (b.on && !b.consent) err('Tick the consent box to switch the profile on');
      if (!pr) pr = S.put('profiles', { id: S.id('pf'), aid: ac.id, pid: pl.id, on: false, at: Date.now() });
      pr.on = !!b.on; if (b.on) pr.consent = { uid: s.uid, at: Date.now(), text: CONSENT }; else pr.offAt = Date.now();
      if (b.bio != null) pr.bio = txt(b.bio, 600); if (b.links) pr.links = (Array.isArray(b.links) ? b.links : []).map(httpsUrl).filter(u => /youtube\.com|youtu\.be|drive\.google\.com|vimeo\.com|instagram\.com/.test(u)).slice(0, 5);
      S.save('profiles'); return { msg: pr.on ? 'Scout profile is on' : 'Scout profile is off. Scouts cannot see it any more.' }; }
    case 'scout.premium': { only('parent'); const pr = S.one('profiles', x => x.aid === ac.id && x.pid === b.pid); const pl = ac.players.find(p => p.id === b.pid && p.parentUid === s.uid); if (!pr || !pl || !pr.on) err('Switch the scout profile on first'); return order('premium', pr.id, P.premium, `Premium scout profile 1 year · ${pl.name.split(' ')[0]}`, {}, U); }
    case 'scout.comment': { only('admin', 'coach', 'manager'); const pr = S.get('profiles', b.id); if (!pr || pr.aid !== ac.id) err('Profile not found');
      if (role === 'coach') { const pl = ac.players.find(p => p.id === pr.pid); const bt = pl && ac.batches.find(x => x.id === pl.batch); if (!bt || !X.C.coaches(bt, s.sid)) err('Only the coach of this player\'s batch can write this', 403); }
      pr.coach = txt(b.text, 400); pr.coachBy = U.name; pr.coachAt = Date.now(); S.save('profiles'); return { msg: 'Coach comment saved. It shows as "Verified by coach".' }; }
    /* cover + fees */
    case 'cover': { const o = DB().users[s.uid]; return cover(Object.assign({}, b, { aid: ac.id, name: b.name || o.name, email: b.email || o.email, city: b.city || cityOf(ac) }), role); }
    case 'fees.pay': { only('admin'); const due = feesDue(ac.id); if (!due.length) err('Nothing to pay'); return order('fees', ac.id, due.reduce((t, f) => t + f.amount, 0), `Veyra fees · ${ac.name}`, { ids: due.map(f => f.id) }, U); }
  }
  err('Unknown action', 404);
}

/* ================= HQ ================= */
function hqState() {
  const P = cfg(); const pays = S.find('payments', p => p.status === 'paid').sort((a, b) => b.paidAt - a.paidAt);
  const by = {}; pays.forEach(p => { by[p.kind] = (by[p.kind] || 0) + p.amount; });
  const acName = id => (acOf(id) || {}).name || '(deleted)';
  return { cfg: P, income: by, total: pays.reduce((t, p) => t + p.amount, 0), payments: pays.slice(0, 200).map(p => ({ id: p.id, kind: p.kind, desc: p.desc, amount: p.amount, at: p.paidAt, paymentId: p.paymentId })),
    counts: { listed: S.find('listings', l => l.on).length, leads: S.all('leads').length, leadsMonth: S.find('leads', l => C2(l.at) === thisMonth()).length, locked: S.find('leads', l => l.status === 'locked').length, jobs: jobsOpen().length, apps: S.all('apps').length, enrol: S.find('enrol', e => e.paid).length, certs: S.find('enrol', e => e.certId).length, rents: rentsOpen().length, gbook: S.all('gbook').length, events: eventsOpen().length, tickets: S.all('tickets').length, spons: sponsOpen().length, sdeals: S.find('sdeals', d => d.paid).length, profiles: S.find('profiles', p => p.on).length },
    partners: S.all('partners'), products: S.all('products'),
    orders: S.all('orders').sort((a, b) => b.at - a.at).slice(0, 300).map(orderView),
    courses: S.all('courses').map(c => Object.assign(coursePublic(c), { on: c.on, lessonsText: lessonsText(c), quizText: quizText(c), sportKey: c.sport, students: S.find('enrol', e => e.courseId === c.id && e.paid).length, passed: S.find('enrol', e => e.courseId === c.id && e.certId).length })),
    scouts: S.all('scouts').sort((a, b) => b.at - a.at).map(s => Object.assign({}, s, { token: undefined, asks: S.find('sreq', r => r.scoutId === s.id).length })),
    sreq: S.all('sreq').sort((a, b) => b.at - a.at).slice(0, 100).map(r => ({ at: r.at, scout: (S.get('scouts', r.scoutId) || {}).name, academy: acName(r.aid), player: (profileCard(S.get('profiles', r.profileId) || {}) || {}).name || '(off)', msg: r.msg })),
    ins: S.all('ins').sort((a, b) => b.at - a.at), reports: S.all('reports').sort((a, b) => b.at - a.at).map(r => Object.assign({}, r, { sales: S.find('rsales', x => x.reportId === r.id && x.paid).length })),
    sdeals: S.all('sdeals').filter(d => d.paid).sort((a, b) => b.at - a.at).map(d => Object.assign({}, d, { academy: acName(d.aid), title: (S.get('spons', d.sid) || {}).title })),
    fees: S.all('fees').sort((a, b) => b.at - a.at).slice(0, 300).map(f => Object.assign({}, f, { academy: acName(f.aid) })),
    listings: S.all('listings').filter(l => l.on).map(l => ({ aid: l.aid, academy: acName(l.aid), city: l.city, credits: l.credits || 0, used: leadsUsed(l), views: l.views || 0, featured: (l.featured || []).filter(f => f.until > Date.now()) })),
    leads: S.all('leads').sort((a, b) => b.at - a.at).slice(0, 500).map(l => ({ id: l.id, at: l.at, academy: acName(l.aid), sport: (X.C.SPORTS[l.sport] || {}).name || l.sport, age: l.age, parent: l.parent, email: l.email, phone: l.phone, status: l.status })),
    jobs: S.all('jobs').sort((a, b) => b.at - a.at).slice(0, 300).map(j => ({ id: j.id, at: j.at, title: j.title, academy: acName(j.aid), city: j.city, sport: (X.C.SPORTS[j.sport] || {}).name || j.sport, status: j.status, feat: (j.featUntil || 0) > Date.now(), apps: S.find('apps', a => a.jobId === j.id).length, hired: S.find('apps', a => a.jobId === j.id && a.status === 'hired').length })),
    enrol: S.all('enrol').filter(e => e.paid).sort((a, b) => b.at - a.at).slice(0, 500).map(e => ({ at: e.at, name: e.name, email: e.email, course: (S.get('courses', e.courseId) || {}).title, score: e.score || 0, cert: e.certId || '' })),
    rents: S.all('rents').map(r => Object.assign(rentPublic(r), { on: r.on })), gbook: S.all('gbook').sort((a, b) => b.at - a.at).slice(0, 400).map(k => Object.assign({}, k, { academy: acName(k.aid), ground: ((acOf(k.aid) || { grounds: [] }).grounds.find(g => g.id === k.gid) || {}).name || '' })),
    events: S.all('events').sort((a, b) => b.date < a.date ? -1 : 1).slice(0, 200).map(e => ({ id: e.id, title: e.title, date: e.date, academy: acName(e.aid), on: e.on, sold: S.find('tickets', t => t.eventId === e.id && ['confirmed', 'used'].includes(t.status)).reduce((n, t) => n + t.qty, 0), value: S.find('tickets', t => t.eventId === e.id && ['confirmed', 'used'].includes(t.status)).reduce((n, t) => n + t.amount, 0) })),
    tickets: S.all('tickets').sort((a, b) => b.at - a.at).slice(0, 400).map(t => ({ at: t.at, code: t.code, event: (S.get('events', t.eventId) || {}).title, academy: acName(t.aid), name: t.name, email: t.email, qty: t.qty, amount: t.amount, status: t.status })),
    spons: S.all('spons').map(x => Object.assign(sponPublic(x), { on: x.on })),
    profiles: S.all('profiles').map(p => { const c = profileCard(p); return c ? { id: p.id, on: p.on, name: c.name, sport: c.sport, ageGroup: c.ageGroup, academy: c.academy, premium: c.premium, verified: c.verified, consentAt: (p.consent || {}).at || 0 } : null; }).filter(Boolean),
    academies: Object.values(DB().academies).map(a => ({ id: a.id, name: a.name, sports: sportsOf(a) })), sports: SPORTS(), base: X.BASE };
}
const C2 = t => new Date(t + 19800000).toISOString().slice(0, 7);
function hqOp(b) {
  const op = String(b.op || '');
  switch (op) {
    case 'state': return {};
    case 'settings': { const cur = S.doc('settings') || {}; const P0 = cfg().price; const price = {}; Object.keys(DEF.price).forEach(k => { const v = b.price && b.price[k]; price[k] = v == null || v === '' ? P0[k] : int(v, 0, 1000000); });
      const on2 = {}; Object.keys(DEF.on).forEach(k => { on2[k] = !!(b.on && b.on[k]); });
      const I = b.insurance || {}; S.setDoc('settings', Object.assign(cur, { on: on2, price, insurance: { partner: str(I.partner, 80), email: okEmail(str(I.email, 120)) ? str(I.email, 120) : '', reg: str(I.reg, 60), note: txt(I.note, 400) } }));
      if (on2.insurance && !str(I.partner, 80)) return { msg: 'Saved. Sports cover stays hidden until you add the licensed partner\'s name.' }; return { msg: 'Marketplace settings saved' }; }
    case 'partner.save': { const x = b.id ? S.get('partners', b.id) : null; const d = { name: need(str(b.name, 80), 'Add the partner name'), email: okEmail(str(b.email, 120)) ? str(b.email, 120).toLowerCase() : err('Add the partner email (orders go there)'), pct: int(b.pct, 0, 50) == null ? cfg().price.kitPct : int(b.pct, 0, 50), cities: str(b.cities, 200), note: txt(b.note, 400), on: b.on !== false };
      if (x) { Object.assign(x, d); S.save('partners'); return { msg: 'Partner saved' }; } S.put('partners', Object.assign(d, { id: S.id('pa'), token: tok(), at: Date.now() })); return { msg: 'Partner added. Send them their partner page link.' }; }
    case 'partner.del': { if (S.find('orders', o => o.partnerId === b.id).length) err('This partner has orders. Switch it off instead.'); S.find('products', p => p.partnerId === b.id).forEach(p => S.del('products', p.id)); S.del('partners', b.id); return { msg: 'Partner removed' }; }
    case 'product.save': { const x = b.id ? S.get('products', b.id) : null; if (!S.get('partners', b.partnerId)) err('Pick the partner');
      const d = { partnerId: b.partnerId, name: need(str(b.name, 100), 'Add the product name'), sport: X.C.SPORTS[b.sport] ? b.sport : '', img: httpsUrl(b.img), desc: txt(b.desc, 600), mrp: int(b.mrp, 0, 1e6) || 0, price: need(int(b.price, 1, 1e6), 'Add the price per piece'), tiers: parseTiers(b.tiers), minQty: int(b.minQty, 1, 10000) || 1, sizes: str(b.sizes, 120), deal: str(b.deal, 120), dealUntil: isDate(b.dealUntil) ? b.dealUntil : '', on: b.on !== false };
      if (x) { Object.assign(x, d); S.save('products'); } else S.put('products', Object.assign(d, { id: S.id('pr'), at: Date.now() })); return { msg: 'Product saved' }; }
    case 'product.del': S.del('products', b.id); return { msg: 'Product removed' };
    case 'order.commission': { const o = S.get('orders', b.id) || err('Order not found'); o.commPaid = !o.commPaid; o.commAt = Date.now(); S.save('orders'); return { msg: o.commPaid ? 'Commission marked as received' : 'Commission marked as not received' }; }
    case 'course.save': { const x = b.id ? S.get('courses', b.id) : null; const lessons = parseLessons(b.lessons), qz = parseQuiz(b.quiz); if (!lessons.length) err('Add at least one lesson: a line starting with ## then the text');
      const d = { title: need(str(b.title, 120), 'Add the course title'), sport: X.C.SPORTS[b.sport] ? b.sport : '', level: str(b.level, 30) || 'Starter', price: int(b.price, 0, 100000) || 0, pass: int(b.pass, 30, 100) || 70, mins: int(b.mins, 0, 6000) || 0, desc: txt(b.desc, 1200), lessons, quiz: qz, on: b.on !== false };
      if (x) { Object.assign(x, d); S.save('courses'); } else S.put('courses', Object.assign(d, { id: S.id('co'), at: Date.now() })); return { msg: `Course saved: ${lessons.length} lessons, ${qz.length} quiz questions` }; }
    case 'course.del': { if (S.find('enrol', e => e.courseId === b.id && e.paid).length) err('People are enrolled. Switch it off instead.'); S.del('courses', b.id); return { msg: 'Course removed' }; }
    case 'scout.status': { const s = S.get('scouts', b.id) || err('Not found'); if (!['approved', 'stopped', 'pending'].includes(b.status)) err('Bad status'); s.status = b.status; s.decidedAt = Date.now(); S.save('scouts');
      if (b.status === 'approved') mailTo(s.email, 'You are approved as a Veyra Academy scout', 'Welcome', `You can now search player profiles that parents chose to share.${cfg().price.scoutPass ? ` A 30-day pass costs ${inr(cfg().price.scoutPass)}.` : ''} Keep this link private: it is your login.`, [['Name', s.name], ['Organisation', s.org]], 'Open scout search', `${X.BASE}/scouts?t=${s.token}`);
      return { msg: b.status === 'approved' ? 'Approved. They got their private link by email.' : b.status === 'stopped' ? 'Stopped. Their link no longer works.' : 'Back to pending' }; }
    case 'ins.status': { const l = S.get('ins', b.id) || err('Not found'); if (!['new', 'sent', 'won', 'lost'].includes(b.status)) err('Bad status'); l.status = b.status; if (b.commission != null) l.commission = int(b.commission, 0, 1e7) || 0; S.save('ins'); return { msg: 'Saved' }; }
    case 'report.make': { const sport = X.C.SPORTS[b.sport] && b.sport !== 'other' ? b.sport : ''; const city = str(b.city, 40); const data = reportData(sport, city);
      const r = S.put('reports', { id: S.id('rp'), title: str(b.title, 120) || `${data.sport} academies in ${data.city}: ${istNow().toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`, sport, city, price: int(b.price, 0, 1e6) || 0, data, on: false, at: Date.now(), preview: tok() });
      return { msg: 'Report made. Check the preview, then publish it.', id: r.id }; }
    case 'report.save': { const r = S.get('reports', b.id) || err('Not found'); if (b.title != null) r.title = str(b.title, 120) || r.title; if (b.price != null) r.price = int(b.price, 0, 1e6) || 0; if (b.on != null) r.on = !!b.on; if (b.refresh) r.data = reportData(r.sport, r.city); S.save('reports'); return { msg: b.refresh ? 'Numbers refreshed' : 'Saved' }; }
    case 'report.del': { if (S.find('rsales', x => x.reportId === b.id && x.paid).length) err('People bought this report. Unpublish it instead.'); S.del('reports', b.id); return { msg: 'Report removed' }; }
    case 'fee.mark': { const f = S.get('fees', b.id) || err('Not found'); f.paid = !f.paid; f.paidAt = f.paid ? Date.now() : null; f.manual = true; S.save('fees'); return { msg: f.paid ? 'Marked as paid' : 'Marked as due' }; }
    case 'feature': { const ac = acOf(b.aid) || err('Academy not found'); const L = listing(ac, true); const sp = X.C.SPORTS[b.sport] ? b.sport : sportsOf(ac)[0]; const days = int(b.days, 1, 365) || 7; (L.featured = (L.featured || []).filter(f => f.until > Date.now())).push({ sport: sp, until: Date.now() + days * DAY, free: true }); S.save('listings'); return { msg: `${ac.name} featured for ${days} days (free)` }; }
    case 'profile.off': { const p = S.get('profiles', b.id) || err('Not found'); p.on = false; p.offAt = Date.now(); p.offBy = 'Veyra HQ'; S.save('profiles'); return { msg: 'Profile hidden from scouts' }; }
    case 'job.close': { const j = S.get('jobs', b.id) || err('Not found'); j.status = 'closed'; S.save('jobs'); return { msg: 'Job closed' }; }
    case 'event.off': { const e = S.get('events', b.id) || err('Not found'); e.on = !e.on; S.save('events'); return { msg: e.on ? 'Event shown again' : 'Event hidden' }; }
    case 'spon.off': { const x = S.get('spons', b.id) || err('Not found'); x.on = !x.on; S.save('spons'); return { msg: x.on ? 'Shown again' : 'Hidden' }; }
    case 'rent.off': { const r = S.get('rents', b.id) || err('Not found'); r.on = !r.on; S.save('rents'); return { msg: r.on ? 'Shown again' : 'Hidden' }; }
    case 'credits': { const ac = acOf(b.aid) || err('Academy not found'); const L = listing(ac, true); L.credits = (L.credits || 0) + (int(b.n, 1, 1000) || 10); S.save('listings'); const n = unlockWaiting(ac); return { msg: `Added. ${n ? n + ' waiting request(s) opened.' : ''}` }; }
  }
  err('Unknown action', 404);
}

/* ================= digest items for the automatic emails (other module calls this) ================= */
function digestItems(ac, since) {
  if (!ac) return []; since = since || Date.now() - 14 * DAY; const sp = sportsOf(ac), city = ckey(cityOf(ac)), out = [], base = X.BASE, O = cfg().on;
  const near = c => !city || ckey(c).includes(city) || city.includes(ckey(c));
  if (O.kit) kitFor(ac).filter(p => p.deal).slice(0, 3).forEach(p => out.push({ section: 'Kit deals for your academy', sport: p.sport, title: `${p.name}: ${p.deal}`, text: `${p.partner} · from ${inr(p.price)} a piece${p.tiers.length ? `, ${inr(p.tiers[p.tiers.length - 1].price)} for ${p.tiers[p.tiers.length - 1].min}+` : ''}. Order in bulk in the app.`, url: `${base}/#admin-store`, img: p.img || undefined }));
  if (O.courses) S.find('courses', c => c.on && (!c.sport || sp.includes(c.sport))).slice(0, 2).forEach(c => out.push({ section: 'Courses for your coaches', sport: c.sport ? spName(ac, c.sport) : 'All sports', title: c.title, text: `${c.price ? inr(c.price) : 'Free'} · ${(c.lessons || []).length} lessons · Veyra certificate when they pass.`, url: `${base}/courses/${c.id}` }));
  if (O.events) eventsOpen().filter(e => e.aid !== ac.id && (!e.sport || sp.includes(e.sport)) && near(cityOf(acOf(e.aid)))).slice(0, 3).forEach(e => { const v = evPublic(e); out.push({ section: 'Events near you', sport: v.sport, title: v.title, text: `${v.date} ${v.time} · ${v.venue} · by ${v.academy}`, url: `${base}/events/${e.id}` }); });
  if (O.grounds) rentsOpen().filter(r => r.aid !== ac.id && (!r.sport || sp.includes(r.sport)) && near(cityOf(acOf(r.aid)))).slice(0, 2).forEach(r => { const v = rentPublic(r); out.push({ section: 'Grounds you can book', sport: v.sport, title: `${v.name}, ${v.area || v.city}`, text: `${inr(v.price)} an hour · book free slots online.`, url: `${base}/grounds/${r.id}` }); });
  if (O.jobs) jobsOpen().filter(j => j.aid !== ac.id && sp.includes(j.sport) && near(j.city) && j.at > since).slice(0, 2).forEach(j => out.push({ section: 'Coach jobs near you', sport: spName(ac, j.sport), title: j.title, text: `${(acOf(j.aid) || {}).name} · ${j.city} · ${j.pay || 'pay on talk'}. Share with coaches you know.`, url: `${base}/jobs/${j.id}` }));
  if (O.find) { const L = listing(ac); const st = (S.doc('stats') || { search: {} }).search; const m = new Date(Date.now() + 19800000 - 30 * DAY).toISOString().slice(0, 7); let n = 0; Object.entries(st[m] || {}).forEach(([k, v]) => { const [s2, c2] = k.split('|'); if (sp.includes(s2) && (c2 === '*' || near(c2))) n += v; });
    if (n >= 5) out.push({ section: 'Parents looking for academies', sport: sp.map(k => spName(ac, k)).join(', '), title: `${n} searches for your sport${sp.length > 1 ? 's' : ''} near you last month`, text: L && L.on ? `You are listed on Veyra Find. ${cfg().price.leadFree} trial requests a month are free.` : 'Switch on your free Veyra Find listing so these parents can book a trial with you.', url: `${base}/#admin-find` }); }
  if (O.sponsor && !S.find('spons', x => x.aid === ac.id && x.on).length && ac.players.filter(p => !p.left).length >= 20) out.push({ section: 'Sponsors', sport: '', title: 'Local brands are looking for academies to sponsor', text: 'List what you can offer (jersey logo, banners, tournament name) and brands contact you.', url: `${base}/#admin-sponsors` });
  return out.map(i => Object.assign(i, { text: String(i.text).slice(0, 290) }));
}

/* ================= daily tidy (every hour) ================= */
function tick() {
  try {
    const now = Date.now();
    S.find('leads', l => l.status === 'locked' && !l.nudged && now - l.at > 5 * DAY).forEach(l => { l.nudged = now; const ac = acOf(l.aid); if (!ac) return; mailTo(l.email, 'Still looking for a trial class?', 'Other academies near you', `${X.escH(ac.name)} has not picked up your trial request yet. Here are other ${X.escH(spName(ac, l.sport))} academies near you.`, [], 'See academies', `${X.BASE}/find?sport=${l.sport}&city=${encodeURIComponent(cityOf(ac))}`); });
    S.save('leads');
    S.find('jobs', j => j.status === 'open' && (j.until || 0) < now).forEach(j => { j.status = 'closed'; }); S.save('jobs');
    S.find('gbook', k => k.status === 'requested' && k.date < today()).forEach(k => { k.status = 'cancelled'; }); S.save('gbook');
    S.find('tickets', t => t.status === 'pending' && now - t.at > 3 * DAY).forEach(t => { t.status = 'cancelled'; }); S.save('tickets');
  } catch (e) { console.error('market tick', e.message); }
}

/* ================= HTTP ================= */
const PAGE_RE = /^\/(find|jobs|courses|learn|cert|grounds|booking|events|ticket|sponsor|scouts|reports|report|partner|cover)(\/|$)/;
const match = p => p.startsWith('/api/mk/') || p.startsWith('/find-img/') || p === '/api/hq/mk' || PAGE_RE.test(p);
async function handle(req, res, p, M, u) {
  if (p === '/api/hq/mk') {
    const s = X.hqSession(req); if (!s) return X.bad(res, 'HQ is locked', 401);
    try { const b = await X.body(req, 2e5); const r = hqOp(b); X.save(); return X.send(res, 200, Object.assign(r || {}, { st: hqState() })); } catch (e) { return X.bad(res, e.message, e.code && e.code < 600 ? e.code : 400); }
  }
  if (p === '/api/mk/app') {
    if (M !== 'POST') return X.bad(res, 'Not found', 404);
    const s = X.session(req); if (!s) return X.bad(res, 'Please log in again', 401);
    if (X.limited(req, 'mka', 120, 60e3)) return X.bad(res, 'Slow down a little', 429);
    try { const b = await X.body(req, 1.8e6); const r = await appOp(s, b); return X.send(res, 200, Object.assign(r || {}, { st: appState(s) })); } catch (e) { return X.bad(res, e.message, e.code && e.code < 600 ? e.code : 400); }
  }
  if (p.startsWith('/api/mk/cert/') && M === 'GET') { // a coach applicant's certificate: only the admin of the academy they applied to
    const s = X.session(req); if (!s) return X.bad(res, 'Please log in again', 401);
    const a = S.get('apps', p.slice(13)); if (!a || a.aid !== s.aid || s.role !== 'admin' || !a.cert) return X.bad(res, 'Not found', 404);
    let buf; try { buf = fs.readFileSync(path.join(CERT_DIR(), a.id)); } catch (_) { return X.bad(res, 'Not found', 404); }
    return X.send(res, 200, buf, a.cert.type, { 'content-disposition': `inline; filename="${String(a.cert.name).replace(/[^\w. -]/g, '') || 'certificate'}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' });
  }
  if (p.startsWith('/find-img/') && M === 'GET') { const id = p.slice(10).replace(/\.jpg$/, ''); if (!/^[a-f0-9]{20}$/.test(id)) return X.bad(res, 'Not found', 404); let buf; try { buf = fs.readFileSync(path.join(PHOTOS(), id + '.jpg')); } catch (_) { return X.bad(res, 'Not found', 404); } return X.send(res, 200, buf, 'image/jpeg', { 'cache-control': 'public, max-age=31536000, immutable', 'content-security-policy': "default-src 'none'" }); }
  if (p === '/api/mk/info' && M === 'GET') { const c = cfg(); return X.send(res, 200, { on: c.on, price: c.price, ins: c.on.insurance && c.insurance.partner ? 1 : 0 }); }
  if (p.startsWith('/api/mk/pub/')) {
    if (M !== 'POST') return X.bad(res, 'Not found', 404);
    const what = p.slice(12);
    if (X.limited(req, 'mkp' + what, what === 'search' ? 60 : 12, 10 * 60e3)) return X.bad(res, 'Too many tries. Wait a few minutes.', 429);
    try {
      const b = await X.body(req, what === 'apply' ? 7e6 : 6e4);
      const F = {
        trial: () => trialRequest(b), apply: () => jobApply(b), enrol: () => enrol(b), quiz: () => quiz(b), book: () => gBook(b), ticket: () => buyTicket(b),
        utr: () => utr(b.kind === 'ticket' ? 'ticket' : 'ground', b), sponsor: () => sponsorInterest(b), cover: () => cover(b, 'public'),
        scoutjoin: () => { needOn('scouts'); const s = { id: S.id('sc'), token: tok(), name: need(str(b.name, 60), 'Add your name'), org: need(str(b.org, 80), 'Add your club, college or organisation'), kind: ['Club', 'Scout', 'College', 'Federation', 'League', 'Other'].includes(b.kind) ? b.kind : 'Other', email: str(b.email, 120).toLowerCase(), phone: str(b.phone, 20), city: str(b.city, 60), why: txt(b.why, 600), link: httpsUrl(b.link), status: 'pending', at: Date.now() };
          if (!okEmail(s.email)) err('Add your work email'); if (!b.agree) err('Please accept the scout rules'); if (S.one('scouts', x => x.email === s.email)) err('You already applied with this email. We reply within 2 working days.'); S.put('scouts', s); X.hqLog(`Scout application: ${s.name}, ${s.org}`); X.save(); return { msg: 'Thank you. Veyra checks every scout by hand and replies by email within 2 working days.' }; },
        scoutpass: () => { const s = scoutOf(b.t) || err('Your scout link is not valid', 403); return order('scoutpass', s.id, cfg().price.scoutPass, `Scout pass 30 days · ${s.name}`, {}, s); },
        scoutcontact: () => { const s = scoutOf(b.t) || err('Your scout link is not valid', 403); if (!passOn(s)) err('Your scout pass has ended'); return scoutContact(s, b); },
        report: () => { needOn('reports'); const r = S.get('reports', b.id); if (!r || !r.on) err('Report not found'); const name = need(str(b.name, 60), 'Add your name'), email = str(b.email, 120).toLowerCase(); if (!okEmail(email)) err('Add your email'); const x = S.put('rsales', { id: S.id('rs'), reportId: r.id, name, org: str(b.org, 80), email, token: tok(), paid: !r.price, at: Date.now() }); if (!r.price) return { msg: 'Here it is.', go: `/report/${x.token}` }; return order('report', x.id, r.price, `Report: ${r.title}`, {}, { name, email }); },
        partner: () => partnerOp(b),
        verify: async () => { const py = await verify(b); return Object.assign({ msg: 'Payment received.' }, py.result || {}); }
      };
      if (!F[what]) return X.bad(res, 'Not found', 404);
      const r = await F[what](); X.save(); return X.send(res, 200, r || {});
    } catch (e) { return X.bad(res, e.message, e.code && e.code < 600 ? e.code : 400); }
  }
  if (M !== 'GET' && M !== 'HEAD') return X.bad(res, 'Not found', 404);
  const out = PG.route(p, u); if (!out) return X.send(res, 404, PG.notFound(), 'text/html; charset=utf-8');
  return X.send(res, out.code || 200, out.html, 'text/html; charset=utf-8', Object.assign({ 'cache-control': 'no-cache' }, out.noindex ? { 'x-robots-tag': 'noindex' } : {}));
}
function partnerOp(b) {
  const pa = S.one('partners', x => x.token === String(b.t || '')); if (!pa) err('Partner link not valid', 403);
  if (b.what === 'status') { const o = S.get('orders', b.id); if (!o || o.partnerId !== pa.id) err('Order not found'); const flow = { placed: ['confirmed', 'cancelled'], confirmed: ['dispatched', 'cancelled'], dispatched: ['delivered'] };
    if (!(flow[o.status] || []).includes(b.status)) err('This order cannot move to that step'); o.status = b.status; o.log.push({ at: Date.now(), s: b.status, by: pa.name, note: str(b.note, 200) }); if (b.status === 'confirmed' && b.invoice) o.invoice = str(b.invoice, 60); S.save('orders');
    const ac = acOf(o.aid); if (ac) tell(ac, ['admin', 'manager'], { ico: 'gift', title: `Kit order ${o.no}: ${b.status}`, sub: `${pa.name}${b.note ? ' · ' + str(b.note, 120) : ''}`, href: { admin: 'store', manager: 'store' } }, `Kit order ${o.no} is ${b.status}`, [['Partner', pa.name], ['Total', inr(o.total)], ['Note', str(b.note, 200) || '-']], 'Open Kit store');
    return { msg: `Order ${o.no} marked ${b.status}`, go: `/partner/${pa.token}` }; }
  if (b.what === 'deal') { const pr = S.get('products', b.id); if (!pr || pr.partnerId !== pa.id) err('Product not found'); pr.deal = str(b.deal, 120); pr.dealUntil = isDate(b.until) ? b.until : ''; const pz = int(b.price, 1, 1e6); if (pz) pr.price = pz; S.save('products'); return { msg: 'Saved. Matching academies see it in the app and their email digest.', go: `/partner/${pa.token}` }; }
  err('Unknown action');
}

/* public URLs for sitemap.xml */
function sitemap() {
  const O = cfg().on, u = [];
  [['find', 'find'], ['jobs', 'jobs'], ['courses', 'courses'], ['grounds', 'grounds'], ['events', 'events'], ['sponsor', 'sponsor'], ['reports', 'reports'], ['scouts', 'scouts']].forEach(([k, p]) => { if (O[k]) u.push('/' + p); });
  if (O.find) { S.find('listings', l => l.on).forEach(l => { const ac = acOf(l.aid); if (isLive(ac) && ac.batches.length) u.push('/find/' + l.slug); }); const cs = new Set(); S.find('listings', l => l.on).forEach(l => { const ac = acOf(l.aid); if (isLive(ac)) sportsOf(ac).filter(k => k !== 'other').forEach(k => cs.add(`/find?sport=${k}&amp;city=${encodeURIComponent(cityOf(ac))}`)); }); cs.forEach(x => u.push(x)); }
  if (O.jobs) jobsOpen().forEach(j => u.push('/jobs/' + j.id)); if (O.courses) S.find('courses', c => c.on).forEach(c => u.push('/courses/' + c.id));
  if (O.grounds) rentsOpen().forEach(r => u.push('/grounds/' + r.id)); if (O.events) eventsOpen().forEach(e => u.push('/events/' + e.id)); if (O.sponsor) sponsOpen().forEach(s => u.push('/sponsor/' + s.id));
  if (O.insurance && cfg().insurance.partner) u.push('/cover');
  return u.slice(0, 5000);
}
function init(ctx) {
  X = ctx; S = Store(path.join(ctx.DATA, 'market')); seedCourses();
  PG = Pages({ X, S, cfg, matchFeeFor, on, acOf, isLive, paused, listing, findList, acPublic, jobsOpen, jobPublic, coursePublic, rentsOpen, rentPublic, gFree, eventsOpen, evPublic, sponsOpen, sponPublic, scoutOf, passOn, scoutSearch, profileCard, kitFor, orderView, today, inr, cityOf, areaOf, sportsOf, spName, SPORTS, ckey, CONSENT, isDate });
  setInterval(tick, 3600e3); setTimeout(tick, 60e3);
  return api;
}
const api = { init, match, handle, shell: o => PG.shell(o).html, paid: pay => pay && pay.notes && pay.notes.product === 'market' ? !!captured(pay.notes.pid, pay.amount, pay.id, pay.order_id) : false, digestItems, backup: to => S && S.backup(to), flush: () => S && S.flush(), sitemap, _t: { appState, appOp, hqOp, hqState, reportData, profileCard } };
module.exports = api;
