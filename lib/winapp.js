/* The Windows app (1.24.0). The installer is too big for this repo branch, so desktop/release.json says where it is and
   what its fingerprint (sha512) must be. This server keeps its own checked copy in data/downloads and serves it from there.
   Until that copy is ready, people are sent to the GitHub copy. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), https = require('https');
const R = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'desktop', 'release.json'), 'utf8'));
const NAME = 'Veyra-Academy-Setup.exe';
let DIR = '', ready = false, busy = false;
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
function init(dir) { DIR = dir; if (process.env.WINAPP_MIRROR === '0') return; setTimeout(sync, 3000).unref(); setInterval(sync, 15 * 60e3).unref(); }
function serve(req, res, name) {
  if (name === 'latest.yml') { // the installed app reads this to see if there is a newer version
    res.writeHead(200, { 'content-type': 'text/yaml; charset=utf-8', 'cache-control': 'no-cache' });
    res.end(`version: ${R.version}\nfiles:\n  - url: ${NAME}\n    sha512: ${R.sha512}\n    size: ${R.size}\npath: ${NAME}\nsha512: ${R.sha512}\nreleaseDate: '${R.date}'\n`); return true;
  }
  if (name !== NAME) return false;
  if (!ready) { res.writeHead(302, { location: R.source, 'cache-control': 'no-store' }); res.end(); return true; }
  const size = R.size, m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''); // lets a broken download continue
  let a = 0, b = size - 1, code = 200;
  if (m) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); if (a > b) { res.writeHead(416, { 'content-range': 'bytes */' + size }); res.end(); return true; } code = 206; }
  res.writeHead(code, Object.assign({ 'content-type': 'application/octet-stream', 'content-length': b - a + 1, 'accept-ranges': 'bytes', 'content-disposition': `attachment; filename="${NAME}"`, 'cache-control': 'no-cache', etag: '"' + R.version + '"', 'x-content-type-options': 'nosniff' }, code === 206 ? { 'content-range': `bytes ${a}-${b}/${size}` } : {}));
  if (req.method === 'HEAD') { res.end(); return true; }
  const s = fs.createReadStream(file(), { start: a, end: b }); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res); return true;
}
module.exports = { init, serve, sync, release: R, state: () => ready };
