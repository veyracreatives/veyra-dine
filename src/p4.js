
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
