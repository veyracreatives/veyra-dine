/* Veyra Academy public marketplace pages: forms, Razorpay checkout, QR codes, phone menu. */
(function () {
  'use strict';
  const toast = m => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; (document.getElementById('toasts') || document.body).appendChild(t); setTimeout(() => t.remove(), 3500); };
  const post = async (ep, body) => { const r = await fetch('/api/mk/pub/' + ep, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.'); return j; };
  const loadRzp = () => window.Razorpay ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('Could not open the payment window. Check the internet and try again.')); document.head.appendChild(s); });
  async function pay(p, out) {
    await loadRzp();
    return new Promise((ok, no) => {
      const rz = new window.Razorpay({ key: p.keyId, order_id: p.orderId, amount: p.amount, currency: 'INR', name: 'Veyra Academy', description: p.description, prefill: { name: p.name, email: p.email }, theme: { color: '#0B5EAA' },
        handler: async r => { try { out.textContent = 'Checking the payment…'; ok(await post('verify', r)); } catch (e) { no(e); } },
        modal: { ondismiss: () => no(new Error('Payment not finished. You can try again.')) } });
      rz.open();
    });
  }
  document.addEventListener('submit', async ev => {
    const f = ev.target.closest('form[data-mk]'); if (!f) return; ev.preventDefault();
    const out = f.querySelector('.mk-out'); const btns = [...f.querySelectorAll('button[type=submit]')]; const sub = ev.submitter;
    const body = {}; const files = []; new FormData(f).forEach((v, k) => { if (typeof v === 'string') body[k] = v.trim(); else if (v && v.size) files.push([k, v]); }); if (sub && sub.name) body[sub.name] = sub.value;
    f.querySelectorAll('input[type=checkbox]').forEach(c => { body[c.name] = c.checked; });
    if (f.dataset.mk === 'quiz') { const a = {}; Object.keys(body).forEach(k => { if (/^a\d+$/.test(k)) a[k.slice(1)] = body[k]; }); body.answers = a; }
    out.className = 'mk-out'; out.textContent = ''; btns.forEach(b => { b.disabled = true; }); f.classList.add('busy');
    try {
      for (const [k, file] of files) { // file inputs (coach certificate) go as base64 in the JSON body
        if (file.size > 4 * 1024 * 1024) throw new Error('Please pick a file under 4 MB');
        body[k + 'Data'] = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('Could not read that file. Try another one.')); r.readAsDataURL(file); });
        body[k + 'Type'] = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : ''); body[k + 'Name'] = file.name;
      }
      let r = await post(f.dataset.mk, body);
      if (r.pay) r = await pay(r.pay, out);
      out.className = 'mk-out ok'; out.textContent = r.msg || 'Done';
      if (r.go) { setTimeout(() => { location.href = r.go; }, 700); return; }
      if (f.dataset.mk !== 'quiz' && f.dataset.mk !== 'partner') f.querySelectorAll('input:not([type=hidden]):not([type=checkbox]),textarea').forEach(i => { i.value = ''; }); f.querySelectorAll('input[type=checkbox]').forEach(c => { c.checked = false; });
    } catch (e) { out.className = 'mk-out bad'; out.textContent = e.message; }
    finally { btns.forEach(b => { b.disabled = false; }); f.classList.remove('busy'); }
  });
  document.addEventListener('click', e => { const m = e.target.closest('[data-mk-menu]'); if (m) { const open = document.body.classList.toggle('mk-open'); m.setAttribute('aria-expanded', open); } });
  function qr() { document.querySelectorAll('[data-qr]').forEach(el => { if (el.dataset.done || !window.qrcode) return; try { const q = window.qrcode(0, 'M'); q.addData(el.dataset.qr); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); el.dataset.done = 1; } catch (_) {} }); }
  window.addEventListener('load', qr); setTimeout(qr, 800);
  window.mkToast = toast;
})();
