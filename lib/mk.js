/* Veyra Academy automatic emails to academy owners (1.13.0).
   Everything here runs by itself from the server's daily job (9 AM IST) and a slow send queue.
   Every sport email only talks about the sports that academy actually runs (batch sports).
   Rules: reply-to marketing@veyracreatives.com, no phone numbers, no GST, unsubscribe link on every one,
   never the same email twice to one academy (ac.mk.sent), HQ can switch each type off, edit or skip a dated one. */
'use strict';
const crypto = require('crypto'), https = require('https');

module.exports = function MK(o) {
  let promoFn = null; // set by server.js once lib/promo.js is loaded
  const { db, C, BASE, mail, save, hqLog, escH } = o;
  const DAY = 864e5, T = C.T;
  const esc = escH;
  const HOST = BASE.replace(/^https?:\/\//, '');

  /* ---------------- settings ---------------- */
  const TYPES = [
    ['trial', 'Trial welcome series', 'New trial academies: welcome on sign-up, then their own sport features on day 1, fees and parents on day 3, coaches and training on day 5. Stops the moment they buy.'],
    ['features', 'Your sport features (one time)', 'Once to every academy that signed up before this update: everything they can use for their own sports. Trial academies get a Buy plan button, paying academies get "features you can use".'],
    ['fest', 'Festival and national day greetings', 'Diwali, Holi, Eid, Christmas, New Year, Independence Day, Republic Day, Ganesh Chaturthi and more. Goes to every academy.'],
    ['sport', 'Sport days and big events', 'Only to academies that run that sport, for example Cricket World Cup to cricket academies, Wimbledon to tennis, World Chess Day to chess. National Sports Day and Olympic Day go to all.'],
    ['recap', 'Monthly report', 'On the 1st of every month: last month\'s players, attendance, fees collected, new admissions and records set.'],
    ['milestone', 'Milestones and anniversaries', '25, 50, 100, 200, 500 players, first tournament, first grading, and every year on their sign-up date.'],
    ['digest', 'Sport news and kit digest', 'On the 8th and 22nd: the latest headlines for their own sports (with a link to the full story), a drill of the fortnight, and kit offers you add in HQ for that sport.'],
    ['winback', 'Come back', 'Once, 7 days after a trial ended without buying, or a paid plan ended without renewing. Their data is kept.']
  ];
  function M() {
    const m = db.hq.mk = db.hq.mk || {};
    if (!m.secret) m.secret = crypto.randomBytes(24).toString('hex');
    m.on = Object.assign(Object.fromEntries(TYPES.map(t => [t[0], true])), m.on || {});
    m.news = m.news || {}; m.offers = m.offers || []; m.feeds = m.feeds || [];
    m.edits = m.edits || {}; m.custom = m.custom || []; m.q = m.q || []; m.log = m.log || [];
    if (!m.cap) m.cap = 300;
    if (!m.since) { m.since = Date.now(); } // academies created after this get the trial series, older ones the one-time features email
    m.day = m.day || { d: '', n: 0 };
    return m;
  }
  const acMk = ac => { const x = ac.mk = ac.mk || {}; x.sent = x.sent || {}; return x; };
  const ownerOf = ac => db.users[(ac.admins || [])[0]];
  const first = n => String(n || '').trim().split(/\s+/)[0] || 'there';
  const istDate = ms => T.date(ms);
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const capF = s => s ? s[0].toUpperCase() + s.slice(1) : '';
  const isTrial = ac => ac.plan && ac.plan.type === 'trial';
  const active = ac => C.planActive(ac, Date.now());
  const sportsOf = ac => C.sportsUsed(ac);
  const sportsText = ac => list(sportsOf(ac).map(k => C.spName(ac, k)));

  /* ---------------- unsubscribe ---------------- */
  const sign = aid => aid + '.' + crypto.createHmac('sha256', M().secret).update('mk|' + aid).digest('base64url').slice(0, 22);
  function fromToken(t) { t = String(t || ''); const i = t.lastIndexOf('.'); if (i < 1) return null; const aid = t.slice(0, i); const x = Buffer.from(sign(aid)), y = Buffer.from(t); if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) return null; return Object.prototype.hasOwnProperty.call(db.academies, aid) ? db.academies[aid] : null; }
  const prefsUrl = ac => `${BASE}/email-prefs?t=${encodeURIComponent(sign(ac.id))}`;

  /* ---------------- per-sport content: built from C.SPORTS + C.SX, so every sport (and 'Other') gets its own ---------------- */
  const cleanSt = s => s.replace(/\s*\(1 = yes\)/, '').replace(/\s*\(e\.g\.[^)]*\)/, '').replace(/\s*\(seconds\)/, '');
  const INDIV = ['yoga', 'cycling', 'climbing', 'golf', 'horseriding'];
  const POS_LABEL = { swimming: 'Strokes', athletics: 'Events', gymnastics: 'Disciplines', martial: 'Kata and kumite', taekwondo: 'Kyorugi and poomsae', boxing: 'Stance', wrestling: 'Styles', archery: 'Bow rounds', shooting: 'Events', skating: 'Disciplines', badminton: 'Events', tennis: 'Events', tabletennis: 'Events', pickleball: 'Events', padel: 'Court side', squash: 'Events', yoga: 'Categories', cycling: 'Disciplines', climbing: 'Disciplines', golf: 'Player type', horseriding: 'Disciplines', futsal: 'Positions' };
  function sportPoints(ac, k) {
    const S = C.sp(ac, k), X = C.sxOf(k), nm = C.spName(ac, k), out = [];
    const lvs = X.lv, lw = X.lw.toLowerCase();
    out.push([`${X.lw}s and gradings`, `${lvs.length} ${nm} ${lw}s, from ${lvs[0]} to ${lvs[lvs.length - 1]}. Plan a grading day, save who passed, print a certificate and tell parents in one tap.`]);
    if (k === 'other') out.push(['Tests and personal bests', `Log your own test scores plus fitness tests like the 30 m sprint, sit and reach and plank. Every child gets a personal best with a trend arrow.`]);
    else if (X.ev.length) out.push(['Records and personal bests', `Log ${list(X.ev.slice(0, 5).map(e => e[1].replace(/ \((ride|climb|session) log\)/, '').replace(/ \(.*\)$/, '').toLowerCase()))}. Every child gets a personal best with a trend arrow, plus fitness tests like the 30 m sprint, beep test and plank.`]);
    else out.push(['Fitness tests and records', 'Log the 30 m sprint, beep test, vertical jump, plank and more. Every child gets a personal best with a trend arrow.']);
    const st = X.st.map(x => cleanSt(x[1])).filter(x => x !== 'Finish position' && x !== 'Position');
    if (k === 'other') out.push(['Results', 'Save points and positions from every event or competition, and see each child\'s results over the season.']);
    else if (st.length && INDIV.includes(k)) out.push(['Competition results', `After every competition, save ${list(st.slice(0, 6).map(x => x.toLowerCase()))} for each player.`]);
    else if (st.length) out.push([k === 'chess' ? 'Game results' : 'Match stats per player', `After every ${k === 'chess' ? 'tournament' : 'match'}, save ${list(st.slice(0, 6).map(x => x.toLowerCase()))} for each player.`]);
    else out.push(['Results', 'Save finish positions and scores from every meet, and see each child\'s results over the season.']);
    if (X.pos.length) out.push([POS_LABEL[k] || 'Positions', `${list(X.pos)}. Set it for each player and pick squads by it.`]);
    if (X.wt) out.push(['Weight categories', `Log body weight before weigh-ins and see each player\'s category straight away (for example ${C.weightCat(k, X.wt[2])}).`]);
    else if (X.wtLog || C.WEIGHT_SPORTS.includes(k)) out.push(['Body weight log', 'Track each child\'s weight over the season, with a note for diet.']);
    if (X.rating) out.push([k === 'golf' ? 'Handicap from scorecards' : X.rl === 'Rating' ? 'Ratings' : k === 'pickleball' ? 'DUPR-style rating' : X.rl, ({ chess: 'Keep each player\'s FIDE or club rating and puzzle rating, and see it go up month by month.', pickleball: 'Keep a DUPR-style rating (2.00 to 8.00) for every player and see it move after each result.', padel: 'Keep a doubles rating (0 to 7) for every player, so you can pair and group players fairly.', squash: 'Give ranking points from results, PSA style, and see the order change month by month.', golf: 'Fill a per-hole scorecard after each 9 or 18 holes. The handicap index works itself out from the best rounds.' })[k] || 'Keep each player\'s rating and see it go up month by month.']);
    if (X.prof.some(p => p[2] === 'P')) out.push(['Doubles partners', 'Pair each player with a doubles partner from the same batch. Parents see who their child plays with.']);
    if (X.hours) out.push([X.hours.label, `Log practice hours after each class. Every student sees how far they are from ${X.hours.goal} hours.`]);
    if (X.routes) out.push(['Routes and route records', 'Add the routes you ride (for example an 18 km loop). Each route keeps its own fastest times, plus a ride log with total km.']);
    if (k === 'climbing') out.push(['Route grades and climb log', 'Log the hardest route (French grade, like 6a+) and boulder (V grade) for each climber, plus routes climbed and belay certificates.']);
    if (C.ASSETS && C.ASSETS[k]) { const A = C.ASSETS[k]; out.push([A.many === 'Safety gear' ? 'Safety gear inspections' : `${A.many} and their log`, ({ horseriding: 'Every horse with its usual rider, vet checks, farrier, deworming and feed. Resting horses are marked and due dates show up for the week.', cycling: 'Academy and rider bikes with bike fit numbers (saddle height, reach) and a service and repair log with next due dates.', climbing: 'Ropes, harnesses, helmets and belay devices with an inspection log. Anything that held a big fall is flagged for the owner.' })[k]]); }
    if (X.ladder) out.push(['Ranking ladder', 'Players challenge the one above them. Save the ladder match and the winner moves up by itself.']);
    if (k !== 'other') out.push(['Selection trials', `Rate players on what the selectors look for and pick your ${['swimming', 'athletics', 'skating', 'gymnastics', 'archery', 'shooting', 'chess', 'martial', 'taekwondo', 'boxing', 'wrestling', 'squash', 'yoga', 'cycling', 'climbing', 'golf', 'horseriding'].includes(k) ? 'competition squad' : 'team'}, all in one screen.`]);
    out.push(['Skills reports', `Coaches rate ${list(S.skills.map(x => x.toLowerCase()))}. Parents see the progress report in their app.`]);
    out.push(['Ready-made drills', `${S.drills.length} ${nm} drills to start with, like ${list(S.drills.slice(1, 3).map(d => d[0]))}. Build weekly training plans from them.`]);
    if (k === 'cycling') out.push(['Ride plans', 'Each ride has its route and meeting point on the batch, so every parent knows where the group starts and when it is back.']); else out.push([`${capF(S.sub)} booking`, `Book ${S.sub}s for each batch (for example ${S.subEg}) with a clash check, so two batches never get the same ${S.sub}.`]);
    const prof = X.prof.map(p => p[1].replace(/\s*\(.*\)/, '').toLowerCase());
    out.push(['Player profile', `${prof.length ? capF(list(prof)) + ', ' : ''}${X.reg}, age group (U-10, U-12 and so on) and video links from YouTube or Google Drive.`]);
    return out;
  }
  const EM = { yoga: '🧘', cycling: '🚴', climbing: '🧗', horseriding: '🏇', golf: '⛳', padel: '🎾', squash: '🎾', pickleball: '🏓', futsal: '⚽', swimming: '🏊', athletics: '🏃', skating: '⛸️', kabaddi: '🤼', khokho: '🏃', martial: '🥋' };
  const sportHead = (ac, k) => `${EM[k] || C.sp(ac, k).em} ${C.spName(ac, k)}`;

  /* ---------------- the email look ---------------- */
  const btn = (href, label) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 6px"><tr><td style="background:#0B5EAA;border-radius:10px"><a href="${href}" style="display:inline-block;padding:13px 22px;color:#ffffff;font:700 15px Arial,sans-serif;text-decoration:none">${esc(label)}</a></td></tr></table>`;
  const P = t => `<p style="margin:0 0 14px;font:15px/1.6 Arial,sans-serif;color:#14202e">${t}</p>`;
  const H2 = t => `<h2 style="margin:22px 0 8px;font:700 18px/1.3 Arial,sans-serif;color:#0B5EAA">${t}</h2>`;
  const items = rows => `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse">${rows.map(([h, t]) => `<tr><td style="padding:9px 0;border-top:1px solid #E6ECF3;font:14px/1.55 Arial,sans-serif;color:#14202e"><b style="color:#0B5EAA">${esc(h)}</b><br>${esc(t)}</td></tr>`).join('')}</table>`;
  const stats = rows => `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0 8px">${rows.map(([a, b, c]) => `<tr><td style="background:#F4F6FA;border-radius:10px;padding:12px 14px;font:14px Arial,sans-serif;color:#5b6b7c">${esc(a)}${c ? `<br><span style="font-size:12.5px">${esc(c)}</span>` : ''}</td><td align="right" style="background:#F4F6FA;border-radius:10px;padding:12px 14px;font:700 20px Arial,sans-serif;color:#14202e;white-space:nowrap">${esc(b)}</td></tr>`).join('')}</table>`;
  function shell(ac, e) {
    const unsub = prefsUrl(ac);
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(e.subject)}</title></head><body style="margin:0;padding:0;background:#F4F6FA">
<div style="display:none;max-height:0;overflow:hidden">${esc(e.pre || '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6FA"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#0B5EAA;padding:18px 24px;font:900 19px Arial,sans-serif;color:#ffffff;letter-spacing:.3px">VEYRA <span style="font-weight:400">ACADEMY</span>${e.tag ? `<span style="float:right;font:700 12px/24px Arial,sans-serif;color:#cfe2f6">${esc(e.tag)}</span>` : ''}</td></tr>
${e.banner ? `<tr><td style="background:${e.bannerBg || '#E8F1FB'};padding:26px 24px;font:700 26px/1.25 Arial,sans-serif;color:${e.bannerFg || '#0B5EAA'}">${e.banner}</td></tr>` : ''}
<tr><td style="padding:24px 24px 8px">
<h1 style="margin:0 0 12px;font:800 22px/1.3 Arial,sans-serif;color:#14202e">${esc(e.heading)}</h1>
${e.html}
${e.btn ? btn(e.btn[0], e.btn[1]) : ''}
</td></tr>
<tr><td style="padding:16px 24px 22px;border-top:1px solid #E6ECF3;font:12.5px/1.6 Arial,sans-serif;color:#5b6b7c">Questions? Reply to this email or write to <a href="mailto:marketing@veyracreatives.com" style="color:#0B5EAA">marketing@veyracreatives.com</a>.<br>
You get this because ${esc(ac.name)} uses Veyra Academy (${esc(HOST)}). <a href="${unsub}" style="color:#5b6b7c">Stop these emails</a>. Receipts and plan reminders still come.<br>Veyra Creative &amp; Digital Lab</td></tr>
</table></td></tr></table></body></html>`;
  }
  const strip = h => String(h).replace(/<br\s*\/?>/g, '\n').replace(/<\/(p|h1|h2|tr|li)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  function textOf(ac, e) {
    return `${e.heading}\n\n${strip(e.html)}${e.btn ? `\n\n${e.btn[1]}: ${e.btn[0]}` : ''}\n\nStop these emails: ${prefsUrl(ac)}\nVeyra Creative & Digital Lab`;
  }

  /* ---------------- prices + links ---------------- */
  const price = (ac, t) => '₹' + C.planPrice(ac, t, db.hq.plans).total.toLocaleString('en-IN');
  const BUY = `${BASE}/#admin-setup`, ADMIN = `${BASE}/#admin`;
  const daysLeft = ac => Math.max(0, Math.ceil((ac.plan.until - Date.now()) / DAY));
  const buyLine = ac => P(`Your free trial has <b>${daysLeft(ac)} day${daysLeft(ac) === 1 ? '' : 's'}</b> left. To keep going, pick a plan in <b>Settings &amp; plan</b>: Monthly ${price(ac, 'monthly')} or Yearly ${price(ac, 'yearly')}${C.sportsUsed(ac).length > 1 ? ` (with your ${C.sportsUsed(ac).length} sports)` : ''}. No GST. Everything you set up stays.`);

  /* ---------------- each email ---------------- */
  const COMMON = {
    fees: [['Fees to your own UPI', 'Parents pay to your UPI ID and paste the 12-digit transaction ID. You approve it and the receipt goes out by itself. Cash works too.'],
      ['Automatic reminders', 'Reminders go 3 days before the due date, on the day, 3 days after and then weekly, in the app and by email. Late fee is added if you want.'],
      ['WhatsApp in one tap', 'Fee reminders, missed sessions and receipts open WhatsApp with the message already written.'],
      ['Parent app', 'Parents see attendance, fees, progress reports, notices and match results. It works in English, Hindi and Marathi.'],
      ['Breaks and waivers', 'Child going on holiday? Mark a break and no fee is asked for those months.']],
    coaches: [['Attendance in seconds', 'Coaches mark attendance on their phone at the venue. Parents see it straight away.'],
      ['Coach app', 'Each coach sees only their batches, today\'s sessions, training plans and their own attendance.'],
      ['Staff pay and leave', 'Staff attendance, leave requests and salaries (monthly or per session) in one place.'],
      ['Training plans', 'Weekly plans built from your drill library, shared with every coach.'],
      ['Tournaments', 'Squads, fixtures, results and scorers. Parents get the news in their app.']],
    more: [['Admissions', 'Enquiries and trial sessions from walk-ins, Instagram and referrals, then one tap to add as a player.'],
      ['Health and injuries', 'Medical notes, injuries and return-to-play dates per child.'],
      ['Kit and expenses', 'Who got which kit and size, and every expense, so the money report is complete.'],
      ['Notices and offers', 'Send a notice or an offer to every parent, or just one batch.'],
      ['Many venues', 'Run batches at several grounds, pools or halls, each with its own map link.']]
  };
  function sportSections(ac, max) {
    return sportsOf(ac).map(k => H2(esc(sportHead(ac, k))) + items(sportPoints(ac, k).slice(0, max || 99))).join('');
  }
  const multiNote = ac => sportsOf(ac).length > 1 ? P(`You run ${sportsOf(ac).length} sports, so below is what each one gets. Each batch keeps its own sport, skills and drills.`) : '';

  const MAKE = {
    t0(ac, o) { const n = first(o.name); const sp = sportsText(ac);
      return { subject: `Welcome to Veyra Academy, ${n}: ${ac.name} is ready`, pre: `Your ${sp} academy is set up with a free trial.`, tag: 'Day 1 of your trial',
        heading: `Welcome, ${n}. ${ac.name} is ready.`,
        html: P(`Your ${esc(sp)} academy is set up with a <b>${db.hq.plans.trial}-day free trial</b> with every feature. No card needed.`)
          + H2('Start in 3 steps') + items([['1. Add your batches', 'Days, time, venue and fee. Pick the sport for each batch.'], ['2. Add coaches', 'They get their own login and app.'], ['3. Add players or import them', 'Parents get an email to open their app.']])
          + H2(`Made for ${esc(sp)}`) + items(sportsOf(ac).flatMap(k => sportPoints(ac, k).slice(0, 3).map(([h, t]) => [sportsOf(ac).length > 1 ? `${C.spName(ac, k)}: ${h}` : h, t])))
          + P('Over the next few days we will send you short emails, one part at a time.'),
        btn: [ADMIN, 'Open my admin'] }; },
    t1(ac, o) { const sp = sportsText(ac);
      return { subject: `Everything for ${sp} in Veyra Academy`, pre: `Levels, records, match stats and drills made for ${sp}.`, tag: 'Trial tip 1 of 3',
        heading: `Your ${sp} features`, html: P(`Hi ${esc(first(o.name))}, Veyra Academy is set up for ${esc(sp)}, not a general sports app. Here is what you can use today.`) + multiNote(ac) + sportSections(ac) + buyLine(ac),
        btn: [ADMIN, 'Try it in my admin'] }; },
    t3(ac, o) {
      return { subject: 'Collect fees without chasing parents', pre: 'UPI to your own account, automatic reminders, WhatsApp in one tap.', tag: 'Trial tip 2 of 3',
        heading: 'Fees and parents, sorted', html: P(`Hi ${esc(first(o.name))}, this is the part owners like most: fees come in without calls and reminders.`) + items(COMMON.fees) + buyLine(ac),
        btn: [ADMIN, 'Set my UPI ID'] }; },
    t5(ac, o) { const sp = sportsText(ac);
      return { subject: `Coaches, training and tournaments for ${sp}`, pre: 'Attendance, training plans, staff pay and tournaments.', tag: 'Trial tip 3 of 3',
        heading: 'Your coaches and training', html: P(`Hi ${esc(first(o.name))}, here is how your coaches use Veyra Academy on the ${esc(sportsOf(ac).map(k => C.sp(ac, k).sub).filter((v, i, a) => a.indexOf(v) === i).join(' and '))}.`) + items(COMMON.coaches) + H2('And more') + items(COMMON.more) + buyLine(ac),
        btn: [BUY, 'Pick my plan'] }; },
    feat(ac, o) { const sp = sportsText(ac), trial = isTrial(ac) && active(ac);
      return { subject: trial ? `${sp}: everything you can do in your Veyra Academy trial` : `New in Veyra Academy for ${sp}`, pre: `Made for ${sp}: levels, records, stats, drills and more.`, tag: trial ? 'Your trial' : 'What you can use',
        heading: trial ? `Make the most of your trial, ${first(o.name)}` : `What's new for ${sp}`,
        html: P(trial ? `Here is everything Veyra Academy can do for ${esc(sp)} at ${esc(ac.name)}, so you can try it all before your trial ends.` : `Thank you for running ${esc(ac.name)} on Veyra Academy. We added a lot for ${esc(sp)}. Everything below is already in your plan, at no extra cost.`)
          + multiNote(ac) + sportSections(ac) + H2('For every academy') + items(COMMON.fees.slice(0, 3).concat(COMMON.coaches.slice(0, 2), COMMON.more.slice(0, 1))) + (trial ? buyLine(ac) : ''),
        btn: trial ? [BUY, 'Pick my plan'] : [ADMIN, 'Open my admin'] }; },
    recap(ac, o, x) { const r = recapData(ac, x.month), mn = T.monthOnly ? T.monthOnly(x.month) : x.month;
      const rows = [['Players', String(r.players), r.newP ? `${r.newP} joined in ${mn}` : ''], ['Attendance', r.att == null ? '-' : r.att + '%', r.sessions ? `${r.sessions} attendance marks` : 'No attendance marked']]
        .concat([['Fees collected', '₹' + r.fees.toLocaleString('en-IN'), r.feeN ? `${r.feeN} payments` : '']]).concat(r.enq ? [['New enquiries', String(r.enq), '']] : []).concat(r.recs ? [['Records and tests logged', String(r.recs), r.pbs ? `${r.pbs} personal bests` : '']] : []).concat(r.tourn ? [['Tournaments', String(r.tourn), '']] : []);
      const tip = r.att != null && r.att < 75 ? 'Attendance was under 75%. The missed-session WhatsApp button on the attendance screen brings children back faster.' : r.open ? `${r.open} player${r.open === 1 ? ' has' : 's have'} a fee still open. Open Fees and press Remind, or let the automatic reminders do it.` : 'Great month. Share a progress report with parents: they see it in their app.';
      return { subject: `${ac.name}: your ${mn} report`, pre: `${r.players} players, ${r.att == null ? 'attendance' : r.att + '% attendance'}, ₹${r.fees.toLocaleString('en-IN')} fees.`, tag: mn + ' report',
        heading: `${mn} at ${ac.name}`, html: P(`Hi ${esc(first(o.name))}, here is last month at a glance.`) + stats(rows) + P(`<b>Tip:</b> ${esc(tip)}`) + (isTrial(ac) && active(ac) ? buyLine(ac) : ''), btn: [ADMIN, 'See full reports'] }; },
    ms(ac, o, x) { const sp = sportsText(ac);
      const W = { p: [`${x.n} players at ${ac.name}!`, `${x.n} players`, `${ac.name} now has ${x.n} active ${sp} players. That is a big step. Thank you for running it on Veyra Academy.`, x.n >= 100 ? 'With this many children, split big batches by age group (U-10, U-12 and so on) so coaches can give each child time.' : 'Ask happy parents to share your academy with friends. Word of mouth fills batches faster than ads.'],
        tourn: ['Your first tournament is in', 'First tournament', `You added your first tournament at ${ac.name}. Good luck to every player!`, 'Pick the squad from the tournament screen, then save results and scorers after each match so parents see them in their app.'],
        grading: ['Your first grading day', 'First grading', `You planned your first ${C.sxOf(sportsOf(ac)[0]).lw.toLowerCase()} grading at ${ac.name}.`, 'After the grading, save who passed and print certificates. Parents get the news straight away.'],
        an: [`${x.n} year${x.n === 1 ? '' : 's'} with Veyra Academy`, 'Anniversary', `${ac.name} joined Veyra Academy ${x.n} year${x.n === 1 ? '' : 's'} ago today. Thank you for growing with us.`, 'A good day to send parents a thank-you notice from the app.'] }[x.k];
      return { subject: `${W[0]} 🎉`, pre: W[2], tag: W[1], heading: W[0], banner: '🎉 ' + esc(W[1]), html: P(esc(W[2])) + P(`<b>Tip:</b> ${esc(W[3])}`), btn: [ADMIN, 'Open my admin'] }; },
    wb(ac, o, x) { const trial = x.k === 'trial';
      return { subject: trial ? `Your ${ac.name} data is still here` : `We miss ${ac.name} on Veyra Academy`, pre: 'Everything you set up is kept. Pick a plan and carry on.', tag: 'Your data is kept',
        heading: trial ? `${ac.name} is waiting for you` : `Come back to Veyra Academy`,
        html: P(`Hi ${esc(first(o.name))}, your ${trial ? 'free trial' : 'plan'} ended a week ago. Your players, batches, fees and records for ${esc(sportsText(ac))} are all still saved.`)
          + P(`Pick a plan in <b>Settings &amp; plan</b> and everything opens again exactly as you left it: Monthly ${price(ac, 'monthly')} or Yearly ${price(ac, 'yearly')}. No GST.`) + P('Not sure? Just reply and tell us what was missing. We read every reply.'),
        btn: [BUY, 'Pick my plan'] }; },
    digest(ac, o) { const sp = sportsText(ac), ks = sportsOf(ac), now = Date.now(); let any = false;
      const parts = ks.map(k => { const nm = C.spName(ac, k), news = newsFor(ac, k).slice(0, 4), offs = offersFor(k, now), S = C.sp(ac, k);
        const dr = S.drills[(Math.floor(now / (14 * DAY)) + ks.indexOf(k)) % S.drills.length];
        if (news.length || offs.length) any = true;
        return H2(esc(sportHead(ac, k)))
          + (news.length ? `<p style="margin:4px 0 6px;font:700 13px Arial,sans-serif;color:#5b6b7c;text-transform:uppercase;letter-spacing:.5px">In the news</p>` + news.map(n => `<p style="margin:0 0 12px;font:14px/1.5 Arial,sans-serif"><a href="${esc(n.l)}" style="color:#14202e;font-weight:700;text-decoration:none">${esc(n.t)}</a><br><span style="color:#5b6b7c;font-size:12.5px">${esc(n.s)} · ${esc(T.full(T.date(n.d)))}</span></p>`).join('') : '')
          + (offs.length ? `<p style="margin:10px 0 6px;font:700 13px Arial,sans-serif;color:#5b6b7c;text-transform:uppercase;letter-spacing:.5px">Kit and offers</p>` + offs.map(f => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 10px"><tr><td style="background:#FFF7D6;border-radius:10px;padding:12px 14px;font:14px/1.5 Arial,sans-serif;color:#14202e"><b>${esc(f.title)}</b>${f.partner ? ` <span style="color:#92400E">· ${esc(f.partner)}</span>` : ''}${f.text ? `<br>${esc(f.text)}` : ''}${f.until ? `<br><span style="color:#5b6b7c;font-size:12.5px">Until ${esc(T.full(f.until))}</span>` : ''}${f.link ? `<br><a href="${esc(f.link)}" style="color:#0B5EAA;font-weight:700">See the offer</a>` : ''}</td></tr></table>`).join('') : '')
          + `<p style="margin:10px 0 14px;font:14px/1.55 Arial,sans-serif;color:#14202e"><b style="color:#0B5EAA">Drill of the fortnight:</b> ${esc(dr[0])} (${esc(dr[1])}, ${dr[2]} min). It is already in your ${esc(nm)} drill library, ready for this week's training plan.</p>`; }).join('');
      // items from the marketplace (lib/market.js, another module) already filtered to this academy's sports and city
      let mk = []; try { const MKT = require('./market.js'); if (MKT && typeof MKT.digestItems === 'function') mk = (MKT.digestItems(ac, now - 15 * DAY) || []).filter(x => x && x.title && (!x.url || /^https:\/\//.test(x.url))).slice(0, 12); } catch (_) {}
      // sponsored items and tournaments this month (lib/promo.js): owners only, this email never goes to parents
      try { if (promoFn) mk = (promoFn(ac) || []).filter(x => x && x.title && (!x.url || /^https?:\/\//.test(x.url))).slice(0, 7).concat(mk); } catch (_) {}
      const secs = [...new Set(mk.map(x => x.section || 'More for you'))];
      const extra = secs.map(sec => H2(esc(sec)) + mk.filter(x => (x.section || 'More for you') === sec).map(x => `<p style="margin:0 0 12px;font:14px/1.5 Arial,sans-serif;color:#14202e">${x.url ? `<a href="${esc(x.url)}" style="color:#14202e;font-weight:700;text-decoration:none">${esc(x.title)}</a>` : `<b>${esc(x.title)}</b>`}${x.sport && C.SPORTS[x.sport] ? ` <span style="color:#5b6b7c;font-size:12.5px">· ${esc(C.spName(ac, x.sport))}</span>` : ''}${x.text ? `<br>${esc(String(x.text).slice(0, 300))}` : ''}</p>`).join('')).join('');
      if (mk.length) any = true;
      if (!any) return null; // nothing new for their sports: skip rather than send an empty email
      return { subject: `This fortnight in ${sp}`, pre: `${sp} news, kit offers and a drill for your batches.`, tag: 'Sport digest', heading: `This fortnight in ${sp}`,
        html: P(`Hi ${esc(first(o.name))}, here is what is new in ${esc(sp)}. Tap a headline to read the full story on the news site.`) + parts + extra + (isTrial(ac) && active(ac) ? buyLine(ac) : ''), btn: [ADMIN, 'Open my admin'] }; },
    cal(ac, o, x) { const it = calItem(x.id); if (!it) return null; const sp = sportsText(ac);
      const fill = s => String(s || '').replace(/{name}/g, first(o.name)).replace(/{academy}/g, ac.name).replace(/{sports}/g, sp).replace(/{sport}/g, it.sports ? list(it.sports.filter(k => sportsOf(ac).includes(k)).map(k => C.spName(ac, k))) || sp : sp);
      return { subject: fill(it.subject), pre: fill(it.body).slice(0, 120), tag: it.tag || '', heading: fill(it.heading), banner: esc(it.banner || it.name), bannerBg: it.bg, bannerFg: it.fg,
        html: fill(it.body).split(/\n\n+/).map(t => P(esc(t))).join('') + (it.tip ? P(`<b>Tip:</b> ${esc(fill(it.tip))}`) : ''), btn: it.btn === false ? null : [ADMIN, 'Open my admin'] }; }
  };

  /* ---------------- monthly numbers ---------------- */
  function recapData(ac, month) {
    const inM = d => String(d || '').slice(0, 7) === month; const pl = ac.players.filter(p => !p.left);
    let P = 0, n = 0; Object.keys(ac.att || {}).forEach(d => { if (!inM(d)) return; Object.values(ac.att[d]).forEach(r => Object.values(r.marks || {}).forEach(v => { n++; if (v !== 'A') P++; })); });
    let fees = 0, feeN = 0, open = 0; ac.players.forEach(p => Object.values(p.fees || {}).forEach(f => { if (f && f.st === 'paid' && f.at && inM(istDate(f.at))) { fees += +f.amt || 0; feeN++; } }));
    const today = T.date(); pl.forEach(p => { try { open += C.openBills(ac, p, today).filter(b => b.st !== 'verify').length ? 1 : 0; } catch (_) {} });
    const S = ac.sx || {}; const recs = (S.recs || []).filter(r => inM(r.date));
    return { players: pl.length, newP: pl.filter(p => inM(p.joined)).length, att: n ? Math.round(P / n * 100) : null, sessions: n, fees, feeN, open,
      enq: (ac.adm || []).filter(e => inM(istDate(e.at))).length, recs: recs.length, pbs: recs.filter(r => r.pb).length, tourn: (ac.tournaments || []).filter(t => inM(t.date)).length };
  }

  /* ---------------- sport news: free public RSS headlines (title + link + source only), fetched once a day ---------------- */
  const SS = 'https://sportstar.thehindu.com/';
  const FEED_SPORT = { football: 'football', cricket: 'cricket', badminton: 'badminton', tennis: 'tennis', tabletennis: 'table-tennis', basketball: 'basketball', volleyball: 'volleyball', hockey: 'hockey', kabaddi: 'kabaddi', swimming: 'swimming', athletics: 'athletics', boxing: 'boxing', wrestling: 'wrestling', archery: 'archery', shooting: 'shooting', chess: 'chess' };
  const KW = { football: /football|ISL|I-League|FIFA/i, cricket: /cricket|IPL|ICC|Test match|ODI|T20/i, badminton: /badminton/i, tennis: /tennis|ATP|WTA|Wimbledon|Davis Cup/i, tabletennis: /table tennis|TT\b/i, basketball: /basketball|NBA/i, volleyball: /volleyball/i, hockey: /hockey/i, kabaddi: /kabaddi|PKL/i, khokho: /kho[- ]?kho/i, swimming: /swim|aquatic|diving/i, athletics: /athlet|sprint|marathon|javelin|relay|long jump|high jump/i, skating: /skat/i, gymnastics: /gymnast/i, martial: /karate|judo|martial art|wushu|kung fu/i, taekwondo: /taekwondo/i, boxing: /boxing|boxer/i, wrestling: /wrestl/i, archery: /archer/i, shooting: /shoot|ISSF|NRAI/i, chess: /chess|grandmaster|FIDE/i, futsal: /futsal/i, pickleball: /pickleball/i, padel: /padel/i, squash: /squash|PSA/i, yoga: /yoga/i, cycling: /cycling|cyclist|Tour de France|velodrome/i, climbing: /climb|bouldering/i, golf: /golf|PGA|DP World|Masters/i, horseriding: /equestrian|horse rid|show jumping|dressage|polo/i };
  // keep the emails positive: leave out crime, death and scandal stories
  const BAD = /\b(dies|died|death|dead|killed|murder|rape|suicide|arrest|arrested|assault|scandal|doping|dope|banned|ban|abuse|harass|molest|accident|FIR|court|police|betting|fixing|crash)\b/i;
  const PUBLIC = ['other-sports', 'olympics'];
  function get(url) { return new Promise(ok => { const r = https.get(url, { timeout: 15000, headers: { 'user-agent': 'VeyraAcademy/1.0 (+' + BASE + ')' } }, res => { if (res.statusCode !== 200) { res.resume(); return ok(''); } let d = ''; res.setEncoding('utf8'); res.on('data', c => { if (d.length < 2e6) d += c; }); res.on('end', () => ok(d)); }); r.on('timeout', () => r.destroy()); r.on('error', () => ok('')); }); }
  const unX = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
  function parse(xml, src) { return (xml.match(/<item[\s>][\s\S]*?<\/item>/g) || []).map(it => { const g = t => { const m = it.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)<\\/' + t + '>')); return m ? unX(m[1]) : ''; }; const d = Date.parse(g('pubDate')) || Date.now(); return { t: g('title').slice(0, 180), l: g('link'), d, s: src, x: g('description').slice(0, 300) }; }).filter(n => n.t && /^https:\/\//.test(n.l) && !BAD.test(n.t + ' ' + n.x)); }
  function addNews(k, list) { const m = M(), cur = m.news[k] = m.news[k] || [], seen = new Set(cur.map(n => n.l)); list.forEach(n => { if (!seen.has(n.l)) { seen.add(n.l); cur.push({ t: n.t, l: n.l, d: n.d, s: n.s }); } }); cur.sort((a, b) => b.d - a.d); const cut = Date.now() - 30 * DAY; m.news[k] = cur.filter(n => n.d > cut).slice(0, 40); }
  let fetching = false;
  async function fetchNews() {
    const m = M(); if (fetching || !m.on.digest) return; fetching = true;
    try {
      const pub = []; for (const f of PUBLIC) { pub.push(...parse(await get(SS + f + '/feeder/default.rss'), 'Sportstar')); await new Promise(r => setTimeout(r, 1500)); }
      for (const k of C.SPORT_ORDER) { if (k === 'other') continue; let L = [];
        if (FEED_SPORT[k]) { L = parse(await get(SS + FEED_SPORT[k] + '/feeder/default.rss'), 'Sportstar'); await new Promise(r => setTimeout(r, 1500)); }
        L = L.concat(pub.filter(n => KW[k] && KW[k].test(n.t)));
        addNews(k, L); }
      for (const f of m.feeds) { if (!C.SPORTS[f.sport] || !/^https:\/\//.test(f.url)) continue; addNews(f.sport, parse(await get(f.url), f.name || new URL(f.url).hostname)); await new Promise(r => setTimeout(r, 1500)); }
      m.newsAt = Date.now(); save();
    } catch (e) { console.error('news', e.message); }
    fetching = false;
  }
  // 'Other' sports (Yoga, Silambam...) match their own name in the general sports headlines
  function newsFor(ac, k) { const m = M(), cut = Date.now() - 16 * DAY;
    if (k === 'other') { const nm = C.spName(ac, 'other'); if (!nm || nm === 'Other') return []; const re = new RegExp(nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); return Object.values(m.news).flat().filter(n => re.test(n.t) && n.d > cut).slice(0, 4); }
    return (m.news[k] || []).filter(n => n.d > cut); }
  const offersFor = (k, now) => M().offers.filter(f => f.on !== false && (!f.sports || !f.sports.length || f.sports.includes(k)) && (!f.until || f.until >= T.date(now)) && (!f.from || f.from <= T.date(now))).slice(0, 3);

  /* ---------------- the calendar: festivals (to all) and sport days (only to that sport) ---------------- */
  const F = (id, date, name, kind, o) => Object.assign({ id, date, name, kind, sports: null }, o);
  const FIXED = [ // [month-day, id, name, kind, extra]
    ['01-01', 'newyear', 'Happy New Year', 'fest', { bg: '#0B5EAA', fg: '#fff', subject: 'Happy New Year from Veyra Academy', heading: 'Happy New Year, {name}!', body: 'Wishing you, your coaches and every family at {academy} a happy and healthy New Year.\n\nMay this year bring full batches, fees on time and lots of proud moments for your {sports} players.', tip: 'Start the year with a notice to parents about the new term timings. It takes a minute from the Notices screen.' }],
    ['01-26', 'republic', 'Happy Republic Day', 'fest', { bg: '#FFF3E6', fg: '#C2410C', subject: 'Happy Republic Day from Veyra Academy', heading: 'Happy Republic Day, {name}', body: 'Warm wishes to everyone at {academy} on Republic Day.\n\nEvery young {sports} player you train today could be wearing India\'s colours tomorrow.' }],
    ['06-03', 'bicycleday', 'World Bicycle Day', 'sport', { sports: ['cycling'], bg: '#EAF7EE', fg: '#166534', subject: 'Happy World Bicycle Day from Veyra Academy 🚴', heading: 'Happy World Bicycle Day', body: 'Hi {name}, today is World Bicycle Day. A good day to thank your riders and their parents at {academy}.', tip: 'Do a full bike check with every rider today and save it in the Bikes log, with the next service date.' }],
    ['06-21', 'yoga', 'International Day of Yoga', 'sport', { bg: '#EAF7EE', fg: '#166534', subject: 'International Day of Yoga: a 10-minute routine for your batches', heading: 'Happy International Day of Yoga', body: 'Hi {name}, today is International Day of Yoga.\n\nA short yoga cool-down helps every {sports} player with flexibility, balance and focus, and fewer injuries.', tip: 'Add "Yoga cool-down, 10 minutes" as a drill and put it in this week\'s training plan for every batch.' }],
    ['06-23', 'olympicday', 'Olympic Day', 'sport', { bg: '#E8F1FB', fg: '#0B5EAA', subject: 'Happy Olympic Day, {name}', heading: 'Happy Olympic Day', body: 'Today the world celebrates Olympic Day and the values of sport: excellence, friendship and respect.\n\nThank you for building the next generation of {sports} players at {academy}.', tip: 'Run a fun "mini Olympics" session this week and log the results as fitness tests. Children love seeing their personal bests.' }],
    ['07-20', 'chessday', 'World Chess Day', 'sport', { sports: ['chess'], bg: '#F2F2F2', fg: '#111', subject: 'Happy World Chess Day from Veyra Academy', heading: 'Happy World Chess Day ♟️', body: 'Hi {name}, happy World Chess Day to every player and coach at {academy}.', tip: 'Hold a rapid tournament today and update the ranking ladder. Players love seeing their name move up.' }],
    ['08-15', 'independence', 'Happy Independence Day', 'fest', { bg: '#FFF3E6', fg: '#C2410C', subject: 'Happy Independence Day from Veyra Academy', heading: 'Happy Independence Day, {name}', body: 'Warm wishes to everyone at {academy} on Independence Day.\n\nThank you for giving children the freedom to play, learn and dream big in {sports}.' }],
    ['08-29', 'sportsday', 'National Sports Day', 'sport', { bg: '#E8F1FB', fg: '#0B5EAA', subject: 'Happy National Sports Day, {name}', heading: 'Happy National Sports Day', body: 'Today India celebrates National Sports Day, on the birthday of hockey legend Major Dhyan Chand.\n\nThank you for everything you do for {sports} at {academy}. Coaches like yours are where champions start.', tip: 'Share a notice with parents thanking your coaches today. It means a lot to them.' }],
    ['11-14', 'childrensday', 'Happy Children\'s Day', 'fest', { bg: '#FFF7D6', fg: '#92400E', subject: 'Happy Children\'s Day from Veyra Academy', heading: 'Happy Children\'s Day', body: 'Happy Children\'s Day to every young {sports} player at {academy}!', tip: 'A small certificate or a "player of the month" notice today makes a child\'s week.' }],
    ['12-25', 'christmas', 'Merry Christmas', 'fest', { bg: '#FDECEC', fg: '#B91C1C', subject: 'Merry Christmas from Veyra Academy', heading: 'Merry Christmas, {name}!', body: 'Wishing you and everyone at {academy} a merry Christmas and a happy holiday season.', tip: 'Taking a holiday break? Mark the days off on each batch so attendance and fees stay correct.' }]
  ];
  const MOVABLE = [ // dated festivals and big sport events (dates checked Dec 2026; HQ can edit any date)
    F('sankranti-2027', '2027-01-14', 'Makar Sankranti, Lohri and Pongal', 'fest', { bg: '#FFF7D6', fg: '#92400E', subject: 'Happy Makar Sankranti from Veyra Academy', heading: 'Happy Makar Sankranti, {name}!', body: 'Happy Makar Sankranti, Lohri and Pongal to you and everyone at {academy}.\n\nMay this harvest season bring a great new term for your {sports} players.' }),
    F('eid-2027', '2027-03-10', 'Eid Mubarak', 'fest', { bg: '#EAF7EE', fg: '#166534', subject: 'Eid Mubarak from Veyra Academy', heading: 'Eid Mubarak, {name}', body: 'Eid Mubarak to you, your coaches and every family at {academy}. Wishing you peace, joy and togetherness.' }),
    F('holi-2027', '2027-03-22', 'Happy Holi', 'fest', { bg: '#FCE7F3', fg: '#9D174D', subject: 'Happy Holi from Veyra Academy', heading: 'Happy Holi, {name}!', body: 'Wishing you and everyone at {academy} a colourful and safe Holi.', tip: 'No session on Holi? Mark the day off on each batch so it does not count as an absence.' }),
    F('padwa-2027', '2027-04-07', 'Gudi Padwa and Ugadi', 'fest', { bg: '#FFF3E6', fg: '#C2410C', subject: 'Happy Gudi Padwa from Veyra Academy', heading: 'Happy Gudi Padwa, {name}!', body: 'Happy Gudi Padwa and Ugadi to everyone at {academy}. May the new year bring new wins for your {sports} players.', tip: 'New year, new term: a good time to update batch timings and send parents a notice.' }),
    F('masters-2027', '2027-04-08', 'The Masters starts', 'sport', { sports: ['golf'], bg: '#EAF7EE', fg: '#166534', subject: 'The Masters starts today ⛳', heading: 'The Masters starts today', body: 'Hi {name}, the Masters begins today at Augusta. Four days of the best golf to inspire every junior golfer at {academy}.', tip: 'Run a putting challenge this week (putts holed from 2 m, of 10) and log it as a record. Fill a scorecard after every round so handicaps stay up to date.' }),
    F('tdf-2027', '2027-07-02', 'Tour de France starts', 'sport', { sports: ['cycling'], bg: '#FEF9C3', fg: '#713F12', subject: 'The Tour de France starts today 🚴', heading: 'The Tour de France starts today', body: 'Hi {name}, the Tour de France starts today in Edinburgh. Three weeks of racing to inspire every rider at {academy}.', tip: 'Ride one of your saved routes this week as a time trial and log each rider\'s time. The route records show who improved.' }),
    F('wimbledon-2027', '2027-06-28', 'Wimbledon starts', 'sport', { sports: ['tennis'], bg: '#EAF7EE', fg: '#166534', subject: 'Wimbledon starts today 🎾', heading: 'Wimbledon starts today', body: 'Hi {name}, Wimbledon begins today. Two weeks of the best grass-court tennis to inspire every player at {academy}.', tip: 'Run a "serve targets" challenge this week and log first serves in as a record. See who improves the most by the final.' }),
    F('ganesh-2027', '2027-09-04', 'Ganesh Chaturthi', 'fest', { bg: '#FFF3E6', fg: '#C2410C', subject: 'Happy Ganesh Chaturthi from Veyra Academy', heading: 'Ganpati Bappa Morya! 🙏', body: 'Happy Ganesh Chaturthi to you and everyone at {academy}. May Bappa bless your players, coaches and families.', tip: 'Many families travel during Ganeshotsav. Mark a short break for players who are away so no fee is asked for those days.' }),
    F('navratri-2027', '2027-09-30', 'Happy Navratri', 'fest', { bg: '#FCE7F3', fg: '#9D174D', subject: 'Happy Navratri from Veyra Academy', heading: 'Happy Navratri, {name}!', body: 'Happy Navratri to you and everyone at {academy}. Nine nights of energy: your players already know a thing or two about that!' }),
    F('cwc-2027', '2027-10-04', 'Cricket World Cup starts', 'sport', { sports: ['cricket'], bg: '#E8F1FB', fg: '#0B5EAA', subject: 'The Cricket World Cup starts today 🏏', heading: 'World Cup fever starts today', body: 'Hi {name}, the ICC Men\'s Cricket World Cup begins today. Every young cricketer at {academy} will be glued to it.', tip: 'Use the buzz: run a match simulation this week and save runs, balls faced and wickets for each player. Parents love seeing the numbers.' }),
    F('dussehra-2027', '2027-10-09', 'Happy Dussehra', 'fest', { bg: '#FFF3E6', fg: '#C2410C', subject: 'Happy Dussehra from Veyra Academy', heading: 'Happy Dussehra, {name}!', body: 'Happy Dussehra to everyone at {academy}. May every {sports} player win the battles that matter.' }),
    F('diwali-2027', '2027-10-29', 'Happy Diwali', 'fest', { bg: '#FFF7D6', fg: '#92400E', subject: 'Happy Diwali from Veyra Academy 🪔', heading: 'Happy Diwali, {name}!', body: 'Wishing you, your coaches and every family at {academy} a bright and happy Diwali.\n\nMay the year ahead bring full batches, fees on time and lots of proud moments.', tip: 'Taking a Diwali break? Mark the days off on each batch, so attendance and fee reminders stay correct.' })
  ];
  function calList(fromD, toD) {
    const m = M(); const y0 = +fromD.slice(0, 4), out = [];
    for (let y = y0; y <= +toD.slice(0, 4); y++) FIXED.forEach(([md, id, name, kind, ex]) => out.push(F(`${id}-${y}`, `${y}-${md}`, name, kind, ex)));
    MOVABLE.concat(m.custom).forEach(x => out.push(x));
    return out.map(x => Object.assign({}, x, m.edits[x.id] || {})).filter(x => x.date >= fromD && x.date <= toD).sort((a, b) => a.date.localeCompare(b.date));
  }
  function calItem(id) { const m = M(); const y = String(id).slice(-4); const all = calList(/^\d{4}$/.test(y) ? y + '-01-01' : '2026-01-01', /^\d{4}$/.test(y) ? y + '-12-31' : '2099-12-31').concat(m.custom.map(x => Object.assign({}, x, m.edits[x.id] || {}))); return all.find(x => x.id === id) || null; }
  const calFor = (it, ac) => !it.sports || it.sports.some(k => sportsOf(ac).includes(k));

  /* ---------------- who gets what ---------------- */
  const reachable = ac => { const o = ownerOf(ac); return !!(o && o.email && !ac.suspended && !(ac.mk && ac.mk.unsub) && !ac.demo); };
  const recently = ac => ac.updatedAt || ac.createdAt; // eslint-disable-line no-unused-vars
  // the one-time features email: every academy created before this update, active now or ended in the last 30 days
  const featDue = (ac, now) => ac.createdAt < M().since && C.planActive(ac, now);

  function enqueue(ac, kind, key, x) {
    const s = acMk(ac).sent; if (s[key]) return false; s[key] = Date.now();
    M().q.push(Object.assign({ aid: ac.id, kind, key, at: Date.now() }, x || {})); return true;
  }
  const SERIES = [['t1', 1], ['t3', 3], ['t5', 5]];
  /* Runs once a day after 9 AM IST (from the server's daily job). Only queues; tick() sends slowly. */
  function daily(now) {
    const m = M(), today = T.date(now); if (m.ran === today) return 0; m.ran = today;
    let n = 0; const on = m.on, md = today.slice(5); const cal = calList(today, today).filter(it => !it.skip && on[it.kind]);
    const dd = +today.slice(8), yest = T.add(today, -1);
    for (const ac of Object.values(db.academies)) {
      if (!reachable(ac)) continue; const live = C.planActive(ac, now), age = Math.floor((now - ac.createdAt) / DAY), sent = acMk(ac).sent;
      // at most ONE of these emails per academy per day, most time-bound first; the rest wait for the next day
      let did = false; const q = (kind, key, x) => { if (did || sent[key]) return; if (enqueue(ac, kind, key, x)) { did = true; n++; } };
      if (!live) { // come back, 7 to 30 days after the end (no other tips while ended)
        const ended = Math.floor((now - ac.plan.until) / DAY);
        if (on.winback && ended >= 7 && ended <= 30) q('wb', 'wb:' + ac.plan.until, { k: isTrial(ac) ? 'trial' : 'paid' });
        continue;
      }
      cal.forEach(it => { if (calFor(it, ac)) q('cal', 'cal:' + it.id, { id: it.id }); });
      // trial series (academies that signed up after this update; stops when they buy). A missed step is skipped, never sent late.
      if (on.trial && isTrial(ac) && ac.createdAt >= m.since) { const due = SERIES.filter(([k, d]) => age >= d && !sent[k]); const last = due[due.length - 1]; if (last && age - last[1] <= 1) { due.slice(0, -1).forEach(([k]) => { sent[k] = -1; }); q(last[0], last[0]); } }
      if (on.milestone) { // anniversary on the day (or the day after if another email went that day)
        const yrs = +today.slice(0, 4) - +T.date(ac.createdAt).slice(0, 4), cmd = T.date(ac.createdAt).slice(5);
        if (yrs >= 1 && (cmd === md || cmd === yest.slice(5))) q('ms', 'an:' + T.date(ac.createdAt).slice(0, 4) + '+' + yrs, { k: 'an', n: yrs });
      }
      if (on.recap && (dd === 1 || dd === 2) && ac.createdAt < Date.parse(today.slice(0, 7) + '-01T00:00:00+05:30') - 7 * DAY && ac.players.some(p => !p.left)) { const mo = T.addMonth(today.slice(0, 7), -1); q('recap', 'rc:' + mo, { month: mo }); }
      if (on.digest && [8, 9, 22, 23].includes(dd) && age >= 6) q('digest', 'dg:' + today.slice(0, 7) + (dd < 15 ? 'a' : 'b'));
      if (on.milestone) {
        const pc = ac.players.filter(p => !p.left).length, hit = [500, 200, 100, 50, 25].find(x => pc >= x);
        if (hit && !sent['ms:p' + hit]) { [25, 50, 100, 200, 500].filter(x => x < hit).forEach(x => { sent['ms:p' + x] = sent['ms:p' + x] || -1; }); q('ms', 'ms:p' + hit, { k: 'p', n: hit }); }
        if ((ac.tournaments || []).length && ac.createdAt < now - DAY) q('ms', 'ms:tourn', { k: 'tourn' });
        if (((ac.sx || {}).gradings || []).length) q('ms', 'ms:grading', { k: 'grading' });
      }
      if (on.features && featDue(ac, now)) q('feat', 'feat1');
    }
    if (n) hqLog(`Emails: ${n} queued for today`);
    fetchNews();
    save(); return n;
  }
  function build(ac, it) {
    const o = ownerOf(ac); if (!o) return null;
    const f = it.kind === 't0' ? MAKE.t0 : MAKE[it.kind]; if (!f) return null;
    const e = f(ac, o, it); if (!e) return null; e.to = o.email; return e;
  }
  /* ---------------- tracking: every email gets an id; HQ sees sent / failed (reason) / opened / clicked ---------------- */
  const newId = () => crypto.randomBytes(6).toString('base64url');
  const linkSig = (id, url) => crypto.createHmac('sha256', M().secret).update('ln|' + id + '|' + url).digest('base64url').slice(0, 16);
  // every https link in the email goes through /e/c/<id> so HQ sees clicks; the unsubscribe link and mailto links stay as they are
  function tracked(html, id) {
    return html.replace(/href="(https?:\/\/[^"]+)"/g, (all, raw) => { const url = raw.replace(/&amp;/g, '&'); if (/\/email-prefs\?/.test(url)) return all; return `href="${BASE}/e/c/${id}?u=${encodeURIComponent(url)}&amp;s=${linkSig(id, url)}"`; })
      .replace('</body>', `<img src="${BASE}/e/o/${id}.gif" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0"></body>`);
  }
  const logById = id => M().log.find(x => x.id === id);
  function track(kind, id, url, sig) { // called by the /e/ routes
    const L = logById(id), now = Date.now();
    if (kind === 'o') { if (L) { L.opens = (L.opens || 0) + 1; L.openAt = L.openAt || now; save(); } return null; }
    if (!/^https?:\/\//.test(url || '') || !id || linkSig(id, url) !== sig) return null;
    if (L) { L.clicks = (L.clicks || 0) + 1; L.clickAt = L.clickAt || now; L.openAt = L.openAt || now; save(); }
    return url;
  }
  /* Sends one queued email every few seconds, at most m.cap a day (Gmail / Hostinger limits). Failures retry after 10 minutes and 1 hour. */
  let busy = false; const RETRY = [10 * 60e3, 60 * 60e3];
  async function tick(mailOn) {
    const m = M(); if (busy || !m.q.length || !mailOn()) return; const today = T.date(), now = Date.now();
    if (m.day.d !== today) m.day = { d: today, n: 0 }; if (m.day.n >= m.cap) return;
    const i = m.q.findIndex(x => !x.after || x.after <= now); if (i < 0) return;
    busy = true; const it = m.q.splice(i, 1)[0];
    try {
      const ac = Object.prototype.hasOwnProperty.call(db.academies, it.aid) ? db.academies[it.aid] : null;
      const stale = now - it.at > 3 * DAY && it.kind === 'cal'; // a greeting days late reads wrong: drop it
      const stop = !ac || (!reachable(ac) && !it.force) || stale || (/^t[135]$/.test(it.kind) && (!isTrial(ac) || !active(ac)));
      if (stop) { if (it.lid) { const L = logById(it.lid); if (L && L.st === 'retry') { L.st = 'failed'; L.err = (L.err || '') + ' (not retried: ' + (!ac ? 'academy deleted' : ac.mk && ac.mk.unsub ? 'they stopped emails' : stale ? 'too late for this greeting' : 'no longer fits') + ')'; } } }
      else { const e = build(ac, it); if (e) { m.day.n++; await deliver(ac, it, e); } }
    } catch (err) { console.error('mk', err.message); }
    busy = false; save();
  }
  async function deliver(ac, it, e) {
    const m = M(); let L = it.lid && logById(it.lid);
    if (!L) { L = { id: newId(), at: Date.now(), aid: ac.id, academy: ac.name, sports: sportsText(ac), kind: it.kind, key: it.key, subject: e.subject, to: e.to, st: 'sending', tries: 0 }; m.log.unshift(L); if (m.log.length > 3000) m.log.length = 3000; it.lid = L.id; }
    L.tries++; L.lastTry = Date.now(); L.subject = e.subject; L.to = e.to;
    const r = await send(ac, e, L.id);
    if (r.ok) { L.st = 'sent'; L.sentAt = Date.now(); L.err = ''; if (it.key) acMk(ac).sent[it.key] = Date.now(); }
    else { L.err = r.err || 'Email server did not accept it'; if (/ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ECONNRESET|timeout/i.test(L.err)) L.err = 'Could not reach the email server (' + L.err.slice(0, 80) + ')'; else if (/535|auth/i.test(L.err)) L.err = 'Email login was refused: check Settings › Email (' + L.err.slice(0, 80) + ')'; const hard = /\b55\d\b|no such user|does not exist|invalid (recipient|address)|mailbox unavailable|user unknown/i.test(L.err);
      if (!hard && L.tries <= RETRY.length) { L.st = 'retry'; m.q.push(Object.assign({}, it, { after: Date.now() + RETRY[L.tries - 1] })); }
      else { L.st = hard ? 'bounced' : 'failed'; if (it.key && acMk(ac).sent[it.key] > 0 && !hard) acMk(ac).sent[it.key] = 0; } }
    return r.ok;
  }
  function send(ac, e, id) {
    const u = prefsUrl(ac), out = {};
    return mail(e.to, e.subject, textOf(ac, e), id ? tracked(shell(ac, e), id) : shell(ac, e), { headers: { 'List-Unsubscribe': `<${u}&one=1>, <mailto:marketing@veyracreatives.com?subject=Stop%20emails%20${encodeURIComponent(ac.id)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }, errOut: out })
      .then(ok => ({ ok: !!ok, err: out.err }));
  }
  // emails sent by the rest of the server (trial ending, receipts) also show in the HQ log
  function logExternal(ac, kind, subject, to, promise, out) {
    const m = M(); const L = { id: newId(), at: Date.now(), aid: ac ? ac.id : '', academy: ac ? ac.name : '', sports: ac ? sportsText(ac) : '', kind, subject, to, st: 'sending', tries: 1, service: true };
    m.log.unshift(L); if (m.log.length > 3000) m.log.length = 3000;
    return Promise.resolve(promise).then(ok => { L.st = ok ? 'sent' : 'failed'; L.err = ok ? '' : (out && out.err) || 'Email not set up or server refused it'; if (ok) L.sentAt = Date.now(); save(); return ok; });
  }

  /* welcome at sign-up (replaces the old one-line welcome) */
  function onSignup(ac) { M(); if (!M().on.trial) return false; const o = ownerOf(ac); if (!o) return false; acMk(ac).sent.feat1 = -1; const e = build(ac, { kind: 't0' }); return deliver(ac, { kind: 't0', key: 't0', aid: ac.id, at: Date.now() }, e).then(ok => { save(); return ok; }); }
  function resend(id) { const L = logById(id); if (!L) throw new Error('Not found'); const ac = Object.prototype.hasOwnProperty.call(db.academies, L.aid) ? db.academies[L.aid] : null; if (!ac || L.service) throw new Error('This one cannot be sent again from here');
    if (ac.mk && ac.mk.unsub) throw new Error(`${ac.name} stopped these emails`); L.st = 'retry'; L.tries = 0; M().q.unshift({ aid: ac.id, kind: L.kind, key: L.key, at: Date.now(), lid: L.id, force: true, id: (L.key || '').startsWith('cal:') ? L.key.slice(4) : undefined, month: (L.key || '').startsWith('rc:') ? L.key.slice(3) : undefined }); return 'Sending again in a few seconds'; }
  function summary(days) { const since = Date.now() - (days || 7) * DAY, L = M().log.filter(x => x.at > since && !x.service), sent = L.filter(x => x.st === 'sent');
    return { days: days || 7, sent: sent.length, opened: sent.filter(x => x.openAt).length, clicked: sent.filter(x => x.clickAt).length, failed: L.filter(x => x.st === 'failed' || x.st === 'bounced').length, waiting: M().q.length, unsub: Object.values(db.academies).filter(a => a.mk && a.mk.unsub > since).length }; }

  /* ---------------- HQ ---------------- */
  const KIND_NAME = { remind: 'Plan ending reminder', digest: 'Sport digest', t0: 'Trial welcome', t1: 'Trial: sport features', t3: 'Trial: fees and parents', t5: 'Trial: coaches', feat: 'Your sport features', cal: 'Greeting', recap: 'Monthly report', ms: 'Milestone', wb: 'Come back' };
  function upcoming(days) {
    const today = T.date(), to = T.add(today, days || 120); const acs = Object.values(db.academies).filter(ac => reachable(ac) && active(ac));
    return calList(today, to).map(it => ({ id: it.id, date: it.date, name: it.name, kind: it.kind, sports: it.sports, skip: !!it.skip, subject: it.subject, heading: it.heading, body: it.body, tip: it.tip || '', custom: !!it.custom, edited: !!M().edits[it.id],
      count: acs.filter(ac => calFor(it, ac) && !acMk(ac).sent['cal:' + it.id]).length, sportNames: it.sports ? it.sports.map(k => (C.SPORTS[k] || {}).name || k) : null }));
  }
  function state() {
    const m = M(), now = Date.now(), acs = Object.values(db.academies);
    const featLeft = acs.filter(ac => reachable(ac) && featDue(ac, now) && !acMk(ac).sent.feat1).length;
    return { on: m.on, types: TYPES.map(([k, l, d]) => ({ k, l, d })), cap: m.cap, queue: m.q.length, today: m.day.d === T.date() ? m.day.n : 0, featLeft,
      unsub: acs.filter(ac => ac.mk && ac.mk.unsub).map(ac => ({ id: ac.id, name: ac.name, at: ac.mk.unsub })),
      upcoming: upcoming(400), log: m.log.slice(0, 600).map(x => Object.assign({}, x, { kindName: KIND_NAME[x.kind] || x.kind, stopped: !!(db.academies[x.aid] && db.academies[x.aid].mk && db.academies[x.aid].mk.unsub) })), summary: summary(7), kindNames: KIND_NAME, since: m.since,
      offers: m.offers, feeds: m.feeds, newsAt: m.newsAt || 0, news: Object.fromEntries(Object.entries(m.news).map(([k, v]) => [k, v.slice(0, 6)])), sportNames: Object.fromEntries(C.SPORT_ORDER.map(k => [k, C.SPORTS[k].name])),
      academies: acs.filter(ac => !ac.demo).map(ac => ({ id: ac.id, name: ac.name, sports: sportsText(ac), plan: ac.plan.type, active: active(ac) })) };
  }
  // preview any email for any academy (HQ), nothing is sent or marked
  function preview(p) {
    const ac = p.aid && Object.prototype.hasOwnProperty.call(db.academies, p.aid) ? db.academies[p.aid] : Object.values(db.academies).find(a => !a.demo) || Object.values(db.academies)[0];
    if (!ac) throw new Error('No academy yet to preview with');
    const it = { kind: p.kind, id: p.id, k: p.k || 'trial', n: +p.n || 100, month: p.month || T.addMonth(T.date().slice(0, 7), -1) };
    if (p.kind === 'ms' && !p.k) it.k = 'p';
    const e = build(ac, it); if (!e) throw new Error('Nothing to preview');
    return { subject: e.subject, to: e.to, html: shell(ac, e), academy: ac.name, sports: sportsText(ac) };
  }
  function act(p, mailOn) {
    const m = M();
    switch (p.what) {
      case 'toggle': { if (!TYPES.some(t => t[0] === p.k)) throw new Error('Unknown email type'); m.on[p.k] = !!p.on; hqLog(`Emails: ${TYPES.find(t => t[0] === p.k)[1]} turned ${p.on ? 'on' : 'off'}`); return `${TYPES.find(t => t[0] === p.k)[1]}: ${p.on ? 'on' : 'off'}`; }
      case 'cap': { const c = Math.round(+p.cap); if (!(c >= 10 && c <= 2000)) throw new Error('Use 10 to 2000 a day'); m.cap = c; return `Up to ${c} emails a day`; }
      case 'edit': { const it = calItem(p.id); if (!it) throw new Error('Not found'); const e = m.edits[p.id] = Object.assign({}, m.edits[p.id]);
        ['subject', 'heading', 'body', 'tip'].forEach(k => { if (p[k] != null) e[k] = String(p[k]).slice(0, k === 'body' ? 2000 : 200); });
        if (p.date != null) { if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) throw new Error('Pick a date'); e.date = p.date; }
        if (p.skip != null) e.skip = !!p.skip; hqLog(`Emails: ${it.name} ${p.skip === true ? 'skipped' : p.skip === false ? 'turned back on' : 'edited'}`); return p.skip === true ? `${it.name} will not be sent` : p.skip === false ? `${it.name} will be sent` : 'Saved'; }
      case 'reset': { delete m.edits[p.id]; return 'Back to the original text'; }
      case 'add': { const date = String(p.date || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < T.date()) throw new Error('Pick a date from today on'); if (!String(p.subject || '').trim() || !String(p.body || '').trim()) throw new Error('Add the subject and the message');
        const sports = Array.isArray(p.sports) ? p.sports.filter(k => C.SPORTS[k]) : []; const id = 'own-' + crypto.randomBytes(4).toString('hex');
        m.custom.push({ id, date, name: String(p.name || p.subject).slice(0, 80), kind: sports.length ? 'sport' : 'fest', sports: sports.length ? sports : null, subject: String(p.subject).slice(0, 200), heading: String(p.heading || p.subject).slice(0, 200), body: String(p.body).slice(0, 2000), custom: true, bg: '#E8F1FB', fg: '#0B5EAA' });
        hqLog(`Emails: added "${p.subject}" for ${date}`); return 'Added. It goes out at 9 AM on ' + T.full(date); }
      case 'offer': { const f = p.item || {}; if (!String(f.title || '').trim()) throw new Error('Add the offer title'); if (f.link && !/^https?:\/\/\S+$/.test(f.link)) throw new Error('The link must start with https://');
        const x = { id: f.id || 'of-' + crypto.randomBytes(4).toString('hex'), title: String(f.title).slice(0, 120), text: String(f.text || '').slice(0, 400), partner: String(f.partner || '').slice(0, 60), link: String(f.link || '').slice(0, 400), sports: (Array.isArray(f.sports) ? f.sports : []).filter(k => C.SPORTS[k]), from: /^\d{4}-\d{2}-\d{2}$/.test(f.from || '') ? f.from : '', until: /^\d{4}-\d{2}-\d{2}$/.test(f.until || '') ? f.until : '', on: f.on !== false };
        const i = m.offers.findIndex(o => o.id === x.id); if (i >= 0) m.offers[i] = x; else m.offers.unshift(x); hqLog(`Emails: kit offer "${x.title}" saved`); return 'Offer saved. It goes in the next sport digests.'; }
      case 'offerDel': { m.offers = m.offers.filter(o => o.id !== p.id); return 'Offer deleted'; }
      case 'feed': { const url = String(p.url || '').trim(); if (!/^https:\/\/\S+$/.test(url)) throw new Error('Paste an RSS link that starts with https://'); if (!C.SPORTS[p.sport]) throw new Error('Pick the sport'); m.feeds.push({ id: 'fd-' + crypto.randomBytes(3).toString('hex'), sport: p.sport, url, name: String(p.name || '').slice(0, 40) }); return 'News source added. It is read once a day.'; }
      case 'feedDel': { m.feeds = m.feeds.filter(f => f.id !== p.id); return 'News source removed'; }
      case 'resend': return resend(p.id);
      case 'run': { m.ran = ''; const n = daily(Date.now()); return n ? `${n} email${n === 1 ? '' : 's'} added to the queue` : 'Nothing new to send today'; }
      case 'news': { return fetchNews().then(() => 'Headlines updated'); }
      case 'delete': { m.custom = m.custom.filter(x => x.id !== p.id); delete m.edits[p.id]; return 'Deleted'; }
      case 'test': { if (!mailOn()) throw new Error('Fill in the email settings first'); const to = String(p.to || '').trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) throw new Error('Check the email address');
        const pv = preview(p); return mail(to, '[Test] ' + pv.subject, strip(pv.html), pv.html).then(ok => { if (!ok) throw new Error('Email failed. Check Settings > Email.'); return `Test sent to ${to}`; }); }
      default: throw new Error('Unknown');
    }
  }

  /* ---------------- unsubscribe page ---------------- */
  async function prefs(req, res, u, page, body) {
    const ac = fromToken(u.searchParams.get('t'));
    if (!ac) return page('Link not valid', '<h1>This link is not valid</h1><p>Write to marketing@veyracreatives.com and we will stop the emails for you.</p>');
    const x = acMk(ac);
    if (req.method === 'POST') {
      try { await body(req, 4e3); } catch (_) {} const raw = req.raw ? req.raw.toString('utf8') : '';
      const one = u.searchParams.get('one') === '1' || /List-Unsubscribe=One-Click/i.test(raw); const on = /(^|&)on=1/.test(raw) && !one;
      x.unsub = on ? 0 : (x.unsub || Date.now()); hqLog(`${ac.name} ${on ? 'turned Veyra emails back on' : 'stopped Veyra emails'}`); save();
      if (one) { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
    }
    const tk = esc(u.searchParams.get('t'));
    return x.unsub ? page('Emails stopped', `<h1>Done. No more tips or greetings</h1><p>${esc(ac.name)} will not get Veyra Academy tips, reports or greetings any more. Receipts and plan reminders still come, because you need them.</p><form method="post" action="/email-prefs?t=${tk}"><input type="hidden" name="on" value="1"><button class="btn" type="submit">Start them again</button></form>`)
      : page('Email settings', `<h1>Stop Veyra Academy emails?</h1><p>${esc(ac.name)} gets short tips for ${esc(sportsText(ac))}, a monthly report and festival greetings. Stop them here. Receipts and plan reminders still come.</p><form method="post" action="/email-prefs?t=${tk}"><button class="btn" type="submit">Stop these emails</button></form>`);
  }

  return { setPromo: fn => { promoFn = fn; }, track, logExternal, summary, fetchNews, daily, tick, onSignup, state, act, preview, prefs, recapData, sportPoints, TYPES, _M: M, _calList: calList, _build: build, _shell: shell };
};
