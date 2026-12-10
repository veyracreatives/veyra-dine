// Which links stay inside the app and which open in the person's normal browser. Kept apart so it can be tested without Windows.
'use strict';
const parse = u => { try { return new URL(u); } catch (_) { return null; } };
const isOurs = (u, base) => { const a = parse(u); return !!a && a.origin === new URL(base).origin; };
const isRazorpay = u => { const a = parse(u); return !!a && a.protocol === 'https:' && (a.hostname === 'razorpay.com' || a.hostname.endsWith('.razorpay.com')); };
// Only ordinary links go to Windows. Anything else (file:, ms-settings:, custom apps) is ignored.
const isOutside = u => { const a = parse(u); return !!a && ['https:', 'http:', 'mailto:', 'tel:'].includes(a.protocol); };
// 'app' = window inside the app, 'pay' = Razorpay / bank window, 'browser' = normal browser, 'block' = do nothing
function onNewWindow(url, fromUrl, base) {
  if (isOurs(url, base) && /^#applogin-/.test(parse(url).hash)) return 'browser'; // Google login happens in the normal browser
  if (isOurs(url, base)) return 'app';
  if (isRazorpay(url) || (url === 'about:blank' && isRazorpay(fromUrl))) return 'pay';
  return isOutside(url) ? 'browser' : 'block';
}
// The main window never leaves the Academy website.
const onNavigate = (url, base) => (isOurs(url, base) ? 'app' : isOutside(url) ? 'browser' : 'block');
// The website may copy text and show notifications. Nothing else is allowed, and no other website gets anything.
const allowPermission = (perm, origin, base) => isOurs(origin, base) && ['clipboard-sanitized-write', 'notifications', 'fullscreen'].includes(perm);
const loginCode = u => { const a = parse(u); const c = a && a.protocol === 'veyra-academy:' && a.searchParams.get('code'); return c && /^[\w-]{43}$/.test(c) ? c : ''; };
module.exports = { loginCode, isOurs, isRazorpay, isOutside, onNewWindow, onNavigate, allowPermission };
