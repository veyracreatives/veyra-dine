/* Veyra Academy landing page. Plain function so the server can pre-render it for search engines. */
(function (root) {
'use strict';
const SPORT_INTRO = {"football": "Morning and evening batches on the turf. Coaches rate passing, dribbling and shooting, and parents see match results and goals.", "cricket": "Nets, throwdowns and match days. Coaches rate batting, bowling, fielding and catching after each term.", "badminton": "Court slots, shuttle stock and singles or doubles practice. Coaches track footwork, serve, smash and net play.", "tennis": "Court batches from mini tennis to match play. Coaches rate forehand, backhand, serve and volley.", "basketball": "Court sessions, team drills and tournaments. Coaches track shooting, dribbling, passing and defence.", "swimming": "Pool batches by level and time slot. Coaches track each stroke, breathing and endurance as swimmers move up.", "skating": "Rink or road batches for beginners to racers. Coaches track balance, stride, turns and stopping.", "athletics": "Track and field groups for sprints, jumps and throws. Coaches track speed, starts and technique.", "martial": "Karate, judo, kung fu and more. Coaches track technique, forms and sparring before each belt test.", "futsal": "Fast 5-a-side on a hard court. Coaches rate sole control, passing, 1 v 1 and rotations, and save goals, assists and saves per player.", "pickleball": "Doubles-first coaching with DUPR-style ratings, a ranking ladder, doubles partners and court booking for your weekend sessions.", "padel": "Glass-court doubles with a 0 to 7 player rating, ladder matches, partner pairing, set scores and court booking.", "squash": "Court sessions with PSA-style ranking points, a challenge ladder, game and rally scores, ghosting times and court booking.", "yoga": "Kids and teen yoga with asana levels, flexibility tests, balance holds, session plans and certification hours towards 200.", "cycling": "Road, track and MTB riders with a ride log, route records, time trials, FTP, bike fit numbers and a service log for every bike.", "climbing": "Bouldering, lead and speed with French and V grades, a climb log, belay certificates, wall booking and rope and harness inspections.", "golf": "Junior golf with per-hole scorecards, a handicap index worked out for you, short-game tests and driving range bay booking.", "horseriding": "Riding schools with levels from lead rein to competition, a horse for each rider, vet and farrier logs, resting horses and arena booking.", "other": "Dance, music, fitness or any coaching class. Type your own sport name and get general skills you can use for any activity.", "tabletennis": "Table slots, multiball sessions and league nights. Coaches track forehand, backhand, serve and spin.", "volleyball": "Court sessions for school and club teams. Coaches track serve, passing, setting, spiking and blocking.", "hockey": "Turf batches, set pieces and league matches. Coaches rate dribbling, passing and tackling, and parents see goals and results.", "kabaddi": "Mat sessions, raids and tackles. Coaches track raiding, tackling, footwork and breath hold.", "khokho": "Ground sessions and inter-school matches. Coaches track chasing, dodging, pole dives and speed.", "gymnastics": "Levels from basics to competition. Coaches track flexibility, tumbling, balance and apparatus work.", "taekwondo": "Dojang classes from white belt up. Coaches track kicks, poomsae and sparring before each grading.", "boxing": "Ring and bag sessions for kids and adults. Coaches track stance, combinations, defence and footwork.", "wrestling": "Mat sessions for akhada and freestyle. Coaches track takedowns, defence and mat work.", "archery": "Range sessions by distance. Coaches track stance, draw, anchor, release and scores.", "shooting": "Air rifle and pistol range slots. Coaches track hold, aim, trigger control and series scores.", "chess": "Classes from beginners to rated players. Coaches track openings, tactics, endgames and tournament games."};
const coreC = () => { try { return root.VFC || require('./core.js'); } catch (_) { return null; } };
const sportsData = () => { const c = coreC(); return c && c.SPORTS ? c.SPORTS : {}; };
const MK_P = { leadFree: 10, leadPackN: 10, leadPack: 299, feat7: 299, jobPost: 0, jobFeat: 199, ticketFee: 10, groundPct: 5, scoutPass: 999, matchFee: 499, kitPct: 7 };
function marketSection(ic) {
  const p = k => `<b data-mkp="${k}">${MK_P[k]}</b>`;
  const own = [
    ['find', 'search', 'Get new parents', `Parents search Veyra Find for academies near them and book a trial class. Requests land in Admissions. ${p('leadFree')} free a month, then ₹${p('leadPack')} for ${p('leadPackN')} more. A featured spot is ₹${p('feat7')} a week.`],
    ['kit', 'gift', 'Kit at bulk prices', 'Order jerseys, balls and cones from Veyra partner stores. The price drops as the quantity grows. The store delivers and sends you the bill.'],
    ['jobs', 'whistle', 'Hire coaches', 'Post a coach job on Veyra Coach Jobs. Applications come into your app with experience and licences. Posting is free.'],
    ['courses', 'star', 'Courses for coaches', 'Short courses with a Veyra Academy certificate. Coaches learn on their phone between sessions. The starter course on safe sessions for young players is free.'],
    ['grounds', 'pin', 'Rent out empty hours', `Teams book the hours your ground is free. Your batch times stay blocked. They pay your UPI ID and you confirm. Veyra fee: ${p('groundPct')}% of each booking.`],
    ['events', 'trophy', 'Sell event tickets', `Sports day, finals and camps. Tickets with a QR code, checked in at the gate. Buyers pay your UPI ID. Veyra fee: ₹${p('ticketFee')} a paid ticket, free tickets cost nothing.`],
    ['sponsor', 'star', 'Find local sponsors', 'List what a brand gets: jersey logo, banners, the tournament name. Local brands find you on Veyra Sponsors. They see player numbers, never names.'],
    ['scouts', 'eye', 'Scout profiles', 'Parents can switch on a scout profile for their child. Approved clubs and colleges see first name, age group, records and the coach’s comment. Never a photo or contact.'],
    ['insurance', 'shield', 'Sports cover', 'Players and parents can ask a licensed insurance partner about cover for injuries. Veyra only passes on the request they agree to share.'],
    ['reports', 'chart', 'Data reports', 'Brands and investors buy reports on demand, fees and timings by sport and city. Anonymous: groups under 5 are hidden, and no child is ever named.']
  ];
  return `<section class="sec" id="grow" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Grow your academy</span><h2 class="disp">More parents, more income, <em>same app</em></h2><p>Everything below is built into Veyra Academy for every sport. Turn on what you need from the Grow section of the admin app. Each new trial request, order, booking and ticket also reaches you by app notification and email.</p></div>
    <div class="fgrid mk-lgrid rv">${own.map(([k, i, h, t]) => `<div class="fitem" data-mkon="${k}"${k === 'insurance' ? ' hidden' : ''}>${ic(i)}<div><h3>${h}</h3><p>${t}</p></div></div>`).join('')}</div>
  </div></section>`;
}
/* Everyone who is not an academy: what they get, the price, how it works, and the optional Verified badge (1.17.0).
   Prices for ads and tournaments come from HQ (cfg.promo); marketplace prices fill in from /api/mk/info (data-mkp). */
function partnerHub(ic, PR) {
  PR = PR || {}; const r = n => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN'), p = k => `₹<b data-mkp="${k}">${MK_P[k]}</b>`;
  const rad = PR.radius || {};
  const cards = [
    ['megaphone', 'Brands, kit shops and turfs', 'Advertise to academy owners', [`Your offer shows to owners and managers of academies that run your sport: a sponsored card in their app, a spot in their fortnightly sport email, and at most one phone notification a week.`, `Pick cities, a distance from a city, whole states or all of India.`, `You get a private report link with views and clicks.`],
      [['Per city', r(PR.city) + ' a week'], ['Distance from a city', 'from ' + r(rad[10]) + ' a week'], ['Per state', r(PR.state) + ' a week'], ['All of India', r(PR.india) + ' a week']], 'Parents and children never see ads.', [['/advertise', 'Advertise now'], ['/sponsor', 'Sponsor one academy']], 'brand'],
    ['trophy', 'Tournament organisers', 'List your tournament', [`Academies that run your sport see it in "Tournaments near you", nearest first.`, `They tap Interested and tell you how many players and which age groups. The request comes straight to your email.`, `Your report link shows every interested academy.`],
      [['Basic listing', PR.basicFree === false ? r(PR.featured) : 'Free'], ['Featured', r(PR.featured) + ' one time']], 'Featured: top of the list, in the sport email and one phone notification to nearby academies.', [['/tournaments/list', 'List a tournament']], 'org'],
    ['star', 'Sponsors', 'Sponsor a local academy', [`Academies list what a brand gets: jersey logo, banners, the tournament name.`, `You see player numbers and age groups, never children's names.`],
      [['Contact an academy', p('matchFee') + ' each']], 'You and the academy agree the sponsorship between you.', [['/sponsor', 'See academies to sponsor']], 'sponsor'],
    ['whistle', 'Coaches', 'Jobs and certificates', [`Apply for coach jobs at academies near you in one minute. Free.`, `Every application needs your coaching certificate: a photo or PDF of your licence or course certificate, or a Veyra certificate number. Only that academy sees it.`, `No certificate yet? Take a short Veyra course on your phone and get one.`],
      [['Applying', 'Free'], ['Starter course', 'Free']], 'The certificate is the only document Veyra Academy ever asks for.', [['/jobs', 'Coach jobs'], ['/courses', 'Courses']], ''],
    ['eye', 'Scouts, clubs and colleges', 'Scout players', [`Search players whose parents switched on a scout profile: first name, age group, records and the coach's comment.`, `Never a photo, surname or contact. You message through the academy.`, `Veyra checks every scout by hand before access.`],
      [['Scout pass', p('scoutPass') + ' for 30 days']], '', [['/scouts', 'Apply for access']], 'scout'],
    ['pin', 'Teams and event organisers', 'Book grounds, sell tickets', [`Book an academy's ground or court by the hour, when its batches are not using it.`, `Pay the academy's UPI ID straight. Event tickets come with a QR code.`],
      [['Booking', 'Academy price'], ['Tickets', 'Academy price']], '', [['/grounds', 'Book a ground'], ['/events', 'Events']], ''],
    ['parent', 'Parents', 'Find an academy', [`Search academies near you by sport and age, see batches and fees, and book a trial class.`, `Your child's details stay with the academy and you.`],
      [['For parents', 'Always free']], '', [['/find', 'Find an academy'], ['/events', 'Events']], ''],
    ['chart', 'Investors and researchers', 'Data reports', [`Reports on demand, fees and timings by sport and city.`, `Anonymous: groups under 5 are hidden and no child is ever named.`],
      [['Reports', 'Price on each report']], '', [['/reports', 'See reports']], '']
  ];
  return `<section class="sec" id="partners" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Not an academy?</span><h2 class="disp">Brands, organisers, coaches, <em>scouts and sponsors</em></h2><p>Reach the academies on Veyra, or work with them. Everything you need to know is here: what you get, what it costs and how it works. No GST is charged. Children's details stay with the academy and the parent.</p></div>
    <div class="ph-how rv">${[['1', 'Fill one short form', 'On the page for what you want to do. Brands and featured tournaments pay online with Razorpay.'], ['2', 'Veyra checks it', 'Our team approves every ad, tournament and scout, usually within one working day. Not approved? Full refund.'], ['3', 'Academies see it', 'Only the academies it fits, by sport and place. You get a report link by email.']].map(([n, t, d]) => `<div><b>${n}</b><span><strong>${t}</strong>${d}</span></div>`).join('')}</div>
    <div class="ph-grid rv">${cards.map(([i, who, h, pts, prices, small, links, vk]) => `<article class="ph-card">${ic(i)}<span class="label">${who}</span><h3>${h}</h3><ul>${pts.map(x => `<li>${x}</li>`).join('')}</ul><dl class="ph-price">${prices.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>${small ? `<p class="faint ph-small">${small}</p>` : ''}<div class="mk-llinks">${links.map(([u, n]) => `<a href="${u}">${n} ${ic('arrow')}</a>`).join('')}${vk ? `<a class="ph-vf" href="/verify?k=${vk}">Get verified (optional)</a>` : ''}</div></article>`).join('')}</div>
    <div class="ph-verify rv"><div><span class="vf-badge">✓ Verified</span><h3>The Verified badge is optional</h3><p>Anyone can list without it. If you want academy owners to trust you more, confirm your email with a code and share whatever you have: GST, shop licence, Udyam, club letter, website or Instagram. Our team checks it once and your ads, tournaments and offers show the badge. Academy owners can get it too.</p></div><a class="btn btn-primary" href="/verify">Get the Verified badge</a></div>
  </div></section>`;
}
function sportsSection(ic) {
  const S = sportsData(); const keys = Object.keys(S); if (!keys.length) return '';
  const same = ['Batches, attendance and coach attendance', 'UPI fees, cash, receipts and reminders', 'Breaks and holidays: no fee while away', 'Coach leave and salaries', 'Tournaments, results and certificates', 'Parent app in English, हिंदी and मराठी'];
  return `<section class="sec" id="sports" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Made for your sport</span><h2 class="disp">One app, <em>every sport</em></h2><p>Pick your sport when you sign up. Run more than one? Each batch picks its own sport. Your first sport is in the plan, and each extra sport is a small add-on. Progress cards, the drill library and match words follow each batch. Tap a sport to see what you get.</p></div>
    <div class="sp-tabs rv">${keys.map((k, i) => `<input class="sp-r" type="radio" name="sp" id="sp-${k}" ${i ? '' : 'checked'}>`).join('')}
      <div class="sp-chips" role="tablist">${keys.map(k => `<label for="sp-${k}" class="sp-chip">${S[k].name === 'Other' ? 'Any other sport' : S[k].name}</label>`).join('')}</div>
      ${keys.map(k => { const s = S[k]; const nm = s.name === 'Other' ? 'any coaching class' : s.name.toLowerCase() + ' academies'; return `<div class="sp-panel sp-${k}"><div class="sp-intro between" style="flex-wrap:wrap;gap:12px;align-items:flex-end"><div><h3>Veyra Academy for ${nm}</h3><p>${SPORT_INTRO[k] || ''}</p></div><a class="btn btn-primary" href="?sport=${k}#signup">Start free trial${k === 'other' ? '' : ' for ' + s.name.toLowerCase()}</a></div>
        <div class="sp-grid"><div class="sp-box"><span class="label">Progress card skills</span><ul class="sp-skills">${s.skills.map((x, j) => `<li><span>${x}</span><i style="--w:${[82, 68, 74, 60, 88, 70][j % 6]}%"></i></li>`).join('')}</ul></div>
        <div class="sp-box"><span class="label">Ready-made drills</span><ul class="sp-list">${coreC().drillsFor(k).slice(0, 6).map(d => `<li><b>${d.name}</b><small>${d.cat} · ${d.mins} min</small></li>`).join('')}</ul><small class="faint">Add your own drills any time.</small></div>
        <div class="sp-box"><span class="label">Special for ${s.name === 'Other' ? 'your sport' : s.name.toLowerCase()}</span><ul class="sp-list sp-ok">${coreC().sportSpecials(k).slice(0, 7).map(x => `<li>${ic('star')}<span>${x}</span></li>`).join('')}</ul>${k !== 'other' ? `<a class="sp-more" href="/sports/${k}">Everything for ${s.name.toLowerCase()} →</a>` : ''}</div>
        <div class="sp-box"><span class="label">Same for every sport</span><ul class="sp-list sp-ok">${same.map(x => `<li>${ic('ok')}<span>${x}</span></li>`).join('')}<li>${ic('ok')}<span>Kit stock: ${s.ball.split(",")[0].toLowerCase()} and more</span></li></ul></div></div></div>`; }).join('')}
    </div>
  </div></section>`;
}
const AREAS = ['Vashi', 'Nerul', 'Seawoods', 'CBD Belapur', 'Kharghar', 'Kamothe', 'Panvel', 'Ulwe', 'Sanpada', 'Airoli', 'Ghansoli', 'Koparkhairane', 'Thane West', 'Ghodbunder Road', 'Majiwada', 'Kalwa', 'Mulund', 'Dombivli', 'Kalyan'];
function faqs(P) {
  const r = n => '₹' + Math.round(n).toLocaleString('en-IN');
  return [['Does it work for cricket, badminton, swimming and other sports?', 'Yes. Pick your sport when you sign up: football, futsal, cricket, badminton, tennis, table tennis, pickleball, padel, squash, basketball, volleyball, hockey, kabaddi, kho-kho, swimming, athletics, cycling, skating, gymnastics, yoga, karate, taekwondo, boxing, wrestling, rock climbing, archery, shooting, golf, horse riding or chess. Teach something else? Pick Other and type the name of your sport. Progress cards, the drill library and the words in the app follow your sport. You can change it later in Settings.'],
    ['What if my academy runs more than one sport?', `Each batch picks its own sport, so football, cricket and swimming batches can all run in one app. Your first sport is included in the plan. Each extra sport adds ${r(coreC().extraFee(P, 'monthly'))} a month on the monthly plan, or ${r(coreC().extraFee(P, 'yearly'))} a year on the yearly plan. Add a sport in the middle of your plan and nothing is charged then: it is simply added to your next payment, in one bill.`],
    ['Can the monthly plan renew automatically?', `Yes, if you want. In Settings & plan, turn on auto-debit and your monthly price (plan plus any extra sports) is taken every month by UPI AutoPay or card. We email you 3 days before every debit with a link to turn it off, and you can turn it off any time in the app. If you turn it on during your trial, the first debit is on the day the trial ends. The yearly plan stays a one-time payment. See the <a href="/terms#auto-debit">auto-debit terms</a>.`],
    ['What is sports academy management software?', 'It is one app that replaces the attendance register, fee notebook and WhatsApp groups. Veyra Academy keeps players, batches, coaches, attendance, UPI fees, reminders, tournaments and parent updates together, on phone and laptop.'],
    ['Do parents need to download anything?', 'Parents open a link and tap Add to Home Screen. It works like an app on Android and iPhone, and it also works in a normal browser.'],
    ['How do parents pay fees?', 'They pay to your academy UPI ID from any UPI app, then paste the 12-digit transaction ID or upload the payment screenshot. You approve it and the receipt goes out. Cash paid at the academy counts too: you record it in one tap. Money goes to your bank, not to us.'],
    ['What if a player takes a break or goes on holiday?', 'Put the player on a break for those months. There is no fee for those months, the player is not on the attendance list, and the parent sees it in their app. Remove the break when they come back.'],
    ['Can I track coach salaries and leave?', 'Yes. You mark coach attendance, add holidays as paid or unpaid leave, and the salary is worked out for you. When you pay, you can change the amount for an advance or bonus and add a note.'],
    ['Can I bring my players in from Excel?', 'Yes. Download the template in the Players page, fill one row per player, save it as CSV and import everyone at once. Parents get their app login by email.'],
    ['Is the app in Hindi or Marathi?', 'Yes. Parents and coaches can switch the app to हिंदी or मराठी from the language button. Admin screens stay in English.'],
    ['How do I get help?', 'Email marketing@veyracreatives.com. We reply the same day, and every plan gets a free setup call to add your batches and players with you.'],
    ['Do the apps update for everyone at once?', 'Yes. When a coach saves attendance or you approve a fee, the admin, manager and parent apps update within seconds.'],
    ['Can coaches mark attendance with weak signal?', 'Yes. If the ground, court or pool has no signal, the marks wait on the phone and send as soon as the network is back.'],
    ['Can I manage tournaments and match results?', 'Yes. Pick squads, add fixtures and scores, track scorers and send player of the match certificates to parents.'],
    ['Is Veyra Academy available in Navi Mumbai and Thane?', 'Yes. Veyra Academy is made for academies in Navi Mumbai, Thane and Mumbai, and it works the same for academies anywhere in India.'],
    [`What happens after the ${P.trial}-day trial?`, `Pick Monthly at ${r(P.monthly)} or Yearly at ${r(P.yearly)} and pay through Razorpay by UPI, card or net banking. If you do not, your data stays safe and you can still log in to pay.`],
    ['Is GST added?', 'No. The price you see is the price you pay.']];
}
/* Schema for Google: organisation, the app with prices and areas served, and the FAQ shown on the page */
function ld(cfg, base) {
  const P = cfg.plans || { monthly: 1450, yearly: 8500, trial: 10 };
  const area = [{ '@type': 'City', name: 'Navi Mumbai' }, { '@type': 'City', name: 'Thane' }, { '@type': 'City', name: 'Mumbai' }, { '@type': 'Country', name: 'India' }];
  const org = { '@type': 'Organization', '@id': 'https://veyracreatives.com/#org', name: 'Veyra Creatives', url: 'https://veyracreatives.com', email: 'marketing@veyracreatives.com', logo: base + '/icon-512.png?v=2', sameAs: ['https://www.instagram.com/veyralab.in/'], areaServed: area, alternateName: 'Veyra Creatives Digital Lab', founder: [{ '@type': 'Person', name: 'Rutvi' }, { '@type': 'Person', name: 'Dibesh' }] };
  const app = { '@type': 'SoftwareApplication', '@id': base + '/#app', name: 'Veyra Academy', alternateName: 'Veyra Academy sports academy app', applicationCategory: 'BusinessApplication', applicationSubCategory: 'Sports academy management', operatingSystem: 'Android, iOS, Windows, macOS, Web', url: base + '/', image: base + '/og.png', inLanguage: 'en-IN', description: 'Sports academy app for football academies, cricket academies, badminton and swimming: attendance, UPI fees, reminders and a parent app. Made in Navi Mumbai.', featureList: 'Player attendance, Coach attendance, UPI fee collection, Fee reminders, Receipts and late fees, Admissions board, Tournaments, Training planner, Parent app, Reports', areaServed: area, publisher: { '@id': 'https://veyracreatives.com/#org' },
    offers: [{ '@type': 'Offer', name: 'Monthly', price: String(P.monthly), priceCurrency: 'INR', url: base + '/#pricing' }, { '@type': 'Offer', name: 'Yearly', price: String(P.yearly), priceCurrency: 'INR', url: base + '/#pricing' }] };
  const site = { '@type': 'WebSite', '@id': base + '/#site', name: 'Veyra Academy', url: base + '/', inLanguage: 'en-IN', publisher: { '@id': 'https://veyracreatives.com/#org' } };
  const faq = { '@type': 'FAQPage', mainEntity: faqs(P).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  return '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@graph': [org, site, app, faq] }).replace(/</g, '\\u003c') + '</script>';
}
function render(cfg, IC) {
  const { ic, logo } = IC;
  const P = cfg.plans || { monthly: 1450, yearly: 8500, trial: 10 };
  const r = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const save = P.monthly * 12 - P.yearly, perMo = Math.round(P.yearly / 12), free = Math.max(0, Math.round(save / P.monthly));
  const demo = cfg.demoBase || '';
  const chev = (n, of = 4) => `<span class="chev" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  const avm = (n, c) => `<span class="av" style="background:${c}">${n.split(' ').map(x => x[0]).join('').slice(0, 2)}</span>`;
  const markMini = () => {
    const rows = [['Aarav Patil', 'Batting', 'P', '#1F7A55'], ['Kabir Shaikh', 'Bowling', 'P', '#2F5D8A'], ['Reyansh Kulkarni', 'All-rounder', 'A', '#7A4B8C'], ['Krish Naik', 'Keeper', 'L', '#B07A16']];
    return `<div class="card glow"><div class="card-h"><div><h3>U-12 Cricket · 5:30 PM</h3><div class="sub">Nets 2 · Coach Farhan</div></div><span class="pill p-ok">Saved</span></div>
    <div class="mark-list">${rows.map(([n, no, v, c]) => `<div class="mark"><div class="who">${avm(n, c)}<div><b>${n}</b><small>${no}</small></div></div><div class="pal">${['P', 'L', 'A'].map(x => `<button type="button" tabindex="-1" aria-hidden="true" ${x === v ? `data-on="${x}"` : ''}>${x}</button>`).join('')}</div></div>`).join('')}</div></div>`;
  };
  const upiMini = () => `<div class="card glow"><div class="card-h"><div><h3>UPI payments to check</h3><div class="sub">Match the ID in your bank app</div></div><span class="pill p-info">3 new</span></div>
    <div class="list">${[['Kabir Shaikh', 10, '#1F7A55', 'Swimming · Level 2', '434512908761', 2500], ['Sara Fernandes', 14, '#5A6070', 'Badminton · U-15', '611203984457', 2000], ['Aryan Thakur', 22, '#B07A16', 'Cricket · U-12', '502918334610', 3500]].map(([n, no, c, b, utr, a]) => `<div class="row"><div class="who grow">${avm(n, c)}<div><b>${n}</b><small>${b}</small></div></div><div class="end"><span class="utr hide-sm">${utr}</span><b class="tnum">${r(a)}</b></div></div>`).join('')}</div>
    <div class="card-f"><span class="btn btn-quiet btn-sm" aria-hidden="true">Reject</span><span class="btn btn-primary btn-sm" aria-hidden="true">${ic('ok')}Approve</span></div></div>`;
  const feats = [['check', 'Player attendance', 'P, L or A in one tap. Parents told about absences.'], ['whistle', 'Coach attendance', 'Check-in with arrival time for every coach.'], ['upi', 'UPI fee collection', 'Parents pay your UPI ID and paste the transaction ID.'], ['swap', 'All apps connected', 'A coach marks, the admin and parents see it at once.'], ['bell', 'Fee reminders', 'In the app, by email, and WhatsApp text ready to send.'], ['receipt', 'Receipts and late fees', 'Receipts go out on their own. Late fee after your date.'], ['board', 'Admissions board', 'Drag enquiries to trial, first fee and joined.'], ['trophy', 'Tournaments', 'Squads, fixtures, results, scorers and stats.'], ['star', 'Certificates', 'Player of the match certificates for parents.'], ['calendar', 'Training planner', 'Plan per batch from a drill library.'], ['shield', 'Health and injuries', 'Injury list, allergies and blood group for coaches.'], ['copy', 'Player documents', 'Birth certificate, photo, medical and consent forms.'], ['gift', 'Kit and equipment', 'Stock of balls, bibs, kit and equipment. Low stock alerts.'], ['rupee', 'Expenses and salaries', 'Coach pay from attendance. See what is left over.'], ['pin', 'Venues and clash check', 'Grounds, nets, courts, pools or halls. Two batches or one coach never get the same slot.'], ['parent', 'Parent app', 'Attendance, fees, matches, progress and notices.'], ['chart', 'Reports', 'Fees, attendance and trial-to-joined. Export CSV.'], ['google', 'Google sign-in', 'Coaches and parents log in with one tap.'], ['cloud', 'Works on weak signal', 'Attendance waits on the phone and sends when online.'], ['phone', 'Installs as an app', 'Android, iPhone, tablet and laptop.']];
  const flows = [
    ['Coach', 'check', 'marks U-10 absent list', 'Parent', 'bell', 'gets “Kabir was marked absent”', 'Admin', 'chart', 'sees today’s attendance update'],
    ['Parent', 'upi', 'pays by UPI, pastes the ID', 'Admin', 'ok', 'approves it in Fees', 'Parent', 'receipt', 'gets the receipt in the app'],
    ['Coach', 'trophy', 'saves the match result', 'Parents', 'star', 'of the squad see the score', 'Player', 'star', 'gets a certificate'],
    ['Academy', 'shield', 'buys a plan with Razorpay', 'Veyra HQ', 'key', 'logs the sale', 'Academy', 'ok', 'plan is active at once']];
  return `<div class="lp">
  <header class="lp-head"><div class="wrap">
    <a class="brand" href="#">${logo()}<div><b>VEYRA ACADEMY</b><small>Academy app</small></div></a>
    <nav class="lp-nav" aria-label="Main"><a href="#features" data-scroll="features">Features</a><a href="#grow" data-scroll="grow">Grow</a><a href="#partners" data-scroll="partners">Partners</a><a href="#pricing" data-scroll="pricing">Pricing</a><a href="#faq" data-scroll="faq">FAQ</a><a href="/guide">Guide</a><a class="lp-hl" href="/find">${ic('search')}Find an academy</a><a class="lp-hl" href="/advertise">${ic('megaphone')}Advertise</a></nav>
    <details class="lp-more"><summary class="btn btn-ghost" aria-label="Menu">${ic('menu')}<span>Menu</span></summary><div class="lp-more-p"><a class="lp-hl" href="/find">${ic('search')}Find an academy near you</a><a class="lp-hl" href="/advertise">${ic('megaphone')}Advertise to academies</a><hr><a href="#features" data-scroll="features">Features</a><a href="#apps" data-scroll="apps">Apps</a><a href="#connected" data-scroll="connected">How it connects</a><a href="#grow" data-scroll="grow">Grow</a><a href="#partners" data-scroll="partners">Partners</a><a href="#pricing" data-scroll="pricing">Pricing</a><a href="#faq" data-scroll="faq">FAQ</a><a href="/guide">Help guide</a><a href="#login">Log in</a><a class="on-win" href="/download/Veyra-Academy-Setup.exe" data-act="winDl">${ic('laptop')}Download for Windows</a><a href="#" class="lp-more-app" data-act="install">Get the app</a></div></details>
    <div class="lp-cta"><button class="btn btn-ghost get-app" type="button" data-act="install" aria-label="Install the app">${ic('phone')}<span>Get the app</span></button><a class="btn btn-ghost get-win" href="/download/Veyra-Academy-Setup.exe" data-act="winDl" aria-label="Download Veyra Academy for Windows">${ic('laptop')}<span>Windows app</span></a><a class="btn btn-ghost login" href="#login">Log in</a><a class="btn btn-primary" href="#signup">Free trial</a></div>
  </div></header>
  <main>
  <section class="hero"><div class="wrap">
    <div>
      <span class="eyebrow">Sports academy management software</span>
      <h1 class="disp"><span class="ln">Run your sports</span><span class="ln">academy <em>like a pro</em></span></h1>
      <p class="lead">Attendance, fees, coaches and parents in one app. Coaches mark a session in 30 seconds. Parents pay by UPI and see every session. You see everything, live.</p>
      <div class="hstack"><a class="btn btn-primary btn-lg" href="#signup">Start ${P.trial}-day free trial ${ic('arrow')}</a><a class="btn btn-ghost btn-lg" href="${demo}#admin">Try the live demo</a></div>
      <p class="hero-win on-win"><a href="/download/Veyra-Academy-Setup.exe" data-act="winDl">${ic('laptop')}Download for Windows</a><span>Free to install. Same login as the website.</span></p>
      <div class="hero-links"><a href="/find">${ic('search')}<span><b>Parents:</b> find an academy near you</span>${ic('arrow')}</a><a href="/advertise">${ic('megaphone')}<span><b>Brands:</b> advertise to academies</span>${ic('arrow')}</a></div>
      <div class="sports-row">${[['⚽', 'Football'], ['🏏', 'Cricket'], ['🏸', 'Badminton'], ['🎾', 'Tennis'], ['🏀', 'Basketball'], ['🏊', 'Swimming'], ['⛸️', 'Skating'], ['🏃', 'Athletics'], ['🥋', 'Martial arts']].map(([e, x]) => `<a class="sport-ic" href="#sports" title="${x}"><span aria-hidden="true">${e}</span>${x}</a>`).join('')}<a class="sport-ic more" href="#sports">+ 12 more sports</a></div>
      <div class="trust"><span>${ic('ok')}No card needed</span><span>${ic('ok')}Phone, tablet and laptop</span><span>${ic('ok')}Sign in with Google</span></div>
    </div>
    <div class="vis" aria-label="Preview of the admissions board">
      <div class="demo-board">
        <div class="bh"><b>Admissions · this month</b><span class="pill p-brand plain mono">LIVE</span></div>
        <div class="demo-cols">
          <div class="dcol tint-blue"><h4><i></i>Enquiry<span>3</span></h4><div class="dcard"><b>Kiaan Malhotra</b><small>🏏 Cricket U-12 · Walk-in</small>${chev(1)}</div><div class="dcard drag-demo"><b>Atharv Jadhav</b><small>🏊 Swim Level 1 · Instagram</small>${chev(1)}</div></div>
          <div class="dcol tint-green"><h4><i></i>Trial<span>3</span></h4><div class="dcard"><b>Shaurya Pawar</b><small>🏸 Badminton · Sat 6:30 AM</small>${chev(2)}</div></div>
          <div class="dcol tint-slate"><h4><i></i>Joined<span>2</span></h4><div class="dcard"><b>Ayaan Qureshi</b><small>⚽ Football · this week</small>${chev(4)}</div><div class="dcard"><b>Tara Lobo</b><small>🎾 Tennis · last week</small>${chev(4)}</div></div>
        </div>
        <div class="float-card"><span class="tag">Fee paid by UPI</span><span class="amt tnum">₹2,500</span>${chev(3)}</div>
        <div class="bubble">Drag the student!</div>
      </div>
    </div>
  </div></section>
  <section class="strip" id="features"><div class="wrap">
    <div class="it">${ic('check')}<b>Attendance in 30 sec</b><small>Big tap buttons for coaches</small></div>
    <div class="it">${ic('upi')}<b>UPI fees</b><small>Parent pastes the transaction ID</small></div>
    <div class="it">${ic('bell')}<b>Auto reminders</b><small>Before, on and after due date</small></div>
    <div class="it">${ic('trophy')}<b>Tournaments</b><small>Squads, scores and certificates</small></div>
  </div></section>
  <section class="trusted" aria-label="Academies that use Veyra Academy"><div class="wrap">
    <span class="label">Trusted by</span>
    <div class="trusted-logos"><figure class="trusted-logo"><img src="/clients/ace-fc.png" width="120" height="120" alt="Ace FC Kharghar logo" loading="lazy" decoding="async"><figcaption><b>Ace FC</b><small>Football · Kharghar</small></figcaption></figure></div>
  </div></section>
  <section class="sec" id="apps"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Four apps, one academy</span><h2 class="disp">Everyone gets <em>their own app</em></h2><p>Each person logs in and sees only what they need. The admin can do everything.</p></div>
    <div class="roles rv">
      ${[['tint-lime', 'Admin', 'shield', 'Owner of the academy', ['Players, batches, coaches', 'Fees, UPI checks, receipts', 'Reminders to parents', 'Breaks, coach leave and salaries'], 'admin'],
        ['tint-blue', 'Manager', 'whistle', 'Runs the day', ['Coach attendance with times', 'Player attendance for any batch', 'Admissions board', 'Tournaments, grounds and kit'], 'manager'],
        ['tint-green', 'Coach', 'check', 'At the ground, court or pool', ['Today’s sessions and batches', 'Mark a batch in 30 seconds', 'Training plan and match results', 'Rate player skills'], 'coach'],
        ['tint-red', 'Parent', 'parent', 'At home', ['Every session, present or absent', 'Pay fees by UPI', 'Progress card and certificates', 'Matches and notices'], 'parent']]
      .map(([t, n, i, s, li, h]) => `<article class="role ${t}" style="--c:${t === 'tint-lime' ? 'var(--brand)' : t === 'tint-blue' ? 'var(--blue)' : t === 'tint-green' ? 'var(--green)' : 'var(--red)'}"><span class="ri">${ic(i)}</span><div><h3>${n}</h3><p>${s}</p></div><ul>${li.map(x => `<li>${ic('ok')}${x}</li>`).join('')}</ul><a class="btn btn-ghost btn-sm" href="${demo}#${h}">Open ${n.toLowerCase()} demo ${ic('arrow')}</a></article>`).join('')}
    </div>
  </div></section>
  <section class="sec" style="padding-top:0"><div class="wrap">
    <div class="feat rv"><div><span class="label">Attendance</span><h3 class="disp" style="margin-top:12px">Mark a batch <em>before the warm-up ends</em></h3><p>Coaches open today's session and tap P, L or A next to each player. Parents see it the same minute. Managers mark coaches in with the time they arrived.</p>
      <ul><li>${ic('ok')}Mark all present in one tap, then change the few who missed</li><li>${ic('ok')}Coach attendance with arrival time, marked by you</li><li>${ic('ok')}Low attendance list for players below 65%</li></ul></div>
      <div class="vis">${markMini()}</div></div>
    <div class="feat rev rv"><div><span class="label">Fees</span><h3 class="disp" style="margin-top:12px">Fees by UPI, <em>no chasing</em></h3><p>Parents pay to your own UPI ID, then paste the 12-digit transaction ID in the app. You check it against your bank app and tap Approve. A receipt goes to the parent.</p>
      <ul><li>${ic('ok')}Money goes straight to your bank, no commission</li><li>${ic('ok')}Reminders before, on and after the due date</li><li>${ic('ok')}Late fee added for you after the date you choose</li></ul></div>
      <div class="vis">${upiMini()}</div></div>
  </div></section>
  ${sportsSection(ic)}
  <section class="sec" id="connected" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">How it connects</span><h2 class="disp">One tap, <em>everyone knows</em></h2><p>Every app reads the same academy. When one person does something, the right people see it straight away, on any phone.</p></div>
    <div class="flows rv">${flows.map(f => `<div class="flow">${[0, 3, 6].map(k => `<div class="fstep"><span class="fi">${ic(f[k + 1])}</span><div><b>${f[k]}</b><small>${f[k + 2]}</small></div></div>`).join(`<span class="farrow" aria-hidden="true">${ic('arrow')}</span>`)}</div>`).join('')}</div>
  </div></section>
  <section class="sec" id="all-features" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Every feature</span><h2 class="disp">Everything your academy needs, <em>in one place</em></h2><p>No spreadsheets, no WhatsApp groups for fees, no paper registers.</p></div>
    <div class="fgrid rv">${feats.map(([i, h, p]) => `<div class="fitem">${ic(i)}<div><h3>${h}</h3><p>${p}</p></div></div>`).join('')}</div>
  </div></section>
  <section class="sec" id="emails" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Emails that send themselves</span><h2 class="disp">Tips for <em>your sport</em>, never someone else's</h2><p>Every academy owner gets short, useful emails about the sports they actually run. A swimming academy only gets swimming. Nothing to switch on.</p></div>
    <div class="em-grid rv">${[['star', 'Your sport only', 'Feature tips, drills of the fortnight and sport news for the sports in your batches. Multi-sport academies get each of their sports.'], ['calendar', 'Festivals and big sport days', 'Diwali, Holi, Eid, Christmas, National Sports Day, plus World Cup, Wimbledon, the Masters or the Tour de France, only to the sports they fit.'], ['chart', 'Monthly report', 'On the 1st: attendance, fees collected, new players, personal bests and milestones like 100 players or your first year.'], ['gift', 'Kit offers and news', 'Twice a month: headlines for your sport and kit offers for it. Never sent to parents.'], ['eye', 'See every email', 'Our team sees whether each email was sent, opened or clicked, and a failed one is tried again by itself.'], ['x', 'One click to stop', 'Every email has an unsubscribe link. Receipts and plan reminders still come.']].map(([i, t, d]) => `<div class="card em-card">${ic(i)}<b>${t}</b><p>${d}</p></div>`).join('')}</div>
  </div></section>
  <section class="sec" id="tournaments" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Tournaments and offers</span><h2 class="disp">Find tournaments <em>near you</em></h2><p>Organisers list their tournaments and academies see the nearest ones for the sports they run, with dates, age groups and fees. Send an "interested" request in one tap. Brands can show offers to academy owners. Parents and children never see ads.</p></div>
    <div class="em-grid em4 rv">${[['trophy', 'Tournaments near you', 'Nearest first, filtered by sport, distance, state or city. Only for the sports your batches play.'], ['mail', 'One-tap entry request', 'Tell the organiser how many players and which age groups. They reply straight to you.'], ['shield', 'Owners only', 'Sponsored offers show to owners and managers. Never to parents, players or coaches.'], ['bell', 'You stay in control', 'At most one notification a week, and you can turn it off.']].map(([i, t, d]) => `<div class="card em-card">${ic(i)}<b>${t}</b><p>${d}</p></div>`).join('')}</div>
    <div class="hstack" style="flex-wrap:wrap;gap:10px;margin-top:22px"><a class="btn btn-primary" href="/tournaments/list">List a tournament (free)</a><a class="btn btn-ghost" href="/advertise">Advertise to academy owners</a></div>
  </div></section>
  <section class="sec" id="get-app" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Install the app</span><h2 class="disp">On your phone <em>and your PC</em></h2><p>One app for admin, manager, coach and parent. Log in and your own screens open. On a phone it installs from this page, with no app store. On a Windows PC you download it once.</p></div>
    <div class="get-grid rv">${[['Android', 'Chrome: tap Install below, or ⋮ menu › Install app.'], ['iPhone and iPad', 'Safari: tap Share, then Add to Home Screen.'], ['Windows PC or laptop', 'Open this website on the computer, click Download for Windows, then open the file. Needs Windows 10 or 11.']].map(([h, p]) => `<div class="get-card"><b>${h}</b><p>${p}</p></div>`).join('')}</div>
    <div class="hstack" style="margin-top:24px"><a class="btn btn-primary btn-lg get-dl" href="/download/Veyra-Academy-Setup.exe" data-act="winDl">${ic('laptop')}Download for Windows</a><button class="btn btn-ghost btn-lg" type="button" data-act="install">${ic('phone')}Install on phone</button><span class="faint" style="font-size:13.5px">On a Mac, click the install icon in the Chrome address bar.</span></div>
  </div></section>
  <section class="sec" id="near-you" style="padding-top:0"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Navi Mumbai · Thane · all of India</span><h2 class="disp">Made for academies <em>near you</em></h2><p>Veyra Academy is made for football and cricket academies, badminton and swimming coaching, skating and martial arts classes, coaching centres and school programmes in Navi Mumbai, Thane and Mumbai. It suits owners who run morning and evening batches across more than one ground, court or pool, collect monthly fees by UPI and want parents updated without a WhatsApp group for every batch.</p></div>
    <div class="areas rv">${AREAS.map(a => `<span class="pill p-mute plain">${a}</span>`).join('')}<span class="pill p-brand plain">and anywhere in India</span></div>
    <p class="muted" style="max-width:760px;margin-top:20px">Whether you run a football academy in Kharghar, a cricket academy in Vashi or a swimming school in Thane, the app works the same way: add your batches and players, give coaches the coach app, and send parents one link. Setup takes an afternoon, and we help by email.</p>
  </div></section>
  ${marketSection(ic)}
  ${partnerHub(ic, cfg.promo)}
  <section class="sec" id="pricing" style="background:var(--surface);border-block:1px solid var(--line)"><div class="wrap">
    <div class="sec-head"><span class="eyebrow" style="justify-self:start">Pricing</span><h2 class="disp">One plan. <em>Everything in it.</em></h2><p>Unlimited players, coaches and parents. Start with ${P.trial} days free, then pay securely with Razorpay.</p></div>
    <div class="price-wrap rv">
      <div class="price"><span class="label">Monthly</span><div class="amt">${r(P.monthly)}<small>per month</small></div><p class="muted">Cancel any time. Optional auto-debit by UPI AutoPay or card.</p><p class="xsport">${ic('plus')}<span>First sport included. Each extra sport <b>+${r(coreC().extraFee(P, 'monthly'))}/month</b></span></p><a class="btn btn-ghost btn-lg btn-block" href="#signup">Start free trial</a>
        <ul>${((P.points && P.points.monthly && P.points.monthly.length) ? P.points.monthly : coreC().PLAN_POINTS.monthly).map(x => `<li>${ic('ok')}${x}</li>`).join('')}</ul></div>
      <div class="price best"><div class="between"><span class="label" style="color:var(--brand)">Yearly</span>${save > 0 ? `<span class="pill p-brand plain">Save ₹${save.toLocaleString('en-IN')}</span>` : ''}</div><div class="amt">${r(P.yearly)}<small>per year</small></div><p class="muted">Works out to ${r(perMo)} a month.</p><p class="xsport">${ic('plus')}<span>First sport included. Each extra sport <b>+${r(coreC().extraFee(P, 'yearly'))}/year</b></span></p><a class="btn btn-primary btn-lg btn-block" href="#signup">Start free trial</a>
        <ul>${(() => { const y = (P.points && P.points.yearly && P.points.yearly.length) ? P.points.yearly : coreC().PLAN_POINTS.yearly; return [y[0], save > 0 ? `Saves ${r(save)} a year` : 'Best value', ...y.slice(1)]; })().map(x => `<li>${ic('ok')}${x}</li>`).join('')}</ul></div>
    </div>
    <div class="rzp-strip rv">${ic('shield')}<div><b>Pay for your plan with Razorpay</b><small>UPI, debit and credit cards, net banking and wallets. Your plan turns on the moment the payment goes through. No GST added.</small></div><div class="hstack rzp-tags"><span class="pill p-mute plain">UPI</span><span class="pill p-mute plain">Cards</span><span class="pill p-mute plain">Net banking</span><span class="pill p-mute plain">Wallets</span></div></div>
  </div></section>
  <section class="sec" id="about"><div class="wrap">
    <div class="about rv">
      <div class="sec-head" style="margin-bottom:0"><span class="eyebrow" style="justify-self:start">Who we are</span><h2 class="disp">Made by <em>Veyra</em></h2></div>
      <div class="about-body">
        <p>Veyra Academy is made by Veyra Creatives Digital Lab, a digital studio in Navi Mumbai and Thane. We also do social media, websites, branding, content and influencer marketing for local businesses.</p>
        <p>Veyra was founded by two partners, Rutvi and Dibesh. We build Veyra Academy together with the academies that use it.</p>
        <div class="about-links"><a class="btn btn-ghost" href="mailto:marketing@veyracreatives.com">${ic('mail')}<span>marketing@veyracreatives.com</span></a><a class="btn btn-quiet" href="https://veyracreatives.com" target="_blank" rel="noopener">veyracreatives.com ${ic('arrow')}</a></div>
      </div>
    </div>
  </div></section>
  <section class="sec" id="faq"><div class="wrap">
    <div class="sec-head"><h2 class="disp">Questions</h2></div>
    <div class="faq rv">
      ${faqs(P).map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}
    </div>
  </div></section>
  <section class="sec" style="padding-top:0"><div class="wrap"><div class="final rv"><h2 class="disp">Your academy, <em>sorted by Monday</em></h2><p class="muted" style="max-width:520px">Set up batches, invite coaches and send the parent link in one afternoon.</p><div class="hstack" style="justify-content:center"><a class="btn btn-primary btn-lg" href="#signup">Start free trial</a><a class="btn btn-ghost btn-lg" href="#login">Log in</a></div>
  <form id="enqForm" class="enq" novalidate><p class="enq-h"><b>Want a walkthrough first?</b> Leave your details and we will reply within a day.</p><div class="enq-g"><input class="input" id="eq-n" placeholder="Your name" autocomplete="name" aria-label="Your name"><input class="input" id="eq-a" placeholder="Academy name" autocomplete="organization" aria-label="Academy name"><input class="input" id="eq-p" placeholder="Phone or WhatsApp" inputmode="tel" autocomplete="tel" aria-label="Phone or WhatsApp"><input class="input" id="eq-e" placeholder="Email" type="email" autocomplete="email" aria-label="Email"><input id="eq-w" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px"></div><button class="btn btn-ghost" type="submit">Request a walkthrough</button><small id="eq-msg" role="status"></small></form></div></div></section>
  </main>
  <footer class="lp-foot"><div class="wrap"><a class="brand" href="#">${logo()}<div><b>VEYRA ACADEMY</b><small>by Veyra Creatives</small></div></a><span>Questions? <a href="mailto:marketing@veyracreatives.com" style="color:inherit">marketing@veyracreatives.com</a> · same-day reply</span><span><a href="#about" style="color:inherit">Who we are</a> · <a href="/guide" style="color:inherit">Help guide</a> · <a href="/privacy" style="color:inherit">Privacy policy</a> · <a href="/terms" style="color:inherit">Terms</a> · <a href="/tournaments/list" style="color:inherit">List a tournament</a> · <a href="/advertise" style="color:inherit">Advertise</a> · <a href="/jobs" style="color:inherit">Coach jobs</a> · <a href="/verify" style="color:inherit">Get verified</a></span><span>© ${new Date().getFullYear()} Veyra Creatives</span></div></footer>
  </div>`;
}
const L = { render, ld, faqs, SPORT_INTRO };
if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.VFL = L;
})(typeof window !== 'undefined' ? window : globalThis);
