/* Builds the print HTML for the PDF guide from lib/guide-content.js (the same text as /guide).
   node tools/guide-pdf.js OUT_DIR [pages.json]
   Writes OUT_DIR/cover.html and OUT_DIR/body.html. pages.json ({ slug: page }) fills the contents page numbers.
   tools/guide-pdf.py runs this twice and prints the PDF to public/guide/veyra-academy-guide.pdf. */
const fs = require('fs'), path = require('path');
const { CATS, ARTICLES } = require('../lib/guide-content.js');
const OUT = process.argv[2], PAGES = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : {};
const SITE = 'https://academy.veyracreatives.com';
const IMG = 'file://' + (process.env.GUIDE_IMG || path.resolve(__dirname, '../public/guide/img')) + '/';
const EXT = process.env.GUIDE_IMG ? '.jpg' : '.webp';
const ICON = 'file://' + path.resolve(__dirname, '../public/icon.svg');
const P = { trial: 10, monthly: 1450, yearly: 8500, xm: 500, xy: 3000 };
const inr = n => Number(n).toLocaleString('en-IN');
const fill = s => String(s || '').replace(/\{TRIAL\}/g, P.trial).replace(/\{MONTHLY\}/g, inr(P.monthly)).replace(/\{YEARLY\}/g, inr(P.yearly)).replace(/\{XM\}/g, inr(P.xm)).replace(/\{XY\}/g, inr(P.xy))
  .replace(/href="\//g, `href="${SITE}/`);
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const inCat = k => ARTICLES.filter(a => a.cat === k);
const MONTH = 'December 2026';

/* fonts: FONT_DIR = a folder with @fontsource packages (offline build); otherwise Google Fonts */
const FD = process.env.FONT_DIR;
const ff = (fam, pkg, w, st) => `@font-face{font-family:"${fam}";font-style:${st || 'normal'};font-weight:${w};src:url(file://${FD}/@fontsource/${pkg}/files/${pkg}-latin-${w}-${st || 'normal'}.woff2) format("woff2")}`;
const FONTS = FD ? `<style>${[400, 500, 600, 700].map(w => ff('Inter', 'inter', w)).join('')}${[600, 700, 800, 900].map(w => ff('Archivo', 'archivo', w)).join('')}${[500, 600].map(w => ff('JetBrains Mono', 'jetbrains-mono', w)).join('')}${ff('DM Serif Display', 'dm-serif-display', 400)}${ff('DM Serif Display', 'dm-serif-display', 400, 'italic')}${[400, 700].map(w => `@font-face{font-family:"Noto Sans Devanagari";font-weight:${w};src:url(file://${FD}/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-${w}-normal.woff2) format("woff2")}`).join('')}</style>`
  : '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700;800;900&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=DM+Serif+Display:ital@0;1&display=swap">';
const BASECSS = `@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0}body{font:10.4pt/1.58 Inter,"Noto Sans Devanagari",sans-serif;color:#0F1B2A;-webkit-print-color-adjust:exact;print-color-adjust:exact}
a{color:#0B5EAA;text-decoration:none}b{font-weight:700;color:#0F1B2A}.mono{font-family:"JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase}`;

/* ---------- cover ---------- */
const cover = `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${BASECSS}
.c{width:210mm;height:297mm;position:relative;overflow:hidden;background:#F4F6FA}
.top{height:168mm;background:radial-gradient(120% 90% at 85% 0%,#1E7FD6 0%,#0B5EAA 45%,#073F75 100%);color:#fff;padding:22mm 20mm 0;position:relative}
.top:after{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px);background-size:12mm 12mm}
.br{display:flex;align-items:center;gap:4mm;position:relative;z-index:1}.br img{width:13mm;height:13mm;border-radius:3.5mm;box-shadow:0 0 0 1.2mm rgba(255,255,255,.18)}.br b{color:#fff;font:900 15pt/1 Archivo,sans-serif;letter-spacing:.06em;display:block}.br small{font:500 7.5pt/1 "JetBrains Mono",monospace;letter-spacing:.18em;color:#CFE2F6;display:block;margin-top:1.6mm}
.k{position:relative;z-index:1;margin-top:24mm;font:600 9pt/1 "JetBrains Mono",monospace;letter-spacing:.24em;color:#CFE2F6}
h1{position:relative;z-index:1;font:900 46pt/.98 Archivo,sans-serif;letter-spacing:-.01em;margin:6mm 0 0;color:#fff}h1 i{font:italic 400 46pt/1 "DM Serif Display",serif;color:#BFDCFA;letter-spacing:0}
.sub{position:relative;z-index:1;font-size:12.5pt;line-height:1.5;color:#E3EEFA;max-width:130mm;margin-top:7mm}
.roles{position:relative;z-index:1;display:flex;gap:2.5mm;margin-top:8mm}.roles span{border:1px solid rgba(255,255,255,.4);border-radius:99px;padding:1.8mm 4.5mm;font:600 9pt Inter,sans-serif;color:#fff}
.shot{position:absolute;left:20mm;right:20mm;top:138mm;border-radius:5mm;overflow:hidden;box-shadow:0 8mm 22mm rgba(7,40,80,.35);border:1.2mm solid #fff;background:#fff;z-index:2}
.shot img{display:block;width:100%}
.ft{position:absolute;left:20mm;right:20mm;bottom:16mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:9pt;color:#3B4A5C}.ft b{display:block;font:800 11pt Archivo,sans-serif}
.ed{font:600 8pt "JetBrains Mono",monospace;letter-spacing:.16em;color:#0B5EAA;text-align:right}</style></head><body>
<div class="c"><div class="top"><div class="br"><img src="${ICON}"><span><b>VEYRA ACADEMY</b><small>SPORTS ACADEMY APP</small></span></div>
<div class="k">THE COMPLETE GUIDE · ${ARTICLES.length} TOPICS</div>
<h1>How to use<br>Veyra <i>Academy</i></h1>
<p class="sub">Every screen, step by step, for owners, managers, coaches and parents. Set up in a day, then run attendance, UPI fees and parent updates from one app.</p>
<div class="roles"><span>Owner</span><span>Manager</span><span>Coach</span><span>Parent</span></div></div>
<div class="shot"><img src="${IMG}admin-home${EXT}"></div>
<div class="ft"><div><b>academy.veyracreatives.com</b>Search every topic online at academy.veyracreatives.com/guide<br>Help: marketing@veyracreatives.com</div><div class="ed">EDITION 1<br>${MONTH.toUpperCase()}</div></div></div></body></html>`;

/* ---------- body ---------- */
const Y = '<span class="y">●</span>', N = '<span class="n">–</span>', V = t => `<span class="v">${t}</span>`;
const MATRIX = [
  ['Home screen for the day', Y, Y, Y, Y],
  ['Admissions and leads', Y, Y, N, N],
  ['Players and batches', Y, Y, N, N],
  ['Player attendance', V('2 months back'), V('30 days back'), V('Today'), V('View')],
  ['Coach attendance', Y, Y, V('Own, if on'), N],
  ['Fees, UPI approvals, receipts', Y, N, V('Read only, if shared'), V('Pay and receipts')],
  ['Fee reminders', Y, N, N, V('Receives')],
  ['Training plans', Y, Y, Y, N],
  ['Tournaments and matches', Y, Y, Y, V('View')],
  ['Sport records and progress cards', Y, Y, Y, V('View')],
  ['Health and documents', Y, Y, V('Own batches'), V('Own child')],
  ['Kit and equipment', Y, Y, N, N],
  ['Notices', Y, Y, V('Own batches'), V('Receives')],
  ['Offers', Y, Y, N, V('Receives')],
  ['Coaches, salaries and expenses', Y, N, N, N],
  ['Reports, settings and plan', Y, N, N, N]
];
const pg = s => PAGES[s] ? PAGES[s] : '';
const USED = new Set();
const art = (a, first) => {
  const fresh = a.img && !USED.has(a.img); if (a.img) USED.add(a.img);
  const phone = fresh && /^m-/.test(a.img || '');
  const img = fresh ? `<figure class="${phone ? 'ph' : 'dk'}"><img src="${IMG}${a.img}${EXT}"><figcaption>${esc(a.alt)} · demo academy</figcaption></figure>` : '';
  return `<section class="art" id="${a.slug}" data-slug="${a.slug}">
<div class="keep"><div class="ah"><div class="mono tag">${(a.who || []).join(' · ')}</div><h3>${esc(a.title)}</h3><div class="url">Online: <a href="${SITE}/guide/${a.slug}">academy.veyracreatives.com/guide/${a.slug}</a></div></div>
<p class="intro">${fill(a.intro)}</p>
${phone ? '</div>' : img + '</div>'}${phone ? `<div class="wrapph">${img}<div class="flow">` : ''}
${a.steps && a.steps.length ? `<ol class="steps">${a.steps.map(([t, x]) => `<li><b>${t}.</b> ${fill(x)}</li>`).join('')}</ol>` : ''}
${(a.parts || []).map(p => `<div class="part"><h4>${esc(p.h)}</h4>${(p.p || []).map(x => `<p>${fill(x)}</p>`).join('')}${p.list ? `<ul>${p.list.map(x => `<li>${fill(x)}</li>`).join('')}</ul>` : ''}</div>`).join('')}
${a.faq && a.faq.length ? `<div class="faq">${a.faq.map(([q, x]) => `<div class="qa"><b>${esc(q)}</b><p>${fill(x)}</p></div>`).join('')}</div>` : ''}
${a.tips && a.tips.length ? `<div class="tip"><span class="mono">Good to know</span>${a.tips.map(t => `<p>${fill(t)}</p>`).join('')}</div>` : ''}
${phone ? '</div></div>' : ''}
</section>`;
};

const body = `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${BASECSS}
@page{size:A4;margin:16mm 17mm 17mm}
.pb{break-before:page}
h2.sec{font:900 30pt/1 Archivo,sans-serif;letter-spacing:-.01em;margin:0 0 3mm;color:#0F1B2A}
.secno{font:600 9pt "JetBrains Mono",monospace;letter-spacing:.2em;color:#0B5EAA}
.sechead{border-bottom:2px solid #0B5EAA;padding-bottom:5mm;margin-bottom:7mm}
.sechead p{margin:0;color:#3B4A5C;font-size:11.5pt}
.big{font:800 64pt/0.9 Archivo,sans-serif;color:#E3ECF7;float:right;margin:-4mm 0 0 6mm}
.art{margin:0 0 9mm;padding-top:1mm}
.ah{break-after:avoid}.keep{break-inside:avoid}
.ah h3{font:800 17pt/1.15 Archivo,sans-serif;margin:1.2mm 0 1mm;color:#0F1B2A}
.tag{font-size:7.2pt;color:#0B5EAA}.url{font-size:8pt;color:#66768A}
.intro{font-size:11pt;color:#24364A;margin:3mm 0 4mm}
figure{margin:0 0 4.5mm;break-inside:avoid}figure img{width:100%;display:block;border:1px solid #DCE4EE;border-radius:2.5mm}
figure.dk img{max-height:96mm;object-fit:cover;object-position:top}
figcaption{font-size:7.6pt;color:#66768A;margin-top:1.4mm}
.wrapph{display:grid;grid-template-columns:52mm 1fr;gap:7mm;align-items:start}.wrapph figure{margin:0}.wrapph figure img{max-height:100mm;object-fit:cover;object-position:top;border-radius:4mm}
ol.steps{list-style:none;counter-reset:s;margin:0 0 3mm;padding:0}
ol.steps li{counter-increment:s;position:relative;padding:2.2mm 0 2.2mm 10mm;border-top:1px solid #E6ECF3;break-inside:avoid;color:#3B4A5C}
ol.steps li:first-child{border-top:0}
ol.steps li:before{content:counter(s);position:absolute;left:0;top:2.3mm;width:6.4mm;height:6.4mm;border-radius:1.8mm;background:#0B5EAA;color:#fff;font:800 9pt/6.4mm Archivo,sans-serif;text-align:center}
.part{break-inside:avoid;margin:3mm 0}.part h4{font:700 11.5pt Archivo,sans-serif;margin:0 0 1mm;color:#0F1B2A}.part p{margin:1mm 0;color:#3B4A5C}.part ul{margin:1mm 0;padding-left:5mm;color:#3B4A5C}.part li{margin:.8mm 0}
.tip{background:#FFF8E6;border:1px solid #F1DFA9;border-radius:2.5mm;padding:3mm 4mm;margin-top:3.5mm;break-inside:avoid}.tip .mono{font-size:7pt;color:#8A6A10;display:block;margin-bottom:1mm}.tip p{margin:1mm 0;color:#4A3D14}
.faq .qa{break-inside:avoid;border-top:1px solid #E6ECF3;padding:2.4mm 0}.faq .qa p{margin:.6mm 0 0;color:#3B4A5C}
/* front pages */
.toc h2{font:900 24pt Archivo,sans-serif;margin:0 0 4mm}
.toccols{column-count:2;column-gap:10mm}
.tc{break-inside:avoid;margin-bottom:3.2mm}.tc .h{display:flex;gap:2.5mm;align-items:baseline;font:800 10.5pt Archivo,sans-serif;border-bottom:1.5px solid #0B5EAA;padding-bottom:1mm;margin-bottom:1mm}.tc .h span{font:600 7.5pt "JetBrains Mono",monospace;color:#0B5EAA}
.tc a{display:flex;justify-content:space-between;gap:3mm;color:#24364A;font-size:8.3pt;padding:.2mm 0;line-height:1.4}.tc a i{font-style:normal;color:#66768A;font-variant-numeric:tabular-nums}
.how{display:grid;grid-template-columns:1fr 1fr;gap:5mm;margin:0 0 5mm}.box{border:1px solid #DCE4EE;border-radius:3mm;padding:4mm 5mm;background:#F7F9FC}.box h4{margin:0 0 1.5mm;font:800 11pt Archivo,sans-serif}.box p{margin:0;color:#3B4A5C;font-size:9.6pt}
table.mx{width:100%;border-collapse:collapse;font-size:9.4pt;margin-top:3mm}table.mx th{font:600 7.5pt "JetBrains Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:#fff;background:#0B5EAA;padding:2.4mm 2mm;text-align:center}table.mx th:first-child{text-align:left;border-radius:2mm 0 0 0}table.mx th:last-child{border-radius:0 2mm 0 0}
table.mx td{border-bottom:1px solid #E6ECF3;padding:1.6mm 2mm;text-align:center;color:#3B4A5C}table.mx td:first-child{text-align:left;font-weight:600;color:#0F1B2A}table.mx tr:nth-child(even) td{background:#F7F9FC}
.y{color:#0B5EAA;font-size:11pt}.n{color:#B5C0CD}.v{font-size:8pt;color:#24364A}
.rt{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin-top:3mm}.rt .box{padding:3mm 4mm}.rt .box ul{margin:.5mm 0 0;padding-left:4mm;color:#3B4A5C;font-size:8.8pt;line-height:1.45}.rt .box li{margin:.6mm 0}
.end{margin-top:9mm;background:#0B5EAA;color:#fff;border-radius:4mm;padding:7mm 8mm;display:flex;justify-content:space-between;align-items:center;gap:6mm}.end b{color:#fff;font:800 15pt Archivo,sans-serif;display:block}.end p{margin:1mm 0 0;color:#D6E6F7}.end .q{font:600 9pt "JetBrains Mono",monospace;letter-spacing:.08em;text-align:right;color:#fff;line-height:1.8}
</style></head><body>

<section class="toc"><div class="secno">CONTENTS</div><h2>What is inside</h2>
<div class="how"><div class="box"><h4>New to Veyra Academy?</h4><p>Read <b>Getting started</b> and <b>Set up your academy</b> first. In a day you can have batches, coaches, players and your UPI ID in. Then share the app with parents.</p></div>
<div class="box"><h4>Looking for one thing?</h4><p>Every topic is also online with search at <a href="${SITE}/guide">academy.veyracreatives.com/guide</a>. Each topic below shows its own web address.</p></div></div>
<div class="toccols">${CATS.map(([k, n], i) => `<div class="tc"><div class="h"><span>${String(i + 1).padStart(2, '0')}</span>${esc(n)}</div>${inCat(k).map(a => `<a href="#${a.slug}"><span>${esc(a.title)}</span><i>${pg(a.slug)}</i></a>`).join('')}</div>`).join('')}</div></section>

<section class="pb"><div class="secno">AT A GLANCE</div><h2 class="sec">Who does what</h2><div class="sechead"><p>Everyone logs in at academy.veyracreatives.com and sees the app for their role. Changes show up live in the other apps.</p></div>
<table class="mx"><tr><th>Feature</th><th>Owner</th><th>Manager</th><th>Coach</th><th>Parent</th></tr>${MATRIX.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>
<p style="font-size:8.6pt;color:#66768A;margin-top:3mm">● = full use · – = not in that app. Coaches see only their own batches. Grow add-ons: the owner has all of them; the manager has Kit store, Events and Rent out grounds; coaches add scout comments and take courses; parents see scout profiles and events.</p>
</section>

${CATS.map(([k, n, d], i) => `<section class="pb"><div class="secno">SECTION ${String(i + 1).padStart(2, '0')}</div><h2 class="sec">${esc(n)}</h2><div class="sechead"><p>${esc(d)}</p></div>
${inCat(k).map((a, j) => art(a, j === 0)).join('')}</section>`).join('')}

<div style="break-inside:avoid"><h2 class="sec" style="font-size:20pt;margin-top:10mm">A simple routine</h2>
<div class="rt"><div class="box"><h4>Every day</h4><ul><li>Mark attendance for each session (coaches).</li><li>Mark coaches in (manager).</li><li>Approve UPI payments on the Dashboard.</li></ul></div>
<div class="box"><h4>Every week</h4><ul><li>Move enquiries along the Admissions board.</li><li>Check overdue fees and low kit.</li><li>Post notices for matches and holidays.</li></ul></div>
<div class="box"><h4>Every month</h4><ul><li>Pay salaries in Expenses & salaries.</li><li>Share progress cards with parents.</li><li>Look at Reports and download CSVs.</li></ul></div></div></div>
<div class="end"><div><b>Need a hand?</b><p>Email us and we reply the same day. Free trial: ${P.trial} days, then ₹${inr(P.monthly)} a month or ₹${inr(P.yearly)} a year. No GST.</p></div><div class="q">MARKETING@VEYRACREATIVES.COM<br>ACADEMY.VEYRACREATIVES.COM/GUIDE</div></div>
</body></html>`;

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'cover.html'), cover);
fs.writeFileSync(path.join(OUT, 'body.html'), body);
console.log('written', OUT);
