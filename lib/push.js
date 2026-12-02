/* Web push (phone notifications) with no extra packages.
   VAPID (RFC 8292) + aes128gcm message encryption (RFC 8291), Node 18+ crypto only.
   Keys are made once and kept in db.push (so they survive updates and are in the daily backups). */
'use strict';
const crypto = require('crypto'), https = require('https');

const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

// only real push services: the server must never be made to POST to any other address
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /(^|\.)push\.apple\.com$/];
function okEndpoint(ep) {
  try { const u = new URL(ep); return u.protocol === 'https:' && !u.port && PUSH_HOSTS.some(r => r.test(u.hostname)); } catch (_) { return false; }
}

function makeKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const j = publicKey.export({ format: 'jwk' });
  return { pub: b64u(Buffer.concat([Buffer.from([4]), unb64u(j.x), unb64u(j.y)])), priv: privateKey.export({ format: 'pem', type: 'pkcs8' }) };
}

function vapidHeader(keys, endpoint, subject) {
  const aud = new URL(endpoint).origin;
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const body = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  const sig = crypto.sign('sha256', Buffer.from(head + '.' + body), { key: keys.priv, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.pub}`;
}

/* RFC 8291: encrypt one message for one browser subscription */
function encrypt(sub, payload) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  if (uaPub.length !== 65 || auth.length < 16) throw new Error('bad subscription keys');
  const ecdh = crypto.createECDH('prime256v1'); const asPub = ecdh.generateKeys(); const shared = ecdh.computeSecret(uaPub);
  const prkKey = hmac(auth, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub, Buffer.from([1])]));
  const salt = crypto.randomBytes(16); const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, ct]);
}

/* send one message; resolves to the HTTP status (201 = delivered, 404/410 = subscription is gone) */
function sendOne(keys, sub, data, subject, ttl) {
  return new Promise(res => {
    let body; try { body = encrypt(sub, JSON.stringify(data)); } catch (e) { return res(400); }
    let u; try { u = new URL(sub.endpoint); } catch (_) { return res(400); }
    const r = https.request({ method: 'POST', hostname: u.hostname, path: u.pathname + u.search, timeout: 15000,
      headers: { 'content-type': 'application/octet-stream', 'content-encoding': 'aes128gcm', 'content-length': body.length, ttl: String(ttl || 4 * 86400), urgency: 'normal', authorization: vapidHeader(keys, sub.endpoint, subject) } }, rr => { rr.resume(); res(rr.statusCode); });
    r.on('timeout', () => r.destroy()); r.on('error', () => res(0)); r.end(body);
  });
}

module.exports = { makeKeys, okEndpoint, encrypt, sendOne, vapidHeader, b64u, unb64u };
