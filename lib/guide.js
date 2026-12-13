/* Help centre (1.23.0): /guide (search + every topic), /guide/<slug> (one page per topic), /guide/search.json.
   Server-rendered for Google. Content: lib/guide-content.js (also used for the PDF guide). */
const { CATS, ARTICLES } = require('./guide-content.js');

module.exports = function init({ BASE, VERSION, plans, extraFee }) {
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const strip = h => String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const inr = n => Number(n || 0).toLocaleString('en-IN');
  const fill = s => { const P = plans(); return String(s || '').replace(/\{TRIAL\}/g, P.trial).replace(/\{MONTHLY\}/g, inr(P.monthly)).replace(/\{YEARLY\}/g, inr(P.yearly)).replace(/\{XM\}/g, inr(extraFee(P, 'monthly'))).replace(/\{XY\}/g, inr(extraFee(P, 'yearly'))); };
  const BY = Object.fromEntries(ARTICLES.map(a => [a.slug, a]));
  const CAT = Object.fromEntries(CATS.map(([k, n, d]) => [k, { k, n, d }]));
  const inCat = k => ARTICLES.filter(a => a.cat === k);
  const PDF = '/guide/veyra-academy-guide.pdf';
  const textOf = a => strip(fill([a.intro, ...(a.steps || []).map(s => s.join(' ')), ...(a.parts || []).map(p => [p.h, ...(p.p || []), ...(p.list || [])].join(' ')), ...(a.tips || []), ...(a.faq || []).map(f => f.join(' '))].join(' ')));
  const index = () => ARTICLES.map(a => ({ s: a.slug, t: a.title, c: CAT[a.cat].n, d: strip(fill(a.desc)), w: (a.who || []).join(' '), k: a.keys || '', b: textOf(a).slice(0, 1600) }));

  const CSS = `:root{--b:#0B5EAA;--bd:#084A87;--bg:#F4F6FA;--ink:#0F1B2A;--ink2:#3B4A5C;--ink3:#66768A;--line:#E1E7EF;--card:#fff;--tint:#E8F1FB}
*{box-sizing:border-box}html{scroll-padding-top:84px}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
a{color:var(--b)}img{max-width:100%;height:auto;display:block}
.gh{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.96);border-bottom:1px solid var(--line)}
.gh .w{display:flex;align-items:center;gap:14px;height:64px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);flex:none}.brand img{width:34px;height:34px}.brand b{font:800 15px/1.1 Archivo,Inter,sans-serif;letter-spacing:.3px;display:block}.brand small{display:block;font:500 11px/1.2 "JetBrains Mono",ui-monospace,monospace;color:var(--ink3);letter-spacing:.8px;text-transform:uppercase;margin-top:2px}
.gh nav{margin-left:auto;display:flex;align-items:center;gap:6px}.gh nav a{font-weight:600;font-size:14.5px;text-decoration:none;color:var(--ink2);padding:8px 12px;border-radius:10px;white-space:nowrap}.gh nav a:hover{background:var(--tint);color:var(--b)}
.gh nav a.cta{background:var(--b);color:#fff}.gh nav a.cta:hover{background:var(--bd);color:#fff}
.w{max-width:1180px;margin:0 auto;padding:0 24px}
.hero{background:linear-gradient(180deg,#fff 0%,var(--bg) 100%);border-bottom:1px solid var(--line);padding:56px 0 44px}
.eyebrow{font:600 12px/1 "JetBrains Mono",ui-monospace,monospace;letter-spacing:1.4px;text-transform:uppercase;color:var(--b)}
h1{font:900 clamp(32px,5vw,54px)/1.05 Archivo,Inter,sans-serif;letter-spacing:-.5px;margin:12px 0 12px}
.lead{font-size:18px;color:var(--ink2);max-width:720px;margin:0}
.srch{position:relative;max-width:720px;margin-top:26px}
.srch input{width:100%;height:58px;border:1.5px solid #C9D6E6;border-radius:16px;padding:0 18px 0 52px;font:500 17px Inter,sans-serif;color:var(--ink);background:#fff;box-shadow:0 8px 30px rgba(11,94,170,.08);outline:none}
.srch input:focus{border-color:var(--b);box-shadow:0 0 0 4px rgba(11,94,170,.14)}
.srch svg{position:absolute;left:18px;top:19px;color:var(--ink3)}
.res{position:absolute;left:0;right:0;top:64px;background:#fff;border:1px solid var(--line);border-radius:16px;box-shadow:0 18px 50px rgba(15,27,42,.14);overflow:hidden;z-index:30;max-height:70vh;overflow-y:auto}
.res[hidden]{display:none}.res a{display:block;padding:13px 18px;text-decoration:none;color:var(--ink);border-top:1px solid var(--line)}.res a:first-child{border-top:0}
.res a:hover,.res a[aria-selected=true]{background:var(--tint)}.res b{display:block;font-weight:700}.res small{display:block;color:var(--ink3);font-size:13.5px;line-height:1.45;margin-top:2px}.res mark{background:#FFF1B8;color:inherit;border-radius:3px;padding:0 1px}
.res .none{padding:16px 18px;color:var(--ink2);font-size:15px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}.chip{border:1px solid #C9D6E6;background:#fff;border-radius:999px;padding:7px 14px;font:600 14px Inter,sans-serif;color:var(--ink2);cursor:pointer;text-decoration:none}.chip[aria-pressed=true],.chip:hover{background:var(--b);border-color:var(--b);color:#fff}
.pop{margin-top:16px;font-size:14.5px;color:var(--ink3)}.pop a{font-weight:600;margin-right:12px;white-space:nowrap}
.sec{padding:44px 0 70px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.cat{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:22px 22px 14px}
.cat h2{font:800 20px/1.2 Archivo,Inter,sans-serif;margin:0 0 4px}.cat h2 a{color:var(--ink);text-decoration:none}.cat p{margin:0 0 12px;color:var(--ink3);font-size:14.5px;line-height:1.5}
.cat ul{list-style:none;margin:0;padding:0}.cat li{border-top:1px solid var(--line)}.cat li a{display:flex;justify-content:space-between;gap:10px;padding:9px 0;text-decoration:none;color:var(--ink);font-weight:500;font-size:15px}.cat li a:hover{color:var(--b)}
.cat li[hidden]{display:none}.cat[hidden]{display:none}
.who{font:600 11px/1 "JetBrains Mono",monospace;letter-spacing:.6px;text-transform:uppercase;color:var(--ink3);white-space:nowrap;padding-top:4px}
.band{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;background:var(--b);color:#fff;border-radius:20px;padding:26px 30px;margin-top:34px}
.band h2{font:800 22px/1.2 Archivo,Inter,sans-serif;margin:0}.band p{margin:4px 0 0;color:#D6E6F7}
.btn{display:inline-flex;align-items:center;gap:8px;border-radius:12px;padding:12px 18px;font-weight:700;font-size:15px;text-decoration:none;white-space:nowrap}
.btn.w1{background:#fff;color:var(--b)}.btn.g{border:1.5px solid rgba(255,255,255,.5);color:#fff}.btn.p{background:var(--b);color:#fff}.btn.o{border:1.5px solid #C9D6E6;color:var(--ink);background:#fff}
.lay{display:grid;grid-template-columns:260px minmax(0,1fr);gap:40px;padding:30px 0 70px}
.side{position:sticky;top:84px;align-self:start;max-height:calc(100vh - 100px);overflow:auto;padding-right:6px}
.side h3{font:600 11.5px/1 "JetBrains Mono",monospace;letter-spacing:1px;text-transform:uppercase;color:var(--ink3);margin:18px 0 8px}.side h3:first-child{margin-top:0}
.side a{display:block;padding:6px 10px;border-radius:9px;text-decoration:none;color:var(--ink2);font-size:14.5px;line-height:1.35}.side a:hover{background:#fff;color:var(--b)}.side a[aria-current=page]{background:var(--tint);color:var(--b);font-weight:700}
.back{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:15px;text-decoration:none;color:var(--b);background:#fff;border:1px solid #C9D6E6;border-radius:10px;padding:8px 14px;margin-bottom:14px}.back:hover{border-color:var(--b)}.crumb{font-size:14px;color:var(--ink3)}.crumb a{color:var(--ink3);text-decoration:none}.crumb a:hover{color:var(--b)}
article h1{font-size:clamp(30px,4vw,44px);margin:10px 0 10px}
.meta{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 22px}.tag{background:var(--tint);color:var(--b);border-radius:999px;padding:4px 12px;font:600 12.5px Inter,sans-serif}
.shot{margin:6px 0 30px;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 10px 30px rgba(15,27,42,.06)}.shot.ph{max-width:360px}
.shot figcaption{font-size:13px;color:var(--ink3);padding:10px 14px;border-top:1px solid var(--line)}
article h2{font:800 24px/1.25 Archivo,Inter,sans-serif;margin:34px 0 10px}
article p,article li{color:var(--ink2)}article b{color:var(--ink)}
ol.steps{list-style:none;counter-reset:s;padding:0;margin:0}ol.steps li{counter-increment:s;position:relative;padding:14px 16px 14px 62px;background:#fff;border:1px solid var(--line);border-radius:14px;margin-bottom:10px}
ol.steps li:before{content:counter(s);position:absolute;left:16px;top:14px;width:30px;height:30px;border-radius:9px;background:var(--b);color:#fff;font:800 15px/30px Archivo,Inter,sans-serif;text-align:center}
ol.steps b.t{display:block;color:var(--ink);margin-bottom:2px}
ul.dots{padding-left:20px}ul.dots li{margin:6px 0}
.tip{background:#FFF8E6;border:1px solid #F1DFA9;border-radius:14px;padding:14px 18px;margin:26px 0}.tip b.h{display:block;font:600 11.5px/1 "JetBrains Mono",monospace;letter-spacing:1px;text-transform:uppercase;color:#8A6A10;margin-bottom:8px}.tip p{margin:6px 0;color:#4A3D14}
details.q{background:#fff;border:1px solid var(--line);border-radius:14px;padding:0 18px;margin-bottom:10px}details.q summary{cursor:pointer;font-weight:700;padding:14px 0;color:var(--ink)}details.q p{margin:0 0 14px}
.rel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}.rel a{display:block;background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;text-decoration:none}.rel a b{color:var(--ink);display:block}.rel a small{color:var(--ink3);display:block;font-size:13.5px;line-height:1.45;margin-top:3px}.rel a:hover{border-color:var(--b)}
.pn{display:flex;justify-content:space-between;gap:12px;margin-top:34px;border-top:1px solid var(--line);padding-top:20px}.pn a{text-decoration:none;font-weight:600;max-width:48%}.pn small{display:block;color:var(--ink3);font-weight:500;font-size:12.5px}
.help{margin-top:34px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 20px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}.help p{margin:0}
.side .srch{margin:0 0 6px}.side .srch input{height:44px;font-size:15px;border-radius:12px;padding-left:40px;box-shadow:none}.side .srch svg{left:13px;top:13px}.side .res{top:50px;min-width:300px}
.mtop{display:none}
footer.gf{border-top:1px solid var(--line);background:#fff;padding:26px 0;font-size:14px;color:var(--ink3)}footer.gf .w{display:flex;flex-wrap:wrap;gap:10px 22px;justify-content:space-between}footer.gf a{color:var(--ink3)}
@media (max-width:1060px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.lay{grid-template-columns:220px minmax(0,1fr);gap:28px}}
@media (max-width:820px){.lay{grid-template-columns:minmax(0,1fr);padding-top:18px}.side{display:none}.mtop{display:block;margin-bottom:16px}.gh nav a.hide-s{display:none}}
@media (max-width:640px){.w{padding:0 16px}.grid{grid-template-columns:minmax(0,1fr)}.rel{grid-template-columns:minmax(0,1fr)}.hero{padding:34px 0 30px}.lead{font-size:16.5px}.srch input{height:52px;font-size:16px}.res{top:58px}.band{padding:22px}.gh .w{height:58px;gap:8px}.brand small{display:none}.gh nav a{padding:8px 9px;font-size:14px}.gh nav a.hide-xs{display:none}ol.steps li{padding:12px 14px 12px 54px}ol.steps li:before{left:12px;top:12px;width:28px;height:28px;line-height:28px}.shot.ph{max-width:100%}}
@media (max-width:640px){.w.lay{padding-top:18px;padding-bottom:56px}}
@media (max-width:360px){.brand{gap:7px}.brand img{width:30px;height:30px}.brand b{font-size:12.5px}.gh nav{gap:2px}.gh nav a{padding:7px 7px;font-size:13.5px}}`;

  const ICON_S = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  const head = ({ title, desc, canon, ld, img }) => `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${BASE}${canon}"><meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="article"><meta property="og:site_name" content="Veyra Academy"><meta property="og:locale" content="en_IN"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${BASE}${canon}"><meta property="og:image" content="${BASE}/og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg?v=2" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-180.png"><meta name="theme-color" content="#0B5EAA">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@700;800;900&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap">
${img ? `<link rel="preload" as="image" href="${img}" fetchpriority="high">` : ''}<style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script></head><body>
<header class="gh"><div class="w"><a class="brand" href="/guide"><img src="/icon.svg?v=2" alt="" width="34" height="34"><span><b>VEYRA ACADEMY</b><small>Help guide</small></span></a>
<nav aria-label="Main"><a href="/">Home</a><a class="hide-xs" href="/demo">Demo</a><a class="hide-s" href="/guide">Guide</a><a class="cta" href="/#signup">Free trial</a></nav></div></header>`;
  const foot = `<footer class="gf"><div class="w"><span>© ${new Date().getFullYear()} Veyra Creatives · <a href="/">Veyra Academy</a> · <a href="/guide">Help guide</a> · <a href="${PDF}">PDF guide</a></span><span><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="mailto:marketing@veyracreatives.com">marketing@veyracreatives.com</a></span></div></footer>`;
  const searchBox = (id, big) => `<div class="srch" role="search"><label for="${id}" style="position:absolute;left:-9999px">Search the guide</label>${ICON_S}<input id="${id}" type="search" autocomplete="off" spellcheck="false" placeholder="${big ? 'Search: fees, attendance, UPI, add coach…' : 'Search the guide'}" aria-controls="${id}-r" aria-expanded="false"><div class="res" id="${id}-r" role="listbox" hidden></div></div>`;
  /* search: same code on the hub and on topic pages; the hub embeds the index, topic pages fetch it on first focus */
  const SEARCH_JS = `(function(){var IX=window.GIX||null,ld=false,WQ=[];function get(cb){if(IX)return cb();WQ.push(cb);if(ld)return;ld=true;fetch('/guide/search.json').then(function(r){return r.json()}).then(function(j){IX=j;WQ.splice(0).forEach(function(f){f()})}).catch(function(){ld=false})}
function n(s){return String(s||'').toLowerCase()}function e(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var STOP={how:1,to:1,do:1,does:1,the:1,an:1,my:1,in:1,on:1,for:1,what:1,is:1,can:1,with:1,of:1,and:1,or:1,it:1,we:1,our:1,me:1,you:1,your:1,be:1,are:1,at:1,by:1,from:1,this:1,that:1,where:1,when:1,why:1,which:1,will:1,should:1,there:1,get:1,use:1,using:1};var SYN={pay:'fee fees upi payment',payment:'fee fees upi pay',fee:'fees payment',money:'fees salary expense',login:'log in password',password:'log in login',student:'player',students:'players',kid:'player child',child:'player',class:'batch',classes:'batches',teacher:'coach',trainer:'coach',register:'attendance sign up',absent:'attendance',present:'attendance',hindi:'language',marathi:'language',whatsapp:'whatsapp reminder',gst:'gst plan price',price:'plan pricing',cost:'plan price',download:'install export data',app:'install app',iphone:'install iphone',android:'install android',invoice:'receipt',report:'reports'};
function score(a,q){var ws=n(q).split(/[^a-z0-9\\u0900-\\u097f]+/).filter(function(w){return w.length>1&&!STOP[w]});if(!ws.length)return 0;var t=n(a.t),k=n(a.k+' '+a.w+' '+a.c),d=n(a.d),b=n(a.b),s=0,hit=0;
ws.forEach(function(w){var x=0,al=[w].concat((SYN[w]||'').split(' ').filter(Boolean));al.forEach(function(v,i){var f=i?0.5:1;if(t.indexOf(v)>-1)x=Math.max(x,10*f+(new RegExp('\\\\b'+v).test(t)?4*f:0));if(k.indexOf(v)>-1)x=Math.max(x,6*f);if(d.indexOf(v)>-1)x=Math.max(x,4*f);if(b.indexOf(v)>-1)x=Math.max(x,1.5*f)});if(x)hit++;s+=x});
if(hit<ws.length)s*=hit/ws.length*0.6;if(n(a.t).indexOf(n(q).trim())>-1)s+=12;return s}
function hl(s,q){var ws=n(q).split(/\\s+/).filter(function(w){return w.length>1}).map(function(w){return w.replace(/[^a-z0-9]/g,'')}).filter(Boolean);var h=e(s);if(!ws.length)return h;return h.replace(new RegExp('('+ws.join('|')+')','gi'),'<mark>$1</mark>')}
function run(inp){var box=document.getElementById(inp.id+'-r'),q=inp.value.trim();if(!q){box.hidden=true;inp.setAttribute('aria-expanded','false');if(window.GFILTER)GFILTER('');return}
get(function(){var r=IX.map(function(a){return[score(a,q),a]}).filter(function(x){return x[0]>1}).sort(function(x,y){return y[0]-x[0]}).slice(0,8);
box.innerHTML=r.length?r.map(function(x,i){var a=x[1];return '<a role="option" href="/guide/'+a.s+'"'+(i?'':' aria-selected="true"')+'><b>'+hl(a.t,q)+'</b><small>'+e(a.c)+' · '+hl(a.d,q)+'</small></a>'}).join(''):'<div class="none">No topic found for “'+e(q)+'”. Try fees, attendance, UPI or coach, or email <a href="mailto:marketing@veyracreatives.com">marketing@veyracreatives.com</a>.</div>';
box.hidden=false;box.dataset.q=q;inp.setAttribute('aria-expanded','true')})}
document.querySelectorAll('.srch input').forEach(function(inp){var t;inp.addEventListener('focus',function(){get(function(){})});inp.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){run(inp)},60)});
inp.addEventListener('keydown',function(ev){var box=document.getElementById(inp.id+'-r'),L=[].slice.call(box.querySelectorAll('a')),i=L.findIndex(function(a){return a.getAttribute('aria-selected')==='true'});
if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();if(!L.length)return;if(i>-1)L[i].removeAttribute('aria-selected');i=ev.key==='ArrowDown'?(i+1)%L.length:(i-1+L.length)%L.length;L[i].setAttribute('aria-selected','true');L[i].scrollIntoView({block:'nearest'})}
else if(ev.key==='Enter'){ev.preventDefault();clearTimeout(t);if(!inp.value.trim())return;if(box.hidden||box.dataset.q!==inp.value.trim()){run(inp);L=[].slice.call(box.querySelectorAll('a'));i=-1}if(L[i>-1?i:0])location.href=L[i>-1?i:0].href}else if(ev.key==='Escape'){box.hidden=true}});
document.addEventListener('click',function(ev){if(!ev.target.closest||!ev.target.closest('.srch'))document.getElementById(inp.id+'-r').hidden=true})});
var q=new URLSearchParams(location.search).get('q');if(q){var i0=document.querySelector('.srch input');if(i0){i0.value=q;run(i0);i0.focus()}}
document.addEventListener('keydown',function(ev){if(ev.key==='/'&&!/input|textarea/i.test((document.activeElement||{}).tagName||'')){var i1=document.querySelector('.srch input');if(i1&&i1.offsetParent){ev.preventDefault();i1.focus()}}})})();`;

  const who = a => (a.who || []).join(' · ');
  const hub = () => {
    const desc = 'The complete Veyra Academy help guide: set up your academy, attendance, UPI fees, reminders, coaches, parent app and more. Search any topic.';
    const ld = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebSite', '@id': BASE + '/#site', name: 'Veyra Academy', url: BASE + '/', potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: BASE + '/guide?q={search_term_string}' }, 'query-input': 'required name=search_term_string' } },
      { '@type': 'CollectionPage', name: 'Veyra Academy help guide', url: BASE + '/guide', description: desc, isPartOf: { '@id': BASE + '/#site' }, hasPart: ARTICLES.map(a => ({ '@type': 'TechArticle', headline: a.title, url: `${BASE}/guide/${a.slug}` })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Veyra Academy', item: BASE + '/' }, { '@type': 'ListItem', position: 2, name: 'Help guide', item: BASE + '/guide' }] }] };
    const roles = ['Owner', 'Manager', 'Coach', 'Parent'];
    return head({ title: 'Veyra Academy help guide: how to use every feature', desc, canon: '/guide', ld }) + `<main>
<section class="hero"><div class="w"><a class="back" href="/">← Back to website</a><br><span class="eyebrow">Help guide · ${ARTICLES.length} topics</span><h1>How to use Veyra Academy</h1><p class="lead">Step-by-step help for owners, managers, coaches and parents. Search a question or pick a topic below.</p>
${searchBox('gq', true)}
<div class="chips" role="group" aria-label="Show topics for"><button class="chip" type="button" data-role="" aria-pressed="true">All topics</button>${roles.map(r => `<button class="chip" type="button" data-role="${r}" aria-pressed="false">${r}</button>`).join('')}</div>
<p class="pop">Popular: <a href="/guide/setup-checklist">First-day setup</a> <a href="/guide/take-attendance">Take attendance</a> <a href="/guide/approve-upi-payments">Approve UPI payments</a> <a href="/guide/fee-reminders">Fee reminders</a> <a href="/guide/parent-pay-fees">Parents: pay fees</a></p></div></section>
<section class="sec"><div class="w"><div class="grid">${CATS.map(([k, nm, d]) => `<section class="cat" data-cat="${k}" aria-labelledby="c-${k}"><h2 id="c-${k}"><a href="/guide/${inCat(k)[0].slug}">${esc(nm)}</a></h2><p>${esc(d)}</p><ul>${inCat(k).map(a => `<li data-who="${esc((a.who || []).join(','))}"><a href="/guide/${a.slug}"><span>${esc(a.title)}</span></a></li>`).join('')}</ul></section>`).join('')}</div>
<div class="band"><div><h2>Prefer it on paper?</h2><p>Every topic in one PDF guide, with screenshots. Print it for your office or send it to your coaches.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn w1" href="${PDF}" download>Download the PDF guide</a><a class="btn g" href="/demo">Try the live demo</a></div></div>
</div></section></main>${foot}
<script>window.GIX=${JSON.stringify(index()).replace(/</g, '\\u003c')};
window.GFILTER=function(){};document.querySelectorAll('.chip[data-role]').forEach(function(b){b.addEventListener('click',function(){var r=b.dataset.role;document.querySelectorAll('.chip[data-role]').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});
document.querySelectorAll('.cat').forEach(function(c){var any=0;c.querySelectorAll('li').forEach(function(li){var w=li.dataset.who||'';var on=!r||w.indexOf(r)>-1||w.indexOf('Everyone')>-1;li.hidden=!on;if(on)any++});c.hidden=!any})})});
${SEARCH_JS}</script></body></html>`;
  };

  const page = slug => {
    const a = BY[slug]; if (!a) return null;
    const cat = CAT[a.cat], list = inCat(a.cat), i = list.indexOf(a), all = ARTICLES.indexOf(a);
    const prev = ARTICLES[all - 1], next = ARTICLES[all + 1];
    const desc = strip(fill(a.desc)), title = `${a.title} | Veyra Academy guide`;
    const img = a.img ? `/guide/img/${a.img}.webp` : '';
    const phone = /^m-/.test(a.img || '');
    const url = `${BASE}/guide/${a.slug}`;
    const graph = [
      { '@type': 'TechArticle', '@id': url + '#article', headline: a.title, description: desc, url, inLanguage: 'en-IN', image: img ? BASE + img : BASE + '/og.png', dateModified: new Date().toISOString().slice(0, 10), author: { '@type': 'Organization', name: 'Veyra Creatives', url: 'https://veyracreatives.com' }, publisher: { '@type': 'Organization', name: 'Veyra Academy', logo: { '@type': 'ImageObject', url: BASE + '/icon-512.png' } }, about: { '@type': 'SoftwareApplication', name: 'Veyra Academy', applicationCategory: 'BusinessApplication', operatingSystem: 'Web, Android, iOS' }, articleSection: cat.n, keywords: a.keys || '' },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Help guide', item: BASE + '/guide' }, { '@type': 'ListItem', position: 2, name: cat.n, item: `${BASE}/guide/${list[0].slug}` }, { '@type': 'ListItem', position: 3, name: a.title, item: url }] }];
    if (a.steps && a.steps.length) graph.push({ '@type': 'HowTo', name: a.title, description: desc, image: img ? BASE + img : undefined, step: a.steps.map(([t, x], n) => ({ '@type': 'HowToStep', position: n + 1, name: strip(t), text: strip(fill(x)), url: `${url}#step-${n + 1}` })) });
    if (a.faq && a.faq.length) graph.push({ '@type': 'FAQPage', mainEntity: a.faq.map(([q, x]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(fill(x)) } })) });
    const side = `<aside class="side" aria-label="All topics">${searchBox('sq')}${CATS.map(([k, nm]) => `<h3>${esc(nm)}</h3>${inCat(k).map(x => `<a href="/guide/${x.slug}"${x === a ? ' aria-current="page"' : ''}>${esc(x.title)}</a>`).join('')}`).join('')}</aside>`;
    const body = `<article>
<a class="back" href="/guide">← All topics</a>
<div class="mtop">${searchBox('mq')}</div>
<nav class="crumb" aria-label="Breadcrumb"><a href="/guide">Help guide</a> › <a href="/guide/${list[0].slug}">${esc(cat.n)}</a></nav>
<h1>${esc(a.title)}</h1><p class="lead">${fill(a.intro)}</p>
<div class="meta">${(a.who || []).map(w => `<span class="tag">For: ${esc(w)}</span>`).join('')}<span class="tag" style="background:#fff;border:1px solid var(--line);color:var(--ink3)">${esc(cat.n)}</span></div>
${img ? `<figure class="shot${phone ? ' ph' : ''}"><img src="${img}" alt="${esc(a.alt || a.title)}" width="${phone ? 600 : 1280}" height="${phone ? 1154 : 800}" fetchpriority="high" decoding="async"><figcaption>${esc(a.alt || '')} (demo academy)</figcaption></figure>` : ''}
${a.steps && a.steps.length ? `<h2>Step by step</h2><ol class="steps">${a.steps.map(([t, x], n) => `<li id="step-${n + 1}"><b class="t">${t}</b>${fill(x)}</li>`).join('')}</ol>` : ''}
${(a.parts || []).map(p => `<h2>${esc(p.h)}</h2>${(p.p || []).map(x => `<p>${fill(x)}</p>`).join('')}${p.list ? `<ul class="dots">${p.list.map(x => `<li>${fill(x)}</li>`).join('')}</ul>` : ''}`).join('')}
${a.faq && a.faq.length ? a.faq.map(([q, x], n) => `<details class="q"${n < 3 ? ' open' : ''}><summary>${esc(q)}</summary><p>${fill(x)}</p></details>`).join('') : ''}
${a.tips && a.tips.length ? `<div class="tip"><b class="h">Good to know</b>${a.tips.map(t => `<p>${fill(t)}</p>`).join('')}</div>` : ''}
${(a.related || []).length ? `<h2>Related topics</h2><div class="rel">${a.related.map(s => BY[s]).filter(Boolean).map(r => `<a href="/guide/${r.slug}"><b>${esc(r.title)}</b><small>${esc(strip(fill(r.desc)))}</small></a>`).join('')}</div>` : ''}
<div class="help"><p><b>Still stuck?</b> Email <a href="mailto:marketing@veyracreatives.com?subject=${encodeURIComponent('Help: ' + a.title)}">marketing@veyracreatives.com</a>. We reply the same day.</p><a class="btn o" href="${PDF}" download>PDF guide</a></div>
<nav class="pn" aria-label="More topics">${prev ? `<a href="/guide/${prev.slug}" rel="prev"><small>← Previous</small>${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="/guide/${next.slug}" rel="next" style="text-align:right"><small>Next →</small>${esc(next.title)}</a>` : ''}</nav>
</article>`;
    return head({ title, desc, canon: `/guide/${a.slug}`, ld: { '@context': 'https://schema.org', '@graph': graph }, img }) + `<main class="w lay">${side}${body}</main>${foot}<script>${SEARCH_JS}</script></body></html>`;
  };

  return {
    hub, page, has: s => !!BY[s], json: () => JSON.stringify(index()),
    sitemap: () => ['/guide'].concat(ARTICLES.map(a => '/guide/' + a.slug))
  };
};
