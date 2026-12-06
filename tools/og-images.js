/* Share-preview images (1200x630) for the public pages. Run: node tools/og-images.js (needs playwright). Writes public/og/*.png */
/* After it runs, the PNGs are shrunk to 128-colour palettes (python3 + Pillow: Image.quantize(128)), about 25 KB each. */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const C = require('../public/core.js'); const ICON = fs.readFileSync(path.join(__dirname, '../public/icon.svg'), 'utf8');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const keys = C.SPORT_ORDER.filter(k => k !== 'other');
const PAGES = [
  ['find', 'Find a sports', 'academy near you', ['Real batches', 'Timings', 'Fees', 'Free trial class'], '⚽🏏🏸🏊'],
  ['advertise', 'Advertise to', 'sports academies', ['City', 'State', 'All India', 'Pay per week'], '📣'],
  ['tournaments', 'List your', 'tournament', ['Academies send teams', 'Near you', 'Entries by email'], '🏆'],
  ['verify', 'Get the', 'Verified badge', ['Brands', 'Organisers', 'Sponsors', 'Scouts', 'Academies'], '✅'],
  ['jobs', 'Sports coach', 'jobs near you', ['Academies hiring', 'Apply in 1 minute', 'All sports'], '🧢'],
  ['courses', 'Courses for', 'sports coaches', ['Short lessons', 'Quiz', 'Certificate'], '🎓'],
  ['grounds', 'Book a', 'sports ground', ['Turfs', 'Courts', 'Pools', 'By the hour'], '🏟️'],
  ['events', 'Sports events', 'and tickets', ['Camps', 'Matches', 'Trials', 'Book online'], '🎟️'],
  ['sponsor', 'Sponsor a', 'sports academy', ['Kits', 'Tournaments', 'Your brand on the field'], '🤝'],
  ['sports', `${keys.length} sports,`, 'one academy app', ['Levels', 'Records', 'Drills', 'UPI fees', 'Parent app'], ['football', 'cricket', 'badminton', 'swimming', 'basketball', 'chess'].map(k => C.SPORTS[k].em).join('')]
].concat(keys.map(k => ['sport-' + k, C.SPORTS[k].name, 'academy app', ['Attendance', 'UPI fees', 'Levels', 'Records', 'Parent app'], C.SPORTS[k].em || '🏅']));
const html = ([, a, b, chips, em]) => `<!doctype html><html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,500..900&family=DM+Serif+Display:ital@0;1&family=Inter:wght@500;600;700&display=swap"><style>
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#F4F6FA;font-family:Inter,sans-serif;position:relative;overflow:hidden;color:#0f1726}
.ring{position:absolute;border:2px solid #d5e2e6;border-radius:50%}.r1{width:700px;height:700px;right:-180px;top:-190px}.r2{width:160px;height:160px;right:120px;top:120px}
.top{position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:16px;font:800 26px Archivo,sans-serif;letter-spacing:.02em}.top svg{width:64px;height:64px;border-radius:16px}
h1{position:absolute;left:72px;top:182px;right:330px;font:900 92px/1.02 Archivo,sans-serif;font-stretch:75%;text-transform:uppercase}h1 em{display:block;font:italic 400 88px/1.1 'DM Serif Display',serif;color:#0B5EAA;text-transform:none}
.chips{position:absolute;left:72px;bottom:72px;display:flex;gap:12px;flex-wrap:wrap;right:72px}.chips span{background:#E2ECF7;color:#0B5EAA;font:600 22px Inter,sans-serif;padding:10px 18px;border-radius:999px;white-space:nowrap}
.em{position:absolute;right:90px;top:200px;font-size:${'$'}{em.length > 4 ? 64 : 150}px;width:300px;text-align:center;line-height:1.2;word-break:break-all}
</style></head><body><div class="ring r1"></div><div class="ring r2"></div><div class="top">${ICON}<span>VEYRA ACADEMY</span></div>
<h1>${esc(a)}<em>${esc(b)}</em></h1><div class="em">${em}</div><div class="chips">${chips.map(c => `<span>${esc(c)}</span>`).join('')}</div></body></html>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const pg of PAGES) { const h = html(pg).replace('${em.length > 4 ? 64 : 150}', [...pg[4]].length > 3 ? 76 : 150); await p.setContent(h); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(__dirname, '../public/og', pg[0] + '.png') }); }
  await b.close(); console.log(PAGES.length, 'images'); })();
