/* Public marketplace pages, rendered on the server (fast on phones, readable by Google).
   Forms post to /api/mk/pub/* through public/mk-pub.js. No page shows a child's full name, photo or contact. */
module.exports = function Pages(M) {
  const { X, S } = M; const e = s => X.escH(s); const inr = M.inr;
  const V = () => X.VERSION;
  const ONE = [['find', 'Find an academy'], ['jobs', 'Coach jobs'], ['courses', 'Coach courses'], ['grounds', 'Book a ground'], ['events', 'Events'], ['sponsor', 'Sponsor an academy']];
  const DOWS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const t12 = t => { if (!t) return ''; let h = +t.slice(0, 2); const m = t.slice(3, 5); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${m} ${ap}`; };
  const dshort = d => { if (!d) return ''; const x = new Date(d + 'T00:00:00Z'); return `${DOWS[x.getUTCDay()]} ${x.getUTCDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getUTCMonth()]}`; };
  const sportOpts = (cur, all) => `<option value="">${all || 'All sports'}</option>` + M.SPORTS().map(([k, n]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${e(n)}</option>`).join('');
  const pill = (t, c) => `<span class="mk-pill ${c || ''}">${e(t)}</span>`;
  /* share previews (1.19.0): one 1200x630 image per section in public/og/ (tools/og-images.js) */
  const OG = ['find', 'advertise', 'tournaments', 'verify', 'jobs', 'courses', 'grounds', 'events', 'sponsor'];
  function ogTags(o) { const seg = String(o.canon || '').split(/[/?]/)[1] || ''; const img = o.ogImage || (OG.includes(seg) ? `/og/${seg}.png` : seg === 'cert' ? '/og/courses.png' : '/og.png'); const t = e(o.title + ' · Veyra Academy'), d = e(o.desc || 'Veyra Academy: sports academies, coaches, grounds and events across India.');
    return `<meta property="og:type" content="website"><meta property="og:site_name" content="Veyra Academy"><meta property="og:locale" content="en_IN"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:url" content="${e(X.BASE + o.canon)}"><meta property="og:image" content="${e(X.BASE + img)}">${o.ogImage ? '' : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}<meta property="og:image:alt" content="${t}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${d}"><meta name="twitter:image" content="${e(X.BASE + img)}">`; }
  function shell(o) {
    const nav = ONE.filter(([k]) => M.on({ find: 'find', jobs: 'jobs', courses: 'courses', grounds: 'grounds', events: 'events', sponsor: 'sponsor' }[k])).map(([k, l]) => `<a href="/${k}" ${o.nav === k ? 'aria-current="page"' : ''}>${l}</a>`).join('');
    return { code: o.code, noindex: o.noindex, html: `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${e(o.title)} · Veyra Academy</title><meta name="description" content="${e(o.desc || 'Veyra Academy: sports academies, coaches, grounds and events across India.')}">${o.noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${e(X.BASE + o.canon)}">${ogTags(o)}`}
<meta name="theme-color" content="#0B5EAA"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,500..900&family=DM+Serif+Display:ital@0;1&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap">
<link rel="stylesheet" href="/style.css?v=${V()}"><link rel="stylesheet" href="/mk.css?v=${V()}">${o.head || ''}</head><body class="mk">
<header class="mk-top"><div class="mk-wrap mk-top-in"><a class="mk-brand" href="/"><img src="/icon.svg" alt="" width="30" height="30"><span>VEYRA <b>ACADEMY</b></span></a><a class="mk-home" href="/" title="Back to the Veyra Academy website">← <span class="l">Back to website</span><span class="s">Website</span></a><button class="mk-burger" type="button" aria-label="Menu" aria-expanded="false" data-mk-menu>☰</button><nav class="mk-nav" aria-label="Veyra Academy">${nav}<a class="mk-cta" href="/#signup">For academies</a></nav></div></header>
<main class="mk-wrap mk-main">${o.body}</main>
<footer class="mk-foot"><div class="mk-wrap"><div class="mk-foot-g"><div><b>Veyra Academy</b><p>Run your academy, find new parents, hire coaches, sell kit and tickets. One app for every sport.</p></div><div><b>For parents</b><a href="/find">Find an academy</a><a href="/events">Events</a>${M.on('insurance') && M.cfg().insurance.partner ? '<a href="/cover">Sports cover</a>' : ''}</div><div><b>For coaches</b><a href="/jobs">Coach jobs</a><a href="/courses">Courses and certificates</a></div><div><b>For brands and clubs</b><a href="/sponsor">Sponsor an academy</a><a href="/scouts">Scouts and clubs</a><a href="/reports">Data reports</a><a href="/advertise">Advertise</a><a href="/tournaments/list">List a tournament</a><a href="/verify">Get verified (optional)</a><a href="/#partners">All partner info and prices</a></div></div><p class="mk-small">Questions: <a href="mailto:marketing@veyracreatives.com">marketing@veyracreatives.com</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p></div></footer>
<div class="toasts" id="toasts" role="status" aria-live="polite"></div><script src="/mk-pub.js?v=${V()}" defer></script></body></html>` };
  }
  const head = (h1, sub, label) => `<section class="mk-hero">${label ? `<span class="label">${e(label)}</span>` : ''}<h1 class="mk-h1">${h1}</h1>${sub ? `<p class="mk-sub">${sub}</p>` : ''}</section>`;
  const back = (href, t) => `<a class="mk-back" href="${href}">← ${e(t)}</a>`;
  const empty = t => `<div class="mk-empty">${t}</div>`;
  const field = (n, l, o) => { o = o || {}; return `<label class="field"><span>${l}${o.opt ? ' <small class="faint">(optional)</small>' : ''}</span>${o.area ? `<textarea class="input textarea" name="${n}" rows="${o.rows || 3}" maxlength="${o.max || 600}" placeholder="${e(o.ph || '')}">${e(o.v || '')}</textarea>` : `<input class="input" name="${n}" ${o.type ? `type="${o.type}"` : ''} ${o.im ? `inputmode="${o.im}"` : ''} ${o.ac ? `autocomplete="${o.ac}"` : ''} maxlength="${o.max || 120}" placeholder="${e(o.ph || '')}" value="${e(o.v || '')}" ${o.req ? 'required' : ''}>`}</label>`; };
  const sel = (n, l, opts, cur) => `<label class="field"><span>${l}</span><select class="select" name="${n}">${opts.map(([v, t]) => `<option value="${e(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></label>`;
  const check = (n, t) => `<label class="mk-check"><input type="checkbox" name="${n}" value="1"><span>${t}</span></label>`;
  const form = (ep, inner, btn, hidden) => `<form class="mk-form" data-mk="${ep}" novalidate>${Object.entries(hidden || {}).map(([k, v]) => `<input type="hidden" name="${k}" value="${e(v)}">`).join('')}${inner}<div class="mk-out" role="alert"></div><button class="btn btn-primary btn-lg btn-block" type="submit">${btn}</button></form>`;
  const filters = (action, q, extra) => `<form class="mk-filter" method="get" action="${action}"><label class="field"><span>Sport</span><select class="select" name="sport">${sportOpts(q.sport)}</select></label><label class="field"><span>City or area</span><input class="input" name="city" value="${e(q.city || '')}" placeholder="e.g. Thane, Kharghar"></label>${extra || ''}<button class="btn btn-primary" type="submit">Search</button></form>`;
  const qOf = u => ({ sport: (u.searchParams.get('sport') || '').replace(/[^a-z]/g, '').slice(0, 20), city: (u.searchParams.get('city') || '').slice(0, 40), q: (u.searchParams.get('q') || '').slice(0, 60), age: (u.searchParams.get('age') || '').slice(0, 10) });
  const upiBox = (ac, amount, note, code, kind) => {
    if (!ac.upi) return `<div class="mk-note">The academy has no UPI ID in the app yet. Pay them at the venue.</div>`;
    const link = `upi://pay?pa=${encodeURIComponent(ac.upi)}&pn=${encodeURIComponent(ac.payee || ac.name)}&am=${amount}&cu=INR&tn=${encodeURIComponent(note)}`;
    return `<div class="mk-pay"><div><span class="label">Pay the academy</span><div class="mk-amt">${inr(amount)}</div><p class="faint">To <b>${e(ac.payee || ac.name)}</b> · <span class="mono">${e(ac.upi)}</span></p></div><div class="mk-qr" data-qr="${e(link)}"></div><a class="btn btn-primary" href="${e(link)}">Open UPI app</a></div>
      ${form('utr', field('utr', 'UPI transaction ID (12 digits)', { im: 'numeric', ph: 'e.g. 412345678901', max: 20 }), 'I have paid', { kind, code })}`;
  };
  const QR = '<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js" defer></script>';

  const placeOf = p => { const a = String(p.area || '').trim(), c = String(p.city || '').trim(), al = a.toLowerCase(), cl = c.toLowerCase(); if (!a) return c; if (!c || al === cl || al.includes(cl)) return a; if (cl.includes(al)) return c; return a + ', ' + c; }; // "Kharghar" + "Kharghar Navi Mumbai" -> "Kharghar Navi Mumbai"
  const acImg = (p, z) => p.logo ? `<img class="mk-av" src="${e(p.logo)}" alt="" width="${z}" height="${z}" loading="lazy">` : `<span class="mk-av mk-av-i" style="width:${z}px;height:${z}px">${e(String(p.name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>`;
  /* ---------- 1. find ---------- */
  function find(u) {
    if (!M.on('find')) return null; const q = qOf(u); const list = M.findList(q);
    const spN = q.sport && X.C.SPORTS[q.sport] ? X.C.SPORTS[q.sport].name : ''; const where = q.city ? ` in ${e(q.city)}` : '';
    const cards = list.slice(0, 80).map(({ ac, feat, sp }) => { const p = M.acPublic(ac); const fees = ac.batches.map(b => b.fee).filter(Boolean).sort((a, b) => a - b);
      return `<a class="mk-card mk-card-pic" href="/find/${e(p.slug)}"><div class="mk-cv" style="background-image:url('${e(p.cover)}')">${feat ? pill('Featured', 'gold') : ''}</div><div class="mk-ac">${acImg(p, 52)}<h3>${e(p.name)}</h3></div><p class="faint">${e(placeOf(p))}</p><div class="mk-tags">${p.sports.slice(0, 6).map(([, n]) => pill(n)).join('')}${p.sports.length > 6 ? pill('+' + (p.sports.length - 6)) : ''}</div><div class="mk-row"><span>${p.batches.length} batch${p.batches.length === 1 ? '' : 'es'}</span>${fees.length ? `<b>from ${inr(fees[0])}/month</b>` : ''}</div>${p.trial.on !== false ? `<span class="mk-go">${p.trial.price ? `Trial ${inr(p.trial.price)}` : 'Free trial'} →</span>` : ''}</a>`; }).join('');
    return shell({ title: spN ? `${spN} academies${q.city ? ' in ' + q.city : ''}` : 'Find a sports academy near you', desc: `Compare ${spN || 'sports'} academies${q.city ? ' in ' + q.city : ''}: batches, timings, fees. Book a free trial class.`, canon: '/find' + (q.sport || q.city ? `?${q.sport ? 'sport=' + q.sport : ''}${q.sport && q.city ? '&' : ''}${q.city ? 'city=' + encodeURIComponent(q.city) : ''}` : ''), nav: 'find',
      body: head(spN ? `${e(spN)} academies<em>${where || ' near you'}</em>` : `Find a sports academy <em>near you</em>`, 'Real batches, timings and fees from academies that run on Veyra. Book a trial class in one minute.', 'For parents') + filters('/find', q, `<label class="field"><span>Name</span><input class="input" name="q" value="${e(q.q)}" placeholder="Academy name"></label>`)
        + `<p class="faint mk-count">${list.length} academ${list.length === 1 ? 'y' : 'ies'}</p><div class="mk-grid">${cards || empty(`No academy here yet. <a href="/find">See all</a> or tell an academy you know about Veyra.`)}</div>` });
  }
  function findOne(slug) {
    if (!M.on('find')) return null; const L = S.one('listings', l => l.slug === slug && l.on); const ac = L && M.acOf(L.aid); if (!ac || !M.isLive(ac) || M.paused(ac.id)) return null;
    L.views = (L.views || 0) + 1; S.save('listings'); const p = M.acPublic(ac);
    const rows = p.batches.map(b => `<tr><td><b>${e(b.name)}</b><small class="faint">${e(b.sport)}${b.age ? ' · ' + e(b.age) : ''}</small></td><td>${e(b.days)}<small class="faint">${t12(b.time)}${b.venue ? ' · ' + e(b.venue) : ''}</small></td><td class="r">${b.fee ? inr(b.fee) + '<small class="faint">a month</small>' : '-'}</td></tr>`).join('');
    const trialOn = p.trial.on !== false;
    const ld = { '@context': 'https://schema.org', '@type': 'SportsActivityLocation', name: p.name, address: { '@type': 'PostalAddress', addressLocality: p.area || p.city, addressRegion: p.city, addressCountry: 'IN' }, url: X.BASE + '/find/' + p.slug };
    return shell({ ogImage: p.cover, title: `${p.name}, ${placeOf(p)}`, desc: `${p.name}: ${p.sports.map(x => x[1]).join(', ')} coaching in ${placeOf(p)}. Batches, timings, fees and a ${p.trial.price ? '' : 'free '}trial class.`, canon: '/find/' + p.slug, nav: 'find', head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
      body: back('/find', 'All academies') + `<div class="mk-two"><div><div class="mk-cover" style="background-image:url('${e(p.cover)}')" role="img" aria-label="${e(p.ownCover ? p.name + ' photo' : p.sports.map(x => x[1]).join(', '))}"><span class="mk-cover-logo">${acImg(p, 88)}</span></div>${head(e(p.name), e(placeOf(p)), p.sports.slice(0, 4).map(x => x[1]).join(' · ') + (p.sports.length > 4 ? ' +' + (p.sports.length - 4) + ' more' : ''))}
        ${p.about ? `<div class="card"><div class="card-b mk-pre">${e(p.about)}</div></div>` : ''}
        ${p.photos.length ? `<div class="mk-gal">${p.photos.map((u, i) => `<a href="${e(u)}" target="_blank" rel="noopener"><img src="${e(u)}" alt="${e(p.name)} photo ${i + 1}" loading="lazy"></a>`).join('')}</div>` : ''}
        <div class="card"><div class="card-h"><h3>Batches and fees</h3><span class="faint">${p.players} players</span></div><div class="table-wrap"><table class="t mk-t mk-b"><thead><tr><th>Batch</th><th>When</th><th class="r">Fee</th></tr></thead><tbody>${rows || '<tr><td colspan="3">Batches coming soon</td></tr>'}</tbody></table></div></div>
        ${p.venues.length ? `<div class="card"><div class="card-h"><h3>Where</h3></div><div class="card-b mk-list">${p.venues.map(v => `<div class="mk-row"><span>${e(v.name)}</span>${v.map ? `<a class="btn btn-ghost btn-sm" href="${e(v.map)}" target="_blank" rel="noopener">Map</a>` : ''}</div>`).join('')}</div></div>` : ''}</div>
        <aside class="card mk-side"><div class="card-h"><h3>${trialOn ? (p.trial.price ? `Book a trial · ${inr(p.trial.price)}` : 'Book a free trial') : 'Trial classes'}</h3></div><div class="card-b">${trialOn ? form('trial', sel('sport', 'Sport', p.sports, p.sports[0] && p.sports[0][0]) + sel('batch', 'Batch', [['', 'Any batch']].concat(p.batches.map(b => [b.id, `${b.name} · ${b.days} ${t12(b.time)}`])), '') + `<div class="grid g2">${field('child', 'Child\'s first name', { opt: 1, max: 30, ac: 'off' })}${field('age', 'Age', { im: 'numeric', max: 2 })}</div>` + field('parent', 'Your name', { ac: 'name' }) + field('phone', 'Your phone', { type: 'tel', ac: 'tel', im: 'tel' }) + field('email', 'Your email', { type: 'email', ac: 'email', im: 'email' }) + field('when', 'Best day or time', { opt: 1, ph: 'e.g. Saturday morning' }) + field('note', 'Anything the coach should know', { opt: 1, area: 1, rows: 2, max: 200 }) + check('consent', `Share my details with ${e(p.name)} so they can fix the trial. Veyra does not sell them.`), 'Request trial', { aid: ac.id }) : '<p class="faint">This academy is not taking trial requests online right now.</p>'}</div></aside></div>` });
  }

  /* ---------- 3. jobs ---------- */
  function jobs(u) {
    if (!M.on('jobs')) return null; const q = qOf(u), c = M.ckey(q.city);
    const list = M.jobsOpen().filter(j => (!q.sport || j.sport === q.sport) && (!c || M.ckey(j.city + ' ' + j.area).includes(c))).map(M.jobPublic).sort((a, b) => (b.feat - a.feat) || b.at - a.at);
    return shell({ title: 'Sports coach jobs in India', desc: 'Coach jobs at sports academies: football, cricket, swimming, badminton and more. Apply in one minute.', canon: '/jobs', nav: 'jobs',
      body: head('Coach <em>jobs</em>', 'Academies on Veyra hiring head coaches, assistants and fitness trainers. Apply directly, free.', 'For coaches') + filters('/jobs', q)
        + `<div class="mk-grid">${list.map(j => `<a class="mk-card" href="/jobs/${j.id}">${j.feat ? pill('Featured', 'gold') : ''}<h3>${e(j.title)}</h3><p class="faint">${e(j.academy)} · ${e(j.area ? j.area + ', ' : '')}${e(j.city)}</p><div class="mk-tags">${pill(j.sport)}${pill(j.type)}${pill(j.role)}</div><div class="mk-row"><span>${e(j.timings || '')}</span><b>${e(j.pay || '')}</b></div></a>`).join('') || empty('No open jobs for this search right now.')}</div>
        <div class="mk-band"><div><b>Get certified while you look</b><p class="faint">Short online courses with a Veyra Academy certificate academies can check.</p></div><a class="btn btn-ghost" href="/courses">See courses</a></div>` });
  }
  function jobOne(id) {
    const j = S.get('jobs', id); if (!j || j.status !== 'open' || !M.isLive(M.acOf(j.aid))) return null; const p = M.jobPublic(j);
    const ld = { '@context': 'https://schema.org', '@type': 'JobPosting', title: p.title, description: p.desc, datePosted: new Date(p.at).toISOString().slice(0, 10), validThrough: new Date(j.until).toISOString(), employmentType: /full/i.test(p.type) ? 'FULL_TIME' : 'PART_TIME', hiringOrganization: { '@type': 'Organization', name: p.academy }, jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: p.area || p.city, addressRegion: p.city, addressCountry: 'IN' } } };
    return shell({ title: `${p.title}, ${p.academy}`, desc: `${p.title} at ${p.academy}, ${p.city}. ${p.sport}. ${p.pay}`, canon: '/jobs/' + id, nav: 'jobs', head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
      body: back('/jobs', 'All jobs') + `<div class="mk-two"><div>${head(e(p.title), `${e(p.academy)} · ${e([p.area, p.city].filter(Boolean).join(', '))}`, p.sport)}<div class="card"><div class="card-b"><dl class="kv"><dt>Role</dt><dd>${e(p.role)}</dd><dt>Type</dt><dd>${e(p.type)}</dd>${p.timings ? `<dt>Timings</dt><dd>${e(p.timings)}</dd>` : ''}${p.pay ? `<dt>Pay</dt><dd>${e(p.pay)}</dd>` : ''}</dl><div class="mk-pre" style="margin-top:14px">${e(p.desc)}</div></div></div></div>
        <aside class="card mk-side"><div class="card-h"><h3>Apply</h3></div><div class="card-b">${form('apply', field('name', 'Full name', { ac: 'name' }) + field('email', 'Email', { type: 'email', ac: 'email' }) + field('phone', 'Phone', { type: 'tel', ac: 'tel' }) + field('exp', 'Coaching experience', { ph: 'e.g. 4 years, U-14 teams' }) + `<div class="mk-cert"><label class="field"><span>Coaching certificate <b class="mk-req">required</b></span><input class="input" type="file" name="cert" accept="image/png,image/jpeg,image/webp,image/heic,application/pdf"><small class="faint">A photo or PDF of your coaching licence or certificate (federation licence, NIS, school or club course). Under 4 MB. Only this academy sees it.</small></label>${field('vac', 'Or your Veyra certificate number', { opt: 1, ph: 'e.g. VAC-AB12CD34', max: 20 })}</div>` + field('certs', 'Other licences', { opt: 1, ph: 'e.g. AIFF D licence, first aid' }) + field('msg', 'A short note', { opt: 1, area: 1 }) + check('consent', 'Share my details with this academy.'), 'Send application', { jobId: id })}</div></aside></div>` });
  }

  /* ---------- 4. courses ---------- */
  function courses(u) {
    if (!M.on('courses')) return null; const q = qOf(u); const list = S.find('courses', c => c.on && (!q.sport || !c.sport || c.sport === q.sport)).map(M.coursePublic);
    return shell({ title: 'Online courses for sports coaches', desc: 'Short online courses for sports coaches with a Veyra Academy certificate.', canon: '/courses', nav: 'courses',
      body: head('Courses for <em>coaches</em>', 'Short lessons, a quiz, and a certificate with its own check page. Learn on your phone between sessions.', 'For coaches')
        + `<div class="mk-grid">${list.map(c => `<a class="mk-card" href="/courses/${c.id}"><h3>${e(c.title)}</h3><div class="mk-tags">${pill(c.sport)}${pill(c.level)}${pill(c.lessons.length + ' lessons')}</div><p class="faint mk-clamp">${e(c.desc)}</p><div class="mk-row"><b>${c.price ? inr(c.price) : 'Free'}</b><span class="mk-go">Open →</span></div></a>`).join('') || empty('New courses coming soon.')}</div>
        <p class="mk-small faint">Certificates show a coach finished a Veyra Academy course. They are not a federation coaching licence.</p>` });
  }
  function courseOne(id, u) {
    const c = S.get('courses', id); if (!c || !c.on) return null; const p = M.coursePublic(c);
    return shell({ title: p.title, desc: p.desc, canon: '/courses/' + id, nav: 'courses',
      body: back('/courses', 'All courses') + `<div class="mk-two"><div>${head(e(p.title), e(p.desc), `${p.sport} · ${p.level}`)}<div class="card"><div class="card-h"><h3>What you learn</h3><span class="faint">${p.lessons.length} lessons · ${p.nq} quiz questions</span></div><div class="card-b"><ol class="mk-ol">${p.lessons.map(l => `<li>${e(l)}</li>`).join('')}</ol><p class="faint">Pass mark ${p.pass}%. Your certificate gets its own page that academies can check.</p></div></div></div>
        <aside class="card mk-side"><div class="card-h"><h3>${p.price ? `Join · ${inr(p.price)}` : 'Join free'}</h3></div><div class="card-b">${form('enrol', field('name', 'Full name (for the certificate)', { ac: 'name', v: u.searchParams.get('name') || '' }) + field('email', 'Email', { type: 'email', ac: 'email', v: u.searchParams.get('email') || '' }), p.price ? `Pay ${inr(p.price)} and start` : 'Start now', { courseId: id })}<p class="mk-small faint">${p.price ? 'Paid securely by Razorpay. No GST.' : ''} Your course link is emailed to you.</p></div></aside></div>`, head: '<script src="https://checkout.razorpay.com/v1/checkout.js" defer></script>' });
  }
  function learn(token) {
    const en = S.one('enrol', x => x.token === token); if (!en || !en.paid) return null; const c = S.get('courses', en.courseId); if (!c) return null;
    const vid = v => { const m = String(v).match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/); return m ? `<div class="mk-video"><iframe src="https://www.youtube-nocookie.com/embed/${m[1]}" title="Lesson video" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>` : `<p><a href="${e(v)}" target="_blank" rel="noopener">Watch the lesson video</a></p>`; };
    return shell({ title: c.title, noindex: true, nav: 'courses',
      body: head(e(c.title), `Hi ${e(en.name)}. Read each lesson, then take the quiz.`, en.certId ? 'Passed' : 'Your course') + (en.certId ? `<div class="mk-note ok">You passed with ${en.score}%. <a href="/cert/${en.certId}">Open your certificate</a></div>` : '')
        + c.lessons.map((l, i) => `<details class="card mk-lesson" ${i ? '' : 'open'}><summary class="card-h"><h3>${i + 1}. ${e(l.title)}</h3></summary><div class="card-b">${l.video ? vid(l.video) : ''}<div class="mk-pre">${e(l.text)}</div></div></details>`).join('')
        + (c.quiz.length ? `<div class="card"><div class="card-h"><h3>Quiz</h3><span class="faint">Pass mark ${c.pass}%</span></div><div class="card-b"><form class="mk-form" data-mk="quiz" novalidate><input type="hidden" name="token" value="${e(token)}">${c.quiz.map((q, i) => `<fieldset class="mk-q"><legend>${i + 1}. ${e(q.q)}</legend>${q.opts.map((o, j) => `<label class="mk-check"><input type="radio" name="a${i}" value="${j}"><span>${e(o)}</span></label>`).join('')}</fieldset>`).join('')}<div class="mk-out" role="alert"></div><button class="btn btn-primary btn-lg" type="submit">Check my answers</button></form></div></div>` : '') });
  }
  function cert(id) {
    const en = S.one('enrol', x => x.certId === id); if (!en) return null; const c = S.get('courses', en.courseId) || { title: '' };
    return shell({ title: `Certificate ${id}`, noindex: true, nav: 'courses',
      body: `<div class="mk-cert"><img src="/icon.svg" alt="" width="54" height="54"><span class="label">Veyra Academy · Certificate of completion</span><h1>${e(en.name)}</h1><p>completed the course</p><h2>${e(c.title)}</h2><p class="faint">Score ${en.score}% · ${new Date(en.passedAt + 19800000).toISOString().slice(0, 10)} · No. <b class="mono">${e(id)}</b></p><p class="mk-small faint">Check this certificate any time at ${e(X.BASE)}/cert/${e(id)}. A course certificate, not a federation coaching licence.</p></div><p class="mk-noprint" style="text-align:center"><button class="btn btn-primary" type="button" onclick="print()">Print or save as PDF</button></p>` });
  }

  /* ---------- 5. grounds ---------- */
  function grounds(u) {
    if (!M.on('grounds')) return null; const q = qOf(u), c = M.ckey(q.city);
    const list = M.rentsOpen().map(M.rentPublic).filter(r => (!q.sport || !r.sk || r.sk === q.sport) && (!c || M.ckey(r.city + ' ' + r.area).includes(c)));
    return shell({ title: 'Book a sports ground, turf or court', desc: 'Book turfs, nets, courts and pools from sports academies by the hour. See free slots and book online.', canon: '/grounds', nav: 'grounds',
      body: head('Book a ground, turf <em>or court</em>', 'Free slots at academies near you, by the hour. Pay the academy directly by UPI.', 'For teams and players') + filters('/grounds', q)
        + `<div class="mk-grid">${list.map(r => `<a class="mk-card" href="/grounds/${r.id}"><h3>${e(r.name)}</h3><p class="faint">${e(r.academy)} · ${e([r.area, r.city].filter(Boolean).join(', '))}</p><div class="mk-tags">${pill(r.sport)}${pill(`${t12(r.open)}–${t12(r.close)}`)}</div><div class="mk-row"><b>${inr(r.price)} an hour</b><span class="mk-go">See slots →</span></div></a>`).join('') || empty('No grounds to book here yet.')}</div>` });
  }
  function groundOne(id, u) {
    const r = S.get('rents', id); if (!r || !r.on) return null; const ac = M.acOf(r.aid); if (!M.isLive(ac) || M.paused(ac.id)) return null; const p = M.rentPublic(r);
    let d = u.searchParams.get('d') || M.today(); if (!M.isDate(d) || d < M.today()) d = M.today();
    const days = Array.from({ length: 14 }, (_, i) => new Date(Date.parse(M.today()) + i * 864e5).toISOString().slice(0, 10));
    const free = M.gFree(r, d);
    return shell({ title: `${p.name}, ${p.academy}`, desc: `Book ${p.name} at ${p.academy}, ${p.city}: ${inr(p.price)} an hour.`, canon: '/grounds/' + id, nav: 'grounds',
      body: back('/grounds', 'All grounds') + `<div class="mk-two"><div>${head(e(p.name), `${e(p.academy)} · ${e([p.area, p.city].filter(Boolean).join(', '))}`, `${p.sport} · ${inr(p.price)} an hour`)}
        ${p.desc ? `<div class="card"><div class="card-b mk-pre">${e(p.desc)}</div></div>` : ''}${p.address || p.map ? `<div class="card"><div class="card-b mk-row"><span>${e(p.address || '')}</span>${p.map ? `<a class="btn btn-ghost btn-sm" href="${e(p.map)}" target="_blank" rel="noopener">Map</a>` : ''}</div></div>` : ''}
        <div class="card"><div class="card-h"><h3>Pick a day</h3></div><div class="card-b"><div class="mk-days">${days.map(x => `<a href="?d=${x}" class="${x === d ? 'on' : ''}" ${p.days.includes(new Date(x + 'T00:00:00Z').getUTCDay()) ? '' : 'aria-disabled="true"'}>${dshort(x)}</a>`).join('')}</div>
        <p class="faint" style="margin-top:12px">${free.length ? `${free.length} free hour${free.length > 1 ? 's' : ''} on ${dshort(d)}` : `No free hours on ${dshort(d)}. Try another day.`}</p></div></div></div>
        <aside class="card mk-side"><div class="card-h"><h3>Book</h3></div><div class="card-b">${free.length ? form('book', `<input type="hidden" name="date" value="${d}">` + sel('time', 'Start time', free.map(t => [t, t12(t)]), free[0]) + sel('hours', 'Hours', [[1, '1 hour'], [2, '2 hours'], [3, '3 hours']], 1) + field('name', 'Your name', { ac: 'name' }) + field('team', 'Team or group', { opt: 1 }) + field('phone', 'Phone', { type: 'tel', ac: 'tel' }) + field('email', 'Email', { type: 'email', ac: 'email' }), 'Request this slot', { rid: id }) + `<p class="mk-small faint">${p.upi ? 'Next: pay the academy by UPI and add the transaction ID. They confirm the slot.' : 'The academy confirms the slot. You pay at the ground.'}</p>` : '<p class="faint">Pick a day with free hours.</p>'}</div></aside></div>` });
  }
  function booking(code) {
    const k = S.one('gbook', x => x.code === code); if (!k) return null; const ac = M.acOf(k.aid) || {}; const g = (ac.grounds || []).find(x => x.id === k.gid) || {};
    const st = { requested: ['Waiting for payment', ''], paid: ['Paid · academy is checking', 'info'], confirmed: ['Confirmed', 'ok'], cancelled: ['Not confirmed', 'bad'] }[k.status] || [k.status, ''];
    return shell({ title: `Booking ${code}`, noindex: true, nav: 'grounds', head: QR,
      body: head(`${e(g.name || 'Ground')}<em> booking</em>`, `${e(ac.name || '')} · ${dshort(k.date)} at ${t12(k.time)} · ${k.hours} hour${k.hours > 1 ? 's' : ''}`, 'Booking ' + code)
        + `<div class="card"><div class="card-b"><div class="mk-row"><span>Status</span>${pill(st[0], st[1])}</div><div class="mk-row"><span>Amount</span><b>${inr(k.amount)}</b></div><div class="mk-row"><span>Booking code</span><b class="mono">${e(code)}</b></div></div></div>`
        + (k.status === 'requested' ? upiBox(ac, k.amount, `Ground ${k.date} ${k.time}`, code, 'ground') : '') });
  }

  /* ---------- 6. events ---------- */
  function events(u) {
    if (!M.on('events')) return null; const q = qOf(u), c = M.ckey(q.city);
    const list = M.eventsOpen().map(M.evPublic).filter(v => (!q.sport || !v.sk || v.sk === q.sport) && (!c || M.ckey(v.city + ' ' + v.area).includes(c))).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    return shell({ title: 'Sports events and tickets near you', desc: 'Matches, sports days, camps and finals at academies near you. Get tickets online.', canon: '/events', nav: 'events',
      body: head('Events and <em>tickets</em>', 'Finals, sports days, camps and exhibition matches at academies near you.', 'For families and fans') + filters('/events', q)
        + `<div class="mk-grid">${list.map(v => { const min = Math.min(...v.types.map(t => t.price)); return `<a class="mk-card" href="/events/${v.id}"><span class="mk-date"><b>${+v.date.slice(8)}</b>${dshort(v.date).split(' ')[2]}</span><h3>${e(v.title)}</h3><p class="faint">${e(v.academy)} · ${e(v.venue)}</p><div class="mk-tags">${pill(v.sport)}${pill(dshort(v.date) + ', ' + t12(v.time))}</div><div class="mk-row"><b>${min ? 'from ' + inr(min) : 'Free'}</b><span class="mk-go">Tickets →</span></div></a>`; }).join('') || empty('No upcoming events here yet.')}</div>` });
  }
  function eventOne(id) {
    const ev = S.get('events', id); if (!ev || !ev.on) return null; const ac = M.acOf(ev.aid); if (!M.isLive(ac) || M.paused(ac.id)) return null; const v = M.evPublic(ev); const open = ev.date >= M.today();
    const ld = { '@context': 'https://schema.org', '@type': 'SportsEvent', name: v.title, startDate: `${v.date}T${v.time}:00+05:30`, location: { '@type': 'Place', name: v.venue, address: v.city }, organizer: { '@type': 'Organization', name: v.academy }, offers: v.types.map(t => ({ '@type': 'Offer', name: t.name, price: t.price, priceCurrency: 'INR', availability: t.left ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut' })) };
    return shell({ title: v.title, desc: `${v.title} by ${v.academy}, ${dshort(v.date)} at ${v.venue}. Tickets online.`, canon: '/events/' + id, nav: 'events', head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
      body: back('/events', 'All events') + `<div class="mk-two"><div>${head(e(v.title), `${e(v.academy)} · ${dshort(v.date)}, ${t12(v.time)}`, v.sport)}<div class="card"><div class="card-b"><div class="mk-row"><span>${e(v.venue)}</span>${v.map ? `<a class="btn btn-ghost btn-sm" href="${e(v.map)}" target="_blank" rel="noopener">Map</a>` : ''}</div>${v.desc ? `<div class="mk-pre" style="margin-top:12px">${e(v.desc)}</div>` : ''}</div></div>
        <div class="card"><div class="card-h"><h3>Tickets</h3></div><div class="card-b mk-list">${v.types.map(t => `<div class="mk-row"><span><b>${e(t.name)}</b> <small class="faint">${t.left ? t.left + ' left' : 'Sold out'}</small></span><b>${t.price ? inr(t.price) : 'Free'}</b></div>`).join('')}</div></div></div>
        <aside class="card mk-side"><div class="card-h"><h3>Get tickets</h3></div><div class="card-b">${open && v.types.some(t => t.left) ? form('ticket', sel('typeId', 'Ticket', v.types.filter(t => t.left).map(t => [t.id, `${t.name} · ${t.price ? inr(t.price) : 'Free'}`]), '') + sel('qty', 'How many', [1, 2, 3, 4, 5, 6, 8, 10].map(n => [n, n]), 1) + field('name', 'Your name', { ac: 'name' }) + field('email', 'Email (your ticket goes here)', { type: 'email', ac: 'email' }) + field('phone', 'Phone', { opt: 1, type: 'tel', ac: 'tel' }), 'Get tickets', { eventId: id }) + `<p class="mk-small faint">${v.types.some(t => t.price) ? (v.upi ? 'Paid tickets: pay the academy by UPI on the next page.' : 'Paid tickets: pay the academy at the gate.') : ''}</p>` : '<p class="faint">Tickets are closed.</p>'}</div></aside></div>` });
  }
  function ticket(code) {
    const t = S.one('tickets', x => x.code === code); if (!t) return null; const ev = S.get('events', t.eventId) || {}; const ac = M.acOf(t.aid) || {};
    const st = { pending: ['Waiting for payment', ''], paid: ['Paid · academy is checking', 'info'], confirmed: ['Confirmed', 'ok'], used: ['Used', 'info'], cancelled: ['Cancelled', 'bad'] }[t.status] || [t.status, ''];
    return shell({ title: `Ticket ${code}`, noindex: true, nav: 'events', head: QR,
      body: head(e(ev.title || 'Ticket'), `${e(ac.name || '')} · ${dshort(ev.date)}, ${t12(ev.time)} · ${e(ev.venue || '')}`, 'Ticket')
        + `<div class="card mk-ticket"><div class="card-b"><div class="mk-qr big" data-qr="${e(code)}"></div><div><div class="mk-code mono">${e(code)}</div><p>${t.qty} × ${e(t.type)} · ${e(t.name)}</p><p>${pill(st[0], st[1])}</p></div></div></div>`
        + (t.status === 'pending' ? upiBox(ac, t.amount, `${ev.title} tickets`, code, 'ticket') : '') });
  }

  /* ---------- 7. sponsors ---------- */
  function sponsor(u) {
    if (!M.on('sponsor')) return null; const q = qOf(u), c = M.ckey(q.city);
    const list = M.sponsOpen().map(M.sponPublic).filter(s => (!q.sport || !s.sk || s.sk === q.sport) && (!c || M.ckey(s.city + ' ' + s.area).includes(c)));
    return shell({ title: 'Sponsor a sports academy', desc: 'Local brands: sponsor jerseys, banners and tournaments at sports academies near your customers.', canon: '/sponsor', nav: 'sponsor',
      body: head('Sponsor a local <em>academy</em>', `Put your brand on jerseys, banners and tournaments in front of families near you. ${M.cfg().price.matchFee ? `One matching fee of ${inr(M.cfg().price.matchFee)} per academy you contact.` : 'Free to contact.'}`, 'For brands') + filters('/sponsor', q)
        + `<div class="mk-grid">${list.map(s => `<a class="mk-card" href="/sponsor/${s.id}"><h3>${e(s.title)}</h3><p class="faint">${e(s.academy)} · ${e([s.area, s.city].filter(Boolean).join(', '))}</p><div class="mk-tags">${s.what.slice(0, 4).map(w => pill(w)).join('')}</div><div class="mk-row"><span>${s.reach} players · ${e(s.sports)}</span>${s.price ? `<b>${e(s.price)}</b>` : ''}</div></a>`).join('') || empty('No academy is looking for sponsors here yet.')}</div>
        <div class="mk-band"><div><b>Want to reach academy owners instead?</b><p class="faint">Advertise in the app and in our sport emails.</p></div><a class="btn btn-ghost" href="/advertise">Advertise</a></div>` });
  }
  function sponsorOne(id) {
    const s = S.get('spons', id); if (!s || !s.on || !M.isLive(M.acOf(s.aid))) return null; const v = M.sponPublic(s); const fee = M.cfg().price.matchFee;
    return shell({ title: `${v.title}, ${v.academy}`, desc: `${v.academy} in ${v.city} is looking for a sponsor: ${v.what.join(', ')}.`, canon: '/sponsor/' + id, nav: 'sponsor', head: fee ? '<script src="https://checkout.razorpay.com/v1/checkout.js" defer></script>' : '',
      body: back('/sponsor', 'All academies') + `<div class="mk-two"><div>${head(e(v.title), `${e(v.academy)} · ${e([v.area, v.city].filter(Boolean).join(', '))}`, v.sports)}<div class="card"><div class="card-b"><dl class="kv"><dt>Sponsor gets</dt><dd>${v.what.map(e).join(', ')}</dd><dt>Players</dt><dd>${v.reach}</dd>${v.price ? `<dt>Looking for</dt><dd>${e(v.price)}</dd>` : ''}</dl>${v.desc ? `<div class="mk-pre" style="margin-top:12px">${e(v.desc)}</div>` : ''}</div></div><p class="mk-small faint">Player numbers are rounded. Veyra never shares children's details with sponsors.</p></div>
        <aside class="card mk-side"><div class="card-h"><h3>I'm interested</h3></div><div class="card-b">${form('sponsor', field('brand', 'Brand or company') + field('contact', 'Your name', { ac: 'name' }) + field('email', 'Work email', { type: 'email', ac: 'email' }) + field('phone', 'Phone', { opt: 1, type: 'tel' }) + field('budget', 'Budget', { opt: 1, ph: 'e.g. ₹25,000 for the season' }) + field('msg', 'Message', { opt: 1, area: 1 }), fee ? `Pay ${inr(fee)} and send` : 'Send', { sid: id })}<p class="mk-small faint">${fee ? 'Matching fee paid securely by Razorpay. No GST. ' : ''}The academy replies by email. When they accept, you get their contact.</p></div></aside></div>` });
  }

  /* ---------- 8. scouts ---------- */
  function scouts(u) {
    if (!M.on('scouts')) return null; const t = u.searchParams.get('t'); const s = t && M.scoutOf(t);
    if (t && !s) return shell({ title: 'Scout link not valid', noindex: true, body: head('This scout link <em>is not active</em>', 'It may be waiting for approval, or stopped. Write to marketing@veyracreatives.com.') });
    if (!s) { const P = M.cfg().price;
      return shell({ title: 'For scouts and clubs', desc: 'Approved scouts and clubs can search young players whose parents chose to share a profile.', canon: '/scouts', nav: '',
        body: head('For scouts, clubs <em>and colleges</em>', 'Search players from academies on Veyra, only where a parent switched the profile on. Every scout is checked by hand.', 'Scout access') + `<div class="mk-two"><div><div class="card"><div class="card-b"><ul class="mk-ol"><li>Profiles show first name and last initial, age group, sport, level, records, match stats and the coach's comment.</li><li>No photo, school, phone, email or address. Ever.</li><li>To talk about a player, send a request. The parent and the academy get it and decide whether to reply.</li><li>${P.scoutPass ? `After approval, a 30-day pass costs ${inr(P.scoutPass)}.` : 'Free after approval.'}</li></ul></div></div></div>
          <aside class="card mk-side"><div class="card-h"><h3>Apply for access</h3></div><div class="card-b">${form('scoutjoin', field('name', 'Your name', { ac: 'name' }) + field('org', 'Club, college or organisation') + sel('kind', 'You are', ['Club', 'Scout', 'College', 'Federation', 'League', 'Other'].map(x => [x, x]), 'Club') + field('email', 'Work email', { type: 'email', ac: 'email' }) + field('phone', 'Phone', { opt: 1, type: 'tel' }) + field('city', 'City', { opt: 1 }) + field('link', 'Website or profile link', { opt: 1, type: 'url' }) + field('why', 'What are you looking for?', { area: 1 }) + check('agree', 'I will only contact players through Veyra, never directly, and never share profile details.'), 'Apply')}</div></aside></div>` }); }
    const ok = M.passOn(s); const q = qOf(u); const AGES = ['U-8', 'U-10', 'U-12', 'U-14', 'U-16', 'U-17', 'U-19', 'U-21', 'Senior'];
    const list = ok && (q.sport || q.city || q.age) ? M.scoutSearch(s, q) : [];
    return shell({ title: 'Scout search', noindex: true, head: ok ? '' : '<script src="https://checkout.razorpay.com/v1/checkout.js" defer></script>',
      body: head(`Scout <em>search</em>`, `${e(s.name)}, ${e(s.org)}${ok && M.cfg().price.scoutPass ? ` · pass until ${new Date(s.passUntil + 19800000).toISOString().slice(0, 10)}` : ''}`, 'Private link: do not share')
        + (!ok ? `<div class="card"><div class="card-b">${form('scoutpass', '<p>Your account is approved. Buy a 30-day pass to search.</p>', `Pay ${inr(M.cfg().price.scoutPass)} for 30 days`, { t })}</div></div>`
          : `<form class="mk-filter" method="get"><input type="hidden" name="t" value="${e(t)}"><label class="field"><span>Sport</span><select class="select" name="sport">${sportOpts(q.sport, 'Any sport')}</select></label><label class="field"><span>Age group</span><select class="select" name="age"><option value="">Any</option>${AGES.map(a => `<option ${a === q.age ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label class="field"><span>City</span><input class="input" name="city" value="${e(q.city)}"></label><button class="btn btn-primary" type="submit">Search</button></form>
            <div class="mk-grid">${list.map(c => `<div class="mk-card static">${c.premium ? pill('Premium', 'gold') : ''}${c.verified ? pill('Verified by coach', 'ok') : ''}<h3>${e(c.name)}</h3><p class="faint">${e(c.ageGroup)} · ${e(c.sport)}${c.pos ? ' · ' + e(c.pos) : ''} · ${e(c.academy)}, ${e(c.city)}</p>${c.level ? `<p>${e(c.level)}</p>` : ''}${c.bests.length ? `<dl class="kv sm">${c.bests.map(([k, v]) => `<dt>${e(k)}</dt><dd>${e(v)}</dd>`).join('')}</dl>` : ''}${Object.keys(c.stats).length ? `<p class="faint">${Object.entries(c.stats).map(([k, v]) => `${e(k)} ${e(v)}`).join(' · ')}</p>` : ''}${c.coach ? `<blockquote>${e(c.coach)}<small>${e(c.coachBy)}, coach</small></blockquote>` : ''}${c.bio ? `<p class="mk-pre">${e(c.bio)}</p>` : ''}${c.links.map(l => `<a href="${e(l)}" target="_blank" rel="noopener nofollow">Highlight video</a>`).join(' ')}
              <details class="mk-ask"><summary class="btn btn-ghost btn-sm">Ask to connect</summary>${form('scoutcontact', field('msg', 'Message for the parent and academy', { area: 1, ph: 'Who you are, what you saw, what you offer (trial, camp, selection).' }), 'Send request', { t, profileId: c.id })}</details></div>`).join('') || empty(q.sport || q.city || q.age ? 'No shared profiles match. Parents add profiles all the time.' : 'Pick a sport, age group or city.')}</div>`) });
  }

  /* ---------- 9. cover ---------- */
  function coverPage() {
    const I = M.cfg().insurance;
    // 1.20.1: until HQ switches cover on and adds a licensed partner, /cover says "coming soon" (not a "not found" page). Hidden from Google, no form, nothing sold.
    if (!M.on('insurance') || !I.partner) return shell({ title: 'Sports cover: coming soon', desc: 'Sports injury cover for players and academies is coming soon on Veyra Academy.', canon: '/cover', nav: '', noindex: true,
      body: head('Sports cover is <em>coming soon</em>', 'We are setting up sports injury cover for players and academies with a licensed insurance partner. It is not open yet.', 'For parents and academies') + `<div class="card"><div class="card-b" style="display:grid;gap:12px"><p>When it opens, you will be able to ask for a call back from the insurance partner. They explain the plans, prices and what is covered, and you decide. Veyra Academy does not sell insurance or give insurance advice.</p><p>Want to hear when it opens? Write to <a href="mailto:marketing@veyracreatives.com?subject=Sports%20cover">marketing@veyracreatives.com</a>.</p><p class="mk-small faint">Meanwhile: <a href="/find">Find an academy</a> · <a href="/events">Events</a> · <a href="/">Veyra Academy</a></p></div></div>` });
    return shell({ title: 'Sports cover for players and academies', desc: `Sports injury cover for players and academies through ${I.partner}.`, canon: '/cover', nav: '',
      body: head('Sports cover for <em>players</em>', `Get a call from ${e(I.partner)}${I.reg ? ` (IRDAI reg. ${e(I.reg)})` : ''} about cover for injuries at training and matches.`, 'For parents and academies') + `<div class="mk-two"><div><div class="card"><div class="card-b mk-pre">${e(I.note || 'Tell us how many players you want covered. The insurer explains the plans, prices and what is covered, and you decide.')}</div></div><p class="mk-small faint">Veyra Academy does not sell insurance or give insurance advice. We pass your details to ${e(I.partner)}, a licensed insurer or broker, who contacts you. Read the policy wording before you buy.</p></div>
        <aside class="card mk-side"><div class="card-h"><h3>Get a call back</h3></div><div class="card-b">${form('cover', field('name', 'Your name', { ac: 'name' }) + field('email', 'Email', { type: 'email', ac: 'email' }) + field('phone', 'Phone', { type: 'tel', ac: 'tel' }) + field('city', 'City') + sel('sport', 'Sport', [['', 'Pick']].concat(M.SPORTS().map(([k, n]) => [n, n])), '') + field('players', 'How many people to cover', { im: 'numeric', v: '1' }) + field('msg', 'Anything else', { opt: 1, area: 1 }) + check('consent', `Share my details with ${e(I.partner)} so they can call me.`), 'Request a call')}</div></aside></div>` });
  }

  /* ---------- 10. reports ---------- */
  function reports() {
    if (!M.on('reports')) return null; const list = S.find('reports', r => r.on).sort((a, b) => b.at - a.at);
    return shell({ title: 'Sports academy market reports for India', desc: 'Anonymous reports on sports academy demand, fees and timings by sport and city.', canon: '/reports', nav: '', head: '<script src="https://checkout.razorpay.com/v1/checkout.js" defer></script>',
      body: head('Sports academy <em>data reports</em>', 'Demand, fees, age groups and timings by sport and city, from academies that run on Veyra. Anonymous: groups under 5 are hidden.', 'For brands and investors')
        + `<div class="mk-grid">${list.map(r => `<div class="mk-card static"><h3>${e(r.title)}</h3><div class="mk-tags">${pill(r.data.sport)}${pill(r.data.city)}</div><p class="faint">Academies: ${e(r.data.academies)} · Searches tracked: ${r.data.demand.reduce((t, x) => t + x[1], 0)}</p>${form('report', `<div class="grid g2">${field('name', 'Name', { ac: 'name' })}${field('email', 'Email', { type: 'email', ac: 'email' })}</div>` + field('org', 'Company', { opt: 1 }), r.price ? `Buy · ${inr(r.price)}` : 'Open free', { id: r.id })}</div>`).join('') || empty('First reports coming soon. Write to marketing@veyracreatives.com for a custom one.')}</div>` });
  }
  function reportPage(token) {
    const rs = S.one('rsales', x => x.token === token && x.paid); const r = rs ? S.get('reports', rs.reportId) : S.one('reports', x => x.preview === token); if (!r) return null; const D = r.data;
    const bars = (rows, unit) => { const mx = Math.max(1, ...rows.map(x => typeof x[1] === 'number' ? x[1] : 4)); return rows.length ? `<div class="hb">${rows.map(([k, v]) => `<div><div class="hb-l"><span>${e(k)}</span><b>${e(v)}${unit || ''}</b></div><div class="hb-t"><i style="width:${Math.round((typeof v === 'number' ? v : 4) / mx * 100)}%"></i></div></div>`).join('')}</div>` : '<p class="faint">Not enough data yet (fewer than 5 academies).</p>'; };
    return shell({ title: r.title, noindex: true,
      body: `<div class="mk-report">${head(e(r.title), `Made ${new Date(D.at + 19800000).toISOString().slice(0, 10)} from Veyra Academy data. ${e(D.rule)}`, `${D.sport} · ${D.city}`)}
        <div class="kpis k4"><div class="kpi"><span class="label">Academies</span><div class="v">${e(D.academies)}</div></div><div class="kpi"><span class="label">Batches</span><div class="v">${e(D.batches)}</div></div><div class="kpi"><span class="label">Active players</span><div class="v">${e(D.players)}</div></div><div class="kpi"><span class="label">Trial requests</span><div class="v">${e(D.trials)}</div></div></div>
        <div class="grid g2"><div class="card"><div class="card-h"><h3>Monthly fee</h3></div><div class="card-b">${D.fee ? `<dl class="kv"><dt>Lower quarter</dt><dd>${inr(D.fee.low)}</dd><dt>Middle</dt><dd>${inr(D.fee.mid)}</dd><dt>Upper quarter</dt><dd>${inr(D.fee.high)}</dd></dl>` : '<p class="faint">Not enough data yet.</p>'}</div></div>
        <div class="card"><div class="card-h"><h3>Parent searches by month</h3></div><div class="card-b">${bars(D.demand)}</div></div>
        <div class="card"><div class="card-h"><h3>Players by age group</h3></div><div class="card-b">${bars(D.ages)}</div></div>
        <div class="card"><div class="card-h"><h3>Batches by day</h3></div><div class="card-b">${bars(D.days)}</div></div>
        <div class="card"><div class="card-h"><h3>Time of day</h3></div><div class="card-b">${bars(D.slots)}</div></div>
        <div class="card"><div class="card-h"><h3>Coach jobs posted</h3></div><div class="card-b"><div class="disp" style="font-size:40px">${D.jobs}</div></div></div></div>
        <p class="mk-small faint">© Veyra Creative &amp; Digital Lab. For the buyer's own use. Numbers come only from academies on Veyra, so they show a sample of the market, not all of it.</p></div><p class="mk-noprint" style="text-align:center"><button class="btn btn-primary" type="button" onclick="print()">Print or save as PDF</button></p>` });
  }

  /* ---------- partner page (kit partners) ---------- */
  function partner(token) {
    const pa = S.one('partners', x => x.token === token); if (!pa) return null;
    const orders = S.find('orders', o => o.partnerId === pa.id).sort((a, b) => b.at - a.at).map(M.orderView); const prods = S.find('products', p => p.partnerId === pa.id);
    const next = { placed: [['confirmed', 'Confirm'], ['cancelled', 'Cannot supply']], confirmed: [['dispatched', 'Mark dispatched'], ['cancelled', 'Cancel']], dispatched: [['delivered', 'Mark delivered']] };
    const due = orders.filter(o => o.status === 'delivered' && !o.commPaid).reduce((t, o) => t + o.commission, 0);
    return shell({ title: `${pa.name} · partner orders`, noindex: true,
      body: head(`${e(pa.name)} <em>orders</em>`, `Bulk orders from academies on Veyra. Confirm, send your invoice to the academy, then mark dispatched and delivered. Commission ${pa.pct}% on delivered orders.`, 'Kit partner · private link')
        + `<div class="kpis k3"><div class="kpi"><span class="label">Open orders</span><div class="v">${orders.filter(o => ['placed', 'confirmed', 'dispatched'].includes(o.status)).length}</div></div><div class="kpi"><span class="label">Delivered</span><div class="v">${orders.filter(o => o.status === 'delivered').length}</div></div><div class="kpi"><span class="label">Commission due to Veyra</span><div class="v">${inr(due)}</div></div></div>
        ${orders.map(o => `<div class="card"><div class="card-h"><div><h3>${e(o.no)} · ${e(o.academy)}</h3><div class="faint">${new Date(o.at + 19800000).toISOString().slice(0, 16).replace('T', ' ')} · ${e(o.contact)} · ${e(o.phone)}</div></div>${pill(o.status, o.status === 'delivered' ? 'ok' : o.status === 'cancelled' ? 'bad' : 'info')}</div><div class="card-b"><div class="table-wrap"><table class="t mk-t"><tbody>${o.lines.map(l => `<tr><td>${e(l.name)}${l.size ? ` <small class="faint">${e(l.size)}</small>` : ''}</td><td class="r">${l.qty} × ${inr(l.price)}</td><td class="r"><b>${inr(l.qty * l.price)}</b></td></tr>`).join('')}<tr><td colspan="2"><b>Total</b></td><td class="r"><b>${inr(o.total)}</b></td></tr></tbody></table></div><p class="faint" style="margin-top:8px">Deliver to: ${e(o.address)}${o.note ? ' · Note: ' + e(o.note) : ''}</p>
          ${(next[o.status] || []).length ? `<form class="mk-form mk-inline" data-mk="partner" novalidate><input type="hidden" name="t" value="${e(token)}"><input type="hidden" name="what" value="status"><input type="hidden" name="id" value="${o.id}">${o.status === 'placed' ? field('invoice', 'Your invoice no.', { opt: 1 }) : ''}${field('note', 'Note for the academy', { opt: 1, ph: 'e.g. delivery on Friday' })}<div class="mk-out" role="alert"></div><div class="hstack">${next[o.status].map(([s, l]) => `<button class="btn ${s === 'cancelled' ? 'btn-ghost' : 'btn-primary'}" type="submit" name="status" value="${s}">${l}</button>`).join('')}</div></form>` : ''}</div></div>`).join('') || empty('No orders yet. Academies see your products in their Kit store.')}
        <h2 class="mk-h2">Your products and deals</h2><div class="mk-grid">${prods.map(p => `<div class="mk-card static"><h3>${e(p.name)}</h3><p class="faint">${inr(p.price)} a piece${p.tiers.length ? ' · ' + p.tiers.map(t => `${t.min}+ ${inr(t.price)}`).join(', ') : ''}</p><form class="mk-form" data-mk="partner" novalidate><input type="hidden" name="t" value="${e(token)}"><input type="hidden" name="what" value="deal"><input type="hidden" name="id" value="${p.id}">${field('deal', 'Deal text', { opt: 1, v: p.deal, ph: 'e.g. 15% off team jerseys' })}<div class="grid g2">${field('until', 'Deal ends', { type: 'date', v: p.dealUntil, opt: 1 })}${field('price', 'Price a piece (₹)', { im: 'numeric', v: p.price })}</div><div class="mk-out" role="alert"></div><button class="btn btn-ghost btn-block" type="submit">Save</button></form></div>`).join('') || empty('Veyra adds your products. Send the list to marketing@veyracreatives.com.')}</div>` });
  }

  function route(p, u) {
    const seg = p.split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (_) { return ''; } }); const [a, b] = seg; if (seg.length > 2) return null;
    const id = b && /^[\w-]{4,80}$/.test(b) ? b : '';
    if (b && !id) return null;
    switch (a) {
      case 'find': return b ? findOne(id) : find(u);
      case 'jobs': return b ? jobOne(id) : jobs(u);
      case 'courses': return b ? courseOne(id, u) : courses(u);
      case 'learn': return id ? learn(id) : null;
      case 'cert': return id ? cert(id) : null;
      case 'grounds': return b ? groundOne(id, u) : grounds(u);
      case 'booking': return id ? booking(id.toUpperCase()) : null;
      case 'events': return b ? eventOne(id) : events(u);
      case 'ticket': return id ? ticket(id.toUpperCase()) : null;
      case 'sponsor': return b ? sponsorOne(id) : sponsor(u);
      case 'scouts': return b ? null : scouts(u);
      case 'reports': return b ? null : reports();
      case 'report': return id ? reportPage(id) : null;
      case 'partner': return id ? partner(id) : null;
      case 'cover': return b ? null : coverPage();
    }
    return null;
  }
  const notFound = () => shell({ title: 'Not found', noindex: true, code: 404, body: head('Page <em>not found</em>', 'It may have ended or moved. <a href="/find">Find an academy</a> · <a href="/events">Events</a> · <a href="/jobs">Coach jobs</a>') }).html;
  return { route, notFound, shell };
};
