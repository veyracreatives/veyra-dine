
/* ---------- sport records (1.12.0): levels/belts, gradings, personal bests, fitness, weight, ladder, trials, match stats ---------- */
const SXD = () => (B && B.sx) || { prof: {}, best: {}, recs: [], stats: {}, wl: {}, age: {}, ladders: {}, ladderLog: [], gradings: [], trials: [], ready: [] };
const SXC = k => C.sxOf(k);
const sxProf = pid => SXD().prof[pid] || { lv: 0, hist: [], vids: [], pos: '', reg: '', x: {} };
const SXAC = () => ({ sx: { routes: SXD().routes || [] } });
const sxEvents = k => C.sxEvents(k, SXAC());
const sxEvGroups = (k, evs) => [['Sport', SXC(k).ev], ['Routes', evs.filter(x => x[0].startsWith('rt_'))], ['Fitness tests', C.FITNESS], ['Body', evs.filter(x => x[0] === 'wt')]].filter(g => g[1].length);
const bestWord = o => o.dir === 'sum' ? `Total of ${o.n} entr${o.n > 1 ? 'ies' : 'y'}` : o.dir === 'none' ? 'Latest ' + T.short(o.lastDate) : 'Best on ' + T.short(o.bestDate);
const ratingOf = (X, best) => X.rating && best[X.rating] ? C.fmtVal('n', best[X.rating].last) : '';
const UNIT_PH = { m: 'metres, e.g. 4.25', cm: 'cm', kmh: 'km/h', kg: 'kg', km: 'km, e.g. 24.5', w: 'watts, e.g. 180', h: 'hours, e.g. 1.5', pct: 'percent, e.g. 64.5', fr: 'grade, e.g. 6a+', vg: 'grade, e.g. V3', lvl: 'e.g. 8.5', n: 'number', pts: 'score' };
const fmtV = (unit, v) => esc(C.fmtVal(unit, v));
const lvName = (k, lv) => SXC(k).lv[lv || 0] || SXC(k).lv[0];
const sxPool = () => B.players.filter(p => B.me.role !== 'coach' || B.myBatches.includes(p.batch));
const sxBatches = () => B.batches.filter(b => B.me.role !== 'coach' || B.myBatches.includes(b.id));
const trend = o => o.prev == null || o.dir === 'none' || o.dir === 'sum' ? '' : o.last === o.prev ? '<span class="faint">=</span>' : ((o.dir === 'low') === (o.last < o.prev) ? '<span class="sx-up" title="Better than last time">▲</span>' : '<span class="sx-down" title="Not as good as last time">▼</span>');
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
  const b = batch(U.sxB), k = SPK(b.id), S = SPB(b.id), X = SXC(k), tabs = [['squad', 'Squad'], ['levels', X.lw === 'Belt' ? 'Belts & gradings' : X.lw + 's & gradings'], ['records', 'Records & fitness']].concat(X.ladder ? [['ladder', 'Ladder']] : []).concat(X.scorecard ? [['rounds', 'Scorecards']] : []).concat(X.routes ? [['routes', 'Routes']] : []).concat(C.ASSETS[k] ? [['gear', C.ASSETS[k].many]] : []).concat([['trials', 'Trials']]);
  if (!tabs.some(t => t[0] === U.sxTab)) U.sxTab = 'squad';
  const head = `<div class="page-head"><div><h2>Sport records</h2><p>${X.lw === 'Belt' ? 'Belts' : X.lw + 's'}, personal bests, fitness tests, match stats and team trials. Parents see their child's records in their app.</p></div></div>
  <div class="sx-bar"><label class="field" for="sxB" style="min-width:0"><span>Batch</span><select class="select" id="sxB">${bs.map(x => `<option value="${x.id}" ${x.id === b.id ? 'selected' : ''}>${esc(x.name)} · ${esc(C.spName(ACX(), SPK(x.id)))}</option>`).join('')}</select></label>
  <div class="seg sx-tabs" role="group" aria-label="Section">${tabs.map(([v, l]) => `<button type="button" data-act="sxTab" data-v="${v}" aria-pressed="${U.sxTab === v}">${l}</button>`).join('')}</div></div>`;
  const ps = B.players.filter(p => p.batch === b.id);
  const body = { squad: sxSquad, levels: sxLevels, records: sxRecords, ladder: sxLadder, trials: sxTrials, rounds: sxRounds, routes: sxRoutes, gear: sxGear }[U.sxTab](b, k, S, X, ps);
  return head + body;
}
function sxSquad(b, k, S, X, ps) {
  if (!ps.length) return `<div class="card"><div class="card-b">${empty('players', 'No players in this batch yet.')}</div></div>`;
  const D = SXD(), lad = D.ladders[b.id] || [];
  return `<div class="card"><div class="card-h"><div><h3>${esc(b.name)}</h3><div class="sub">${S.em || ''} ${esc(S.name)} · ${ps.length} players · tap a player for the full record</div></div></div>
  <div class="list sx-l">${ps.map(p => { const pr = sxProf(p.id), best = D.best[p.id] || {}, bits = [D.age[p.id], pr.pos].filter(Boolean);
    const key = ratingOf(X, best) ? `${X.rl} ${ratingOf(X, best)}${X.ladder && lad.includes(p.id) ? ` · Ladder #${lad.indexOf(p.id) + 1}` : ''}` : X.ladder && lad.includes(p.id) ? `Ladder #${lad.indexOf(p.id) + 1} · ${D.wl[p.id].w}W ${D.wl[p.id].l}L` : (() => { const e = X.ev.find(x => best[x[0]]); return e ? `${e[1].replace(/ \(.*\)$/, '')}: ${C.fmtVal(e[2], best[e[0]].best)}` : ''; })();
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
  const e = evs.find(x => x[0] === U.sxEv), rows = ps.map(p => ({ p, o: (D.best[p.id] || {})[e[0]] })).filter(x => x.o).sort((a, c) => e[3] === 'low' ? a.o.best - c.o.best : e[3] === 'none' ? 0 : c.o.best - a.o.best);
  const recent = D.recs.filter(r => ps.some(p => p.id === r.pid)).sort((a, c) => c.date < a.date ? -1 : c.date > a.date ? 1 : c.at - a.at).slice(0, 12);
  return `<div class="card"><div class="card-h"><div><h3>Leaderboard</h3><div class="sub">${e[3] === 'sum' ? 'Total' : e[3] === 'none' ? 'Latest' : 'Best'} ${e[3] === 'low' && e[2] === 'time' ? '(fastest)' : e[3] === 'low' ? '(lowest)' : ''} for each player in ${esc(b.name)}</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxRec">${ic('plus')}Add a result</button></div>
  <div class="card-b" style="padding-bottom:0"><label class="field" for="sxEv"><span>Event or test</span><select class="select" id="sxEv">${sxEvGroups(k, evs).map(([gl, list]) => `<optgroup label="${gl}">${list.map(x => `<option value="${x[0]}" ${x[0] === e[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</optgroup>`).join('')}</select></label></div>
  <div class="list sx-l">${rows.length ? rows.map((x, i) => `<div class="row"><span class="sx-rank tnum">${e[3] === 'none' ? '' : i + 1}</span><div class="who grow">${jersey(x.p)}<div><b>${esc(x.p.name)}</b><small>${bestWord(x.o)}${x.o.dir === 'sum' ? '' : ` · ${x.o.n} result${x.o.n > 1 ? 's' : ''}`}${e[0] === 'wt' && C.weightCat(k, x.o.last) ? ' · ' + esc(C.weightCat(k, x.o.last)) : ''}</small></div></div><b class="tnum">${fmtV(e[2], e[3] === 'none' ? x.o.last : x.o.best)}</b>${trend(x.o)}</div>`).join('') : `<div class="card-b">${empty('chart', 'No results for this yet. Add one after a session or test day.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>Latest results</h3></div><div class="list sx-l">${recent.length ? recent.map(r => { const p = player(r.pid), ev = C.sxEvent(k, r.ev, SXAC()) || ['', r.ev, 'n']; return `<div class="row"><div class="grow"><b>${esc(p ? p.name : '')}</b><small>${esc(ev[1])} · ${T.short(r.date)} · ${esc(r.by)}${r.note ? ' · ' + esc(r.note) : ''}</small></div><b class="tnum">${fmtV(ev[2], r.val)}</b><button class="btn btn-quiet btn-sm" type="button" data-act="sxRecDel" data-id="${r.id}" aria-label="Remove">${ic('x')}</button></div>`; }).join('') : `<div class="card-b"><p class="faint">Nothing yet.</p></div>`}</div></div>`;
}
function sxLadder(b, k, S, X, ps) {
  const D = SXD(), L = (D.ladders[b.id] || []).map(player).filter(Boolean), log = D.ladderLog.filter(x => x.bid === b.id).slice(0, 10);
  return `<div class="grid g2 sx-g"><div class="card"><div class="card-h"><div><h3>Ranking ladder</h3><div class="sub">Win against a player above you and you take their place.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxLad">${ic('plus')}Add result</button></div>
  <div class="list sx-l">${L.length ? L.map((p, i) => `<div class="row"><span class="sx-rank tnum">${i + 1}</span><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${D.wl[p.id].w} won · ${D.wl[p.id].l} lost</small></div></div>${i === 0 ? '<span class="pill p-ok plain">Top</span>' : ''}</div>`).join('') : `<div class="card-b">${empty('trophy', 'No players yet.')}</div>`}</div></div>
  <div class="card"><div class="card-h"><h3>Recent ladder matches</h3></div><div class="list sx-l">${log.length ? log.map((x, i) => `<div class="row"><div class="grow"><b>${esc((player(x.w) || {}).name || '')} beat ${esc((player(x.l) || {}).name || '')}</b><small>${T.short(x.date)}${x.score ? ' · ' + esc(x.score) : ''} · ${esc(x.by)}</small></div>${i === 0 ? `<button class="btn btn-quiet btn-sm" type="button" data-act="sxLadDel" data-id="${x.id}" title="Entered by mistake? Remove it and the ladder goes back">Remove</button>` : ''}</div>`).join('') : `<div class="card-b"><p class="faint">No ladder matches yet.</p></div>`}</div></div></div>`;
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
  const sportEv = X.ev.concat(sxEvents(k).filter(e => e[0].startsWith('rt_'))).filter(e => best[e[0]]), fit = C.FITNESS.filter(e => best[e[0]]), trials = D.trials.filter(t => t.cands.includes(p.id));
  const facts = [['Age group', D.age[p.id]], [X.pos.length ? 'Position / event' : '', pr.pos]].concat(X.prof.map(([key, label, opts]) => [label, (pr.x || {})[opts === 'P' ? key + 'N' : key]])).concat([[X.reg, pr.reg]]).filter(x => x[0] && x[1]);
  const evRow = e => { const o = best[e[0]]; return `<div class="row"><div class="grow"><b>${esc(e[1])}</b><small>${o.dir === 'none' || o.dir === 'sum' ? bestWord(o) : `Best on ${T.short(o.bestDate)}${o.n > 1 ? ` · latest ${C.fmtVal(e[2], o.last)}` : ''}`}</small></div><b class="tnum">${fmtV(e[2], o.dir === 'none' ? o.last : o.best)}</b>${trend(o)}</div>`; };
  return `<div class="card glow sx-parent"><div class="card-h"><div><h3>${SPB(p.batch).em || ''} ${esc(C.spName(ACX(), k))} record</h3><div class="sub">${esc(batch(p.batch).name)}</div></div><button class="btn btn-ghost btn-sm" type="button" data-act="sxCert" data-p="${p.id}">${ic('down')}Certificate</button></div>
  <div class="card-b" style="display:grid;gap:14px"><div class="sx-belt"><span class="label">${X.lw}</span><b class="disp">${esc(lvName(k, pr.lv))}</b><div class="sx-steps">${X.lv.map((l, i) => `<i class="${i <= (pr.lv || 0) ? 'on' : ''}" title="${esc(l)}"></i>`).join('')}</div>${pr.hist[0] ? `<small class="faint">Since ${T.full(pr.hist[0].date)} · ${esc(pr.hist[0].by)}</small>` : ''}</div>
  ${grade ? `<div class="note">${ic('calendar')}<span><b>${esc(grade.title)}</b> on ${T.full(grade.date)}. ${esc(first(p.name))} is taking part.</span></div>` : ''}
  ${X.ladder && lad.includes(p.id) ? `<div class="kpis sx-k"><div class="card kpi"><span class="label">Ladder rank</span><span class="v tnum">#${lad.indexOf(p.id) + 1}<small> of ${lad.length}</small></span></div><div class="card kpi"><span class="label">Won · lost</span><span class="v tnum">${wl.w} · ${wl.l}</span></div>${ratingOf(X, best) ? `<div class="card kpi"><span class="label">${esc(X.rl)}</span><span class="v tnum">${ratingOf(X, best)}</span></div>` : ''}</div>` : ratingOf(X, best) ? `<div class="kpis sx-k"><div class="card kpi"><span class="label">${esc(X.rl)}</span><span class="v tnum">${ratingOf(X, best)}</span></div></div>` : ''}
  ${sxHours(X, best)}${sxMine(p)}${X.scorecard ? sxLastRound(p.id) : ''}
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
    <div class="grid g2">${X.pos.length ? SEL('sx-pos', 'Position / event', [['', 'Not set']].concat(X.pos.map(x => [x, x])), pr.pos) : ''}${X.prof.map(([key, label, opts]) => opts === 'P' ? SEL('sx-x-' + key, label, [['', 'Not set']].concat(B.players.filter(q => q.batch === p.batch && q.id !== p.id).map(q => [q.id, q.name])), (pr.x || {})[key] || '') : opts ? SEL('sx-x-' + key, label, [['', 'Not set']].concat(opts.map(x => [x, x])), (pr.x || {})[key] || '') : F('sx-x-' + key, label, (pr.x || {})[key] || '')).join('')}${F('sx-reg', X.reg, pr.reg, { ph: 'Registration number' })}</div>
    <button class="btn btn-ghost btn-sm" type="button" data-act="sxProfSave" style="justify-self:start">${ic('ok')}Save profile</button>
    <div class="divider"></div><div class="between"><span class="label">Records and personal bests</span><button class="btn btn-quiet btn-sm" type="button" data-act="sxRec" data-p="${p.id}">${ic('plus')}Add</button></div>
    ${evs.length ? `<div class="list sx-l sx-mini">${evs.map(e => { const o = best[e[0]]; return `<div class="row"><div class="grow"><b>${esc(e[1])}</b><small>${o.dir === 'sum' ? bestWord(o) : `${o.n} result${o.n > 1 ? 's' : ''} · latest ${C.fmtVal(e[2], o.last)}`}</small></div><b class="tnum">${fmtV(e[2], o.dir === 'none' ? o.last : o.best)}</b>${trend(o)}</div>`; }).join('')}</div>` : '<p class="faint">No results yet.</p>'}
    ${sxHours(X, best)}${X.scorecard ? `<div class="between"><span class="label">Golf rounds</span><button class="btn btn-quiet btn-sm" type="button" data-act="sxCard" data-p="${p.id}">${ic('plus')}Scorecard</button></div>${sxLastRound(p.id)}` : ''}${sxMine(p, true)}
    ${latestWt(p.id) && C.weightCat(k, latestWt(p.id)) ? `<p class="faint" style="font-size:13px">Weight category: ${esc(C.weightCat(k, latestWt(p.id)))}</p>` : ''}
    ${st && st.mp ? `<div class="divider"></div><span class="label">Match stats</span><p style="font-size:14px">${esc(statLine(k, st))}</p>` : ''}${X.ladder ? `<p class="faint" style="font-size:13px">Ladder and match record: ${wl.w} won, ${wl.l} lost</p>` : ''}
    <div class="divider"></div><span class="label">Video links for the parent</span>
    ${pr.vids.length ? `<div class="list sx-l sx-mini">${pr.vids.map(v => `<div class="row"><a class="grow" href="${esc(v.url)}" target="_blank" rel="noopener"><b>${esc(v.title)}</b><small>${T.short(v.date)} · ${esc(v.by)}</small></a><button class="btn btn-quiet btn-sm" type="button" data-act="sxVidDel" data-id="${v.id}" aria-label="Remove">${ic('x')}</button></div>`).join('')}</div>` : ''}
    <div class="grid g2">${F('sx-vu', 'Link (YouTube, Google Drive)', '', { ph: 'https://' })}${F('sx-vt', 'Title', '', { ph: 'e.g. Cover drive in the nets' })}</div><button class="btn btn-ghost btn-sm" type="button" data-act="sxVidAdd" style="justify-self:start">${ic('plus')}Share video link</button>
    <p class="faint" style="font-size:12.5px">Videos stay on YouTube or Drive. Only the link is saved here.</p>`;
    return { title: 'Sport record', h, foot: `<button class="btn btn-ghost" type="button" data-act="sxCert" data-p="${p.id}">${ic('down')}Certificate</button><button class="btn btn-primary" type="button" data-act="close">Done</button>`, wide: true }; }
  if (m.t === 'sxRec') { const pool = m.p ? [player(m.p)] : B.players.filter(p => p.batch === U.sxB); const k = SPK((pool[0] || {}).batch || U.sxB), evs = sxEvents(k), ev = m.ev || U.sxEv || evs[0][0], e = evs.find(x => x[0] === ev) || evs[0];
    const h = `${SEL('sxr-p', 'Player', pool.map(p => [p.id, p.name]), m.p || '')}<label class="field" for="sxr-e"><span>Event or test</span><select class="select" id="sxr-e">${sxEvGroups(k, evs).map(([gl, list]) => `<optgroup label="${gl}">${list.map(x => `<option value="${x[0]}" ${x[0] === e[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="grid g2">${F('sxr-v', 'Result', '', { im: 'decimal', ph: e[2] === 'time' ? 'e.g. 32.45 or 1:05.20' : UNIT_PH[e[2]] || '', im: C.GRADES[e[2]] ? 'text' : 'decimal' })}${F('sxr-d', 'Date', B.today, { type: 'date' })}</div>${F('sxr-n', e[0] === 'wt' ? 'Diet or note (optional)' : 'Note (optional)', '', { ph: e[0] === 'wt' ? 'e.g. cutting for 44 kg, less rice at night' : e[3] === 'sum' ? 'e.g. morning session, route or asanas covered' : C.GRADES[e[2]] ? 'e.g. route name, wall 2' : 'e.g. district meet, heat 2' })}`;
    return { title: 'Add a result', h, foot: btns('Cancel', 'Save result', 'sxRecSave', 'ok') }; }
  if (m.t === 'sxGrade') { const g = m.g ? D.gradings.find(x => x.id === m.g) : null, b = batch(g ? g.bid : U.sxB), k = SPK(b.id), X = SXC(k), ps = B.players.filter(p => p.batch === b.id);
    const sel = g ? g.cands : m.ready ? D.ready.filter(r => ps.some(p => p.id === r.pid)).map(r => r.pid) : [];
    const h = `<div class="grid g2">${F('sxg-t', 'Name', g ? g.title : `${X.lw} test`, { ph: 'e.g. Yellow belt grading' })}${F('sxg-d', 'Date', g ? g.date : T.add(B.today, 14), { type: 'date' })}</div><span class="label">Who is taking it (${esc(b.name)})</span>
    <div class="sx-checks">${ps.map(p => `<label class="check"><input type="checkbox" data-sxc="${p.id}" ${sel.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)} <small class="faint">${esc(lvName(k, sxProf(p.id).lv))}</small></span></label>`).join('')}</div><div class="note">${ic('bell')}<span>Their parents get the date in the app.</span></div>`;
    return { title: g ? 'Edit grading' : 'Plan a grading', h, foot: `${g && role !== 'coach' ? `<button class="btn btn-quiet" type="button" data-act="sxGradeDel" style="margin-right:auto">Delete</button>` : ''}${btns('Cancel', 'Save', 'sxGradeSave', 'ok')}` }; }
  if (m.t === 'sxGradeRes') { const g = D.gradings.find(x => x.id === m.g), k = g.sport, X = SXC(k);
    const h = `<p class="muted">${esc(g.title)} · ${T.full(g.date)}</p><div class="list sx-l sx-mini">${g.cands.map(pid => { const p = player(pid); if (!p) return ''; const v = g.res[pid] || ''; return `<div class="row"><div class="grow"><b>${esc(p.name)}</b><small>${esc(lvName(k, sxProf(pid).lv))}${v === 'pass' ? '' : ' → ' + esc(lvName(k, (sxProf(pid).lv || 0) + 1))}</small></div><select class="select sx-res" data-sxr="${pid}" aria-label="Result for ${esc(p.name)}">${[['', 'Not marked'], ['pass', 'Passed'], ['fail', 'Not yet']].map(([a, l]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`; }).join('')}</div><div class="note">${ic('star')}<span>Passed players move up one ${X.lw.toLowerCase()} and get a certificate in their parent's app. Marked Passed by mistake? Change it back and their ${X.lw.toLowerCase()} goes back too.</span></div>`;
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
    const h = `<div class="cert printable"><div class="hstack" style="justify-content:center">${brandMark()}<b class="mono" style="font-size:11px;letter-spacing:.14em">${esc(B.academy.name.toUpperCase())}</b></div><span class="label">${esc(C.spName(ACX(), k))} · ${X.lw} certificate</span><h2 class="disp" style="font-size:38px">${esc(p.name)}</h2><p class="muted">has reached</p><div class="cert-score">${esc(lvName(k, pr.lv))}</div><p class="muted">${h0 ? T.full(h0.date) : T.full(B.today)} · ${esc(batch(p.batch).name)}</p><div class="cert-sign"><span>${esc(coachName(batch(p.batch)))}<small>Coach</small></span><span>${esc(B.academy.name)}<small>Academy</small></span></div></div>`;
    return { title: 'Certificate', h, foot: `<button class="btn btn-ghost" type="button" data-act="close">Close</button><button class="btn btn-primary" type="button" data-act="print">${ic('down')}Print or save PDF</button>`, wide: true }; }
  return sxModal2(m);
}
/* ---------- 1.14.0: hours goals, golf scorecards, cycling routes, horses / bikes / safety gear ---------- */
const sxHours = (X, best) => { const H = X.hours; if (!H) return ''; const o = best[H.ev], t = o ? o.best : 0, pct = Math.min(100, Math.round(t / H.goal * 100));
  return `<div class="sx-hours"><div class="between"><span class="label">${esc(H.label)}</span><b class="tnum">${t} of ${H.goal} h</b></div><div class="sx-meter"><i style="--w:${pct}%"></i></div><small class="faint">${t >= H.goal ? 'Goal reached' : `${Math.round((H.goal - t) * 10) / 10} h to go`}${o ? ` · last logged ${T.short(o.lastDate)}` : ''}</small></div>`; };
const assetDue = a => { const seen = {}, out = []; (a.logs || []).forEach(l => { if (seen[l.type] || l.type === 'Injury or rest') return; seen[l.type] = 1; if (l.next) out.push([l.next, l.type]); }); return out.sort((x, y) => x[0] < y[0] ? -1 : 1)[0] || null; };
const assetPill = a => { if (a.off) return '<span class="pill">Retired</span>'; if (a.rest && a.rest >= B.today) return `<span class="pill p-warn">Resting till ${T.short(a.rest)}</span>`; const d = assetDue(a); return d ? (d[0] < B.today ? `<span class="pill p-bad">${esc(d[1])} overdue</span>` : d[0] <= T.add(B.today, 7) ? `<span class="pill p-warn">${esc(d[1])} ${T.short(d[0])}</span>` : `<span class="pill p-ok plain">OK till ${T.short(d[0])}</span>`) : '<span class="pill p-brand plain">No log yet</span>'; };
// the horse / bike / gear a player uses (parent view and player pop-up)
function sxMine(p, staff) {
  const mine = (SXD().assets || []).filter(a => a.pid === p.id && !a.off); if (!mine.length) return '';
  return mine.map(a => { const A = C.ASSETS[a.sport] || {}, info = (A.info || []).map(([key, l]) => (a.info || {})[key] ? `${l.replace(/ \(.*\)$/, '').replace(/,.*$/, '')}: ${a.info[key]}` : '').filter(Boolean), last = (a.logs || [])[0], d = assetDue(a);
    return `<div class="sx-asset"><div class="between"><div><span class="label">${esc(A.one || '')}</span><b class="disp" style="font-size:20px;display:block">${esc(a.name)}</b></div>${assetPill(a)}</div>${info.length ? `<small class="faint">${esc(info.join(' · '))}</small>` : ''}
    ${last ? `<small style="display:block">Last: ${esc(last.type)} on ${T.short(last.date)}${d ? ` · next ${esc(d[1].toLowerCase())} ${T.short(d[0])}` : ''}</small>` : ''}${staff ? `<button class="btn btn-quiet btn-sm" type="button" data-act="sxAsset" data-id="${a.id}" style="justify-self:start">Open ${esc((A.one || '').toLowerCase())} log</button>` : ''}</div>`; }).join('');
}
const cardHtml = c => { const n = c.s.length, tp = c.par.reduce((t, x) => t + x, 0), ts = c.s.reduce((t, x) => t + x, 0), cls = (s, par) => s <= par - 2 ? 'eg' : s === par - 1 ? 'bi' : s === par ? '' : s === par + 1 ? 'bo' : 'db';
  return `<div class="sx-card-wrap"><table class="sx-card tnum"><tr><th>Hole</th>${c.s.map((_, i) => `<th>${i + 1}</th>`).join('')}<th>Total</th></tr><tr><td>Par</td>${c.par.map(x => `<td>${x}</td>`).join('')}<td>${tp}</td></tr><tr><td>Score</td>${c.s.map((x, i) => `<td><span class="${cls(x, c.par[i])}">${x}</span></td>`).join('')}<td><b>${ts}</b></td></tr></table></div><small class="faint">${esc(c.course)} · ${n} holes · ${ts - tp >= 0 ? '+' : ''}${ts - tp} to par</small>`; };
function sxLastRound(pid) { const r = SXD().recs.filter(x => x.pid === pid && x.card).sort((a, b) => a.date < b.date ? 1 : -1)[0]; return r ? `<div class="sx-last"><span class="label">Last round · ${T.full(r.date)}</span>${cardHtml(r.card)}</div>` : ''; }
function sxRounds(b, k, S, X, ps) {
  const D = SXD(), rounds = D.recs.filter(r => r.card && ps.some(p => p.id === r.pid)).sort((a, c) => a.date < c.date ? 1 : -1).slice(0, 8);
  const rows = ps.map(p => ({ p, b: D.best[p.id] || {} })).sort((a, c) => ((a.b.hcp || {}).last ?? 99) - ((c.b.hcp || {}).last ?? 99));
  return `<div class="grid g2 sx-g"><div class="card"><div class="card-h"><div><h3>Handicaps</h3><div class="sub">Worked out from each player's last 20 scorecards (best 40%, World Handicap style). 3 rounds needed.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxCard">${ic('plus')}New scorecard</button></div>
  <div class="list sx-l">${rows.map(({ p, b: o }) => `<button type="button" class="row sx-row" data-act="sxP" data-p="${p.id}"><div class="who grow">${jersey(p)}<div><b>${esc(p.name)}</b><small>${o.g18 ? `Best 18: ${o.g18.best}` : ''}${o.g18 && o.g9 ? ' · ' : ''}${o.g9 ? `Best 9: ${o.g9.best}` : ''}${!o.g18 && !o.g9 ? 'No rounds yet' : ''}</small></div></div><span class="pill ${o.hcp ? 'p-brand' : ''} plain tnum">${o.hcp ? 'HCP ' + o.hcp.last : 'No handicap'}</span></button>`).join('')}</div></div>
  <div class="card"><div class="card-h"><h3>Recent rounds</h3></div><div class="list sx-l">${rounds.length ? rounds.map(r => { const p = player(r.pid), tp = r.card.par.reduce((t, x) => t + x, 0); return `<button type="button" class="row sx-row" data-act="sxCardView" data-id="${r.id}"><div class="grow"><b>${esc(p ? p.name : '')} · ${r.val}</b><small>${esc(r.card.course)} · ${r.card.s.length} holes · ${T.short(r.date)}</small></div><span class="pill plain tnum ${r.val - tp <= 0 ? 'p-ok' : ''}">${r.val - tp >= 0 ? '+' : ''}${r.val - tp}</span></button>`; }).join('') : `<div class="card-b">${empty('trophy', 'No scorecards yet. Fill one hole by hole after a round.')}</div>`}</div></div></div>`;
}
function sxRoutes(b, k, S, X, ps) {
  const D = SXD(), rts = (D.routes || []).filter(r => r.sport === k);
  return `<div class="card"><div class="card-h"><div><h3>Routes and route records</h3><div class="sub">Add the routes your riders train on. Each route keeps its own fastest times.</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxRoute">${ic('plus')}Add route</button></div>
  <div class="list sx-l">${rts.length ? rts.map(r => { const ev = 'rt_' + r.id, top = ps.map(p => ({ p, o: (D.best[p.id] || {})[ev] })).filter(x => x.o).sort((a, c) => a.o.best - c.o.best).slice(0, 3);
    return `<div class="row"><div class="grow"><b>${esc(r.name)} · ${r.km} km</b><small>${top.length ? top.map((x, i) => `${i + 1}. ${esc(x.p.name)} ${esc(C.fmtVal('time', x.o.best))}`).join(' · ') : 'No times yet'}${r.note ? ' · ' + esc(r.note) : ''}</small></div><div class="hstack"><button class="btn btn-ghost btn-sm" type="button" data-act="sxRec" data-ev="${ev}">${ic('plus')}Time</button>${B.me.role !== 'coach' ? `<button class="btn btn-quiet btn-sm" type="button" data-act="sxRouteDel" data-id="${r.id}" aria-label="Remove route">${ic('x')}</button>` : ''}</div></div>`; }).join('') : `<div class="card-b">${empty('pin', 'No routes yet. Add a loop you ride often, for example Palm Beach Road, 18 km.')}</div>`}</div></div>`;
}
function sxGear(b, k) {
  const A = C.ASSETS[k], list = (SXD().assets || []).filter(a => a.sport === k).sort((a, c) => (a.off - c.off) || a.name.localeCompare(c.name));
  const due = list.filter(a => !a.off && assetDue(a) && assetDue(a)[0] <= T.add(B.today, 7));
  return `${due.length ? `<div class="note">${ic('bell')}<span><b>${due.length} due this week:</b> ${due.map(a => { const d = assetDue(a); return `${esc(a.name)} (${esc(d[1].replace(/ \(.*\)$/, '').toLowerCase())}${d[0] < B.today ? ' overdue' : ' ' + T.short(d[0])})`; }).join(', ')}</span></div>` : ''}
  <div class="card"><div class="card-h"><div><h3>${esc(A.many)}</h3><div class="sub">${A.one === 'Horse' ? 'Every horse, its usual rider, and its vet, farrier and feed log. Resting horses are marked so nobody books them.' : A.one === 'Bike' ? 'Academy and rider bikes with bike fit numbers and a service log.' : 'Ropes, harnesses, helmets and belay devices with an inspection log. Retire anything that held a big fall.'}</div></div><button class="btn btn-primary btn-sm" type="button" data-act="sxAsset" data-sport="${k}">${ic('plus')}Add ${esc(A.one.toLowerCase())}</button></div>
  <div class="list sx-l">${list.length ? list.map(a => { const r = a.pid ? player(a.pid) : null, last = (a.logs || [])[0];
    return `<button type="button" class="row sx-row" data-act="sxAsset" data-id="${a.id}"><div class="grow"><b>${esc(a.name)}</b><small>${r ? esc(A.rider) + ': ' + esc(r.name) : A.rider === 'Given to' ? 'In the gear room' : 'No rider yet'}${last ? ` · last ${esc(last.type.toLowerCase())} ${T.short(last.date)}` : ''}</small></div>${assetPill(a)}</button>`; }).join('') : `<div class="card-b">${empty('star', `No ${A.many.toLowerCase()} added yet.`)}</div>`}</div></div>`;
}
function sxModal2(m) {
  const D = SXD(), role = B.me.role;
  if (m.t === 'sxAsset') { const a = m.id ? (D.assets || []).find(x => x.id === m.id) : null, k = a ? a.sport : m.sport, A = C.ASSETS[k];
    const riders = B.players.filter(p => SPK(p.batch) === k), info = (a && a.info) || {};
    const h = `${F('as-n', 'Name', a ? a.name : '', { ph: A.one === 'Horse' ? 'e.g. Sultan' : A.one === 'Bike' ? 'e.g. Academy bike 3 or rider name' : 'e.g. Rope 4 (60 m)' })}<div class="grid g2">${A.info.map(([key, l]) => F('as-' + key, l, info[key] || '')).join('')}</div>
    ${SEL('as-r', A.rider, [['', A.rider === 'Given to' ? 'Gear room' : 'Nobody yet']].concat(riders.map(p => [p.id, `${p.name} · ${batch(p.batch).name}`])), a ? a.pid : '')}
    ${a ? `<label class="check"><input type="checkbox" id="as-off" ${a.off ? 'checked' : ''}><span>Retired (kept in the list, not given out)</span></label>
    <div class="divider"></div><div class="between"><span class="label">Log</span><button class="btn btn-ghost btn-sm" type="button" data-act="sxALog">${ic('plus')}Add to log</button></div>
    ${a.rest && a.rest >= B.today ? `<div class="note">${ic('bell')}<span>Resting till ${T.full(a.rest)}.</span></div>` : ''}
    <div class="list sx-l sx-mini">${(a.logs || []).length ? a.logs.slice(0, 20).map(l => `<div class="row"><div class="grow"><b>${esc(l.type)}</b><small>${T.short(l.date)} · ${esc(l.by)}${l.next ? ' · next ' + T.short(l.next) : ''}${l.note ? ' · ' + esc(l.note) : ''}</small></div><button class="btn btn-quiet btn-sm" type="button" data-act="sxALogDel" data-id="${l.id}" aria-label="Remove">${ic('x')}</button></div>`).join('') : '<p class="faint">Nothing logged yet.</p>'}</div>` : ''}`;
    return { title: a ? a.name : 'Add ' + A.one.toLowerCase(), h, foot: `${a && role !== 'coach' ? `<button class="btn btn-quiet" type="button" data-act="sxAssetDel" style="margin-right:auto">Delete</button>` : ''}${btns('Cancel', 'Save', 'sxAssetSave', 'ok')}`, wide: !!a }; }
  if (m.t === 'sxALog') { const a = (D.assets || []).find(x => x.id === m.id), A = C.ASSETS[a.sport];
    const h = `<p class="muted">${esc(A.one)}: ${esc(a.name)}</p>${SEL('al-t', 'What was done', A.logs.map(x => [x, x]), m.type || A.logs[0])}<div class="grid g2">${F('al-d', 'Date', B.today, { type: 'date' })}${F('al-x', 'Next due (optional)', '', { type: 'date' })}</div>${F('al-n', 'Note (optional)', '', { ph: A.one === 'Horse' ? 'e.g. Dr Kulkarni, fit to ride, tetanus done' : A.one === 'Bike' ? 'e.g. saddle 71 cm, new chain' : 'e.g. no core shots, sheath fine' })}`;
    return { title: 'Add to log', h, foot: btns('Cancel', 'Save', 'sxALogSave', 'ok') }; }
  if (m.t === 'sxRoute') { const h = `${F('rt-n', 'Route name', '', { ph: 'e.g. Palm Beach Road loop' })}<div class="grid g2">${F('rt-k', 'Distance (km)', '', { im: 'decimal', ph: 'e.g. 18' })}${F('rt-x', 'Note (optional)', '', { ph: 'e.g. flat, start at Vashi bridge' })}</div>`;
    return { title: 'Add a route', h, foot: btns('Cancel', 'Save route', 'sxRouteSave', 'ok') }; }
  if (m.t === 'sxCard') { const pool = m.p ? [player(m.p)] : B.players.filter(p => p.batch === U.sxB), n = m.n || 18, par = m.par || [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 5, 4], sc = m.s || [];
    const h = `<div class="grid g2">${SEL('gc-p', 'Player', pool.map(p => [p.id, p.name]), m.pid || m.p || '')}${F('gc-d', 'Date', m.d || B.today, { type: 'date' })}</div>${F('gc-c', 'Course', m.c || '', { ph: 'e.g. Kharghar Valley Golf Course' })}
    <div class="seg" role="group" aria-label="Holes"><button type="button" data-act="sxCardN" data-v="9" aria-pressed="${n === 9}">9 holes</button><button type="button" data-act="sxCardN" data-v="18" aria-pressed="${n === 18}">18 holes</button></div>
    <div class="sx-holes">${Array.from({ length: n }, (_, i) => `<div class="sx-hole"><span class="label">Hole ${i + 1}</span><label><small>Par</small><input class="input tnum" data-gpar="${i}" inputmode="numeric" value="${par[i] || 4}" aria-label="Par hole ${i + 1}"></label><label><small>Strokes</small><input class="input tnum" data-gs="${i}" inputmode="numeric" value="${sc[i] || ''}" aria-label="Strokes hole ${i + 1}"></label></div>`).join('')}</div>
    <p class="faint" style="font-size:13px">The handicap index updates after 3 or more rounds.</p>`;
    return { title: 'Scorecard', h, foot: btns('Cancel', 'Save round', 'sxCardSave', 'ok'), wide: true }; }
  if (m.t === 'sxCardView') { const r = D.recs.find(x => x.id === m.id), p = player(r.pid);
    return { title: `${p ? p.name : ''} · ${r.val}`, h: `<p class="muted">${T.full(r.date)} · by ${esc(r.by)}</p>${cardHtml(r.card)}`, foot: `<button class="btn btn-primary" type="button" data-act="close">Done</button>`, wide: true }; }
  return promoModal(m);
}

/* ---------- brand ads + tournaments near you (owners and managers only; parents and coaches never get B.promo) ---------- */
const PR = () => (B && B.promo) || null;
const PR_KM = [['', 'Any distance'], ['25', 'Within 25 km'], ['50', 'Within 50 km'], ['100', 'Within 100 km'], ['300', 'Within 300 km']];
function promoAd(a) {
  return `<div class="card pr-ad"><div class="card-b"><div class="between"><span class="pr-tag">Sponsored · ${esc(a.brand)}${a.verified ? ' <span class="vf-badge">✓ Verified</span>' : ''}</span><a class="faint pr-why" href="#${B.me.role}-tournaments" title="Owners and managers see these. Parents and coaches never do.">Why this?</a></div>
    <div class="pr-body">${a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div><b class="pr-t">${esc(a.title)}</b>${a.text ? `<p>${esc(a.text)}</p>` : ''}<a class="btn btn-ghost btn-sm" href="${esc(a.url)}" target="_blank" rel="noopener sponsored">${esc(a.cta || 'Open')}${ic('arrow')}</a></div></div></div></div>`;
}
const prDate = t => t.start === t.end ? T.full(t.start) : T.short(t.start) + ' to ' + T.full(t.end);
function promoTourn(t, small) {
  const sent = t.sent, closed = t.lastReg < B.today;
  return `<div class="card pr-tn ${t.featured ? 'pr-feat' : ''}"><div class="card-b"><div class="between"><span class="label">${C.SPORTS[t.sport] ? (C.SPORTS[t.sport].em || '') + ' ' + esc(C.spName(ACX(), t.sport)) : ''}${t.featured ? ' · <span class="pr-f">Featured</span>' : ''}</span>${t.km != null ? `<span class="pill p-mute plain">${t.km < 3 ? "Your city" : t.km + " km"}</span>` : ''}</div>
    <b class="pr-t">${esc(t.name)}</b><small class="faint">${prDate(t)} · ${esc(t.venue ? t.venue + ', ' : '')}${esc(t.city)}<br>By ${esc(t.org)}${t.verified ? ' <span class="vf-badge">✓ Verified</span>' : ''} · ${esc(t.ages.join(', '))} · entry ${t.fee ? '₹' + t.fee.toLocaleString('en-IN') : 'free'}</small>
    ${!small && t.desc ? `<p class="pr-d">${esc(t.desc)}</p>` : ''}
    <div class="hstack pr-btns">${sent ? `<span class="pill p-ok">${ic('ok')}Sent · ${sent.players} player${sent.players > 1 ? 's' : ''}</span>` : closed ? '<span class="pill p-mute plain">Registration closed</span>' : `<button class="btn btn-primary btn-sm" type="button" data-act="prInt" data-id="${t.id}">I'm interested</button>`}
    ${!small && t.map ? `<a class="btn btn-quiet btn-sm" href="${esc(t.map)}" target="_blank" rel="noopener">${ic('pin')}Map</a>` : ''}${!small && t.link ? `<a class="btn btn-quiet btn-sm" href="${esc(t.link)}" target="_blank" rel="noopener">Website</a>` : ''}
    ${!closed ? `<small class="faint">Register by ${T.short(t.lastReg)}</small>` : ''}</div></div></div>`;
}
function promoHome() {
  const P = PR(); if (!P) return '';
  const ts = P.tourns.filter(t => t.lastReg >= B.today && !t.sent).slice(0, 3);
  return (P.ads.length ? `<div class="pr-ads">${P.ads.slice(0, 1).map(promoAd).join('')}</div>` : '')
    + (ts.length ? `<div class="card"><div class="card-h"><div><h3>Tournaments near you</h3><div class="sub">${P.place ? 'Nearest to ' + esc(P.place) : 'For the sports your batches play'}</div></div><a class="btn btn-ghost btn-sm" href="#${B.me.role}-tournaments" data-act="prSeeAll">See all ${P.tourns.length}</a></div><div class="card-b grid g3 pr-grid">${ts.map(t => promoTourn(t, true)).join('')}</div></div>` : '');
}
function promoNear() {
  const P = PR(); if (!P) return '';
  const f = U.prF = U.prF || { sp: '', km: '', st: '', q: '' };
  const sports = [...new Set(P.tourns.map(t => t.sport))], states = [...new Set(P.tourns.map(t => t.state).filter(Boolean))].sort();
  const q = f.q.trim().toLowerCase();
  const list = P.tourns.filter(t => (!f.sp || t.sport === f.sp) && (!f.km || (t.km != null && t.km <= +f.km)) && (!f.st || t.state === f.st) && (!q || (t.city + ' ' + t.name + ' ' + t.org + ' ' + (t.venue || '')).toLowerCase().includes(q)));
  return `<div class="card pr-filter"><div class="card-b"><div class="grid pr-fgrid">
    ${sports.length > 1 ? SEL('prf-sp', 'Sport', [['', 'All my sports']].concat(sports.map(k => [k, C.spName(ACX(), k)])), f.sp) : ''}
    ${SEL('prf-km', 'Distance', PR_KM, f.km)}${SEL('prf-st', 'State', [['', 'All states']].concat(states.map(x => [x, x])), f.st)}
    <label class="field" for="prf-q"><span>City or name</span><input class="input" id="prf-q" value="${esc(f.q)}" placeholder="e.g. Pune" autocomplete="off"></label></div>
    <p class="faint" style="font-size:13px;margin:10px 0 0">${P.place ? `Distances from ${esc(P.place)}. ` : 'Add your city in Settings to see distances. '}Only tournaments for the sports your batches play. Your request goes by email to the organiser, with your name and email.</p></div></div>
    ${list.length ? `<div class="grid g3 pr-grid">${list.map(t => promoTourn(t)).join('')}</div>` : `<div class="card"><div class="card-b">${empty('trophy', P.tourns.length ? 'Nothing matches these filters.' : 'No tournaments listed near you yet. New ones show here as soon as organisers list them.')}</div></div>`}
    ${P.ads.length > 1 ? promoAd(P.ads[1]) : ''}
    <div class="card"><div class="card-b"><label class="rule" for="pr-push"><div class="grow"><b>Tournament and offer notifications</b><small>At most one a week on your phone. Parents and coaches never get these.</small></div><span class="switch"><input type="checkbox" id="pr-push" ${P.pushOff ? '' : 'checked'}><i></i></span></label>
    <p class="faint" style="font-size:13px;margin:8px 0 0">Running a tournament? <a href="/tournaments/list" target="_blank" rel="noopener">List it free</a> · Selling kit or a service? <a href="/advertise" target="_blank" rel="noopener">Advertise</a></p></div></div>`;
}
function promoModal(m) {
  if (m.t !== 'prInt') return null;
  const P = PR(), t = P && P.tourns.find(x => x.id === m.id); if (!t) return null;
  const n = B.players.filter(p => SPK(p.batch) === t.sport).length;
  return { title: 'Interested · ' + t.name, h: `<p class="muted" style="margin:0">${prDate(t)} · ${esc(t.city)} · by ${esc(t.org)}. We email your request to the organiser. They reply to ${esc(B.me.email)}.</p>
    ${F('pi-n', 'How many players want to play?', '', { type: 'number', im: 'numeric', ph: n ? `You have ${n} ${C.spName(ACX(), t.sport).toLowerCase()} players` : '' })}
    <div class="field"><span>Age groups</span><div class="hstack" style="flex-wrap:wrap;gap:8px">${t.ages.map(a => `<label class="check"><input type="checkbox" data-piage="${esc(a)}" ${t.ages.length === 1 ? 'checked' : ''}><span>${esc(a)}</span></label>`).join('')}</div></div>
    <label class="field" for="pi-x"><span>Note to the organiser (optional)</span><textarea class="input" id="pi-x" rows="3" maxlength="300" placeholder="e.g. 2 teams of 7, need the fixture list"></textarea></label>`,
    foot: btns('Cancel', 'Send request', 'prIntSave', 'ok') };
}
const PRH = {
  prTab: d => { U.tTab = d.v; rerender(); },
  prSeeAll: () => { U.tTab = 'near'; location.hash = '#' + B.me.role + '-tournaments'; rerender(); },
  prInt: d => openModal({ t: 'prInt', id: d.id }),
  prIntSave: async () => { const ages = [...document.querySelectorAll('[data-piage]')].filter(x => x.checked).map(x => x.dataset.piage);
    try { const r = await API.promo('/api/promo/interest', { id: U.modal.id, players: val('pi-n'), ages, note: val('pi-x') }); if (r.boot) B = r.boot; U.modal = null; rerender(); toast(r.msg); } catch (e) { fail(e); } }
};
document.addEventListener('change', async e => { const t = e.target; if (!t || !t.id) return;
  if (/^prf-(sp|km|st)$/.test(t.id)) { U.prF[t.id.slice(4)] = t.value; rerender(); }
  if (t.id === 'pr-push') { try { const r = await API.promo('/api/promo/pref', { push: t.checked }); if (r.boot) B = r.boot; rerender(); toast(r.msg); } catch (err) { t.checked = !t.checked; fail(err); } } });
document.addEventListener('input', e => { if (e.target && e.target.id === 'prf-q') { U.prF.q = e.target.value; clearTimeout(U.prQ); U.prQ = setTimeout(() => { rerender(); const i = $('#prf-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 350); } });
['admin', 'manager'].forEach(r => { const home = VIEWS[r].home, tv = VIEWS[r].tournaments;
  VIEWS[r].home = () => home() + promoHome();
  VIEWS[r].tournaments = () => { const P = PR(); if (!P) return tv(); const tab = U.tTab === 'near' ? 'near' : 'ours';
    const seg = `<div class="seg pr-seg" role="group" aria-label="Tournaments"><button type="button" data-act="prTab" data-v="ours" aria-pressed="${tab === 'ours'}">Our tournaments</button><button type="button" data-act="prTab" data-v="near" aria-pressed="${tab === 'near'}">Near you${P.tourns.length ? ` <span class="count">${P.tourns.length}</span>` : ''}</button></div>`;
    return seg + (tab === 'near' ? `<div class="page-head"><div><h2>Tournaments near you</h2><p>Listed by organisers, nearest first. Send an "interested" request in one tap.</p></div></div>${promoNear()}` : tv()); }; });
/* demo: sample listings so the preview shows what owners see */
function demoPromo(role) {
  if (role !== 'admin' && role !== 'manager') return null;
  let st = {}; try { st = JSON.parse(localStorage.getItem('vf-demo-promo') || '{}'); } catch (_) {}
  const d = n => T.add(T.date(), n);
  const tn = (id, sport, name, org, city, state, km, s, len, ages, fee, featured, desc, venue) => ({ id, sport, name, org, city, state, km, venue, map: '', link: '', ages, start: d(s), end: d(s + len), lastReg: d(s - 3), fee, desc, featured, verified: featured, sent: st[id] || null });
  return { place: 'Kharghar, Navi Mumbai, Maharashtra', pushOff: !!st.pushOff,
    ads: [{ id: 'adD1', verified: true, brand: 'Sportsline Kharghar', title: '20% off team kits for academies', text: 'Jerseys with numbers and your academy logo in 7 days. Football, cricket, basketball and more.', image: '', cta: 'See the offer', url: 'https://example.com', sports: [] },
      { id: 'adD2', brand: 'Turf Nation Belapur', title: 'Weekday turf slots from ₹900 an hour', text: 'Book morning batches at 5-a-side and 7-a-side turfs in Belapur and Kharghar.', image: '', cta: 'Book a slot', url: 'https://example.com', sports: ['football', 'futsal', 'cricket'] }],
    tourns: [tn('tnD1', 'football', 'Navi Mumbai Junior Cup', 'NM Football Association', 'Navi Mumbai', 'Maharashtra', 4, 12, 1, ['U-10', 'U-12', 'U-14'], 2500, true, '7-a-side, 3 age groups, medals for every player.', 'Yashwantrao Chavan Ground, Nerul'),
      tn('tnD2', 'badminton', 'Thane Open Badminton (Juniors)', 'Smash Point Thane', 'Thane', 'Maharashtra', 22, 18, 2, ['U-12', 'U-14', 'U-17'], 600, false, 'Singles and doubles. Feathers provided.', 'Dadoji Konddev Stadium'),
      tn('tnD3', 'swimming', 'Mumbai Inter-Academy Swim Meet', 'Aqua Mumbai', 'Mumbai', 'Maharashtra', 28, 25, 0, ['U-10', 'U-12', 'U-14', 'U-16'], 400, false, '25 m and 50 m freestyle, backstroke, breaststroke.', 'Andheri Sports Complex'),
      tn('tnD4', 'chess', 'Pune Rapid Rating Open', 'Pune District Chess', 'Pune', 'Maharashtra', 105, 9, 1, ['U-8', 'U-10', 'U-12', 'Open / senior'], 800, true, 'FIDE rated rapid, 7 rounds.', ''),
      tn('tnD5', 'cricket', 'Panvel Summer T20 Juniors', 'Panvel Cricket Club', 'Panvel', 'Maharashtra', 11, 30, 4, ['U-14', 'U-16'], 3000, false, 'Leather ball, 16 teams.', ''),
      tn('tnD6', 'pickleball', 'Mumbai Pickleball Kids Classic', 'Pickle Mumbai', 'Mumbai', 'Maharashtra', 30, 15, 0, ['U-12', 'U-16'], 500, false, 'Doubles only, rated and unrated draws.', 'Powai'),
      tn('tnD7', 'taekwondo', 'Goa State Taekwondo Open', 'Goa TKD', 'Panaji', 'Goa', 415, 40, 1, ['U-10', 'U-14', 'U-17'], 700, false, 'Kyorugi and poomsae.', ''),
      tn('tnD8', 'athletics', 'Nashik Junior Athletics Meet', 'Nashik Athletics', 'Nashik', 'Maharashtra', 150, 21, 1, ['U-12', 'U-14', 'U-16'], 300, false, 'Track and field, district level.', '')] };
}
/* ---------- taps ---------- */
const checked = attr => [...document.querySelectorAll(`[${attr}]`)].filter(x => x.checked).map(x => x.getAttribute(attr));
const SXH = {
  sxTab: d => { U.sxTab = d.v; rerender(); },
  sxP: d => openModal({ t: 'sxP', p: d.p }),
  sxRec: d => openModal({ t: 'sxRec', ev: d.ev || '', p: d.p || (U.modal && U.modal.t === 'sxP' ? U.modal.p : ''), back: U.modal && U.modal.t === 'sxP' ? U.modal.p : '' }),
  sxRecSave: async () => { const M = U.modal; const r = await act('sx.rec', { pid: val('sxr-p'), ev: val('sxr-e'), val: val('sxr-v'), date: val('sxr-d'), note: val('sxr-n') }, { keep: !!M.back }); if (r && M.back) { U.modal = { t: 'sxP', p: M.back }; rerender(); } },
  sxLadDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.ladderDel', { id: d.id }); },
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
  sxAsset: d => openModal({ t: 'sxAsset', id: d.id || '', sport: d.sport || '' }),
  sxAssetSave: () => { const M = U.modal, a = M.id ? (SXD().assets || []).find(x => x.id === M.id) : null, k = a ? a.sport : M.sport, info = {}; C.ASSETS[k].info.forEach(([key]) => { info[key] = val('as-' + key); }); return act('sx.asset', { id: M.id || '', sport: k, name: val('as-n'), info, pid: val('as-r'), off: !!($('#as-off') || {}).checked }, { keep: !!M.id }); },
  sxAssetDel: async (d, a) => { if (!armed(a, 'Tap again to delete')) return; await act('sx.assetDel', { id: U.modal.id }); },
  sxALog: () => { U.modal = { t: 'sxALog', id: U.modal.id }; rerender(); },
  sxALogSave: async () => { const id = U.modal.id; const r = await act('sx.assetLog', { aid: id, type: val('al-t'), date: val('al-d'), next: val('al-x'), note: val('al-n') }, { keep: true }); if (r) { U.modal = { t: 'sxAsset', id }; rerender(); } },
  sxALogDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.assetLogDel', { aid: U.modal.id, id: d.id }, { keep: true }); },
  sxRoute: () => openModal({ t: 'sxRoute' }),
  sxRouteSave: () => act('sx.route', { sport: SPK(U.sxB), name: val('rt-n'), km: val('rt-k'), note: val('rt-x') }),
  sxRouteDel: async (d, a) => { if (!armed(a, 'Tap again')) return; await act('sx.routeDel', { id: d.id }); },
  sxCard: d => openModal({ t: 'sxCard', p: d.p || (U.modal && U.modal.t === 'sxP' ? U.modal.p : ''), back: U.modal && U.modal.t === 'sxP' ? U.modal.p : '' }),
  sxCardN: d => { const M = U.modal; M.par = [...document.querySelectorAll('[data-gpar]')].map(i => +i.value || 4).concat((M.par || []).slice(M.n || 18)); M.s = [...document.querySelectorAll('[data-gs]')].map(i => i.value); M.pid = val('gc-p'); M.d = val('gc-d'); M.c = val('gc-c'); M.n = +d.v; rerender(); },
  sxCardSave: async () => { const M = U.modal, holes = [...document.querySelectorAll('[data-gs]')].map((i, n) => ({ s: i.value, par: (document.querySelector(`[data-gpar="${n}"]`) || {}).value })); const r = await act('sx.round', { pid: val('gc-p'), date: val('gc-d'), course: val('gc-c'), holes }, { keep: !!M.back }); if (r && M.back) { U.modal = { t: 'sxP', p: M.back }; rerender(); } },
  sxCardView: d => openModal({ t: 'sxCardView', id: d.id }),
  sxStats: d => openModal({ t: 'sxStats', m: d.m }),
  sxStatsSave: () => { let t; B.tournaments.forEach(x => { if (x.matches.some(y => y.id === U.modal.m)) t = x; }); const stats = {}; document.querySelectorAll('[data-sxst]').forEach(i => { if (i.value.trim() === '') return; (stats[i.dataset.sxst] = stats[i.dataset.sxst] || {})[i.dataset.k] = i.value.trim(); }); return act('match.stats', { tid: t.id, mid: U.modal.m, stats }); }
};
document.addEventListener('change', e => { const t = e.target; if (t.id === 'sxB') { U.sxB = t.value; rerender(); } if (t.id === 'sxEv') { U.sxEv = t.value; rerender(); } if (t.id === 'sxr-e' && U.modal) { U.modal.ev = t.value; const keep = { p: val('sxr-p'), v: val('sxr-v'), d: val('sxr-d'), n: val('sxr-n') }; U.modal.p = U.modal.p || ''; rerender(); const set = (id, v) => { const el = document.getElementById(id); if (el && v != null) el.value = v; }; set('sxr-p', keep.p); set('sxr-v', keep.v); set('sxr-d', keep.d); set('sxr-n', keep.n); } });
Object.assign(SXH, PRH);
})();
