/* Veyra quick guide: a first-open walkthrough that highlights the real buttons, one step at a time.
   Shared by Veyra Dine In and Veyra Academy. No libraries.

   VTour.start(steps, opts)  steps: [{ el, title, text, go, side }]
     el    CSS selector or array of selectors; the first one that is visible on screen is highlighted.
           Leave it out for a centred card (welcome / last step).
     go    optional function run before the step (open a tab). The guide waits for the button to appear.
     opts  { key, accent, onEnd(done) }   key: remembered in this browser once finished or skipped.
   VTour.seen(key) / VTour.mark(key) / VTour.forget(key)
   VTour.point(el, text, go)  one-step highlight ("Show me" on a checklist line). */
(function () {
  if (window.VTour) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    del: k => { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const css = `
.vt-scrim{position:fixed;inset:0;z-index:9990;background:transparent}
.vt-hole{position:fixed;z-index:9991;border-radius:14px;box-shadow:0 0 0 9999px rgba(12,14,20,.62);outline:3px solid var(--vt-accent,#E4572E);outline-offset:3px;pointer-events:none;transition:top .25s ease,left .25s ease,width .25s ease,height .25s ease,opacity .2s}
.vt-hole.none{opacity:1;top:50%!important;left:50%!important;width:0!important;height:0!important;outline:0}
.vt-hole.pulse{animation:vtPulse 1.6s ease-in-out infinite}
@keyframes vtPulse{0%,100%{outline-offset:3px}50%{outline-offset:7px}}
.vt-card{position:fixed;z-index:9992;width:min(360px,calc(100vw - 32px));background:#fff;color:#16181d;border-radius:18px;padding:18px 18px 14px;box-shadow:0 18px 50px rgba(0,0,0,.28);font-family:inherit;line-height:1.45;transition:top .25s ease,left .25s ease}
.vt-card *{box-sizing:border-box}
.vt-card .vt-top{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.vt-card .vt-tag{font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--vt-accent,#E4572E)}
.vt-card .vt-x{margin-left:auto;border:0;background:none;color:#6b7080;font-family:inherit;font-weight:600;font-size:14px;line-height:1;cursor:pointer;padding:8px 6px;border-radius:8px;min-height:36px}
.vt-card .vt-x:hover{color:#16181d;background:#f1f2f5}
.vt-card h3{margin:0 0 6px;font-size:19px;line-height:1.25;font-weight:800;color:#16181d}
.vt-card p{margin:0;font-size:15px;color:#3c414d}
.vt-card .vt-dots{display:flex;gap:5px;margin:14px 0 12px}
.vt-card .vt-dots i{width:7px;height:7px;border-radius:9px;background:#d9dbe1;transition:width .2s}
.vt-card .vt-dots i.on{width:20px;background:var(--vt-accent,#E4572E)}
.vt-card .vt-btns{display:flex;gap:8px;align-items:center}
.vt-card .vt-btns button{font-family:inherit;font-weight:700;font-size:15px;line-height:1;border-radius:12px;padding:0 16px;min-height:44px;cursor:pointer;border:1px solid #d9dbe1;background:#fff;color:#16181d}
.vt-card .vt-btns .vt-next{margin-left:auto;background:var(--vt-accent,#E4572E);border-color:var(--vt-accent,#E4572E);color:#fff;min-width:96px}
.vt-card .vt-btns button:focus-visible,.vt-card .vt-x:focus-visible{outline:3px solid var(--vt-accent,#E4572E);outline-offset:2px}
.vt-card.center{left:50%!important;top:50%!important;transform:translate(-50%,-50%)}
.vt-card.dock{left:16px!important;right:16px;width:auto}
@media (prefers-reduced-motion:reduce){.vt-hole,.vt-card{transition:none}.vt-hole.pulse{animation:none}}
`;
  let st = null; // the running guide

  function addCss() { if (document.getElementById('vt-css')) return; const s = document.createElement('style'); s.id = 'vt-css'; s.textContent = css; document.head.appendChild(s); }
  function visible(n) {
    if (!n || !n.isConnected) return false;
    const r = n.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(n); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false;
    for (let p = n; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden') return false; }
    return true;
  }
  function find(sel) {
    if (!sel) return null;
    if (typeof sel === 'function') { const n = sel(); return visible(n) ? n : null; }
    for (const s of [].concat(sel)) { for (const n of document.querySelectorAll(s)) if (visible(n)) return n; }
    return null;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function waitFor(sel, ms) { const t = Date.now(); let n; while (!(n = find(sel)) && Date.now() - t < ms) await wait(80); return n; }

  function place() {
    if (!st) return;
    const { hole, card } = st, step = st.steps[st.i], vw = innerWidth, vh = innerHeight;
    const n = step.el ? find(step.el) : null; st.node = n;
    card.classList.remove('center', 'dock'); card.style.transform = '';
    if (!n) { hole.className = 'vt-hole none'; card.classList.add('center'); card.style.left = card.style.top = ''; return; }
    const r = n.getBoundingClientRect(), pad = 6;
    const box = { top: Math.max(4, r.top - pad), left: Math.max(4, r.left - pad), w: Math.min(vw - 8, r.width + pad * 2), h: Math.min(vh - 8, r.height + pad * 2) };
    hole.className = 'vt-hole pulse';
    Object.assign(hole.style, { top: box.top + 'px', left: box.left + 'px', width: box.w + 'px', height: box.h + 'px' });
    const cw = card.offsetWidth, ch = card.offsetHeight, gap = 14, M = 16;
    if (vw < 640) { // phone: dock the card above or below the button, full width
      card.classList.add('dock');
      const below = box.top + box.h + gap, above = box.top - gap - ch;
      card.style.top = (vh - below >= ch + M ? below : above >= M ? above : below > vh / 2 ? M : vh - ch - M) + 'px';
      return;
    }
    const opts = [
      ['bottom', box.top + box.h + gap, box.left + box.w / 2 - cw / 2, vh - (box.top + box.h + gap) >= ch + M],
      ['top', box.top - gap - ch, box.left + box.w / 2 - cw / 2, box.top - gap - ch >= M],
      ['right', box.top + box.h / 2 - ch / 2, box.left + box.w + gap, vw - (box.left + box.w + gap) >= cw + M],
      ['left', box.top + box.h / 2 - ch / 2, box.left - gap - cw, box.left - gap - cw >= M]
    ];
    let pick = (step.side && opts.find(o => o[0] === step.side && o[3])) || opts.find(o => o[3]);
    if (!pick) { card.classList.add('center'); return; }
    card.style.top = Math.min(vh - ch - M, Math.max(M, pick[1])) + 'px';
    card.style.left = Math.min(vw - cw - M, Math.max(M, pick[2])) + 'px';
  }

  async function show(i) {
    if (!st) return;
    st.i = i; const step = st.steps[i], n = st.steps.length, last = i === n - 1;
    st.card.style.visibility = 'hidden';
    if (step.go) { try { step.go(); } catch (e) {} }
    let node = step.el ? await waitFor(step.el, step.go ? 2500 : 600) : null;
    if (!st || st.i !== i) return;
    if (node) {
      const r = node.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 90) { node.scrollIntoView({ block: 'center', behavior: 'auto' }); await wait(60); }
    }
    const tag = st.opts.tag || 'Quick guide';
    st.card.innerHTML = `<div class="vt-top"><span class="vt-tag">${esc(tag)}${n > 1 ? ` · ${i + 1} of ${n}` : ''}</span>${last ? '' : '<button type="button" class="vt-x" data-vt="skip">Skip guide</button>'}</div>
      <h3>${esc(step.title)}</h3><p>${step.html || esc(step.text)}</p>
      ${n > 1 ? `<div class="vt-dots" aria-hidden="true">${st.steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>` : '<div style="height:14px"></div>'}
      <div class="vt-btns">${i ? '<button type="button" data-vt="back">Back</button>' : ''}<button type="button" class="vt-next" data-vt="next">${esc(last ? (st.opts.doneLabel || 'Got it') : i === 0 && !step.el ? 'Start' : 'Next')}</button></div>`;
    st.card.setAttribute('aria-label', step.title);
    place(); st.card.style.visibility = ''; st.at = Date.now();
    const nb = st.card.querySelector('.vt-next'); if (nb) nb.focus({ preventScroll: true });
  }

  function end(done) {
    if (!st) return;
    const s = st; st = null;
    clearInterval(s.tick); removeEventListener('resize', place); removeEventListener('scroll', s.onScroll, true); document.removeEventListener('keydown', s.onKey, true);
    s.scrim.remove(); s.hole.remove(); s.card.remove();
    if (s.opts.key) ls.set('vt_' + s.opts.key, done ? 'done' : 'skip');
    if (s.opts.onEnd) try { s.opts.onEnd(done); } catch (e) {}
  }

  function start(steps, opts) {
    opts = opts || {}; steps = (steps || []).filter(Boolean);
    if (!steps.length) return;
    if (st) end(false);
    addCss();
    const scrim = document.createElement('div'); scrim.className = 'vt-scrim';
    const hole = document.createElement('div'); hole.className = 'vt-hole none';
    const card = document.createElement('div'); card.className = 'vt-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('translate', 'yes');
    if (opts.accent) [hole, card].forEach(x => x.style.setProperty('--vt-accent', opts.accent));
    document.body.append(scrim, hole, card);
    st = { steps, opts, i: 0, scrim, hole, card };
    card.addEventListener('click', e => {
      const b = e.target.closest('[data-vt]'); if (!b) return;
      const a = b.dataset.vt;
      if (a === 'skip') end(false);
      else if (a === 'back') show(Math.max(0, st.i - 1));
      else if (st.i >= st.steps.length - 1) end(true); else show(st.i + 1);
    });
    st.onKey = e => {
      if (!st) return;
      if (e.key === 'Escape') { e.preventDefault(); end(false); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); st.i >= st.steps.length - 1 ? end(true) : show(st.i + 1); }
      else if (e.key === 'ArrowLeft' && st.i) { e.preventDefault(); show(st.i - 1); }
      else if (e.key === 'Tab') { const f = [...card.querySelectorAll('button')]; if (!f.length) return; const k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    };
    st.onScroll = () => place();
    document.addEventListener('keydown', st.onKey, true);
    addEventListener('resize', place); addEventListener('scroll', st.onScroll, true);
    // the page redraws itself (live orders, timers): keep following the button
    st.tick = setInterval(() => {
      if (st && st.opts.stopIf) { let stop = false; try { stop = st.opts.stopIf(); } catch (e) {} if (stop) { end(false); return; } } // a pop-up opened under the guide: get out of the way, never block it
      if (!st || !st.steps[st.i].el || st.card.style.visibility === 'hidden') return;
      place();
      // the page may still be loading parts above the button: keep it in view for the first seconds
      const n = st.node; if (n && Date.now() - st.at < 2500) { const r = n.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 80) n.scrollIntoView({ block: 'center' }); }
    }, 300);
    show(0);
  }

  function point(el, title, text, go, accent) { start([{ el, title, text, go }], { accent, tag: 'Show me', doneLabel: 'OK' }); }

  window.VTour = {
    start, point, end: () => end(false),
    get running() { return !!st; },
    seen: k => !!ls.get('vt_' + k), mark: k => ls.set('vt_' + k, 'done'), forget: k => ls.del('vt_' + k),
    flag: { get: k => ls.get('vt_' + k), set: (k, v) => v ? ls.set('vt_' + k, v) : ls.del('vt_' + k) }
  };
})();
