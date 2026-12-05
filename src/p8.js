
/* ---------- sport records (1.12.0): levels/belts, gradings, personal bests, fitness, weight, ladder, trials, match stats ---------- */
const SXD = () => (B && B.sx) || { prof: {}, best: {}, recs: [], stats: {}, wl: {}, age: {}, ladders: {}, ladderLog: [], gradings: [], trials: [], ready: [] };
const SXC = k => C.sxOf(k);
const sxProf = pid => SXD().prof[pid] || { lv: 0, hist: [], vids: [], pos: '', reg: '', x: {} };
const sxEvents = k => C.sxEvents(k);
const fmtV = (unit, v) => esc(C.fmtVal(unit, v));
const lvName = (k, lv) => SXC(k).lv[lv || 0] || SXC(k).lv[0];
const sxPool = () => B.players.filter(p => B.me.role !== 'coach' || B.myBatches.includes(p.batch));
const sxBatches = () => B.batches.filter(b => B.me.role !== 'coach' || B.myBatches.includes(b.id));
const trend = o => o.prev == null || o.dir === 'none' ? '' : o.last === o.prev ? '<span class="faint">=</span>' : ((o.dir === 'low') === (o.last < o.prev) ? '<span class="sx-up" title="Better than last time">▲</span>' : '<span class="sx-down" title="Not as good as last time">▼</span>');
const latestWt = pid => { const o = (SXD().best[pid] || {}).wt; return o ? o.last : null; };
// stat totals in words, per sport
function statLine(k, t) {
  if (!t || !t.mp) return '';
  t = C.statDerive(Object.assign({}, t));
  const X = SXC(k), parts = [`${t.mp} match${t.mp > 1 ? 'es' : ''}`];
  if (k === 'cricket') { if (t.r != null) parts.push(`${t.r} runs${t.b ? ` off ${t.b} balls (SR ${t.sr})` : ''}${t.avg != null ? `, avg ${t.avg}` : ''}`); if (t.w != null || t.ov) parts.push(`${t.w || 0} wkts${t.econ != null ? `, econ ${t.econ}` : ''}`); if (t.ct) parts.push(`${t.ct} catches`); if (t.f4 || t.s6) parts.push(`${t.f4 || 0}×4, ${t.s6 || 0}×6`); return parts.join(' · '); }
  X.st.forEach(([key, label]) => { if (t[key] != null && key !== 'pos') parts.push(`${t[key]} ${label.replace(/ \(.*\)$/, '').toLowerCase()}`); });
  return parts.join(' · ');
}
/* ---------- staff page ---------- */
function sportView(role) {
  const bs = sxBatches(); if (!bs.length) return `<div class="page-head"><div><h2>Sport records</h2></div></div><div class="card"><div class="card-b">${empty('star', 'Add a batch first. Records, levels and trials follow each batch\'s sport.')}</div></div>`;
  if (!bs.some(b => b.id === U.sxB)) U.sxB = bs[0].id;
  const b = batch(U.sxB), k = SPK(b.id), S = SPB(b.id), X = SXC(k), tabs = [['squad', 'Squad'], ['levels', X.lw === 'Belt' ? 'Belts & gradings' : X.lw + 's & gradings'], ['records', 'Records & fitness']].concat(X.ladder ? [['ladder', 'Ladder']] : []).concat([['trials', 'Trials']]);
  if (!tabs.some(t => t[0] === U.sxTab)) U.sxTab = 'squad';
  const head = `<div class="page-head"><div><h2>Sport records</h2><p>${X.lw === 'Belt' ? 'Belts' : X.lw + 's'}, personal bests, fitness tests, match stats and team trials. Parents see their child's records in their app.</p></div></div>
  <div class="sx-bar"><label class="field" for="sxB" style="min-width:0"><span>Batch</span><select class="select" id="sxB">${bs.map(x => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>${esc(x.name)} · ${esc(C.spName(ACX(), SPK(x.id)))}</option>`).join('')}</select></label>
  <div class="seg sx-tabs" role="group" aria-label="Section">${tabs.map(([v, l]) => `<button type="button" data-act="sxTab" data-v="${v}" aria-pressed="${U.sxTab === v}">${l}</button>`).join('')}</div></div>`;
  const ps = B.players.filter(p => p.batch === b.id);
  const body = { squad: sxSquad, levels: sxLevels, records: sxRecords, ladder: sxLadder, trials: sxTrials }[U.sxTab](b, k, S, X, ps);
  return head + body;
}
function sxSquad(b, k, S, X, ps) {
  if (!ps.length) return `<div class="card"><div class="card-b">${empty('players', 'No players in this batch yet.')}</div></div>`;
  const D = SXD(), lad = D.ladders[b.id] || [];
  return `<div class="card"><div class="card-h"><div><h3>${esc(b.name)}</h3><div class="sub">${S.em || ''} ${esc(S.name)} · ${ps.length} players · tap a player for the full record</div></div></div>
  <div class="list sx-l">${ps.map(p => { const pr = sxProf(p.id), best = D.best[p.id] || {}, bits = [D.age[p.id], pr.pos].filter(Boolean);
    const key = X.rating && best.elo ? `Rating ${best.elo.last}` : X.ladder && lad.includes(p.id) ? `Ladder #${lad.indexOf(p.id) + 1} · ${D.wl[p.id].w}W ${D.wl[p.id].l}L` : (() => { const e = X.ev.find(x => best[x[0]]); return e ? `${e[1]}: ${C.fmtVal(e[2], best[e[0]].best)}` : ''; })();
    const wt = latestWt(p.id), wc = wt ? C.weightCat(k, wt) : '';
    return `<button type="button" class="row sx-row" data-act="sxP" data-p="${p.id}"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(bits.join(' · ') || 'No position yet')}${key ? ' · ' + esc(key) : ''}${wc ? ' · ' + esc(wc) : ''}</small></div></div><span class="pill p-brand plain sx-lv">${esc(lvName(k, pr.lv))}</span></button>`; }).join('')}</div></div>`;
}
function sxLevels(b, k, S, X, ps) {
  const D = SXD(), ready = D.ready.filter(r => ps.some(p => p.id === r.pid)), gs = D.gradings.filter(g => g.bid === b.id);
  const counts = X.lv.map((_, i) => ps.filter(p => (sxProf(p.id).lv || 0) === i).length);
  return `<div class="grid g2 sx-g">
  <div class="card"><div class="card-h"><div><h3>Ready for the next ${X.lw.toLowerCase()}</h3><div class="sub">${X.min}+ sessions attended since their last ${X.lw.toLowerCase()}</div></div>${ready.length ? `<button class="btn btn-primary btn-sm" type="button" data-act="sxGrade" data-ready="1">${ic('plus')}Plan grading</button>` : ''}</div>
  <div class="list sx-l">${ready.length ? ready.map(r => { const p = player(r.pid); return `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(lvName(k, sxProf(p.id).lv))} → ${esc(lvName(k, (sxProf(p.id).lv || 0) + 1))}</small></div></div><span class="pill p-ok plain">${r.n} sessions</span></div>`; }).join('') : `<div class="card-b">${empty('star', 'Nobody has enough sessions yet. Players show here once they are ready.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>${X.lw}s in this batch</h3></div><div class="card-b sx-ladder-bars">${X.lv.map((l, i) => `<div class="sx-bar-row"><span>${esc(l)}</span><i style="--w:${ps.length ? Math.round(counts[i] / ps.length * 100) : 0}%"></i><b class="tnum">${counts[i]}</b></div>`).join('')}</div></div></div>
  <div class="card"><div class="card-h"><div><h3>Gradings</h3><div class="sub">Plan a ${X.lw.toLowerCase()} test, then mark pass or fail. Passing moves the player up and their parent gets a certificate.</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="sxGrade">${ic('plus')}New grading</button></div>
  <div class="list sx-l">${gs.length ? gs.map(g => { const pass = g.cands.filter(id => g.res[id] === 'pass').length, fail = g.cands.filter(id => g.res[id] === 'fail').length;
    return `<div class="row"><div class="grow"><b>${esc(g.title)}</b><small>${T.full(g.date)} · ${g.cands.length} player${g.cands.length > 1 ? 's' : ''}${pass || fail ? ` · ${pass} passed, ${fail} not yet` : ''}</small></div><div class="hstack">${g.done ? '<span class="pill p-ok">Done</span>' : g.date < B.today ? '<span class="pill p-warn">Add results</span>' : '<span class="pill p-brand plain">Coming up</span>'}<button class="btn btn-quiet btn-sm" type="button" data-act="sxGrade" data-g="${g.id}">Edit</button><button class="btn ${g.done ? 'btn-ghost' : 'btn-primary'} btn-sm" type="button" data-act="sxGradeRes" data-g="${g.id}">Results</button></div></div>`; }).join('') : `<div class="card-b">${empty('calendar', 'No gradings planned for this batch.')}</div>`}</div></div>`;
}
function sxRecords(b, k, S, X, ps) {
  const D = SXD(), evs = sxEvents(k); if (!evs.some(e => e[0] === U.sxEv)) U.sxEv = (evs[0] || [])[0];
  const e = evs.find(x => x[0] === U.sxEv), rows = ps.map(p => ({ p, o: (D.best[p.id] || {})[e[0]] })).filter(x => x.o).sort((a, c) => e[3] === 'low' ? a.o.best - c.o.best : c.o.best - a.o.best);
  const recent = D.recs.filter(r => ps.some(p => p.id === r.pid)).sort((a, c) => c.date < a.date ? -1 : c.date > a.date ? 1 : c.at - a.at).slice(0, 12);
  return `<div class="card"><div class="card-h"><div><h3>Leaderboard</h3><div class="sub">Best ${e[3] === 'low' ? '(fastest)' : ''} for each player in ${esc(b.name)}</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxRec">${ic('plus')}Add a result</button></div>
  <div class="card-b" style="padding-bottom:0"><label class="field" for="sxEv"><span>Event or test</span><select class="select" id="sxEv">${[['Sport', X.ev], ['Fitness tests', C.FITNESS], ['Body', evs.filter(x => x[0] === 'wt')]].filter(g => g[1].length).map(([gl, list]) => `<optgroup label="${gl}">${list.map(x => `<option value="${x[0]}" ${x[0] === e[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</optgroup>`).join('')}</select></label></div>
  <div class="list sx-l">${rows.length ? rows.map((x, i) => `<div class="row"><span class="sx-rank tnum">${e[3] === 'none' ? '' : i + 1}</span><div class="who grow">${jersey(x.p)}<div><b>${esc(x.p.name)}</b><small>${e[3] === 'none' ? 'Latest ' + T.short(x.o.lastDate) : 'Best on ' + T.short(x.o.bestDate)} · ${x.o.n} result${x.o.n > 1 ? 's' : ''}${e[0] === 'wt' && C.weightCat(k, x.o.last) ? ' · ' + esc(C.weightCat(k, x.o.last)) : ''}</small></div></div><b class="tnum">${fmtV(e[2], e[3] === 'none' ? x.o.last : x.o.best)}</b>${trend(x.o)}</div>`).join('') : `<div class="card-b">${empty('chart', 'No results for this yet. Add one after a session or test day.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>Latest results</h3></div><div class="list sx-l">${recent.length ? recent.map(r => { const p = player(r.pid), ev = C.sxEvent(k, r.ev) || ['', r.ev, 'n']; return `<div class="row"><div class="grow"><b>${esc(p ? p.name : '')}</b><small>${esc(ev[1])} · ${T.short(r.date)} · ${esc(r.by)}${r.note ? ' · ' + esc(r.note) : ''}</small></div><b class="tnum">${fmtV(ev[2], r.val)}</b><button class="btn btn-quiet btn-sm" type="button" data-act="sxRecDel" data-id="${r.id}" aria-label="Remove">${ic('x')}</button></div>`; }).join('') : `<div class="card-b"><p class="faint">Nothing yet.</p></div>`}</div></div>`;
}
function sxLadder(b, k, S, X, ps) {
  const D = SXD(), L = (D.ladders[b.id] || []).map(player).filter(Boolean), log = D.ladderLog.filter(x => x.bid === b.id).slice(0, 10);
  return `<div class="grid g2 sx-g"><div class="card"><div class="card-h"><div><h3>Ranking ladder</h3><div class="sub">Win against a player above you and you take their place.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxLad">${ic('plus')}Add result</button></div>
  <div class="list sx-l">${L.length ? L.map((p, i) => `<div class="row"><span class="sx-rank tnum">${i + 1}</span><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${D.wl[p.id].w} won · ${D.wl[p.id].l} lost</small></div></div>${i === 0 ? '<span class="pill p-ok plain">Top</span>' : ''}</div>`).join('') : `<div class="card-b">${empty('trophy', 'No players yet.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>Recent ladder matches</h3></div><div class="list sx-l">${log.length ? log.map(x => `<div class="row"><div class="grow"><b>${esc((player(x.w) || {}).name || '')} beat ${esc((player(x.l) || {}).name || '')}</b><small>${T.short(x.date)}${x.score ? ' · ' + esc(x.score) : ''} · ${esc(x.by)}</small></div></div>`).join('') : `<div class="card-b"><p class="faint">No ladder matches yet.</p></div>`}</div></div></div>`;
}
function sxTrials() {
  const D = SXD(), ts = D.trials;
  return `<div class="card"><div class="card-h"><div><h3>Selection trials and team picks</h3><div class="sub">Rate players out of 10, pick the team, and the picked players' parents are told.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxTrial">${ic('plus')}New trial</button></div>
  <div class="list sx-l">${ts.length ? ts.map(t => `<div class="row"><div class="grow"><b>${esc(t.title)}</b><small>${T.full(t.date)} · ${t.cands.length} trying out${t.spots ? ` · ${t.spots} places` : ''}${t.picked.length ? ` · ${t.picked.length} picked` : ''}</small></div><div class="hstack"><button class="btn btn-quiet btn-sm" type="button" data-act="sxTrial" data-t="${t.id}">Edit</button><button class="btn ${t.done ? 'btn-ghost' : 'btn-primary'} btn-sm" type="button" data-act="sxTrialScore" data-t="${t.id}">Rate and pick</button></div></div>`).join('') : `<div class="card-b">${empty('trophy', 'No trials yet. Use one for district team selection, a school team or the academy\'s A team.')}</div>`}</div></div>`;
}
/* ---------- parent: the child's sport record (inside Progress & health) ---------- */
function parentSport(p) {
  const D = SXD(), k = SPK(p.batch), X = SXC(k), pr = sxProf(p.id), best = D.best[p.id] || {}, st = D.stats[p.id], wl = D.wl[p.id] || { w: 0, l: 0 };
  const lad = D.ladders[p.batch] || [], wt = latestWt(p.id), grade = D.gradings.find(g => g.cands.includes(p.id) && !g.res[p.id] && g.date >= B.today);
  const sportEv = X.ev.filter(e => best[e[0]]), fit = C.FITNESS.filter(e => best[e[0]]), trials = D.trials.filter(t => t.cands.includes(p.id));
  const facts = [['Age group', D.age[p.id]], [X.pos.length ? 'Position / event' : '', pr.pos]].concat(X.prof.map(([key, label]) => [label, (pr.x || {})[key]])).concat([[X.reg, pr.reg]]).filter(x => x[0] && x[1]);
  const evRow = e => { const o = best[e[0]]; return `<div class="row"><div class="grow"><b>${esc(e[1])}</b><small>${o.dir === 'none' ? 'Latest ' + T.short(o.lastDate) : `Best on ${T.short(o.bestDate)}${o.n > 1 ? ` · latest ${C.fmtVal(e[2], o.last)}` : ''}`}</small></div><b class="tnum">${fmtV(e[2], o.dir === 'none' ? o.last : o.best)}</b>${trend(o)}</div>`; };
  return `<div class="card glow sx-parent"><div class="card-h"><div><h3>${SPB(p.batch).em || ''} ${esc(C.spName(ACX(), k))} record</h3><div class="sub">${esc(batch(p.batch).name)}</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="sxCert" data-p="${p.id}">${ic('down')}Certificate</button></div>
  <div class="card-b" style="display:grid;gap:14px"><div class="sx-belt"><span class="label">${X.lw}</span><b class="disp">${esc(lvName(k, pr.lv))}</b><div class="sx-steps">${X.lv.map((l, i) => `<i class="${i <= (pr.lv || 0) ? 'on' : ''}" title="${esc(l)}"></i>`).join('')}</div>${pr.hist[0] ? `<small class="faint">Since ${T.full(pr.hist[0].date)} · ${esc(pr.hist[0].by)}</small>` : ''}</div>
  ${grade ? `<div class="note">${ic('calendar')}<span><b>${esc(grade.title)}</b> on ${T.full(grade.date)}. ${esc(first(p.name))} is taking part.</span></div>` : ''}
  ${X.ladder && lad.includes(p.id) ? `<div class="kpis sx-k"><div class="card kpi"><span class="label">Ladder rank</span><span class="v tnum">#${lad.indexOf(p.id) + 1}<small> of ${lad.length}</small></span></div><div class="card kpi"><span class="label">Won · lost</span><span class="v tnum">${wl.w} · ${wl.l}</span></div>${X.rating && best.elo ? `<div class="card kpi"><span class="label">Rating</span><span class="v tnum">${best.elo.last}</span></div>` : ''}</div>` : ''}
  ${wt ? `<div class="row" style="padding:0"><div class="grow"><b>Weight ${esc(C.fmtVal('kg', wt))}</b><small style="display:block">${C.weightCat(k, wt) ? 'Category: ' + esc(C.weightCat(k, wt)) + ' · ' : ''}checked ${T.short(best.wt.lastDate)}</small></div></div>` : ''}
  ${facts.length ? `<div class="sx-facts">${facts.map(([l, v]) => `<div><span class="label">${esc(l)}</span><b>${esc(v)}</b></div>`).join('')}</div>` : ''}</div>
  ${sportEv.length ? `<div class="card-h sx-sub"><h3>Personal bests</h3></div><div class="list sx-l">${sportEv.map(evRow).join('')}</div>` : ''}
  ${fit.length ? `<div class="card-h sx-sub"><h3>Fitness tests</h3></div><div class="list sx-l">${fit.map(evRow).join('')}</div>` : ''}
  ${st && st.mp ? `<div class="card-h sx-sub"><h3>Match stats</h3></div><div class="card-b"><p style="font-size:14px">${esc(statLine(k, st))}</p></div>` : ''}
  ${trials.length ? `<div class="card-h sx-sub"><h3>Trials</h3></div><div class="list sx-l">${trials.map(t => `<div class="row"><div class="grow"><b>${esc(t.title)}</b><small>${T.full(t.date)}</small></div>${t.picked.includes(p.id) ? '<span class="pill p-ok">Selected</span>' : t.done ? '<span class="pill">Not this time</span>' : '<span class="pill p-brand plain">Trying out</span>'}</div>`).join('')}</div>` : ''}
  ${pr.vids.length ? `<div class="card-h sx-sub"><h3>Videos from the coach</h3></div><div class="list sx-l">${pr.vids.map(v => `<a class="row" href="${esc(v.url)}" target="_blank" rel="noopener"><div class="grow"><b>${esc(v.title)}</b><small>${T.short(v.date)} · ${esc(v.by)}</small></div>${ic('arrow')}</a>`).join('')}</div>` : ''}
  ${pr.hist.length > 1 ? `<div class="card-h sx-sub"><h3>${X.lw} history</h3></div><div class="list sx-l">${pr.hist.slice(0, 8).map(h => `<div class="row"><div class="grow"><b>${esc(lvName(h.sport || k, h.lv))}</b><small>${T.full(h.date)} · ${esc(h.by)}${h.note ? ' · ' + esc(h.note) : ''}</small></div></div>`).join('')}</div>` : ''}</div>`;
}
/* ---------- pop-ups ---------- */
function sxModal(m) {
  const D = SXD(), role = B.me.role;
  if (m.t === 'sxP') { const p = player(m.p), k = SPK(p.batch), X = SXC(k), pr = sxProf(p.id), best = D.best[p.id] || {}, st = D.stats[p.id], wl = D.wl[p.id];
    const evs = sxEvents(k).filter(e => best[e[0]]);
    const h = `<div class="who">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)} · ${esc(D.age[p.id] || 'add date of birth for age group')}</small></div></div>
    <div class="sx-belt"><span class="label">${X.lw}</span><b class="disp">${esc(lvName(k, pr.lv))}</b><div class="sx-steps">${X.lv.map((l, i) => `<i class="${i <= (pr.lv || 0) ? 'on' : ''}"></i>`).join('')}</div></div>
    <div class="grid g2">${SEL('sx-lv', 'Change ' + X.lw.toLowerCase(), X.lv.map((l, i) => [i, l]), pr.lv || 0)}${F('sx-lvd', 'From date', B.today, { type: 'date' })}</div><button class="btn btn-ghost btn-sm" type="button" data-act="sxLvSave" style="justify-self:start">${ic('ok')}Save ${X.lw.toLowerCase()}</button>
    <div class="divider"></div><span class="label">Profile</span>
    <div class="grid g2">${X.pos.length ? SEL('sx-pos', 'Position / event', [['', 'Not set']].concat(X.pos.map(x => [x, x])), pr.pos) : ''}${X.prof.map(([key, label, opts]) => opts ? SEL('sx-x-' + key, label, [['', 'Not set']].concat(opts.map(x => [x, x])), (pr.x || {})[key] || '') : F('sx-x-' + key, label, (pr.x || {})[key] || '')).join('')}${F('sx-reg', X.reg, pr.reg, { ph: 'Registration number' })}</div>
    <button class="btn btn-ghost btn-sm" type="button" data-act="sxProfSave" style="justify-self:start">${ic('ok')}Save profile</button>
    <div class="divider"></div><div class="between"><span class="label">Records and personal bests</span><button class="btn btn-quiet btn-sm" type="button" data-act="sxRec" data-p="${p.id}">${ic('plus')}Add</button></div>
    ${evs.length ? `<div class="list sx-l sx-mini">${evs.map(e => { const o = best[e[0]]; return `<div class="row"><div class="grow"><b>${esc(e[1])}</b><small>${o.n} result${o.n > 1 ? 's' : ''} · latest ${C.fmtVal(e[2], o.last)}</small></div><b class="tnum">${fmtV(e[2], o.dir === 'none' ? o.last : o.best)}</b>${trend(o)}</div>`; }).join('')}</div>` : '<p class="faint">No results yet.</p>'}
    ${latestWt(p.id) && C.weightCat(k, latestWt(p.id)) ? `<p class="faint" style="font-size:13px">Weight category: ${esc(C.weightCat(k, latestWt(p.id)))}</p>` : ''}
    ${st && st.mp ? `<div class="divider"></div><span class="label">Match stats</span><p style="font-size:14px">${esc(statLine(k, st))}</p>` : ''}${X.ladder ? `<p class="faint" style="font-size:13px">Ladder and match record: ${wl.w} won, ${wl.l} lost</p>` : ''}
    <div class="divider"></div><span class="label">Video links for the parent</span>
    ${pr.vids.length ? `<div class="list sx-l sx-mini">${pr.vids.map(v => `<div class="row"><a class="grow" href="${esc(v.url)}" target="_blank" rel="noopener"><b>${esc(v.title)}</b><small>${T.short(v.date)} · ${esc(v.by)}</small></a><button class="btn btn-quiet btn-sm" type="button" data-act="sxVidDel" data-id="${v.id}" aria-label="Remove">${ic('x')}</button></div>`).join('')}</div>` : ''}
    <div class="grid g2">${F('sx-vu', 'Link (YouTube, Google Drive)', '', { ph: 'https://' })}${F('sx-vt', 'Title', '', { ph: 'e.g. Cover drive in the nets' })}</div><button class="btn btn-ghost btn-sm" type="button" data-act="sxVidAdd" style="justify-self:start">${ic('plus')}Share video link</button>
    <p class="faint" style="font-size:12.5px">Videos stay on YouTube or Drive. Only the link is saved here.</p>`;
    return { title: 'Sport record', h, foot: `<button class="btn btn-ghost" type="button" data-act="sxCert" data-p="${p.id}">${ic('down')}Certificate</button><button class="btn btn-primary" type="button" data-act="close">Done</button>`, wide: true }; }
  if (m.t === 'sxRec') { const pool = m.p ? [player(m.p)] : B.players.filter(p => p.batch === U.sxB); const k = SPK((pool[0] || {}).batch || U.sxB), evs = sxEvents(k), ev = m.ev || U.sxEv || evs[0][0], e = evs.find(x => x[0] === ev) || evs[0];
    const h = `${SEL('sxr-p', 'Player', pool.map(p => [p.id, p.name]), m.p || '')}<label class="field" for="sxr-e"><span>Event or test</span><select class="select" id="sxr-e">${[['Sport', SXC(k).ev], ['Fitness tests', C.FITNESS], ['Body', evs.filter(x => x[0] === 'wt')]].filter(g => g[1].length).map(([gl, list]) => `<optgroup label="${gl}">${list.map(x => `<option value="${x[0]}" ${x[0] === e[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="grid g2">${F('sxr-v', 'Result', '', { im: 'decimal', ph: e[2] === 'time' ? 'e.g. 32.45 or 1:05.20' : ({ m: 'metres, e.g. 4.25', cm: 'cm', kmh: 'km/h', kg: 'kg', lvl: 'e.g. 8.5', n: 'number', pts: 'score' })[e[2]] || '' })}${F('sxr-d', 'Date', B.today, { type: 'date' })}</div>${F('sxr-n', e[0] === 'wt' ? 'Diet or note (optional)' : 'Note (optional)', '', { ph: e[0] === 'wt' ? 'e.g. cutting for 44 kg, less rice at night' : 'e.g. district meet, heat 2' })}`;
    return { title: 'Add a result', h, foot: btns('Cancel', 'Save result', 'sxRecSave', 'ok') }; }
  if (m.t === 'sxGrade') { const g = m.g ? D.gradings.find(x => x.id === m.g) : null, b = batch(g ? g.bid : U.sxB), k = SPK(b.id), X = SXC(k), ps = B.players.filter(p => p.batch === b.id);
    const sel = g ? g.cands : m.ready ? D.ready.filter(r => ps.some(p => p.id === r.pid)).map(r => r.pid) : [];
    const h = `<div class="grid g2">${F('sxg-t', 'Name', g ? g.title : `${X.lw} test`, { ph: 'e.g. Yellow belt grading' })}${F('sxg-d', 'Date', g ? g.date : T.add(B.today, 14), { type: 'date' })}</div><span class="label">Who is taking it (${esc(b.name)})</span>
    <div class="sx-checks">${ps.map(p => `<label class="check"><input type="checkbox" data-sxc="${p.id}" ${sel.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)} <small class="faint">${esc(lvName(k, sxProf(p.id).lv))}</small></span></label>`).join('')}</div><div class="note">${ic('bell')}<span>Their parents get the date in the app.</span></div>`;
    return { title: g ? 'Edit grading' : 'Plan a grading', h, foot: `${g && role !== 'coach' ? `<button class="btn btn-quiet" type="button" data-act="sxGradeDel" style="margin-right:auto">Delete</button>` : ''}${btns('Cancel', 'Save', 'sxGradeSave', 'ok')}` }; }
  if (m.t === 'sxGradeRes') { const g = D.gradings.find(x => x.id === m.g), k = g.sport, X = SXC(k);
    const h = `<p class="muted">${esc(g.title)} · ${T.full(g.date)}</p><div class="list sx-l sx-mini">${g.cands.map(pid => { const p = player(pid); if (!p) return ''; const v = g.res[pid] || ''; return `<div class="row"><div class="grow"><b>${esc(p.name)}</b><small>${esc(lvName(k, sxProf(pid).lv))}${v === 'pass' ? '' : ' → ' + esc(lvName(k, (sxProf(pid).lv || 0) + 1))}</small></div><select class="select sx-res" data-sxr="${pid}" aria-label="Result for ${esc(p.name)}">${[['', 'Not marked'], ['pass', 'Passed'], ['fail', 'Not yet']].map(([a, l]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`; }).join('')}</div><div class="note">${ic('star')}<span>Passed players move up one ${X.lw.toLowerCase()} and get a certificate in their parent's app.</span></div>`;
    return { title: 'Grading results', h, foot: btns('Cancel', 'Save results', 'sxGradeResSave', 'ok') }; }
  if (m.t === 'sxLad') { const L = (D.ladders[U.sxB] || []).map(player).filter(Boolean), o = L.map(p => [p.id, p.name]);
    const h = `<div class="grid g2">${SEL('sxl-w', 'Winner', o, (L[1] || {}).id)}${SEL('sxl-l', 'Lost to the winner', o, (L[0] || {}).id)}</div><div class="grid g2">${F('sxl-s', 'Score', '', { ph: 'e.g. 21-17, 19-21, 21-15' })}${F('sxl-d', 'Date', B.today, { type: 'date' })}</div>`;
    return { title: 'Ladder match', h, foot: btns('Cancel', 'Save', 'sxLadSave', 'ok') }; }
  if (m.t === 'sxTrial') { const t = m.t2 ? D.trials.find(x => x.id === m.t2) : null, pool = sxPool(), sel = t ? t.cands : [];
    const groups = sxBatches().map(b => [b, pool.filter(p => p.batch === b.id)]).filter(x => x[1].length);
    const h = `${F('sxt-t', 'Name', t ? t.title : '', { ph: 'e.g. District U-14 team selection' })}<div class="grid g2">${F('sxt-d', 'Date', t ? t.date : T.add(B.today, 7), { type: 'date' })}${F('sxt-s', 'Places in the team (optional)', t && t.spots ? t.spots : '', { im: 'numeric', ph: 'e.g. 11' })}</div>${F('sxt-n', 'Note (optional)', t ? t.note : '', { ph: 'What the selectors look for' })}
    <span class="label">Who is trying out</span>${groups.map(([b, ps]) => `<details class="sx-grp" ${ps.some(p => sel.includes(p.id)) || groups.length === 1 ? 'open' : ''}><summary>${esc(b.name)} <small class="faint">${esc(C.spName(ACX(), SPK(b.id)))}</small></summary><div class="sx-checks">${ps.map(p => `<label class="check"><input type="checkbox" data-sxc="${p.id}" ${sel.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</div></details>`).join('')}`;
    return { title: t ? 'Edit trial' : 'New selection trial', h, foot: `${t && role !== 'coach' ? `<button class="btn btn-quiet" type="button" data-act="sxTrialDel" style="margin-right:auto">Delete</button>` : ''}${btns('Cancel', 'Save', 'sxTrialSave', 'ok')}` }; }
  if (m.t === 'sxTrialScore') { const t = D.trials.find(x => x.id === m.t2);
    const h = `<p class="muted">${esc(t.title)} · ${T.full(t.date)}${t.spots ? ` · ${t.spots} places` : ''}</p><div class="list sx-l sx-mini">${t.cands.map(pid => { const p = player(pid); if (!p) return ''; return `<div class="row"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${esc(batch(p.batch).name)}</small></div></div><input class="input tnum sx-rate" data-sxrate="${pid}" inputmode="numeric" value="${t.rate[pid] != null ? t.rate[pid] : ''}" placeholder="/10" aria-label="Rating out of 10 for ${esc(p.name)}"><label class="check"><input type="checkbox" data-sxpick="${pid}" ${t.picked.includes(pid) ? 'checked' : ''}><span>Pick</span></label></div>`; }).join('')}</div>
    <label class="check"><input type="checkbox" id="sxt-done" ${t.done ? 'checked' : ''}><span>Selection is final (parents of players not picked see "Not this time")</span></label>`;
    return { title: 'Rate and pick', h, foot: btns('Cancel', 'Save and tell parents', 'sxTrialScoreSave', 'ok'), wide: true }; }
  if (m.t === 'sxStats') { let t, mt; B.tournaments.forEach(x => x.matches.forEach(y => { if (y.id === m.m) { t = x; mt = y; } })); const k = C.tournSport(ACX(), t), X = SXC(k), cur = mt.stats || {};
    const h = `<p class="muted">${esc(t.name)} · vs ${esc(mt.vs)} · ${T.full(mt.date)}</p>${t.squad.map(pid => { const p = player(pid); if (!p) return ''; const s = cur[pid] || {}; return `<details class="sx-grp" ${Object.keys(s).length ? 'open' : ''}><summary>${esc(p.name)}${Object.keys(s).length ? ' <small class="faint">' + esc(statLine(k, Object.assign({ mp: 1 }, s)).replace(/^1 match · ?/, '')) + '</small>' : ''}</summary><div class="sx-stats">${X.st.map(([key, label]) => `<label class="field"><span>${esc(label)}</span><input class="input tnum" data-sxst="${pid}" data-k="${key}" inputmode="decimal" value="${s[key] != null ? s[key] : ''}"></label>`).join('')}</div></details>`; }).join('')}`;
    return { title: 'Player stats', h, foot: btns('Cancel', 'Save stats', 'sxStatsSave', 'ok'), wide: true }; }
  if (m.t === 'sxCert') { const p = player(m.p), k = SPK(p.batch), X = SXC(k), pr = sxProf(p.id), h0 = pr.hist[0];
    const h = `<div class="cert printable"><div class="hstack" style="justify-content:center">${logo()}<b class="mono" style="font-size:11px;letter-spacing:.14em">${esc(B.academy.name.toUpperCase())}</b></div><span class="label">${esc(C.spName(ACX(), k))} · ${X.lw} certificate</span><h2 class="disp" style="font-size:38px">${esc(p.name)}</h2><p class="muted">has reached</p><div class="cert-score">${esc(lvName(k, pr.lv))}</div><p class="muted">${h0 ? T.full(h0.date) : T.full(B.today)} · ${esc(batch(p.batch).name)}</p><div class="cert-sign"><span>${esc(coachName(batch(p.batch)))}<small>Coach</small></span><span>${esc(B.academy.name)}<small>Academy</small></span></div></div>`;
    return { title: 'Certificate', h, foot: `<button class="btn btn-ghost" type="button" data-act="close">Close</button><button class="btn btn-primary" type="button" data-act="print">${ic('down')}Print or save PDF</button>`, wide: true }; }
  return null;
}
/* ---------- taps ---------- */
const checked = attr => [...document.querySelectorAll(`[${attr}]`)].filter(x => x.checked).map(x => x.getAttribute(attr));
const SXH = {
  sxTab: d => { U.sxTab = d.v; rerender(); },
  sxP: d => openModal({ t: 'sxP', p: d.p }),
  sxRec: d => openModal({ t: 'sxRec', p: d.p || (U.modal && U.modal.t === 'sxP' ? U.modal.p : ''), back: U.modal && U.modal.t === 'sxP' ? U.modal.p : '' }),
  sxRecSave: async () => { const M = U.modal; const r = await act('sx.rec', { pid: val('sxr-p'), ev: val('sxr-e'), val: val('sxr-v'), date: val('sxr-d'), note: val('sxr-n') }, { keep: !!M.back }); if (r && M.back) { U.modal = { t: 'sxP', p: M.back }; rerender(); } },
  sxRecDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.recDel', { id: d.id }); },
  sxLvSave: () => act('sx.level', { pid: U.modal.p, lv: val('sx-lv'), date: val('sx-lvd') }, { keep: true }),
  sxProfSave: () => { const p = player(U.modal.p), X = SXC(SPK(p.batch)), prof = {}; X.prof.forEach(([key]) => { prof[key] = val('sx-x-' + key); }); return act('sx.profile', { pid: p.id, pos: X.pos.length ? val('sx-pos') : undefined, reg: val('sx-reg'), prof }, { keep: true }); },
  sxVidAdd: () => act('sx.video', { pid: U.modal.p, url: val('sx-vu'), title: val('sx-vt') }, { keep: true }),
  sxVidDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.videoDel', { pid: U.modal.p, id: d.id }, { keep: true }); },
  sxCert: d => openModal({ t: 'sxCert', p: d.p }),
  sxGrade: d => openModal({ t: 'sxGrade', g: d.g || '', ready: !!d.ready }),
  sxGradeSave: () => { const g = U.modal.g ? SXD().gradings.find(x => x.id === U.modal.g) : null; return act('sx.grading', { id: U.modal.g || '', bid: g ? g.bid : U.sxB, title: val('sxg-t'), date: val('sxg-d'), cands: checked('data-sxc') }); },
  sxGradeDel: async (d, a) => { if (!armed(a, 'Tap again to delete')) return; await act('sx.gradingDel', { id: U.modal.g }); },
  sxGradeRes: d => openModal({ t: 'sxGradeRes', g: d.g }),
  sxGradeResSave: () => { const res = {}; document.querySelectorAll('[data-sxr]').forEach(s => { res[s.dataset.sxr] = s.value; }); return act('sx.gradingResult', { id: U.modal.g, res }); },
  sxLad: () => openModal({ t: 'sxLad' }),
  sxLadSave: () => act('sx.ladder', { bid: U.sxB, w: val('sxl-w'), l: val('sxl-l'), score: val('sxl-s'), date: val('sxl-d') }),
  sxTrial: d => openModal({ t: 'sxTrial', t2: d.t || '' }),
  sxTrialSave: () => act('sx.trial', { id: U.modal.t2 || '', title: val('sxt-t'), date: val('sxt-d'), spots: val('sxt-s'), note: val('sxt-n'), cands: checked('data-sxc') }),
  sxTrialDel: async (d, a) => { if (!armed(a, 'Tap again to delete')) return; await act('sx.trialDel', { id: U.modal.t2 }); },
  sxTrialScore: d => openModal({ t: 'sxTrialScore', t2: d.t }),
  sxTrialScoreSave: () => { const rate = {}; document.querySelectorAll('[data-sxrate]').forEach(i => { if (i.value.trim() !== '') rate[i.dataset.sxrate] = i.value; }); return act('sx.trialScore', { id: U.modal.t2, rate, picked: checked('data-sxpick'), done: !!($('#sxt-done') || {}).checked }); },
  sxStats: d => openModal({ t: 'sxStats', m: d.m }),
  sxStatsSave: () => { let t; B.tournaments.forEach(x => { if (x.matches.some(y => y.id === U.modal.m)) t = x; }); const stats = {}; document.querySelectorAll('[data-sxst]').forEach(i => { if (i.value.trim() === '') return; (stats[i.dataset.sxst] = stats[i.dataset.sxst] || {})[i.dataset.k] = i.value.trim(); }); return act('match.stats', { tid: t.id, mid: U.modal.m, stats }); }
};
document.addEventListener('change', e => { const t = e.target; if (t.id === 'sxB') { U.sxB = t.value; rerender(); } if (t.id === 'sxEv') { U.sxEv = t.value; rerender(); } if (t.id === 'sxr-e' && U.modal) { U.modal.ev = t.value; const keep = { p: val('sxr-p'), v: val('sxr-v'), d: val('sxr-d'), n: val('sxr-n') }; U.modal.p = U.modal.p || ''; rerender(); const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = v; }; set('sxr-p', keep.p); set('sxr-v', keep.v); set('sxr-d', keep.d); set('sxr-n', keep.n); } });
})();
