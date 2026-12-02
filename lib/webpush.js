// Web Push with no extra packages: VAPID (RFC 8292) + aes128gcm payload encryption (RFC 8291 / RFC 8188).
// Used to send "new offer" notifications to diners who turned them on in a restaurant's menu.
const crypto = require('crypto');
const https = require('https');

const b64u = b => Buffer.from(b).toString('base64url');
const unb64u = s => Buffer.from(String(s || ''), 'base64url');

function generateKeys() {
  const e = crypto.createECDH('prime256v1'); e.generateKeys();
  return { publicKey: b64u(e.getPublicKey()), privateKey: b64u(e.getPrivateKey()) };
}

function privateKeyObject(pub, priv) {
  const P = unb64u(pub);
  return crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(P.subarray(1, 33)), y: b64u(P.subarray(33, 65)), d: priv }, format: 'jwk' });
}

function vapidHeader(endpoint, keys, subject) {
  const aud = new URL(endpoint).origin;
  const enc = o => b64u(JSON.stringify(o));
  const data = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject });
  const sig = crypto.sign('sha256', Buffer.from(data), { key: privateKeyObject(keys.publicKey, keys.privateKey), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${data}.${b64u(sig)}, k=${keys.publicKey}`;
}

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

// Encrypts one message for one browser subscription. `test` lets the self-check pass a fixed key and salt.
function encrypt(payload, sub, test = {}) {
  const uaPublic = unb64u(sub.keys.p256dh), authSecret = unb64u(sub.keys.auth);
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error('Bad subscription keys');
  const as = crypto.createECDH('prime256v1');
  if (test.asPrivate) as.setPrivateKey(unb64u(test.asPrivate)); else as.generateKeys();
  const asPublic = as.getPublicKey();
  const secret = as.computeSecret(uaPublic);
  const salt = test.salt ? unb64u(test.salt) : crypto.randomBytes(16);
  const prkKey = hmac(authSecret, secret);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).subarray(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = asPublic.length;
  return Buffer.concat([head, asPublic, body]);
}

// Sends one push. Resolves { status } (201 = delivered to the push service, 404/410 = subscription is gone).
function send(sub, payload, keys, { subject, ttl = 4 * 86400, urgency = 'normal' } = {}) {
  return new Promise((resolve, reject) => {
    let body; try { body = encrypt(typeof payload === 'string' ? payload : JSON.stringify(payload), sub); } catch (e) { return reject(e); }
    const u = new URL(sub.endpoint);
    if (u.protocol !== 'https:') return reject(new Error('Push address must be https'));
    const req = https.request({ method: 'POST', hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search, timeout: 15000, headers: {
      'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', 'Content-Length': body.length,
      TTL: String(ttl), Urgency: urgency, Authorization: vapidHeader(sub.endpoint, keys, subject),
    } }, res => { let t = ''; res.on('data', d => { if (t.length < 500) t += d; }); res.on('end', () => resolve({ status: res.statusCode, text: t })); });
    req.on('timeout', () => req.destroy(new Error('Push service did not answer in time')));
    req.on('error', reject);
    req.end(body);
  });
}

// Only real browser push services, so a diner can't make the server post to any address.
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com|push\.microsoft\.com)$/i;
function validSub(s) {
  try {
    if (!s || typeof s !== 'object' || !s.keys) return null;
    const u = new URL(String(s.endpoint || ''));
    if (u.protocol !== 'https:' || !PUSH_HOSTS.test(u.hostname) || String(s.endpoint).length > 800) return null;
    const p = String(s.keys.p256dh || ''), a = String(s.keys.auth || '');
    if (unb64u(p).length !== 65 || unb64u(a).length < 16 || p.length > 120 || a.length > 60) return null;
    return { endpoint: String(s.endpoint), keys: { p256dh: p, auth: a } };
  } catch { return null; }
}

module.exports = { generateKeys, encrypt, send, validSub, vapidHeader };
