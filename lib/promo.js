/* Brand ads + tournament listings (1.16.0).
   Brands (kit shops, coaches, turfs) and tournament organisers fill a form on /advertise or /tournaments/list, pay by Razorpay
   (a basic tournament listing is free), and Veyra HQ approves every one. Only academy OWNERS and MANAGERS ever see them:
   never parents or children. They show as a sponsored card in the owner app, in the fortnightly sport email, and as at most
   one phone notification a week (owners can turn that off). Reach: cities, whole states, all of India, or a radius in km.
   Brands and organisers get a private report link with views, clicks and entries. No GST. */
'use strict';
const crypto = require('crypto');
const PL = require('./places.js');

module.exports = function promo(deps) {
  const { db, C, BASE, mail, save, hqLog, escH, push, rzp, acMailHtml } = deps;
  const esc = escH, DAY = 864e5, T = C.T;
  const today = () => T.date(Date.now());
  const inr = n => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  const own = (o, k) => typeof k === 'string' && o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
  const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const isDate = v => /^\d{4}-\d\d-\d\d$/.test(v || '') && !isNaN(Date.parse(v));
  const httpsOk = v => /^https:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(v || '');
  const AGES = ['U-8', 'U-10', 'U-12', 'U-14', 'U-16', 'U-17', 'U-19', 'Open / senior'];
  const RADII = [10, 25, 50, 100];
  const DEF_PRICES = { city: 499, state: 1999, india: 5999, radius: { 10: 399, 25: 799, 50: 1499, 100: 2499 }, featured: 999 };

  function P() {
    const h = db.hq; const m = h.promo || (h.promo = {});
    if (!m.secret) m.secret = crypto.randomBytes(18).toString('base64url');
    if (!m.prices) m.prices = JSON.parse(JSON.stringify(DEF_PRICES));
    ['ads', 'tourns', 'pushLog'].forEach(k => { if (!Array.isArray(m[k])) m[k] = []; });
    if (m.on == null) m.on = true; if (m.basicFree == null) m.basicFree = true;
    return m;
  }
  const sig = (s) => crypto.createHmac('sha256', P().secret).update(s).digest('base64url').slice(0, 20);
  const newId = p => p + crypto.randomBytes(5).toString('hex');
  const reportUrl = x => `${BASE}/${x.id.startsWith('ad') ? 'advertise' : 'tournaments'}/report?t=${x.id}.${sig('rep|' + x.id)}`;
  const byToken = (list, t) => { t = String(t || ''); const i = t.lastIndexOf('.'); if (i < 1) return null; const id = t.slice(0, i); if (t.slice(i + 1) !== sig('rep|' + id)) return null; return list.find(x => x.id === id) || null; };

  /* ---------- reach ---------- */
  const acPlace = ac => ac.loc || PL.placeOf(ac.place) || null;
  function cleanReach(r) {
    r = r || {}; const type = ['india', 'states', 'cities', 'radius'].includes(r.type) ? r.type : null; if (!type) throw new Error('Pick where to show it');
    if (type === 'india') return { type };
    if (type === 'states') { const states = [...new Set((r.states || []).filter(s => PL.STATES.includes(s)))].slice(0, 36); if (!states.length) throw new Error('Pick at least one state'); return { type, states }; }
    if (type === 'cities') { const cities = [...new Set((r.cities || []).map(c => (PL.cityOf(c) || [])[0]).filter(Boolean))].slice(0, 20); if (!cities.length) throw new Error('Pick at least one city'); return { type, cities }; }
    const c = PL.cityOf(r.centre); if (!c) throw new Error('Pick the centre city'); const km = RADII.includes(Number(r.km)) ? Number(r.km) : null; if (!km) throw new Error('Pick the distance');
    return { type, centre: c[0], km };
  }
  function reaches(reach, ac) {
    if (!reach || reach.type === 'india') return true; const pl = acPlace(ac); if (!pl) return false;
    if (reach.type === 'states') return reach.states.includes(pl.state);
    if (reach.type === 'cities') return reach.cities.includes(pl.city);
    const c = PL.cityOf(reach.centre); const d = PL.km(pl, c && { lat: c[2], lng: c[3] }); return d != null && d <= reach.km;
  }
  const reachText = r => !r || r.type === 'india' ? 'All of India' : r.type === 'states' ? r.states.join(', ') : r.type === 'cities' ? r.cities.join(', ') : `Within ${r.km} km of ${r.centre}`;
  function adPrice(reach, weeks) {
    const p = P().prices, w = Math.max(1, Math.min(12, Math.round(weeks) || 1));
    const per = reach.type === 'india' ? p.india : reach.type === 'states' ? p.state * reach.states.length : reach.type === 'cities' ? p.city * reach.cities.length : (p.radius[reach.km] || p.radius[25]);
    return Math.min(p.india, per) * w; // never more than all of India
  }
  // how many academies an ad would reach today (shown to the brand while they fill the form)
  const reachCount = (reach, sports) => Object.values(db.academies).filter(ac => !ac.demo && C.planActive(ac, Date.now()) && (!sports.length || C.sportsUsed(ac).some(k => sports.includes(k))) && reaches(reach, ac)).length;

  /* ---------- create (public forms) ---------- */
  function cleanSports(list) { const s = [...new Set((list || []).filter(k => own(C.SPORTS, k) && k !== 'other'))]; return s; }
  function newAd(b) {
    const brand = str(b.brand, 60), email = str(b.email, 120).toLowerCase(); if (!brand) throw new Error('Add your brand or shop name'); if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Add your email (we send the report link there)');
    const sports = cleanSports(b.sports), reach = cleanReach(b.reach), weeks = Math.max(1, Math.min(12, Math.round(+b.weeks) || 0)); if (!+b.weeks) throw new Error('Pick how many weeks');
    const start = isDate(b.start) && b.start >= today() ? b.start : null; if (!start) throw new Error('Pick a start date from today');
    const title = str(b.title, 70), text = str(b.text, 180), link = str(b.link, 300), image = str(b.image, 300);
    if (!title) throw new Error('Add a headline'); if (!httpsOk(link)) throw new Error('Add the link people open, starting with https://'); if (image && !httpsOk(image)) throw new Error('The image link must start with https://');
    const ad = { id: newId('ad'), brand, email, phone: '', sports, reach, weeks, start, end: T.add(start, weeks * 7 - 1), title, text, link, image, cta: str(b.cta, 24) || 'Open', price: adPrice(reach, weeks), status: 'unpaid', at: Date.now(), views: 0, clicks: 0, byDay: {}, seen: {}, pushes: 0 };
    P().ads.unshift(ad); P().ads.length = Math.min(P().ads.length, 2000); return ad;
  }
  function newTourn(b) {
    const org = str(b.org, 60), email = str(b.email, 120).toLowerCase(); if (!org) throw new Error('Add the organiser name'); if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Add your email (entries come there)');
    const sport = own(C.SPORTS, b.sport) && b.sport !== 'other' ? b.sport : null; if (!sport) throw new Error('Pick the sport');
    const name = str(b.name, 90); if (!name) throw new Error('Add the tournament name');
    const c = PL.cityOf(b.city); if (!c) throw new Error('Pick the city');
    const start = isDate(b.start) ? b.start : null, end = isDate(b.end) ? b.end : start, lastReg = isDate(b.lastReg) ? b.lastReg : start;
    if (!start || start < today()) throw new Error('Pick a start date from today'); if (end < start) throw new Error('The end date is before the start'); if (lastReg > start) throw new Error('Last date to register must be on or before the start');
    const ages = [...new Set((b.ages || []).filter(a => AGES.includes(a)))]; if (!ages.length) throw new Error('Pick the age groups');
    const fee = Math.max(0, Math.min(100000, Math.round(+b.fee) || 0)), map = str(b.map, 300), link = str(b.link, 300);
    if (map && !httpsOk(map)) throw new Error('The map link must start with https://'); if (link && !httpsOk(link)) throw new Error('The website link must start with https://');
    const featured = b.plan === 'featured', basicFree = P().basicFree;
    const t = { id: newId('tn'), org, email, sport, name, city: c[0], state: c[1], venue: str(b.venue, 120), map, link, ages, start, end, lastReg, fee, desc: str(b.desc, 400), featured, price: featured || !basicFree ? P().prices.featured : 0, status: featured || !basicFree ? 'unpaid' : 'review', at: Date.now(), views: 0, seen: {}, entries: [], pushes: 0 };
    P().tourns.unshift(t); P().tourns.length = Math.min(P().tourns.length, 3000); return t;
  }

  /* ---------- payment ---------- */
  const rzpOn = () => { const R = db.hq.settings.razorpay || {}; return !!(R.keyId && R.keySecret); };
  async function order(x) {
    if (!x.price) return null; if (!rzpOn()) return null;
    const o = await rzp('POST', '/orders', { amount: x.price * 100, currency: 'INR', receipt: 'vp-' + x.id, notes: { product: x.id.startsWith('ad') ? 'ad' : 'tourn', pid: x.id, name: (x.brand || x.org || '').slice(0, 80) } });
    if (!o || !o.id) throw new Error((o && o.error && o.error.description) || 'Could not start the payment'); x.orderId = o.id; return { id: o.id, amount: o.amount, key: db.hq.settings.razorpay.keyId };
  }
  function find(id) { return P().ads.find(x => x.id === id) || P().tourns.find(x => x.id === id) || null; }
  function paid(id, amount, payId, by) {
    const x = find(id); if (!x || x.status !== 'unpaid') return x;
    x.status = 'review'; x.paidAt = Date.now(); x.paid = Math.round(amount || x.price); x.payId = payId || ''; x.paidBy = by || 'Razorpay';
    hqLog(`${x.id.startsWith('ad') ? 'Ad' : 'Tournament'} paid ${inr(x.paid)}: ${x.title || x.name} (${x.brand || x.org}). Waiting for your approval.`);
    mail('marketing@veyracreatives.com', `To approve: ${x.id.startsWith('ad') ? 'ad from ' + x.brand : 'tournament ' + x.name}`, `Open Veyra Academy HQ > Ads & tournaments to approve or reject it.\n\n${x.title || x.name}\n${x.brand || x.org} · ${x.email}`);
    note(x, 'received'); save(); return x;
  }
  async function verify(b) {
    const R = db.hq.settings.razorpay; const exp = crypto.createHmac('sha256', R.keySecret || '').update(b.razorpay_order_id + '|' + b.razorpay_payment_id).digest('hex');
    const ok = Buffer.from(exp), got = Buffer.from(String(b.razorpay_signature || '')); if (ok.length !== got.length || !crypto.timingSafeEqual(ok, got)) throw new Error('Payment could not be checked. If money left your account, email marketing@veyracreatives.com.');
    const o = await rzp('GET', '/orders/' + encodeURIComponent(b.razorpay_order_id)); const x = o && o.notes && find(o.notes.pid); if (!x) throw new Error('Listing not found');
    paid(x.id, Math.round(o.amount / 100), b.razorpay_payment_id); return x;
  }
  function webhook(pay) { if (pay && pay.notes && (pay.notes.product === 'ad' || pay.notes.product === 'tourn') && pay.notes.pid) { paid(pay.notes.pid, Math.round(pay.amount / 100), pay.id); return true; } return false; }

  /* ---------- emails to brands / organisers ---------- */
  function note(x, what) {
    const isAd = x.id.startsWith('ad'), nm = isAd ? x.title : x.name;
    const lines = { received: `We got your ${isAd ? 'ad' : 'tournament listing'} "${nm}"${x.paid ? ` and your payment of ${inr(x.paid)}` : ''}. Our team checks every listing, usually within one working day, and emails you when it is live.`,
      approved: isAd ? `Your ad "${nm}" is approved. It shows to ${x.sports.length ? x.sports.map(k => C.SPORTS[k].name).join(', ') : 'all'} academy owners (${reachText(x.reach)}) from ${T.full(x.start)} to ${T.full(x.end)}.` : `Your tournament "${nm}" is now listed for ${C.SPORTS[x.sport].name} academies near ${x.city}. Academies can send you an "interested" request with the number of players, straight to this email.`,
      rejected: `We could not approve "${nm}".${x.why ? ' Reason: ' + x.why + '.' : ''}${x.paid ? ` Your payment of ${inr(x.paid)} will be refunded in full within 5 to 7 working days.` : ''} Reply to this email if you want to change it and try again.` };
    const body = `Hi ${isAd ? x.brand : x.org},\n\n${lines[what]}\n\nYour report (views${isAd ? ', clicks' : ' and entries'}): ${reportUrl(x)}\n${what !== 'rejected' && !isV(x.email) ? `\nOptional: get the Verified badge so academy owners trust your listing more. It takes 2 minutes, once: ${vfLink(x.email)}\n` : ''}\nNo GST is charged.\nQuestions: marketing@veyracreatives.com\n\nVeyra Academy`;
    mail(x.email, { received: 'We got your listing: Veyra Academy', approved: 'Your listing is live: Veyra Academy', rejected: 'About your listing: Veyra Academy' }[what], body).catch?.(() => {});
  }

  /* ---------- what an academy sees (owners and managers only) ---------- */
  const liveAd = (a, d) => a.status === 'approved' && a.start <= d && a.end >= d;
  const liveTourn = (t, d) => t.status === 'approved' && t.end >= d;
  function adsFor(ac, d) { d = d || today(); const sp = C.sportsUsed(ac); return P().ads.filter(a => liveAd(a, d) && (!a.sports.length || a.sports.some(k => sp.includes(k))) && reaches(a.reach, ac)); }
  function tournsFor(ac, d) {
    d = d || today(); const sp = C.sportsUsed(ac), pl = acPlace(ac);
    return P().tourns.filter(t => liveTourn(t, d) && sp.includes(t.sport)).map(t => { const c = PL.cityOf(t.city); return { t, km: PL.km(pl, c && { lat: c[2], lng: c[3] }) }; })
      .sort((a, b) => (a.km == null ? 9999 : a.km) - (b.km == null ? 9999 : b.km) || (b.t.featured - a.t.featured) || (a.t.start < b.t.start ? -1 : 1));
  }
  const seenOnce = (x, aid, d) => { const k = aid + '|' + d; if (x.seen[k]) return; x.seen[k] = 1; x.views++; if (x.byDay) x.byDay[d] = (x.byDay[d] || 0) + 1; const ks = Object.keys(x.seen); if (ks.length > 5000) ks.slice(0, ks.length - 4000).forEach(k2 => delete x.seen[k2]); };
  const clickUrl = (a, aid) => `${BASE}/p/c/${a.id}?a=${encodeURIComponent(aid)}&s=${sig('c|' + a.id + '|' + aid)}`;
  // for C.boot: the sponsored card + tournaments near you. Counting a view once per academy per day.
  function forAcademy(ac, role) {
    if (!P().on || !(role === 'admin' || role === 'manager') || ac.demo) return null;
    const d = today(), pl = acPlace(ac), ads = adsFor(ac, d); const pick = ads.sort(() => Math.random() - .5).slice(0, 2); pick.forEach(a => seenOnce(a, ac.id, d));
    const ts = tournsFor(ac, d).slice(0, 40); ts.slice(0, 10).forEach(x => seenOnce(x.t, ac.id, d));
    const mine = ac.promoInt || {};
    return { place: pl ? [pl.city, pl.state].filter(Boolean).join(', ') : '', pushOff: !!ac.promoPushOff,
      ads: pick.map(a => ({ id: a.id, verified: isV(a.email), brand: a.brand, title: a.title, text: a.text, image: a.image, cta: a.cta, url: clickUrl(a, ac.id), sports: a.sports })),
      tourns: ts.map(({ t, km }) => ({ id: t.id, verified: isV(t.email), sport: t.sport, name: t.name, org: t.org, city: t.city, state: t.state, venue: t.venue, map: t.map, link: t.link, ages: t.ages, start: t.start, end: t.end, lastReg: t.lastReg, fee: t.fee, desc: t.desc, featured: !!t.featured, km, sent: own(mine, t.id) || null })) };
  }
  function interest(ac, user, b) {
    const t = P().tourns.find(x => x.id === b.id && liveTourn(x, today())); if (!t) throw new Error('This tournament is not listed any more');
    if (!C.sportsUsed(ac).includes(t.sport)) throw new Error('Your academy has no ' + C.SPORTS[t.sport].name + ' batch');
    if (t.lastReg < today()) throw new Error('Registration for this tournament has closed');
    const n = Math.max(1, Math.min(200, Math.round(+b.players) || 0)); if (!+b.players) throw new Error('How many players want to play?');
    const msg = str(b.note, 300), ages = (b.ages || []).filter(a => t.ages.includes(a));
    const pl = acPlace(ac); const e = { aid: ac.id, academy: ac.name, place: pl ? pl.city : str(ac.place, 60), name: user.name, email: user.email, players: n, ages, note: msg, at: Date.now() };
    t.entries = t.entries.filter(x => x.aid !== ac.id); t.entries.unshift(e); ac.promoInt = ac.promoInt || {}; ac.promoInt[t.id] = { at: e.at, players: n };
    const acV = isV((user.email || '')) || (ac.admins || []).some(uid => isV(((db.users[uid] || {}).email) || '')); e.verified = acV;
    const tx = `Hi ${t.org},\n\n${ac.name}${acV ? ' (Verified academy)' : ''}${e.place ? ' (' + e.place + ')' : ''} wants to send ${n} player${n > 1 ? 's' : ''} to ${t.name}${ages.length ? ' (' + ages.join(', ') + ')' : ''}.\n${msg ? '\nTheir note: ' + msg + '\n' : ''}\nContact: ${user.name}, ${user.email}\nReply to this email to reach them.\n\nAll entries: ${reportUrl(t)}`;
    mail(t.email, `${ac.name} wants to play ${t.name}`, tx + '\n\nVeyra Academy', acMailHtml ? acMailHtml(ac, '', tx) : null, { replyTo: user.email }).catch?.(() => {}); // academy logo on top (1.19.0)
    save(); return `Sent to ${t.org}. They reply to ${user.email}.`;
  }

  /* ---------- fortnightly email (lib/mk.js digest) ---------- */
  function digestItems(ac) {
    if (!P().on) return [];
    const d = today(), out = []; adsFor(ac, d).slice(0, 2).forEach(a => { seenOnce(a, ac.id, d); out.push({ section: 'Sponsored', title: `${a.brand}: ${a.title}`, text: a.text, url: clickUrl(a, ac.id) }); });
    const mEnd = T.add(d, 31); tournsFor(ac, d).filter(x => x.t.start <= mEnd && x.t.lastReg >= d).slice(0, 5).forEach(({ t, km }) => out.push({ section: `Tournaments this month in ${C.spName(ac, t.sport)}`, sport: t.sport, title: t.name, text: `${T.full(t.start)} · ${t.city}${km != null ? ` (${km} km)` : ''} · ${t.ages.join(', ')} · entry ${t.fee ? inr(t.fee) : 'free'} · register by ${T.full(t.lastReg)}. Send an "interested" request from your admin.`, url: `${BASE}/#admin-tournaments` }));
    return out;
  }

  /* ---------- phone notifications: at most one sponsored push a week per owner, never to parents ---------- */
  function pushTick() {
    const m = P(); if (!m.on || typeof push !== 'function') return; const d = today(), now = Date.now();
    Object.values(db.academies).forEach(ac => {
      if (ac.demo || ac.promoPushOff || !C.planActive(ac, now) || (ac.promoPushAt || 0) > now - 7 * DAY) return;
      const fresh = x => !(ac.promoPushed || {})[x.id];
      const ad = adsFor(ac, d).filter(fresh).sort((a, b) => a.pushes - b.pushes)[0];
      const tn = !ad && tournsFor(ac, d).filter(x => x.t.featured && x.t.lastReg >= d && fresh(x.t))[0];
      const x = ad || (tn && tn.t); if (!x) return;
      const uids = (ac.admins || []).slice(0, 3); if (!uids.length) return;
      ac.promoPushAt = now; ac.promoPushed = ac.promoPushed || {}; ac.promoPushed[x.id] = now; x.pushes = (x.pushes || 0) + 1;
      push(uids, ad ? { title: `Sponsored · ${ad.brand}`, body: ad.title, url: '/#admin-home', tag: 'promo' } : { title: `Tournament near you: ${x.name}`, body: `${T.full(x.start)} · ${x.city} · register by ${T.full(x.lastReg)}`, url: '/#admin-tournaments', tag: 'promo' });
    });
    save();
  }

  /* ---------- HQ ---------- */
  const pub = x => Object.assign({}, x, { seen: undefined, report: reportUrl(x), reachText: x.reach ? reachText(x.reach) : '', sportNames: x.sports ? x.sports.map(k => C.SPORTS[k].name) : [C.SPORTS[x.sport].name] });
  function state() {
    const m = P(), d = today(), mo = d.slice(0, 7), all = m.ads.concat(m.tourns), paidL = all.filter(x => x.paid);
    return { on: m.on, basicFree: m.basicFree, prices: m.prices, radii: RADII, ages: AGES, rzp: rzpOn(),
      income: { month: paidL.filter(x => T.date(x.paidAt).slice(0, 7) === mo).reduce((t, x) => t + x.paid, 0), all: paidL.filter(x => x.status !== 'refunded').reduce((t, x) => t + x.paid, 0), ads: m.ads.filter(x => x.paid).reduce((t, x) => t + x.paid, 0), tourns: m.tourns.filter(x => x.paid).reduce((t, x) => t + x.paid, 0) },
      counts: { verify: deps.VER ? deps.VER.list().filter(w => w.status === 'pending').length : 0, review: all.filter(x => x.status === 'review').length, liveAds: m.ads.filter(a => liveAd(a, d)).length, liveTourns: m.tourns.filter(t => liveTourn(t, d)).length, unpaid: all.filter(x => x.status === 'unpaid').length },
      verify: deps.VER ? deps.VER.list() : [], ads: m.ads.slice(0, 300).map(x => Object.assign(pub(x), { verified: isV(x.email) })), tourns: m.tourns.slice(0, 300).map(t => Object.assign(pub(t), { verified: isV(t.email), entries: t.entries.slice(0, 50) })) };
  }
  function act(b) {
    const m = P(), x = b.id ? find(b.id) : null, label = x ? (x.title || x.name) : '';
    switch (b.what) {
      case 'approve': if (!x) throw new Error('Not found'); if (x.status === 'unpaid' && x.price) throw new Error('Not paid yet. Use Mark paid if they paid you another way.'); x.status = 'approved'; x.decidedAt = Date.now(); note(x, 'approved'); hqLog(`Approved: ${label}`); return 'Approved. They got an email with their report link.';
      case 'reject': if (!x) throw new Error('Not found'); x.status = 'rejected'; x.why = str(b.why, 200).replace(/\.+$/, ''); x.decidedAt = Date.now(); note(x, 'rejected'); hqLog(`Rejected: ${label}`); return x.paid ? `Rejected. Refund ${inr(x.paid)} in Razorpay (payment ${x.payId || 'manual'}), then mark it refunded.` : 'Rejected. They got an email.';
      case 'refunded': if (!x) throw new Error('Not found'); x.status = 'refunded'; hqLog(`Refunded: ${label}`); return 'Marked as refunded';
      case 'paid': if (!x) throw new Error('Not found'); if (x.status !== 'unpaid') throw new Error('Already paid'); paid(x.id, +b.amount || x.price, '', 'HQ (manual)'); return 'Marked paid. Approve it when ready.';
      case 'stop': if (!x) throw new Error('Not found'); x.status = 'ended'; hqLog(`Stopped: ${label}`); return 'Stopped. It no longer shows.';
      case 'delete': if (!x) throw new Error('Not found'); m.ads = m.ads.filter(y => y.id !== x.id); m.tourns = m.tourns.filter(y => y.id !== x.id); return 'Deleted';
      case 'prices': { const p = b.prices || {}, n = v => { const k = Math.round(+v); if (!(k >= 0 && k <= 1000000)) throw new Error('Prices must be 0 to 10,00,000'); return k; };
        m.prices = { city: n(p.city), state: n(p.state), india: n(p.india), radius: Object.fromEntries(RADII.map(r => [r, n((p.radius || {})[r])])), featured: n(p.featured) }; if (b.basicFree != null) m.basicFree = !!b.basicFree; hqLog('Ad and tournament prices changed'); return 'Prices saved'; }
      case 'on': m.on = !!b.on; hqLog(`Ads and tournaments ${m.on ? 'on' : 'off'} in academy apps`); return m.on ? 'Showing in academy apps' : 'Hidden from academy apps';
      default: throw new Error('Unknown action');
    }
  }
  function click(id, aid, s) { const a = P().ads.find(x => x.id === id); if (!a || s !== sig('c|' + id + '|' + aid)) return null; a.clicks++; const d = today(); a.clicksDay = a.clicksDay || {}; a.clicksDay[d] = (a.clicksDay[d] || 0) + 1; save(); return a.link; }

  /* ---------- public pages ---------- */
  const STYLE = `<style>
.doc{max-width:860px;margin:0 auto;padding:4px 0 40px;display:grid;gap:18px;line-height:1.55}.doc h1{font:900 clamp(32px,6vw,52px)/1 var(--f-display);text-transform:uppercase;font-stretch:75%;margin:4px 0 0}.doc h2{font:800 20px/1.25 var(--f-body);margin:6px 0 0}.lead{font-size:17px;color:var(--ink-2)}.back{font-weight:600;color:var(--brand);text-decoration:none}
.box{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px;display:grid;gap:14px}.row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.f{display:grid;gap:6px}.f>span{font-weight:600;font-size:14px}.f small{color:var(--ink-3);font-size:12.5px}
.f input,.f select,.f textarea{font:inherit;font-size:15px;padding:11px 12px;border:1px solid var(--line-2);border-radius:12px;background:#fff;width:100%;box-sizing:border-box}.f textarea{min-height:80px;resize:vertical}
[hidden]{display:none!important}.pick{display:grid;gap:8px}.pick input[type=search]{font:inherit;font-size:15px;padding:10px 12px;border:1px solid var(--line-2);border-radius:12px;width:100%;box-sizing:border-box}.pick-l{max-height:220px;overflow:auto;border:1px solid var(--line-2);border-radius:12px;padding:6px;display:grid;gap:2px;background:#fff}.pick-l label{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:14.5px}.pick-l label:has(input:checked){background:var(--wash);color:var(--brand);font-weight:600}.pick-l input{accent-color:var(--brand);width:18px;height:18px;flex:none}.pick-n{color:var(--brand)!important;font-weight:600}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chips label{white-space:nowrap;flex:none;display:inline-flex;gap:6px;align-items:center;border:1px solid var(--line-2);border-radius:999px;padding:7px 12px;font-size:14px;cursor:pointer;background:#fff}.chips input{accent-color:var(--brand)}.chips label:has(input:checked){border-color:var(--brand);background:var(--wash);color:var(--brand);font-weight:600}
.seg{display:flex;flex-wrap:wrap;gap:8px}.seg label{flex:1 1 120px;border:1px solid var(--line-2);border-radius:12px;padding:10px 12px;cursor:pointer;background:#fff;font-size:14px}.seg label:has(input:checked){border-color:var(--brand);background:var(--wash)}.seg input{margin-right:6px;accent-color:var(--brand)}.seg b{display:block}
.sum{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;background:var(--wash);border-radius:14px;padding:14px 16px}.sum b{font-size:24px}.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:12px;border:0;background:var(--brand);color:#fff;font:700 16px var(--f-body);cursor:pointer;text-decoration:none}.btn[disabled]{opacity:.6}
.msg{padding:12px 14px;border-radius:12px;background:#FEF2F2;color:#991B1B;display:none}.msg.ok{background:#ECFDF5;color:#065F46}.pts{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.pts div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px}.pts b{display:block;color:var(--brand)}.pts p{margin:4px 0 0;font-size:14px;color:var(--ink-2)}
.prev{border:1px dashed var(--line-2);border-radius:14px;padding:14px;display:grid;gap:6px;background:#FFFBEB}.prev small{color:#92400E;font-weight:700;font-size:11px;letter-spacing:.06em;text-transform:uppercase}.prev img{max-width:100%;border-radius:10px}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}.kpi div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px}.kpi b{display:block;font-size:26px}.kpi span{color:var(--ink-3);font-size:13px}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;padding:9px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--ink-3);font-weight:600;font-size:12.5px}.tw{overflow-x:auto}
.vf-opt,.vf-ok{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}.vf-opt span{flex:1 1 260px;color:var(--ink-2);font-size:14.5px}.vf-opt b{flex:1 1 100%}.vf-ok{background:#ECFDF5;border-color:#A7F3D0}.vf-opt .btn{background:#fff;color:var(--brand);border:1px solid var(--brand);min-height:44px}
@media (max-width:640px){.row2,.pts{grid-template-columns:1fr}}</style>`;
  // every partner page uses the site header and footer (lib/market-pages.js shell), set by server.js with setShell
  let SHELL = null; const setShell = f => { SHELL = f; };
  const wrap = ([title, desc, canon, extra], body) => { const t = String(title).replace(/ \| Veyra Academy$/, ''), inner = `<div class="doc">${body}${foot}</div>`;
    return SHELL ? SHELL({ title: t, desc, canon: canon || '', noindex: !canon, head: STYLE + (extra || ''), body: inner }) : `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t)}</title><link rel="stylesheet" href="/style.css">${STYLE}${extra || ''}</head><body><main>${inner}</main></body></html>`; };
  const BADGE = '<span class="vf-badge" title="Veyra checked this business">✓ Verified</span>';
  const isV = email => !!(deps.VER && deps.VER.isVerified(email));
  const vfLink = email => `${BASE}/verify?e=${encodeURIComponent(email || '')}`;
  const vfBox = (email, what) => isV(email) ? `<div class="box vf-ok">${BADGE}<span>Your ${what} shows the Verified badge to academy owners.</span></div>` : `<div class="box vf-opt"><b>Optional: get the Verified badge</b><span>Academy owners reply more to verified businesses. Confirm your email and share what you have (GST, shop licence, website or Instagram). Not needed to list.</span><a class="btn btn-ghost" href="${esc(vfLink(email))}">Get verified</a></div>`;
  const foot = '<p style="color:var(--ink-3);font-size:14px">Questions? <a href="mailto:marketing@veyracreatives.com">marketing@veyracreatives.com</a> · No GST is charged.</p>';
  const sportChips = (name, pre) => `<div class="chips">${C.SPORT_ORDER.filter(k => k !== 'other').map(k => `<label><input type="checkbox" name="${name}" value="${k}" ${(pre || []).includes(k) ? 'checked' : ''}>${esc(C.SPORTS[k].name)}</label>`).join('')}</div>`;
  const pick = (name, list, ph) => `<div class="pick"><input type="search" placeholder="${esc(ph)}" data-filter="${name}" aria-label="${esc(ph)}"><div class="pick-l" data-list="${name}">${list.map(([v, l]) => `<label><input type="checkbox" name="${name}" value="${esc(v)}">${esc(l)}</label>`).join('')}</div><small class="pick-n" data-count="${name}"></small></div>`;
  const cityOpts = () => PL.cityList().map(c => `<option value="${esc(c.city)}">${esc(c.city)}, ${esc(c.state)}</option>`).join('');
  function advertisePage() {
    const p = P().prices, n = Object.values(db.academies).filter(ac => !ac.demo && C.planActive(ac, Date.now())).length;
    return wrap(['Advertise to sports academy owners in India | Veyra Academy', 'Show your kit shop, turf, camp or coaching offer to academy owners who run your sport, in your city, state or all of India. Pay online, no GST.', '/advertise', '<script src="https://checkout.razorpay.com/v1/checkout.js" defer></script>'], `
    <span class="eyebrow" style="justify-self:start">For brands, kit shops, turfs and coaches</span><h1>Reach academy owners who run your sport</h1>
    <p class="lead">Your offer shows to the owners and managers of sports academies on Veyra Academy${n > 20 ? ` (${n} academies today)` : ''}, picked by sport and by place. Parents and children never see ads.</p>
    <div class="pts"><div><b>In their app</b><p>A sponsored card on the owner's dashboard.</p></div><div><b>In their email</b><p>In the fortnightly email about their sport.</p></div><div><b>On their phone</b><p>At most one sponsored notification a week. Owners can turn it off.</p></div></div>
    <form id="f" class="box" novalidate>
      <h2>1. Your brand</h2><div class="row2"><label class="f"><span>Brand or shop name</span><input name="brand" maxlength="60" required></label><label class="f"><span>Email</span><input name="email" type="email" maxlength="120" required><small>The receipt and your report link go here.</small></label></div>
      <h2>2. Which sports</h2><div class="f"><small>Leave all empty to show to every sport.</small>${sportChips('sports')}</div>
      <h2>3. Where</h2><div class="seg"><label><input type="radio" name="rt" value="cities" checked><b>Cities</b>${inr(p.city)} a week per city</label><label><input type="radio" name="rt" value="radius"><b>Distance from a city</b>from ${inr(p.radius[10])} a week</label><label><input type="radio" name="rt" value="states"><b>Whole states</b>${inr(p.state)} a week per state</label><label><input type="radio" name="rt" value="india"><b>All of India</b>${inr(p.india)} a week</label></div>
      <div id="r-cities" class="f"><span>Cities (up to 20)</span>${pick('cities', PL.cityList().map(c => [c.city, c.city + ', ' + c.state]), 'Search a city')}</div>
      <div id="r-radius" class="row2" hidden><label class="f"><span>Centre city</span><select name="centre">${cityOpts()}</select></label><label class="f"><span>Distance</span><select name="km">${RADII.map(r => `<option value="${r}" ${r === 25 ? 'selected' : ''}>Within ${r} km · ${inr(p.radius[r])} a week</option>`).join('')}</select></label></div>
      <div id="r-states" class="f" hidden><span>States</span>${pick('states', PL.STATES.map(x => [x, x]), 'Search a state')}</div>
      <h2>4. When</h2><div class="row2"><label class="f"><span>Start date</span><input name="start" type="date" min="${today()}" value="${T.add(today(), 2)}"></label><label class="f"><span>How long</span><select name="weeks">${[1, 2, 3, 4, 6, 8, 12].map(w => `<option value="${w}" ${w === 2 ? 'selected' : ''}>${w} week${w > 1 ? 's' : ''}</option>`).join('')}</select></label></div>
      <h2>5. Your ad</h2><label class="f"><span>Headline</span><input name="title" maxlength="70" placeholder="e.g. 20% off cricket kits for academies"></label><label class="f"><span>One or two lines</span><textarea name="text" maxlength="180" placeholder="e.g. Bulk prices on bats, pads and balls. Free delivery in Navi Mumbai."></textarea></label>
      <div class="row2"><label class="f"><span>Link people open</span><input name="link" placeholder="https://"></label><label class="f"><span>Button word</span><input name="cta" maxlength="24" placeholder="Shop now"></label></div><label class="f"><span>Image link (optional)</span><input name="image" placeholder="https:// (a wide picture, like 1200 × 600)"></label>
      <div class="prev" id="pv"><small>Sponsored · preview</small><b id="pv-t">Your headline</b><span id="pv-x" style="font-size:14px;color:var(--ink-2)"></span></div>
      <div class="sum"><div><span id="s-what">Choose where to show it</span><br><small id="s-reach" style="color:var(--ink-3)"></small></div><b id="s-amt">₹0</b></div>
      <div class="msg" id="m"></div><button class="btn" id="go" type="submit">Pay and send for approval</button>
      <small style="color:var(--ink-3)">We check every ad before it goes live, usually within one working day. If we cannot approve it, you get a full refund. No GST is charged. Optional: <a href="/verify?k=brand">get the Verified badge</a> so owners trust your ad more.</small>
    </form>
    <script>
    const P=${JSON.stringify(p)},f=document.getElementById('f'),$=s=>f.querySelector(s),inr=n=>'₹'+Math.round(n).toLocaleString('en-IN');
    const sel=n=>[...f.querySelectorAll('[name='+n+'] option:checked, [name='+n+']:checked')].map(o=>o.value);
    function reach(){const t=f.rt.value;return t==='india'?{type:t}:t==='cities'?{type:t,cities:sel('cities')}:t==='states'?{type:t,states:sel('states')}:{type:t,centre:f.centre.value,km:+f.km.value}}
    function price(){const r=reach(),w=+f.weeks.value;let per=r.type==='india'?P.india:r.type==='states'?P.state*r.states.length:r.type==='cities'?P.city*r.cities.length:P.radius[r.km];return Math.min(P.india,per)*w}
    function upd(){['cities','radius','states'].forEach(k=>document.getElementById('r-'+k).hidden=f.rt.value!==k);const r=reach(),a=price();document.getElementById('s-amt').textContent=inr(a);
      document.getElementById('s-what').textContent=f.weeks.value+' week'+(f.weeks.value>1?'s':'')+' · '+(sel('sports').length?sel('sports').length+' sport'+(sel('sports').length>1?'s':''):'all sports');
      document.getElementById('s-reach').textContent=r.type==='india'?'All of India':r.type==='cities'?(r.cities.join(', ')||'Pick cities'):r.type==='states'?(r.states.join(', ')||'Pick states'):'Within '+r.km+' km of '+r.centre;
      document.getElementById('pv-t').textContent=f.title.value||'Your headline';document.getElementById('pv-x').textContent=f.text.value}
    f.addEventListener('input',e=>{const q=e.target.dataset&&e.target.dataset.filter;if(q){const v=e.target.value.trim().toLowerCase();f.querySelectorAll('[data-list='+q+'] label').forEach(l=>l.hidden=v&&!l.textContent.toLowerCase().includes(v)&&!l.querySelector('input').checked);return}upd()});
    f.addEventListener('change',e=>{document.querySelectorAll('[data-count]').forEach(c=>{const n=sel(c.dataset.count).length;c.textContent=n?n+' picked: '+sel(c.dataset.count).join(', '):''});upd()});upd();
    const msg=(t,ok)=>{const m=document.getElementById('m');m.textContent=t;m.className='msg'+(ok?' ok':'');m.style.display='block';m.scrollIntoView({block:'center'})};
    f.addEventListener('submit',async e=>{e.preventDefault();const b=document.getElementById('go');b.disabled=true;
      try{const body={brand:f.brand.value,email:f.email.value,sports:sel('sports'),reach:reach(),weeks:f.weeks.value,start:f.start.value,title:f.title.value,text:f.text.value,link:f.link.value,cta:f.cta.value,image:f.image.value,website:''};
        const r=await fetch('/api/promo/ad',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());if(r.error)throw new Error(r.error);
        if(!r.order){msg(r.msg,true);f.querySelectorAll('input,select,textarea,button').forEach(x=>x.disabled=true);return}
        new Razorpay({key:r.order.key,order_id:r.order.id,amount:r.order.amount,currency:'INR',name:'Veyra Academy',description:'Ad: '+body.title,prefill:{email:body.email},theme:{color:'#0B5EAA'},
          handler:async x=>{const v=await fetch('/api/promo/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(x)}).then(r=>r.json());if(v.error)return msg(v.error);msg(v.msg,true);f.querySelectorAll('input,select,textarea,button').forEach(x=>x.disabled=true)},
          modal:{ondismiss:()=>{b.disabled=false}}}).open()}catch(err){msg(err.message);b.disabled=false}});
    </script>`);
  }
  function tournPage() {
    const p = P();
    return wrap(['List your sports tournament for academies | Veyra Academy', 'Tell sports academies near you about your tournament. Free basic listing, or feature it for more reach. Academies send entries straight to you.', '/tournaments/list', '<script src="https://checkout.razorpay.com/v1/checkout.js" defer></script>'], `
    <span class="eyebrow" style="justify-self:start">For tournament organisers</span><h1>List your tournament for academies</h1>
    <p class="lead">Academies that run your sport see it in "Tournaments near you", nearest first. They tap "Interested", say how many players, and the request comes straight to your email.</p>
    <form id="f" class="box" novalidate>
      <div class="row2"><label class="f"><span>Organiser (club, association or company)</span><input name="org" maxlength="60"></label><label class="f"><span>Email</span><input name="email" type="email" maxlength="120"><small>Entries and your report link go here.</small></label></div>
      <label class="f"><span>Tournament name</span><input name="name" maxlength="90" placeholder="e.g. Navi Mumbai Junior Open"></label>
      <div class="row2"><label class="f"><span>Sport</span><select name="sport">${C.SPORT_ORDER.filter(k => k !== 'other').map(k => `<option value="${k}">${esc(C.SPORTS[k].name)}</option>`).join('')}</select></label><label class="f"><span>City</span><select name="city">${cityOpts()}</select></label></div>
      <div class="row2"><label class="f"><span>Venue</span><input name="venue" maxlength="120" placeholder="e.g. CIDCO Sports Complex, Kharghar"></label><label class="f"><span>Google Maps link (optional)</span><input name="map" placeholder="https://maps.app.goo.gl/..."></label></div>
      <div class="f"><span>Age groups</span><div class="chips">${AGES.map(a => `<label><input type="checkbox" name="ages" value="${a}">${a}</label>`).join('')}</div></div>
      <div class="row2"><label class="f"><span>Starts</span><input name="start" type="date" min="${today()}"></label><label class="f"><span>Ends</span><input name="end" type="date" min="${today()}"></label></div>
      <div class="row2"><label class="f"><span>Last date to register</span><input name="lastReg" type="date" min="${today()}"></label><label class="f"><span>Entry fee per player (₹, 0 if free)</span><input name="fee" inputmode="numeric" value="0"></label></div>
      <label class="f"><span>Details (format, prizes, what to bring)</span><textarea name="desc" maxlength="400"></textarea></label><label class="f"><span>Website or rules link (optional)</span><input name="link" placeholder="https://"></label>
      <div class="seg">${p.basicFree ? `<label><input type="radio" name="plan" value="basic" checked><b>Basic listing · free</b>Listed for academies of this sport, nearest first.</label>` : ''}<label><input type="radio" name="plan" value="featured" ${p.basicFree ? '' : 'checked'}><b>Featured · ${inr(p.prices.featured)}</b>Top of the list, in the sport email, and one phone notification to nearby owners.</label></div>
      <div class="msg" id="m"></div><button class="btn" id="go" type="submit">Send for approval</button><small style="color:var(--ink-3)">We check every listing before it goes live. A rejected featured listing is refunded in full. No GST is charged. Optional: <a href="/verify?k=org">get the Verified badge</a> so academies trust your tournament more.</small>
    </form>
    <script>
    const f=document.getElementById('f'),msg=(t,ok)=>{const m=document.getElementById('m');m.textContent=t;m.className='msg'+(ok?' ok':'');m.style.display='block';m.scrollIntoView({block:'center'})};
    f.addEventListener('submit',async e=>{e.preventDefault();const b=document.getElementById('go');b.disabled=true;
      try{const fd=new FormData(f),body=Object.fromEntries(fd);body.ages=fd.getAll('ages');body.plan=(f.querySelector('[name=plan]:checked')||{}).value||'basic';
        const r=await fetch('/api/promo/tourn',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());if(r.error)throw new Error(r.error);
        if(!r.order){msg(r.msg,true);f.querySelectorAll('input,select,textarea,button').forEach(x=>x.disabled=true);return}
        new Razorpay({key:r.order.key,order_id:r.order.id,amount:r.order.amount,currency:'INR',name:'Veyra Academy',description:'Featured tournament',prefill:{email:body.email},theme:{color:'#0B5EAA'},
          handler:async x=>{const v=await fetch('/api/promo/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(x)}).then(r=>r.json());if(v.error)return msg(v.error);msg(v.msg,true);f.querySelectorAll('input,select,textarea,button').forEach(x=>x.disabled=true)},
          modal:{ondismiss:()=>{b.disabled=false}}}).open()}catch(err){msg(err.message);b.disabled=false}});
    </script>`);
  }
  const ST = { unpaid: 'Waiting for payment', review: 'Being checked by our team', approved: 'Live', rejected: 'Not approved', refunded: 'Refunded', ended: 'Stopped' };
  function reportPage(kind, t) {
    const x = byToken(kind === 'ad' ? P().ads : P().tourns, t); if (!x) return null;
    const days = Object.keys(x.byDay || {}).sort().slice(-30);
    if (kind === 'ad') return wrap(['Ad report | Veyra Academy', 'Ad report', ''], `<span class="eyebrow" style="justify-self:start">Ad report · ${esc(x.brand)}</span><h1>${esc(x.title)}</h1>${isV(x.email) ? BADGE : ''}
      <p class="lead">${esc(ST[x.status] || x.status)} · ${T.full(x.start)} to ${T.full(x.end)} · ${esc(reachText(x.reach))} · ${x.sports.length ? esc(x.sports.map(k => C.SPORTS[k].name).join(', ')) : 'All sports'}</p>
      <div class="kpi"><div><b>${x.views}</b><span>Academy owners who saw it</span></div><div><b>${x.clicks}</b><span>Clicks</span></div><div><b>${x.views ? Math.round(x.clicks / x.views * 1000) / 10 : 0}%</b><span>Click rate</span></div><div><b>${x.pushes || 0}</b><span>Phone notifications</span></div><div><b>${inr(x.paid || x.price)}</b><span>${x.paid ? 'Paid' : 'Price'}, no GST</span></div></div>
      ${days.length ? `<div class="box tw"><h2>By day</h2><table><tr><th>Day</th><th>Seen by</th><th>Clicks</th></tr>${days.reverse().map(d => `<tr><td>${T.full(d)}</td><td>${x.byDay[d]}</td><td>${(x.clicksDay || {})[d] || 0}</td></tr>`).join('')}</table></div>` : '<div class="box"><p>No views yet. Numbers show here once the ad is live.</p></div>'}${vfBox(x.email, 'ad')}`);
    return wrap(['Tournament report | Veyra Academy', 'Tournament report', ''], `<span class="eyebrow" style="justify-self:start">Tournament report · ${esc(x.org)}</span><h1>${esc(x.name)}</h1>${isV(x.email) ? BADGE : ''}
      <p class="lead">${esc(ST[x.status] || x.status)} · ${esc(C.SPORTS[x.sport].name)} · ${esc(x.city)} · ${T.full(x.start)}${x.end !== x.start ? ' to ' + T.full(x.end) : ''} · register by ${T.full(x.lastReg)}</p>
      <div class="kpi"><div><b>${x.views}</b><span>Academies that saw it</span></div><div><b>${x.entries.length}</b><span>Academies interested</span></div><div><b>${x.entries.reduce((t, e) => t + e.players, 0)}</b><span>Players</span></div></div>
      <div class="box tw"><h2>Interested academies</h2>${x.entries.length ? `<table><tr><th>Academy</th><th>Players</th><th>Contact</th><th>Note</th></tr>${x.entries.map(e => `<tr><td><b>${esc(e.academy)}</b>${e.verified ? ' ' + BADGE : ''}<br><small>${esc(e.place || '')} · ${T.full(T.date(e.at))}</small></td><td>${e.players}${e.ages && e.ages.length ? '<br><small>' + esc(e.ages.join(', ')) + '</small>' : ''}</td><td>${esc(e.name)}<br><a href="mailto:${esc(e.email)}">${esc(e.email)}</a></td><td>${esc(e.note || '')}</td></tr>`).join('')}</table>` : '<p>No requests yet. Each request is also emailed to you.</p>'}</div>${vfBox(x.email, 'tournament')}`);
  }

  /* ---------- API for the public forms ---------- */
  async function api(p, b) {
    if (b && b.website) return { ok: true }; // bots fill the hidden field
    if (p === '/api/promo/ad' || p === '/api/promo/tourn') {
      const x = p === '/api/promo/ad' ? newAd(b || {}) : newTourn(b || {});
      let o = null; try { o = await order(x); } catch (e) { x.status = 'unpaid'; save(); throw e; }
      if (!o && x.price) { hqLog(`New ${x.id.startsWith('ad') ? 'ad' : 'featured tournament'} waiting for payment: ${x.title || x.name} (${x.email})`); mail('marketing@veyracreatives.com', 'New listing waiting for payment', `${x.title || x.name}\n${x.brand || x.org} · ${x.email}\n${inr(x.price)}\n\nSend them a payment link, then Mark paid in HQ > Ads & tournaments.`); save(); return { msg: `Thank you. We will email ${x.email} a payment link for ${inr(x.price)} today. Your listing goes live after payment and our check.` }; }
      if (!o) { note(x, 'received'); hqLog(`New tournament to approve: ${x.name} (${x.org})`); mail('marketing@veyracreatives.com', 'To approve: tournament ' + x.name, `Open Veyra Academy HQ > Ads & tournaments.\n\n${x.name}\n${x.org} · ${x.email}`); save(); return { msg: `Thank you. We check every listing, usually within one working day, and email ${x.email} when it is live.` }; }
      save(); return { order: o };
    }
    if (p === '/api/promo/verify') { const x = await verify(b || {}); return { msg: `Payment received, thank you. We check every listing, usually within one working day, and email ${x.email} when it is live. Your receipt and report link are in that email.` }; }
    return null;
  }

  return { P, setShell, api, webhook, forAcademy, interest, digestItems, pushTick, state, act, click, advertisePage, tournPage, reportPage, adPrice, cleanReach, reaches, reachCount, places: PL, AGES };
};
