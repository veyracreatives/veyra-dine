/* The Windows app (1.25.0). The installer is too big for this repo branch, so desktop/release.json says where it is and
   what its fingerprint (sha512) must be. This server keeps its own checked copy in data/downloads and serves it from there.
   Until that copy is ready, people are sent to the GitHub copy. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), https = require('https');
const R = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'desktop', 'release.json'), 'utf8'));
const NAME = 'Veyra-Academy-Setup.exe';
let DIR = '', ready = false, busy = false, SF = '', ST = { d: {}, u: {}, last: 0 }, sT = null;
const day = t => new Date((t || Date.now()) + 19800000).toISOString().slice(0, 10); // India time
const recent = new Map(); // one person clicking twice counts once
const file = () => path.join(DIR, NAME);
const hash = f => new Promise((ok, no) => { const h = crypto.createHash('sha512'); fs.createReadStream(f).on('error', no).on('data', d => h.update(d)).on('end', () => ok(h.digest('base64'))); });
function get(url, dest, hops) {
  return new Promise((ok, no) => {
    const rq = https.get(url, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && hops > 0) { r.resume(); return get(new URL(r.headers.location, url).href, dest, hops - 1).then(ok, no); }
      if (r.statusCode !== 200) { r.resume(); return no(new Error('HTTP ' + r.statusCode)); }
      const out = fs.createWriteStream(dest); r.pipe(out); r.on('aborted', () => no(new Error('cut off'))); r.on('error', no); out.on('error', no); out.on('finish', () => out.close(() => ok()));
    });
    rq.setTimeout(60e3, () => rq.destroy(new Error('timeout'))); rq.on('error', no);
  });
}
async function sync() {
  if (ready || busy) return; busy = true; const tmp = file() + '.part';
  try {
    fs.mkdirSync(DIR, { recursive: true });
    if (fs.existsSync(file()) && await hash(file()) === R.sha512) { ready = true; return; }
    await get(R.source, tmp, 4);
    if (await hash(tmp) !== R.sha512) throw new Error('the file does not match its fingerprint');
    fs.renameSync(tmp, file()); ready = true; console.log('Windows app ' + R.version + ' is ready to download');
  } catch (e) { console.error('Windows app copy:', e.message); try { fs.unlinkSync(tmp); } catch (_) {} } finally { busy = false; }
}
/* who downloaded and who uses it: shown in HQ */
function saveStats() { clearTimeout(sT); sT = setTimeout(() => { try { fs.writeFileSync(SF + '.tmp', JSON.stringify(ST)); fs.renameSync(SF + '.tmp', SF); } catch (e) { console.error('winapp stats', e.message); } }, 300); }
function count(req) {
  const ua = String(req.headers['user-agent'] || ''); if (req.method !== 'GET' || /^bytes=[1-9]/.test(req.headers.range || '') || /electron-builder|bot|crawl|spider|preview|facebookexternalhit|curl|wget/i.test(ua)) return;
  const k = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',').pop().trim() + ua, now = Date.now(); if (now - (recent.get(k) || 0) < 10 * 60e3) return; recent.set(k, now); if (recent.size > 5000) recent.clear();
  ST.d[day()] = (ST.d[day()] || 0) + 1; ST.last = now; saveStats();
}
function seen(s, ua) { const m = /VeyraAcademyWindows\/([\d.]+)/.exec(String(ua || '')); if (!m) return; const o = ST.u[s.uid] || {}; if (o.at && Date.now() - o.at < 600e3 && o.aid === s.aid) return; ST.u[s.uid] = { aid: s.aid, role: s.role, v: m[1], at: Date.now() }; saveStats(); }
function stats() {
  const sum = n => Object.entries(ST.d).reduce((t, [d, x]) => t + (!n || d > day(Date.now() - n * 864e5) ? x : 0), 0), act = Object.values(ST.u).filter(x => Date.now() - x.at < 30 * 864e5);
  return { version: R.version, total: sum(0), today: ST.d[day()] || 0, week: sum(7), month: sum(30), last: ST.last, people: act.length, academies: new Set(act.map(x => x.aid)).size };
}
const line = () => { const s = stats(), n = (k, w) => `${k} ${k === 1 ? w[0] : w[1]}`; return { at: s.last || Date.now(), text: `Windows app: ${n(s.total, ['download', 'downloads'])} in all, ${s.today} today, ${s.week} in the last 7 days. Used by ${n(s.people, ['person', 'people'])} at ${n(s.academies, ['academy', 'academies'])} in the last 30 days.` }; };
function init(dir, statFile) { DIR = dir; SF = statFile || path.join(dir, 'winapp.json'); try { ST = Object.assign(ST, JSON.parse(fs.readFileSync(SF, 'utf8'))); } catch (_) {} if (process.env.WINAPP_MIRROR === '0') return; setTimeout(sync, 3000).unref(); setInterval(sync, 15 * 60e3).unref(); }
function serve(req, res, name) {
  if (name === 'latest.yml') { // the installed app reads this to see if there is a newer version
    res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'cache-control': 'no-cache' });
    res.end(`version: ${R.version}\nfiles:\n  - url: ${NAME}\n    sha512: ${R.sha512}\n    size: ${R.size}\npath: ${NAME}\nsha512: ${R.sha512}\nreleaseDate: '${R.date}'\n`); return true;
  }
  if (name !== NAME) return false;
  count(req);
  if (!ready) { res.writeHead(302, { location: R.source, 'cache-control': 'no-store' }); res.end(); return true; }
  const size = R.size, m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''); // lets a broken download continue
  let a = 0, b = size - 1, code = 200;
  if (m) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); if (a > b) { res.writeHead(416, { 'content-range': 'bytes */' + size }); res.end(); return true; } code = 206; }
  res.writeHead(code, Object.assign({ 'content-type': 'application/octet-stream', 'content-length': b - a + 1, 'accept-ranges': 'bytes', 'content-disposition': `attachment; filename="${NAME}"`, 'cache-control': 'no-cache', etag: '"' + R.version + '"', 'x-content-type-options': 'nosniff' }, code === 206 ? { 'content-range': `bytes ${a}-${b}/${size}` } : {}));
  if (req.method === 'HEAD') { res.end(); return true; }
  const s = fs.createReadStream(file(), { start: a, end: b }); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res); return true;
}
module.exports = { init, seen, stats, line, serve, sync, release: R, state: () => ready };
