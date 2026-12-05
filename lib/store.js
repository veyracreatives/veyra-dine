/* Veyra Academy marketplace storage.
   One JSON file per collection in data/market/ (never inside db.json), kept in memory, written atomically a moment after a change.
   Every marketplace read/write goes through this small interface (all/get/put/del/find/doc/setDoc), so moving to a real database
   (SQLite or Postgres) later only means rewriting this file: lib/market.js does not touch files itself. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

function Store(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const cols = new Map(), dirty = new Set(); let timer = null;
  const file = c => path.join(dir, c.replace(/[^a-z0-9_-]/gi, '') + '.json');
  function load(c) {
    if (cols.has(c)) return cols.get(c);
    let v = {}; try { v = JSON.parse(fs.readFileSync(file(c), 'utf8')); } catch (_) { v = {}; }
    if (!v || typeof v !== 'object' || Array.isArray(v)) v = {};
    const m = new Map(Object.entries(v)); cols.set(c, m); return m;
  }
  function flush() {
    timer = null;
    for (const c of dirty) { const f = file(c), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(load(c)))); fs.renameSync(tmp, f); }
    dirty.clear();
  }
  const touch = c => { dirty.add(c); if (!timer) timer = setTimeout(() => { try { flush(); } catch (e) { console.error('market store', e.message); } }, 200); };
  const id = p => (p || 'x') + Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
  return {
    id,
    all: c => [...load(c).values()],
    get: (c, k) => typeof k === 'string' && k ? load(c).get(k) : undefined,
    put(c, o) { if (!o.id) o.id = id(c.slice(0, 2)); load(c).set(o.id, o); touch(c); return o; },
    del(c, k) { load(c).delete(k); touch(c); },
    find: (c, fn) => [...load(c).values()].filter(fn),
    one: (c, fn) => [...load(c).values()].find(fn),
    doc(c) { const m = load(c); return m.get('_') || null; },
    setDoc(c, o) { load(c).set('_', o); touch(c); return o; },
    save: touch,
    flush,
    backup(to) { flush(); fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) fs.copyFileSync(path.join(dir, f), path.join(to, f)); }
  };
}
module.exports = { Store };
