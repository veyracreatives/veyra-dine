// Bills and receipts as PDF + designed emails (1.0.19). No extra packages: the PDF comes from public/assets/receipt-pdf.js.
// - Table bills: made when the table is cleared. The guest can download it (signed link) or get it by email; the admin can download or email it.
// - Plan receipts (restaurant paying Veyra): PDF attached to the "Payment received" email and downloadable in Plan & billing.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const RPDF = require('../public/assets/receipt-pdf.js');

module.exports = function (X) {
  const { db, escH } = X;
  if (!db.bills) db.bills = [];
  const M = { cash: 'Cash', upi: 'UPI', card: 'Card', points: 'Points' };
  const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const when = iso => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const day = iso => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const colorOf = r => /^#[0-9a-f]{6}$/i.test((r && r.brandColor) || '') ? r.brandColor : '#E4572E';
  const VEYRA = { name: 'Veyra Dine In', sub: 'Veyra Creative & Digital Lab', color: '#E4572E' };

  /* pictures for the PDF: JPEG as it is, 8-bit PNG turned into RGB on white. Anything else (webp, svg) falls back to initials. */
  function pngRgb(b) {
    if (b.length < 33 || b.readUInt32BE(12) !== 0x49484452) return null; const w = b.readUInt32BE(16), h = b.readUInt32BE(20), bd = b[24], ct = b[25], il = b[28];
    if (bd !== 8 || il || ![2, 6].includes(ct) || w > 2048 || h > 2048) return null;
    const idat = []; for (let i = 8; i + 8 <= b.length;) { const len = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8); if (t === 'IDAT') idat.push(b.slice(i + 8, i + 8 + len)); if (t === 'IEND') break; i += 12 + len; }
    const raw = zlib.inflateSync(Buffer.concat(idat)), bpp = ct === 6 ? 4 : 3, stride = w * bpp, px = Buffer.alloc(h * stride), rgb = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, o = y * stride;
      for (let x = 0; x < stride; x++) { const a = x >= bpp ? px[o + x - bpp] : 0, up = y ? px[o - stride + x] : 0, ul = y && x >= bpp ? px[o - stride + x - bpp] : 0; let v = raw[src + x];
        if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1; else if (f === 4) { const p0 = a + up - ul, pa = Math.abs(p0 - a), pb = Math.abs(p0 - up), pc = Math.abs(p0 - ul); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : ul; }
        px[o + x] = v & 255; } }
    for (let i = 0, j = 0; i < w * h; i++, j += bpp) { const al = bpp === 4 ? px[j + 3] / 255 : 1; for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.round(px[j + c] * al + 255 * (1 - al)); }
    return { type: 'flate', w, h, bytes: zlib.deflateSync(rgb) };
  }
  const cache = new Map();
  function imgFile(file) {
    let st; try { st = fs.statSync(file); } catch { return null; } const k = file + ':' + st.mtimeMs; if (cache.has(k)) return cache.get(k);
    let out = null; try { const b = fs.readFileSync(file); if (b[0] === 0xff && b[1] === 0xd8) { const s = RPDF.jpegSize(b); if (s && s.c === 3) out = { type: 'jpeg', w: s.w, h: s.h, bytes: b }; } else if (b[0] === 0x89 && b[1] === 0x50) out = pngRgb(b); } catch (e) { console.log('[bill] logo:', e.message); }
    if (cache.size > 300) cache.clear(); cache.set(k, out); return out;
  }
  const restLogo = r => r.logo && /^\/uploads\/[\w.-]+$/.test(r.logo) ? imgFile(path.join(X.UPLOAD_DIR, r.logo.slice(9))) : null;
  const veyraLogo = () => imgFile(path.join(X.PUBLIC_DIR, 'site', 'icon-192.png'));
  const logoUrl = (r, base) => r.logo && /^\/uploads\/[\w.-]+\.(png|jpe?g|webp)$/i.test(r.logo) ? base + r.logo : ''; // email apps do not show SVG

  /* ---------- table bills ---------- */
  function make(r, table) {
    const B = X.billView(r, table); if (!B.lines.length) return null;
    const items = []; for (const l of B.lines) { const k = l.name + '|' + l.price; const x = items.find(i => i.k === k); if (x) x.qty += l.qty; else items.push({ k, name: l.name, qty: l.qty, price: l.price }); }
    r.billSeq = (r.billSeq || 0) + 1;
    const b = { id: X.id(12), rid: r.id, no: `B-${new Date().getFullYear()}-${String(r.billSeq).padStart(4, '0')}`, at: X.now(), table: table.name,
      guests: B.people.filter(p => p.gid !== 'table').map(p => String(p.name || '').slice(0, 40)).slice(0, 12), orders: B.orders.map(o => o.number),
      items: items.map(({ name, qty, price }) => ({ name, qty, price })), subtotal: X.money(items.reduce((a, i) => a + i.qty * i.price, 0)), discount: B.discount || 0, coupons: B.coupons || [],
      total: B.total, paid: B.paid.map(p => ({ name: p.name, method: p.method, amount: p.amount })), sent: [] };
    db.bills.push(b); if (db.bills.length > 60000) db.bills.splice(0, db.bills.length - 50000);
    return b;
  }
  const paidOf = b => b.paid.reduce((a, p) => a + p.amount, 0);
  const leftOf = b => Math.max(0, Math.round(b.total - paidOf(b)));
  function billData(r, b) {
    const c = r.bill || {}, left = leftOf(b);
    return { org: r.name, place: r.address || '', legal: [c.gstin && 'GSTIN ' + c.gstin, c.fssai && 'FSSAI ' + c.fssai].filter(Boolean), color: colorOf(r), title: b.void ? 'BILL (CANCELLED)' : 'BILL', no: b.no,
      billLabel: 'TABLE', billTo: b.table, billSub: b.guests.length ? ['Guests: ' + b.guests.join(', ')] : [],
      meta: [['Bill no.', b.no], ['Date', when(b.at)]].concat(b.orders.length ? [['Orders', b.orders.map(n => '#' + n).join(', ')]] : []),
      descLabel: 'ITEM', periodLabel: 'QTY × PRICE', rows: b.items.map(i => [i.name, '', i.qty + ' × ' + inr(i.price), inr(i.qty * i.price)]),
      extra: b.discount ? [['Items', inr(b.subtotal)], ['Coupon ' + b.coupons.join(', '), '− ' + inr(b.discount)]] : [], totalLabel: 'Total', total: inr(b.total),
      after: b.paid.map(p => ['Paid · ' + p.name + ' (' + (M[p.method] || 'UPI') + ')', inr(p.amount)]).concat(left ? [['Balance due', inr(left)]] : []),
      stamp: !left, stampSub: day(b.at).toUpperCase(), notes: [String(c.footer || 'Thank you for dining with us!').slice(0, 120)],
      foot: r.poweredBy !== false ? 'Bill made with Veyra Dine In · dinein.veyracreatives.com' : r.name };
  }
  const billPdf = (r, b) => { try { return Buffer.from(RPDF.build(billData(r, b), restLogo(r))); } catch (e) { console.log('[bill] pdf:', e.message); return null; } };

  /* ---------- one email look: brand band, white card, footer ---------- */
  function frame(br, inner, pre, foot) {
    const c = RPDF.ink(br.color || '#E4572E');
    const badge = br.logo ? `<img src="${escH(br.logo)}" width="52" height="52" alt="" style="display:block;width:52px;height:52px;border-radius:12px;object-fit:cover">`
      : `<span style="display:inline-block;width:52px;height:52px;line-height:52px;border-radius:12px;background:${c};color:#fff;font-weight:bold;text-align:center;font-size:19px">${escH(String(br.name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>`;
    return `<!doctype html><html><body style="margin:0;padding:0;background:#FBF6EE"><div style="display:none;max-height:0;overflow:hidden">${escH(pre || '')}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF6EE;padding:24px 10px"><tr><td align="center">`
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#1f1a14;border:1px solid #eee3d3">`
      + `<tr><td style="background:${c};padding:20px 24px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:14px"><div style="background:#ffffff;border-radius:14px;padding:4px;display:inline-block">${badge}</div></td><td><div style="color:#ffffff;font-size:19px;font-weight:bold;line-height:1.25">${escH(br.name)}</div>${br.sub ? `<div style="color:#ffffff;opacity:.85;font-size:13px;margin-top:3px">${escH(br.sub)}</div>` : ''}</td></tr></table></td></tr>`
      + `<tr><td style="padding:24px 24px 8px;font-size:15px;line-height:1.6">${inner}</td></tr>`
      + `<tr><td style="padding:16px 24px 22px;color:#8a7f73;font-size:12px;line-height:1.5;border-top:1px solid #f1e9dd">${foot || `Questions? Reply to this email or write to <a href="mailto:${X.CONTACT_EMAIL}" style="color:#8a7f73">${X.CONTACT_EMAIL}</a>`}</td></tr></table></td></tr></table></body></html>`;
  }
  /* Veyra's own emails to restaurants: their simple body goes inside the Veyra Dine In frame */
  const veyraFrame = (inner, subject) => frame({ name: VEYRA.name, sub: VEYRA.sub, color: VEYRA.color, logo: X.SITE_URL + '/icon-192.png' }, inner, subject);

  function billHtml(r, b, base) {
    const c = RPDF.ink(colorOf(r)), left = leftOf(b), row = (a, v, sub) => `<tr><td style="padding:8px 0;border-bottom:1px solid #f1e9dd;font-size:14px"><b>${escH(a)}</b>${sub ? `<div style="color:#8a7f73;font-size:12.5px">${escH(sub)}</div>` : ''}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #f1e9dd;font-size:14px;font-weight:bold;white-space:nowrap">${escH(v)}</td></tr>`;
    const inner = `<p style="margin:0 0 4px">Thank you for dining with us!</p><p style="margin:0 0 18px;color:#5b524b">Here is your bill from ${escH(r.name)}.</p>`
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #eee3d3;border-radius:14px;border-collapse:separate"><tr><td style="padding:18px 20px">`
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td><div style="font-size:11px;letter-spacing:1.5px;color:#8a7f73;font-weight:bold">BILL · ${escH(b.table)}</div><div style="font-family:Consolas,monospace;font-size:16px;font-weight:bold;margin-top:2px">${escH(b.no)}</div><div style="color:#8a7f73;font-size:12.5px">${escH(when(b.at))}</div></td><td align="right">${left ? '' : '<span style="display:inline-block;border:2px solid #1e8e3e;color:#1e8e3e;border-radius:8px;padding:4px 12px;font-weight:bold;font-size:15px;letter-spacing:2px">PAID</span>'}</td></tr></table>`
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">${b.items.slice(0, 60).map(i => row(i.qty + ' × ' + i.name, inr(i.qty * i.price), i.qty > 1 ? inr(i.price) + ' each' : '')).join('')}${b.items.length > 60 ? row(`+ ${b.items.length - 60} more items in the PDF`, '') : ''}`
      + `${b.discount ? row('Coupon ' + b.coupons.join(', '), '− ' + inr(b.discount)) : ''}</table>`
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;background:#FBF6EE;border-radius:10px"><tr><td style="padding:14px 16px;font-weight:bold;font-size:15px">Total</td><td align="right" style="padding:14px 16px;font-weight:bold;font-size:22px;color:${c}">${escH(inr(b.total))}</td></tr></table>`
      + (b.paid.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">${b.paid.map(p => `<tr><td style="padding:4px 0;color:#8a7f73;font-size:13px">Paid · ${escH(p.name)} (${M[p.method] || 'UPI'})</td><td align="right" style="padding:4px 0;font-size:13px">${escH(inr(p.amount))}</td></tr>`).join('')}${left ? `<tr><td style="padding:4px 0;font-weight:bold;font-size:13px">Balance due</td><td align="right" style="padding:4px 0;font-weight:bold;font-size:13px">${escH(inr(left))}</td></tr>` : ''}</table>` : '')
      + `</td></tr></table><p style="margin:16px 0 0;color:#8a7f73;font-size:13px">The PDF bill is attached.</p>`
      + `<p style="margin:18px 0 6px"><a href="${escH(base + '/m/' + encodeURIComponent(r.slug))}" style="display:inline-block;background:${c};color:#ffffff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">See the menu</a></p>`;
    return frame({ name: r.name, sub: r.address || '', color: colorOf(r), logo: logoUrl(r, base) }, inner, `Your bill ${b.no} from ${r.name}: ${inr(b.total)}`,
      `You get this because you asked ${escH(r.name)} for your bill by email.${r.poweredBy !== false ? ' Sent by Veyra Dine In.' : ''}`);
  }
  async function emailBill(r, b, to, base, cfg) {
    const pdf = billPdf(r, b);
    const text = `Thank you for dining with us!\n\nBill ${b.no} · ${b.table} · ${when(b.at)}\n\n${b.items.map(i => `${i.qty} x ${i.name}  ${inr(i.qty * i.price)}`).join('\n')}${b.discount ? `\nCoupon ${b.coupons.join(', ')}  - ${inr(b.discount)}` : ''}\nTotal  ${inr(b.total)}\n\nThe PDF bill is attached.\n\n${r.name}`;
    await X.mailer.send(cfg, { to, replyTo: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email || '') ? r.email : undefined, subject: `Your bill from ${r.name} (${b.no})`, text, html: billHtml(r, b, base), framed: true,
      attachments: pdf ? [{ filename: `Bill-${b.no}.pdf`, content: pdf, contentType: 'application/pdf' }] : [] });
    b.sent = (b.sent || []).concat([{ to: to.replace(/^(.).*?(@.*)$/, '$1•••$2'), at: X.now() }]).slice(-10); X.save();
  }
  const billView = b => ({ id: b.id, void: !!b.void, no: b.no, at: b.at, table: b.table, total: b.total, items: b.items.reduce((a, i) => a + i.qty, 0), paid: paidOf(b), left: leftOf(b), guests: b.guests, sent: (b.sent || []).length });

  /* ---------- plan receipts (restaurant pays Veyra) ---------- */
  function planData(r, pay) {
    const rows = X.payLines(pay), get = k => (rows.find(x => x[0] === k) || [])[1];
    const until = get('Active until') || get('Updates until') || get('Valid') || '';
    return { org: VEYRA.name, place: VEYRA.sub, color: VEYRA.color, title: 'RECEIPT', no: pay.receipt, billTo: r.name, billSub: [r.ownerName ? 'Owner: ' + r.ownerName : '', r.email || ''].filter(Boolean),
      meta: [['Receipt no.', pay.receipt], ['Date paid', X.fmtDate(pay.paidAt)]].concat(rows.filter(x => ['Paid by', 'Razorpay payment ID', 'Reference'].includes(x[0]))),
      descLabel: 'PLAN', periodLabel: until ? 'ACTIVE UNTIL' : 'PERIOD', rows: [[X.PLAN_NAMES[pay.plan] + (pay.auto ? ' (auto-debit)' : ''), 'Veyra Dine In for ' + r.name, until, inr(pay.discount ? (pay.listPrice || pay.amount + pay.discount) : pay.amount)]],
      extra: pay.discount ? [['Discount ' + pay.code, '− ' + inr(pay.discount)]] : [], total: inr(pay.amount), stampSub: day(pay.paidAt).toUpperCase(),
      notes: ['Thank you for choosing Veyra Dine In.', 'No GST charged. This receipt is made by computer and needs no signature.'], foot: 'Veyra Creative & Digital Lab · dinein.veyracreatives.com · ' + X.CONTACT_EMAIL };
  }
  const planPdf = (r, pay) => { try { return Buffer.from(RPDF.build(planData(r, pay), veyraLogo())); } catch (e) { console.log('[receipt] pdf:', e.message); return null; } };

  return { make, billPdf, emailBill, billView, planPdf, veyraFrame, frame };
};
