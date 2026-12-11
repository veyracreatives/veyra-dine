/* Missing player details (1.18.0).
   The academy sends each family a WhatsApp message with a signed personal link: /d/<aid>.<pid>.<exp>.<ver>.<sig>
   The link opens a short form that asks ONLY for what is still empty. No login needed.
   - signed with db.hq.dSecret (HMAC-SHA256), valid 30 days, one player only
   - "Make new link" in the admin bumps pl.dv, which stops every older link
   - fills empty fields only (core action details.fill), so a forwarded link cannot change an existing email, phone or name
   1.28.0 one link for everyone: /d/<aid>.all.<exp>.<gver>.<sig>, for a WhatsApp group or broadcast list.
   The family types the WhatsApp number the academy has and the child's first name; both must match before the
   personal form opens, so nobody can look up a child by number alone. "New group link" bumps ac.dgv. */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const DAY = 864e5;

module.exports = ({ db, C, BASE, env, save, ping, escH, own, DATA, logoUrl }) => {
  const secret = () => db.hq.dSecret || (db.hq.dSecret = crypto.randomBytes(24).toString('hex'));
  const sig = v => crypto.createHmac('sha256', secret()).update('d|' + v).digest('base64url').slice(0, 22);
  const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

  function link(ac, pl, now) {
    const v = `${ac.id}.${pl.id}.${(Math.floor((now || Date.now()) / DAY) + 30).toString(36)}.${pl.dv || 0}`;
    return `${BASE}/d/${v}.${sig(v)}`;
  }
  function groupLink(ac, now) {
    const v = `${ac.id}.all.${(Math.floor((now || Date.now()) / DAY) + 30).toString(36)}.${ac.dgv || 0}`;
    return `${BASE}/d/${v}.${sig(v)}`;
  }
  /* -> { ac, pl } or { ac, all: true } or { why: 'bad' | 'old' | 'gone' } */
  function check(t) {
    const parts = String(t || '').split('.'); if (parts.length !== 5) return { why: 'bad' };
    const v = parts.slice(0, 4).join('.'); if (!db.hq.dSecret || !safeEq(sig(v), parts[4])) return { why: 'bad' };
    const [aid, pid, exp, ver] = parts; const ac = own(db.academies, aid); if (!ac) return { why: 'gone' };
    if (pid === 'all') return parseInt(exp, 36) < Math.floor(Date.now() / DAY) || String(ac.dgv || 0) !== ver ? { why: 'old', ac } : { ac, all: true };
    const pl = ac.players.find(x => x.id === pid && !x.left); if (!pl) return { why: 'gone' };
    if (parseInt(exp, 36) < Math.floor(Date.now() / DAY) || String(pl.dv || 0) !== ver) return { why: 'old', ac };
    return { ac, pl };
  }
  /* admins and managers get a link for every player who still has something missing */
  function addLinks(ac, bt) { const now = Date.now(); let any = false; (bt.players || []).forEach(o => { if (o.miss && o.miss.length) { const pl = ac.players.find(x => x.id === o.id); if (pl) { o.dlink = link(ac, pl, now); any = true; } } }); if (any) bt.dall = groupLink(ac, now); }

  const STYLE = `body{font:16px/1.5 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#F4F6FA;color:#14202e;margin:0;padding:20px 14px 40px;box-sizing:border-box}*{box-sizing:border-box}
.c{width:100%;max-width:520px;margin:0 auto;background:#fff;border-radius:22px;padding:26px 22px;box-shadow:0 20px 60px rgba(11,40,80,.10)}
.b{font-weight:800;letter-spacing:.05em;color:#0B5EAA;font-size:13px;margin-bottom:14px}h1{font-size:23px;line-height:1.25;margin:0 0 6px}p{color:#3d4b5c;margin:0 0 16px}
.who{display:flex;gap:12px;align-items:center;background:#F4F6FA;border-radius:14px;padding:12px 14px;margin:0 0 18px}.who i{flex:none;width:42px;height:42px;border-radius:50%;background:#0B5EAA;color:#fff;display:grid;place-items:center;font-style:normal;font-weight:800}
.who img{flex:none;width:48px;height:48px;border-radius:12px;object-fit:cover;background:#fff;border:1px solid #e3e8ef}.who b{display:block}.who small{color:#5b6b7c}
fieldset{border:0;padding:0;margin:0 0 6px}legend{font-weight:800;font-size:15px;margin:10px 0 10px;padding:0}
label{display:block;margin:0 0 14px}label>span{display:block;font-weight:600;font-size:14px;margin-bottom:6px}label>small{display:block;color:#6b7a8c;font-size:12.5px;margin-top:5px}
input,select,textarea{width:100%;height:50px;border:1.5px solid #dfe5ee;border-radius:12px;padding:0 14px;font:inherit;background:#fff;color:#14202e}textarea{height:auto;min-height:80px;padding:12px 14px}
input:focus,select:focus,textarea:focus{outline:3px solid rgba(11,94,170,.25);border-color:#0B5EAA}
.chk{display:flex;gap:10px;align-items:center;font-weight:600;font-size:14px;margin:-4px 0 14px}.chk input{width:22px;height:22px;flex:none}
.two{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}@media(max-width:420px){.two{grid-template-columns:1fr}}
.file{display:flex;align-items:center;gap:10px;border:1.5px dashed #c9d3e0;border-radius:12px;padding:12px 14px;cursor:pointer;font-weight:600;font-size:14px;margin:0 0 14px}.file input{display:none}.file em{font-style:normal;color:#0B5EAA;margin-left:auto;font-size:13px}
.done{list-style:none;padding:0;margin:0 0 18px;display:grid;gap:6px}.done li{display:flex;gap:8px;align-items:center;font-size:14px;color:#3d4b5c}.done li:before{content:"✓";color:#1a7f4b;font-weight:800}
.opt{color:#6b7a8c;font-weight:500}
button{display:flex;align-items:center;justify-content:center;width:100%;min-height:54px;border:0;border-radius:14px;background:#0B5EAA;color:#fff;font:inherit;font-weight:700;font-size:17px;cursor:pointer;margin-top:8px}button[disabled]{opacity:.6}
.err{background:#FDECEC;color:#9b1c1c;border-radius:12px;padding:12px 14px;font-size:14px;margin:8px 0 0;display:none}.ok{background:#E7F6EE;color:#14532d;border-radius:12px;padding:14px;font-size:15px}
.foot{text-align:center;color:#6b7a8c;font-size:12.5px;margin:18px auto 0;max-width:520px}.foot a{color:#0B5EAA}`;
  const shell = (title, inner) => `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${escH(title)} · Veyra Academy</title><style>${STYLE}</style></head><body><div class="c"><div class="b">VEYRA ACADEMY</div>${inner}</div><p class="foot">Your details go only to the academy. <a href="${BASE}/privacy">Privacy</a></p></body></html>`;
  const msgPage = (t, body) => shell(t, `<h1>${escH(t)}</h1>${body}`);
  const ini = n => escH(String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase());
  const F = (id, label, o = {}) => `<label for="${id}"><span>${label}${o.opt ? ' <span class="opt">(optional)</span>' : ''}</span>${o.sel ? `<select id="${id}" name="${id}"><option value="">${o.sel0 || 'Pick one'}</option>${o.sel.map(x => `<option>${escH(x)}</option>`).join('')}</select>` : o.area ? `<textarea id="${id}" name="${id}" maxlength="${o.max || 200}" placeholder="${escH(o.ph || '')}"></textarea>` : `<input id="${id}" name="${id}" type="${o.type || 'text'}" ${o.im ? `inputmode="${o.im}"` : ''} ${o.ac ? `autocomplete="${o.ac}"` : ''} maxlength="${o.max || 120}" placeholder="${escH(o.ph || '')}" ${o.min ? `min="${o.min}" max="${o.maxd}"` : ''}>`}${o.help ? `<small>${o.help}</small>` : ''}</label>`;

  /* the form: only what is missing (required block) + optional health/address/photo when still empty */
  function form(ac, pl, tok, demo) {
    const miss = C.missingOf(pl), md = pl.med || {}, docs = pl.docs || {}, today = C.T.date(Date.now());
    const have = [];
    if (!miss.includes('parent')) have.push('Parent name'); if (!miss.includes('email')) have.push('Parent email'); if (!miss.includes('phone')) have.push('WhatsApp number'); if (!miss.includes('dob')) have.push('Date of birth'); if (!miss.includes('emerg')) have.push('Emergency contact');
    const need = [];
    if (miss.includes('parent')) need.push(F('name', 'Parent or guardian full name', { ac: 'name', max: 60, ph: 'e.g. Priya Sharma' }));
    if (miss.includes('phone')) need.push(F('phone', 'Parent WhatsApp number', { type: 'tel', im: 'tel', ac: 'tel', max: 20, ph: 'e.g. 98200 12345' }));
    if (miss.includes('email')) need.push(F('email', 'Parent email', { type: 'email', im: 'email', ac: 'email', ph: 'you@example.com', help: 'You get a free parent app login: attendance, fees and notices.' }));
    if (miss.includes('dob')) need.push(F('dob', `${escH(pl.name.split(' ')[0])}'s date of birth`, { type: 'date', min: '1940-01-01', maxd: today }));
    if (miss.includes('emerg')) need.push(`<label class="chk" for="same"><input type="checkbox" id="same" name="same"> Emergency contact is the parent above</label><div class="two" id="emg">${F('ename', 'Emergency contact name', { max: 60, ph: 'e.g. Rahul Sharma' })}${F('ephone', 'Emergency phone', { type: 'tel', im: 'tel', max: 20, ph: 'e.g. 98200 12345' })}</div>`);
    const opt = [];
    if (!md.blood) opt.push(F('blood', 'Blood group', { opt: 1, sel: C.BLOOD, sel0: 'Not sure' }));
    if (!md.allergy) opt.push(F('allergy', 'Allergies', { opt: 1, max: 100, ph: 'e.g. Peanuts, dust' }));
    if (!md.note) opt.push(F('note', 'Anything the coach should know', { opt: 1, area: 1, ph: 'e.g. Carries an inhaler' }));
    if (!pl.addr) opt.push(F('addr', 'Home address', { opt: 1, area: 1, ph: 'Flat, building, area, city' }));
    if (!docs.photo) opt.push(`<label class="file" for="photo">📷 Photo of ${escH(pl.name.split(' ')[0])} <span class="opt">(optional)</span><em id="photoN">Choose</em><input type="file" id="photo" accept="image/*"></label>`);
    if (!docs.birth) opt.push(`<label class="file" for="birth">📄 Birth certificate <span class="opt">(optional)</span><em id="birthN">Choose</em><input type="file" id="birth" accept="image/*,application/pdf"></label>`);
    if (!need.length && !opt.length) return msgPage('All details are in', `<p>${escH(ac.name)} already has everything for ${escH(pl.name)}. Thank you!</p>`);
    return shell(`Details for ${pl.name}`, `<h1>${need.length ? 'A few details, please' : 'Anything else?'}</h1><p>${escH(ac.name)} asked for these. It takes about a minute.</p>
<div class="who">${logoUrl && logoUrl(ac) ? `<img src="${escH(logoUrl(ac))}" alt="${escH(ac.name)} logo" width="48" height="48">` : `<i>${ini(pl.name)}</i>`}<div><b>${escH(pl.name)}</b><small>${escH(ac.name)}</small></div></div>
${have.length ? `<ul class="done">${have.map(h => `<li>${h} already with the academy</li>`).join('')}</ul>` : ''}
<form id="f" novalidate>${need.length ? `<fieldset><legend>Needed</legend>${need.join('')}</fieldset>` : ''}${opt.length ? `<fieldset><legend>Good to have</legend>${opt.join('')}</fieldset>` : ''}
<button type="submit" id="go">Send to ${escH(ac.name.length > 26 ? 'the academy' : ac.name)}</button><div class="err" id="er" role="alert"></div></form>
<script>(function(){var T=${JSON.stringify(demo ? '' : tok)},f=document.getElementById('f'),er=document.getElementById('er'),go=document.getElementById('go'),same=document.getElementById('same'),files={};
function v(id){var e=document.getElementById(id);return e?e.value.trim():''}
if(same)same.addEventListener('change',function(){document.getElementById('emg').style.display=same.checked?'none':''});
function shrink(file,cb){if(!/^image\\//.test(file.type)||/heic/i.test(file.type)){var r=new FileReader();r.onload=function(){cb(String(r.result).split(',')[1],file.type)};r.readAsDataURL(file);return}
var img=new Image(),u=URL.createObjectURL(file);img.onload=function(){var s=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);cb(c.toDataURL('image/jpeg',.85).split(',')[1],'image/jpeg')};img.onerror=function(){cb(null)};img.src=u}
['photo','birth'].forEach(function(k){var i=document.getElementById(k);if(!i)return;i.addEventListener('change',function(){var x=i.files[0];if(!x)return;if(x.size>8*1024*1024){alert('Please pick a file under 8 MB');i.value='';return}
document.getElementById(k+'N').textContent='Adding…';shrink(x,function(d,t){if(!d){document.getElementById(k+'N').textContent='Could not read';return}if(d.length>4.2e6){document.getElementById(k+'N').textContent='Too big';return}files[k]={data:d,type:t,name:x.name.slice(0,80)};document.getElementById(k+'N').textContent='✓ '+x.name.slice(0,24)})})});
f.addEventListener('submit',function(e){e.preventDefault();er.style.display='none';
var b={t:T,name:v('name'),phone:v('phone'),email:v('email'),dob:v('dob'),same:same?same.checked:false,ename:v('ename'),ephone:v('ephone'),blood:v('blood'),allergy:v('allergy'),note:v('note'),addr:v('addr'),files:files};
if(!T){er.className='ok';er.textContent='This is the demo. On a real academy link, these details are saved straight to the player and the academy sees them at once.';er.style.display='block';return}
go.disabled=true;go.textContent='Sending…';
fetch('/api/d/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){
if(!x.ok)throw new Error(x.j.error||'Could not save. Try again.');
document.querySelector('.c').innerHTML='<div class="b">VEYRA ACADEMY</div><h1>Thank you!</h1><p class="ok">'+x.j.msg.replace(/[<>&]/g,'')+'</p>'+(x.j.left&&x.j.left.length?'<p style="margin-top:14px">Still missing: '+x.j.leftText.replace(/[<>&]/g,'')+'. You can open the same link again to add it.</p>':'<p style="margin-top:14px">You can close this page.</p>')+(x.j.login?'<p>We emailed you a login for the parent app.</p>':'');window.scrollTo(0,0)
}).catch(function(e){er.className='err';er.textContent=e.message;er.style.display='block';go.disabled=false;go.textContent='Try again'})});})();</script>`);
  }

  /* the group link: find your child first */
  function findPage(ac, tok) {
    return shell(`Details for ${ac.name}`, `<h1>A few details, please</h1><p>${escH(ac.name)} is missing some details for a few players. Find your child to see what is needed.</p>
<div class="who">${logoUrl && logoUrl(ac) ? `<img src="${escH(logoUrl(ac))}" alt="${escH(ac.name)} logo" width="48" height="48">` : `<i>${ini(ac.name)}</i>`}<div><b>${escH(ac.name)}</b><small>Takes about a minute. No login needed.</small></div></div>
<form id="f" novalidate>${F('phone', 'Your WhatsApp number', { type: 'tel', im: 'tel', ac: 'tel', max: 20, ph: 'e.g. 98200 12345', help: 'The number the academy has for you.' })}${F('child', "Your child's first name", { max: 40, ph: 'e.g. Aarav' })}
<button type="submit" id="go">Find my child</button><div class="err" id="er" role="alert"></div></form>
<script>(function(){var T=${JSON.stringify(tok)},f=document.getElementById('f'),er=document.getElementById('er'),go=document.getElementById('go');
f.addEventListener('submit',function(e){e.preventDefault();er.style.display='none';var ph=document.getElementById('phone').value.trim(),c=document.getElementById('child').value.trim();
if(ph.replace(/\D/g,'').length<10||!c){er.className='err';er.textContent='Please type your WhatsApp number and your child\'s first name.';er.style.display='block';return}
go.disabled=true;go.textContent='Finding…';
fetch('/api/d/find',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({t:T,phone:ph,child:c})}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){
if(!x.ok)throw new Error(x.j.error||'Could not check. Try again.');
if(x.j.t){location.href='/d/'+x.j.t;return}
er.className='ok';er.textContent=x.j.msg;er.style.display='block';go.disabled=false;go.textContent='Find another child'
}).catch(function(e){er.className='err';er.textContent=e.message;er.style.display='block';go.disabled=false;go.textContent='Try again'})});})();</script>`);
  }
  /* POST /api/d/find: number + first name -> that child's personal link */
  function find(b) {
    const r = check(b.t);
    if (r.why === 'old') throw new Error('This link has expired. Ask the academy for a new one.');
    if (r.why || !r.all) throw new Error('This link is not valid. Ask the academy for a new one.');
    const ac = r.ac; if (!C.planActive(ac, Date.now())) throw new Error('This form is closed for now. Please give the details to the academy directly.');
    const ten = x => String(x || '').replace(/\D/g, '').slice(-10), ph = ten(b.phone);
    const nm = x => String(x || '').toLowerCase().replace(/[^a-z\u0900-\u097f ]/g, ' ').trim().split(/\s+/);
    const want = nm(b.child); if (ph.length < 10 || !want[0]) throw new Error("Please type your WhatsApp number and your child's first name.");
    const pl = ac.players.find(p => !p.left && ten(p.parentPhone) === ph && (nm(p.name)[0] === want[0] || nm(p.name).join(' ') === want.join(' ')));
    if (!pl) throw new Error("We could not find that number with that name. Use the number the academy has for you, or ask the academy to send you your own link.");
    if (!C.missingOf(pl).length) return { msg: `${ac.name} already has all the details for ${pl.name}. Thank you!` };
    return { t: link(ac, pl).split('/d/')[1] };
  }

  function page(t) {
    if (t === 'demo') { // demo academy: same form, nothing saved
      const pl = { id: 'demo', name: 'Aarav Mehta', parentName: 'Parent', parentEmail: '', parentPhone: '9820012345', dob: '', med: {}, docs: {} };
      return form({ name: 'Kickstart Sports Academy' }, pl, '', true);
    }
    const r = check(t);
    if (r.why === 'bad' || r.why === 'gone') return msgPage('This link is not valid', '<p>Please ask the academy to send you a new link on WhatsApp.</p>');
    if (r.why === 'old') return msgPage('This link has expired', `<p>Links work for 30 days. Please ask ${escH(r.ac.name)} to send you a new one on WhatsApp.</p>`);
    if (!C.planActive(r.ac, Date.now())) return msgPage('This form is closed for now', `<p>Please give the details to ${escH(r.ac.name)} directly.</p>`);
    if (r.all) return findPage(r.ac, t);
    return form(r.ac, r.pl, t, false);
  }

  /* POST /api/d/save */
  function saveFrom(b) {
    const r = check(b.t);
    if (r.why === 'old') throw new Error('This link has expired. Ask the academy for a new one.');
    if (r.why || r.all) throw new Error('This link is not valid. Ask the academy for a new one.');
    const { ac, pl } = r; if (!C.planActive(ac, Date.now())) throw new Error('This form is closed for now. Please give the details to the academy directly.');
    const files = {}, written = [];
    ['photo', 'birth'].forEach(k => {
      const f = b.files && b.files[k]; if (!f || (pl.docs || {})[k]) return;
      if (!/^(image\/(png|jpe?g|webp|heic)|application\/pdf)$/.test(f.type || '') || (k === 'photo' && f.type === 'application/pdf')) throw new Error(k === 'photo' ? 'The photo must be a picture' : 'Use a photo or a PDF of the birth certificate');
      const buf = Buffer.from(String(f.data || ''), 'base64'); if (!buf.length || buf.length > 3.2 * 1024 * 1024) throw new Error('Please pick a file under 3 MB');
      const id = crypto.randomBytes(12).toString('hex'); written.push({ id, buf, meta: { id, aid: ac.id, pid: pl.id, key: k, name: String(f.name || k).slice(0, 80), type: f.type, size: buf.length, at: Date.now(), via: 'link' } });
      files[k] = { file: id, name: String(f.name || k).slice(0, 80) };
    });
    const had = !!pl.parentEmail;
    const ctx = { uid: '', role: 'link', sid: '', name: (C.missingOf(pl).includes('parent') ? String(b.name || '').trim().slice(0, 60) : pl.parentName) || 'Family', now: Date.now() };
    const res = C.act(ac, ctx, 'details.fill', Object.assign({}, b, { pid: pl.id, files }), env); // throws on bad input: nothing written yet
    written.forEach(w => { fs.writeFileSync(path.join(DATA, 'files', w.id), w.buf); db.files[w.id] = w.meta; });
    save(); ping(ac.id);
    const left = (res.data || {}).left || [];
    return { msg: res.msg, left, leftText: C.missText(left), login: !had && !!pl.parentEmail };
  }

  /* HQ: how many players per academy still miss details */
  const counts = ac => { const act = ac.players.filter(p => !p.left); return { n: act.length, miss: act.filter(p => C.missingOf(p).length).length }; };

  return { link, groupLink, check, addLinks, page, saveFrom, find, counts };
};
