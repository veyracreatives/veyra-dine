/* OPTIONAL "Verified" badge (1.17.0). Nobody has to verify to list anything: HQ still approves every listing by hand.
   Brands, tournament organisers, sponsors, scouts and academy owners who WANT the badge do it once per email on /verify:
   1. a 6-digit code to their email (proves the email is theirs; 15 minutes, 5 tries)
   2. anything they want to show: GST / shop licence / Udyam / club letter / ID, a website or Instagram page (all optional)
   3. Veyra HQ checks it in Ads & tournaments > To verify and gives or refuses the badge (reason by email).
   The badge shows on their ads, tournaments, sponsor offers, report pages and (academies) on /find.
   Documents stay in DATA/verify/ and only HQ can open them. Phone numbers are optional and never shown.
   The only MANDATORY proof in Veyra Academy is the coaching certificate on coach job applications (lib/market.js jobApply). */
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path');

module.exports = function verify(deps) {
  const { db, DATA, mail, save, hqLog, escH } = deps;
  const DIR = path.join(DATA, 'verify'); fs.mkdirSync(DIR, { recursive: true });
  const KINDS = { brand: 'Brand, shop or turf', org: 'Tournament organiser', sponsor: 'Sponsor', scout: 'Scout, club or college', academy: 'Academy owner' };
  const PROOFS = [['gst', 'GST certificate'], ['shop', 'Shop and establishment licence'], ['udyam', 'Udyam (MSME) certificate'], ['club', 'Club, association or school letter'], ['id', 'Organisation ID card (scouts)'], ['other', 'Other business proof']];
  const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const lc = e => str(e, 120).toLowerCase();
  const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  function V() { const h = db.hq; const v = h.verify || (h.verify = {}); if (!v.secret) v.secret = crypto.randomBytes(18).toString('base64url'); if (!v.who || typeof v.who !== 'object') v.who = {}; if (!v.codes || typeof v.codes !== 'object') v.codes = {}; return v; }
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
  const sig = s => crypto.createHmac('sha256', V().secret).update(s).digest('base64url').slice(0, 24);
  const hash = (e, c) => crypto.createHmac('sha256', V().secret).update(e + '|' + c).digest('hex');

  /* --- step 1: email code --- */
  async function sendCode(email) {
    email = lc(email); if (!okEmail(email)) throw new Error('Add a valid email');
    const v = V(), now = Date.now(), c0 = own(v.codes, email);
    if (c0 && now - c0.at < 45e3) throw new Error('A code was just sent. Wait a minute before asking again.');
    const sent = c0 && c0.day === new Date(now).toISOString().slice(0, 10) ? (c0.sent || 0) : 0; if (sent >= 6) throw new Error('Too many codes today. Try again tomorrow or write to marketing@veyracreatives.com.');
    const code = String(crypto.randomInt(100000, 1000000));
    v.codes[email] = { h: hash(email, code), at: now, exp: now + 15 * 60e3, tries: 0, sent: sent + 1, day: new Date(now).toISOString().slice(0, 10) };
    Object.keys(v.codes).forEach(k => { if (v.codes[k].exp < now - 864e5) delete v.codes[k]; });
    save();
    const ok = await mail(email, `${code} is your Veyra Academy code`, `Your code is ${code}\n\nType it on the Veyra Academy page to confirm this email. It works for 15 minutes.\nIf you did not ask for this, ignore this email.`,
      `<div style="font-family:Arial,sans-serif;max-width:480px;color:#14202e"><p>Your Veyra Academy code:</p><div style="font:700 30px/1 Consolas,monospace;letter-spacing:6px;background:#E8F1FB;color:#0B5EAA;padding:16px;border-radius:12px;text-align:center">${code}</div><p style="color:#5b6b7c;font-size:13px">It works for 15 minutes. If you did not ask for this, ignore this email.</p></div>`);
    if (ok === false && !(db.hq.settings.smtp || {}).host) throw new Error('Email is not set up on our side yet. Write to marketing@veyracreatives.com and we will verify you by hand.');
    return { msg: `We sent a 6-digit code to ${email}. Check spam too.` };
  }
  function checkCode(email, code) {
    email = lc(email); const v = V(), c = own(v.codes, email), now = Date.now();
    if (!c || c.exp < now) throw new Error('This code has expired. Ask for a new one.');
    if (c.tries >= 5) throw new Error('Too many wrong tries. Ask for a new code.');
    const good = Buffer.from(hash(email, String(code || '').replace(/\D/g, ''))), have = Buffer.from(c.h);
    if (good.length !== have.length || !crypto.timingSafeEqual(good, have)) { c.tries++; save(); throw new Error(`That code is not right. ${5 - c.tries} tries left.`); }
    delete v.codes[email];
    const w = who(email); w.emailOk = now; save();
    return { token: token(email), status: pub(w) };
  }
  // proves "this browser confirmed this email" for 24 hours; sent with the listing form
  const token = email => { const exp = Date.now() + 864e5; const b = Buffer.from(email + '|' + exp).toString('base64url'); return b + '.' + sig('vt|' + b); };
  function emailOf(t) { t = String(t || ''); const i = t.lastIndexOf('.'); if (i < 1) return null; const b = t.slice(0, i); if (t.slice(i + 1) !== sig('vt|' + b)) return null; const [e, exp] = Buffer.from(b, 'base64url').toString().split('|'); return +exp > Date.now() && okEmail(e) ? e : null; }
  function who(email) { const v = V(); let w = own(v.who, email); if (!w) w = v.who[email] = { email, status: 'new', at: Date.now() }; return w; }
  const pub = w => ({ status: w ? w.status : 'new', name: w && w.name || '', kind: w && w.kind || '', why: w && w.status === 'rejected' ? w.why || '' : '', emailOk: !!(w && w.emailOk) });
  function status(t) { const e = emailOf(t); if (!e) throw new Error('Confirm your email again'); return pub(own(V().who, e)); }

  /* --- step 2: business proof --- */
  function proof(b) {
    const e = emailOf(b.token); if (!e) throw new Error('Confirm your email first (the code expires after 24 hours)');
    const w = who(e); if (w.status === 'verified') return { status: pub(w), msg: 'You are already verified' };
    const kind = own(KINDS, b.kind) ? b.kind : null; if (!kind) throw new Error('Pick what kind of business you are');
    const name = str(b.name, 80); if (!name) throw new Error('Add your business or organisation name');
    const web = str(b.web, 200), insta = str(b.insta, 80).replace(/^@/, ''), city = str(b.city, 60);
    if (web && !/^https:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(web)) throw new Error('The website must start with https://');
    if (insta && !/^[\w.]{2,30}$/.test(insta)) throw new Error('Type the Instagram handle without spaces, e.g. sportsline.kharghar');
    const pt = b.ptype ? PROOFS.find(p => p[0] === b.ptype) : null; if (b.ptype && !pt) throw new Error('Pick the proof you are sending');
    const pnum = str(b.pnum, 40).toUpperCase();
    if (pt && pt[0] === 'gst' && pnum && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(pnum)) throw new Error('That GSTIN does not look right (15 characters, like 27ABCDE1234F1Z5)');
    let file = w.file || '', ftype = w.ftype || '', fname = w.fname || '';
    if (b.fdata) { // the document is optional; if one is sent it must be a photo or PDF under 4 MB
      if (!/^(image\/(png|jpe?g|webp)|application\/pdf)$/.test(b.ftype || '')) throw new Error('Upload the document as a photo or a PDF');
      const buf = Buffer.from(String(b.fdata), 'base64'); if (!buf.length) throw new Error('That file is empty'); if (buf.length > 4 * 1024 * 1024) throw new Error('Please pick a file under 4 MB');
      if (w.file) try { fs.unlinkSync(path.join(DIR, w.file)); } catch (_) {}
      file = crypto.randomBytes(12).toString('hex'); fs.writeFileSync(path.join(DIR, file), buf); ftype = b.ftype; fname = str(b.fname, 80);
    }
    Object.assign(w, { status: 'pending', kind, name, web, insta, city, phone: str(b.phone, 20).replace(/[^\d+ ]/g, ''), ptype: pt ? pt[0] : '', pnum, file, ftype, fname, academy: kind === 'academy' ? str(b.academy, 80) : '', note: str(b.note, 300), sentAt: Date.now(), why: '' });
    hqLog(`To verify: ${name} (${KINDS[kind]}, ${e})`);
    mail('marketing@veyracreatives.com', `To verify: ${name}`, `${name} (${KINDS[kind]}) asked for the Verified badge.\n${e}\nOpen Veyra Academy HQ > Ads & tournaments > To verify.`);
    save(); return { status: pub(w), msg: 'Sent. We check it within one working day and email you. Your listings work as normal while you wait.' };
  }

  /* --- step 3: HQ --- */
  const isVerified = email => { const w = own(V().who, lc(email)); return !!(w && w.status === 'verified'); };
  function list() { return Object.values(V().who).filter(w => w.status !== 'new').sort((a, b) => (b.sentAt || b.at) - (a.sentAt || a.at)).slice(0, 500).map(w => Object.assign({}, w, { file: undefined, hasFile: !!w.file, kindName: KINDS[w.kind] || '', proofName: (PROOFS.find(p => p[0] === w.ptype) || [])[1] || '', academies: deps.acsOf ? deps.acsOf(w.email) : [] })); }
  function act(b) {
    const w = own(V().who, lc(b.email)); if (!w) throw new Error('Not found');
    if (b.what === 'verify') { if (!w.emailOk) throw new Error('They have not confirmed their email yet'); w.status = 'verified'; w.verifiedAt = Date.now(); w.why = ''; hqLog(`Verified: ${w.name} (${w.email})`);
      mail(w.email, 'You are verified on Veyra Academy', `Hi ${w.name},\n\nYou are verified on Veyra Academy. Your listings now show a "Verified" badge, and you never need to verify again with this email.\n\nVeyra Academy`); save(); return `${w.name} is verified. They got an email.`; }
    if (b.what === 'reject') { w.status = 'rejected'; w.why = str(b.why, 200).replace(/\.+$/, ''); hqLog(`Verification rejected: ${w.name}`);
      mail(w.email, 'About your verification on Veyra Academy', `Hi ${w.name || ''},\n\nWe could not give you the Verified badge yet.${w.why ? ' Reason: ' + w.why + '.' : ''} Your listings still work as normal. You can send more details any time on ${deps.BASE || ''}/verify.\n\nVeyra Academy`); save(); return 'Rejected. They got an email with the reason.'; }
    if (b.what === 'unverify') { w.status = 'pending'; w.verifiedAt = 0; hqLog(`Verification removed: ${w.name}`); save(); return 'Badge removed. Their listings keep working, without the badge.'; }
    throw new Error('Unknown action');
  }
  function file(email) { const w = own(V().who, lc(email)); if (!w || !w.file) return null; try { return { buf: fs.readFileSync(path.join(DIR, w.file)), type: w.ftype, name: w.fname || 'proof' }; } catch (_) { return null; } }

  /* --- the public /verify page (wrapped in the site header and footer by server.js) --- */
  function page(pre) {
    const e = escH, kind = own(KINDS, pre.kind) ? pre.kind : '';
    const opt = (v, l, cur) => `<option value="${e(v)}" ${v === cur ? 'selected' : ''}>${e(l)}</option>`;
    return `<section class="mk-hero"><span class="label">Optional</span><h1 class="mk-h1">Get the <em>Verified</em> badge</h1><p class="mk-sub">You do not need it to list anything. It tells academy owners a real business is behind your ad, tournament or offer, so more of them reply. Do it once per email.</p></section>
    <div class="vf-steps"><div><b>1</b><span>Confirm your email with a 6-digit code</span></div><div><b>2</b><span>Share whatever you have: GST, shop licence, Udyam, club letter, website or Instagram. All optional.</span></div><div><b>3</b><span>Veyra checks it within one working day and emails you</span></div></div>
    <div class="card vf-card"><div class="card-b">
      <form id="vf1" class="mk-form vf-f" novalidate><label class="field"><span>Your email</span><input class="input" name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" value="${e(pre.email || '')}" placeholder="the same email you list with"></label><div class="mk-out" role="alert"></div><button class="btn btn-primary btn-lg btn-block" type="submit">Send me a code</button></form>
      <form id="vf2" class="mk-form vf-f" hidden novalidate><label class="field"><span>6-digit code</span><input class="input mono" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"></label><div class="mk-out" role="alert"></div><button class="btn btn-primary btn-lg btn-block" type="submit">Confirm</button><button class="btn btn-quiet btn-block" type="button" id="vf-again">Use another email</button></form>
      <form id="vf3" class="mk-form vf-f" hidden novalidate>
        <div class="mk-note ok" id="vf-who"></div>
        <label class="field"><span>You are a</span><select class="select" name="kind">${Object.entries(KINDS).map(([k, l]) => opt(k, l, kind || 'brand')).join('')}</select></label>
        <label class="field"><span>Business or organisation name</span><input class="input" name="name" maxlength="80"></label>
        <label class="field" data-only="academy" hidden><span>Academy name on Veyra <small class="faint">(use the email you log in with)</small></span><input class="input" name="academy" maxlength="80"></label>
        <div class="grid g2"><label class="field"><span>City <small class="faint">(optional)</small></span><input class="input" name="city" maxlength="60"></label><label class="field"><span>Phone <small class="faint">(optional, never shown)</small></span><input class="input" name="phone" type="tel" inputmode="tel" maxlength="20"></label></div>
        <div class="grid g2"><label class="field"><span>Website <small class="faint">(optional)</small></span><input class="input" name="web" placeholder="https://"></label><label class="field"><span>Instagram <small class="faint">(optional)</small></span><input class="input" name="insta" placeholder="e.g. sportsline.kharghar" maxlength="40"></label></div>
        <div class="grid g2"><label class="field"><span>Document <small class="faint">(optional)</small></span><select class="select" name="ptype"><option value="">No document</option>${PROOFS.map(([k, l]) => opt(k, l, '')).join('')}</select></label><label class="field"><span>Its number <small class="faint">(optional, e.g. GSTIN)</small></span><input class="input mono" name="pnum" maxlength="40"></label></div>
        <label class="field"><span>Photo or PDF of it <small class="faint">(optional, under 4 MB)</small></span><input class="input" name="file" type="file" accept="image/png,image/jpeg,image/webp,application/pdf"></label>
        <label class="field"><span>Anything else <small class="faint">(optional)</small></span><textarea class="input textarea" name="note" rows="2" maxlength="300" placeholder="e.g. We run the Thane district badminton league since 2018"></textarea></label>
        <div class="mk-out" role="alert"></div><button class="btn btn-primary btn-lg btn-block" type="submit">Ask for the badge</button>
        <p class="mk-small faint">Only the Veyra team sees your documents. We never show your phone number or documents to anyone.</p></form>
      <div id="vf4" hidden class="vf-done"></div>
    </div></div>
    <p class="mk-small faint">Coaches: the only document Veyra Academy ever asks for is your coaching certificate, when you apply for a coach job.</p>
    <script>(function(){
      const $=id=>document.getElementById(id),K='vf_tok';let tok=sessionStorage.getItem(K)||'';
      const show=n=>{['vf1','vf2','vf3','vf4'].forEach((id,i)=>{$(id).hidden=i!==n-1})};
      const post=async(u,b)=>{const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Something went wrong. Try again.');return j};
      const out=(f,t,ok)=>{const o=f.querySelector('.mk-out');o.className='mk-out'+(t?(ok?' ok':' bad'):'');o.textContent=t||''};
      const busy=(f,on)=>f.querySelectorAll('button').forEach(b=>b.disabled=on);
      const ST={pending:'We have your details and are checking them. We email you within one working day.',verified:'You are verified. Your listings show the Verified badge.',rejected:'We could not verify you yet'};
      function done(s){const d=$('vf4');d.innerHTML='';const h=document.createElement('div');h.className='mk-note '+(s.status==='verified'?'ok':s.status==='rejected'?'bad':'');h.textContent=s.status==='rejected'?ST.rejected+(s.why?': '+s.why.replace(/\.$/,''):'')+'. Your listings still work as normal.':ST[s.status];d.appendChild(h);
        if(s.status!=='verified'){const b=document.createElement('button');b.className='btn btn-ghost btn-block';b.type='button';b.textContent=s.status==='rejected'?'Send more details':'Change what I sent';b.onclick=()=>show(3);d.appendChild(b)}
        const a=document.createElement('a');a.className='btn btn-primary btn-block';a.href='/#partners';a.textContent='Back to Veyra Academy';d.appendChild(a);show(4)}
      function step3(s){$('vf-who').textContent='Email confirmed'+(s.emailOk?'':'')+'. Now tell us about you. Everything below the name is optional.';const f=$('vf3');if(s.name)f.name.value=s.name;if(s.kind)f.kind.value=s.kind;kindUpd();if(s.status&&s.status!=='new')return done(s);show(3)}
      function kindUpd(){const f=$('vf3');f.querySelectorAll('[data-only]').forEach(x=>x.hidden=x.dataset.only!==f.kind.value)}
      $('vf3').kind.addEventListener('change',kindUpd);
      $('vf1').addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target;busy(f,1);out(f);try{const r=await post('/api/verify/code',{email:f.email.value.trim()});show(2);out($('vf2'),r.msg,1);$('vf2').code.focus()}catch(e){out(f,e.message)}busy(f,0)});
      $('vf2').addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target;busy(f,1);out(f);try{const r=await post('/api/verify/check',{email:$('vf1').email.value.trim(),code:f.code.value});tok=r.token;sessionStorage.setItem(K,tok);step3(r.status)}catch(e){out(f,e.message)}busy(f,0)});
      $('vf-again').onclick=()=>{sessionStorage.removeItem(K);tok='';show(1)};
      const b64=file=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(new Error('Could not read that file'));r.readAsDataURL(file)});
      $('vf3').addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target;busy(f,1);out(f);try{const b={token:tok};['kind','name','academy','city','phone','web','insta','ptype','pnum','note'].forEach(k=>b[k]=f[k].value.trim());
        const fl=f.file.files[0];if(fl){if(fl.size>4*1024*1024)throw new Error('Please pick a file under 4 MB');b.fdata=await b64(fl);b.ftype=fl.type;b.fname=fl.name}
        const r=await post('/api/verify/proof',b);done(r.status)}catch(e){out(f,e.message)}busy(f,0)});
      if(tok)post('/api/verify/status',{token:tok}).then(r=>step3(r.status)).catch(()=>{sessionStorage.removeItem(K);tok=''});
    })();</script>`;
  }
  const STYLE = '<style>.vf-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:0 0 16px}.vf-steps div{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;font-size:14.5px}.vf-steps b{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--wash);color:var(--brand)}.vf-card{max-width:640px}.vf-f{display:grid;gap:14px}.vf-done{display:grid;gap:10px}[hidden]{display:none!important}@media(max-width:760px){.vf-steps{grid-template-columns:1fr}}</style>';
  // public API used by the verify widget on every partner form
  async function api(p, b) {
    if (p === '/api/verify/code') return sendCode(b.email);
    if (p === '/api/verify/check') return checkCode(b.email, b.code);
    if (p === '/api/verify/status') return { status: status(b.token) };
    if (p === '/api/verify/proof') return proof(b);
    return null;
  }
  return { api, page, STYLE, emailOf, isVerified, statusOf: email => pub(own(V().who, lc(email))), list, act, file, KINDS, PROOFS, _V: V };
};
