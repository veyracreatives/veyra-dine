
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
