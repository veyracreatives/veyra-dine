/* Veyra receipt PDF (1.20.0): one-page A4 receipt, no libraries. Works in Node (server emails) and in the browser (demo + download).
   build(r, img) -> Uint8Array.  r = { org, place, color, no, date, to: [[label, value]...], billTo, billSub, rows: [[desc, sub, period, amount]], total, method, notes: [], foot }
   img (optional) = { type: 'jpeg', w, h, bytes } or { type: 'flate', w, h, bytes } (deflated 8-bit RGB). */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.RPDF = f(); })(typeof self !== 'undefined' ? self : this, function () {
  const FW = {"R":[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,556,556,556,556,556,556,1000,556,556,556,556,556,556,556,556,556,556,556,222,222,333,333,350,556,1000,556,556,556,556,556,556,556,556,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,552,400,549,333,333,333,576,537,333,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,549,611,556,556,556,556,500,556,500],"B":[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,556,556,556,556,556,556,1000,556,556,556,556,556,556,556,556,556,556,556,278,278,500,500,350,556,1000,556,556,556,556,556,556,556,556,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,552,400,549,333,333,333,576,556,333,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,549,611,611,611,611,611,556,611,556],"rupR":{"w":547,"p":"52 669 m 79 729 l 585 729 l 559 669 l 386 669 l 411 644 428 610 435 568 c 585 568 l 559 508 l 438 508 l 437 467 426 432 406 405 c 385 375 354 354 313 342 c 335 335 355 319 375 296 c 394 274 414 242 436 199 c 536 0 l 430 0 l 336 187 l 312 236 289 269 267 284 c 244 300 213 308 174 308 c 66 308 l 66 389 l 190 389 l 238 389 274 400 298 422 c 320 442 332 471 334 508 c 52 508 l 79 568 l 329 568 l 323 590 312 609 298 626 c 274 655 238 669 190 669 c h"},"rupB":{"w":598,"p":"50 634 m 93 729 l 647 729 l 605 634 l 451 634 l 461 616 468 594 472 570 c 647 570 l 605 475 l 470 475 l 464 450 454 428 440 409 c 417 378 382 355 335 341 c 361 335 384 322 404 301 c 425 280 445 249 466 207 c 568 0 l 368 0 l 279 181 l 261 218 243 243 224 256 c 206 269 181 276 151 276 c 78 276 l 78 406 l 177 406 l 216 406 244 417 262 438 c 270 449 277 461 281 475 c 50 475 l 93 570 l 279 570 l 275 582 269 593 262 603 c 244 623 216 634 177 634 c h"}};
  FW.rupR.w = Math.round(FW.rupR.w / 0.86 * 0.92 + 14); FW.rupB.w = Math.round(FW.rupB.w / 0.86 * 0.92 + 14);
  const WIN = { 0x20AC: 0x80, 0x2026: 0x85, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2212: 0x96 };
  const code = ch => { const c = ch.codePointAt(0); if (WIN[c]) return WIN[c]; if (c >= 32 && c < 127 || c >= 160 && c < 256) return c; return 63; };
  /* split text into runs of plain text and the rupee sign (Helvetica has no rupee glyph, so we draw it) */
  const runs = s => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').split(/(₹)/).filter(Boolean);
  const width = (s, size, bold) => runs(s).reduce((t, x) => t + (x === '₹' ? FW[bold ? 'rupB' : 'rupR'].w : [...x].reduce((a, ch) => a + FW[bold ? 'B' : 'R'][code(ch) - 32], 0)), 0) * size / 1000;
  const fit = (s, size, bold, max) => { s = String(s == null ? '' : s); if (width(s, size, bold) <= max) return s; while (s.length > 1 && width(s + '…', size, bold) > max) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  const lit = s => '(' + [...s].map(ch => { const c = code(ch); return c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c > 126 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c); }).join('') + ')';
  const n = v => (Math.round(v * 100) / 100).toString();
  const hex = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const v = m ? m[1] : '0B5EAA'; return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) / 255); };
  /* a brand colour dark enough for white text on top */
  const ink = h => { let c = hex(h); const lum = c2 => 0.2126 * c2[0] + 0.7152 * c2[1] + 0.0722 * c2[2]; let k = 0; while (lum(c) > 0.42 && k++ < 20) c = c.map(x => x * 0.88); return '#' + c.map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
  const rgb = (h, op) => hex(h).map(n).join(' ') + ' ' + op;
  function Page() {
    const o = []; const P = {
      o, fill(c) { o.push(rgb(c, 'rg')); return P; }, stroke(c) { o.push(rgb(c, 'RG')); return P; },
      rect(x, y, w, h) { o.push([x, y, w, h].map(n).join(' ') + ' re f'); return P; },
      rrect(x, y, w, h, r, op) { const k = r * 0.5523; o.push([n(x + r), n(y), 'm', n(x + w - r), n(y), 'l', n(x + w - r + k), n(y), n(x + w), n(y + r - k), n(x + w), n(y + r), 'c', n(x + w), n(y + h - r), 'l', n(x + w), n(y + h - r + k), n(x + w - r + k), n(y + h), n(x + w - r), n(y + h), 'c', n(x + r), n(y + h), 'l', n(x + r - k), n(y + h), n(x), n(y + h - r + k), n(x), n(y + h - r), 'c', n(x), n(y + r), 'l', n(x), n(y + r - k), n(x + r - k), n(y), n(x + r), n(y), 'c', op || 'f'].join(' ')); return P; },
      line(x1, y1, x2, y2, w) { o.push(n(w || 0.6) + ' w ' + n(x1) + ' ' + n(y1) + ' m ' + n(x2) + ' ' + n(y2) + ' l S'); return P; },
      text(s, x, y, size, bold, align) { s = String(s == null ? '' : s); if (align === 'right') x -= width(s, size, bold); else if (align === 'center') x -= width(s, size, bold) / 2;
        runs(s).forEach(r => { if (r === '₹') { const g = FW[bold ? 'rupB' : 'rupR'], k = size / 1000 * 0.92; o.push('q ' + [k, 0, 0, k, x, y].map(n).join(' ') + ' cm ' + g.p + ' f Q'); x += g.w * size / 1000; }
          else { o.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + n(size) + ' Tf ' + n(x) + ' ' + n(y) + ' Td ' + lit(r) + ' Tj ET'); x += width(r, size, bold); } }); return P; },
      img(x, y, w, h) { o.push('q ' + [w, 0, 0, h, x, y].map(n).join(' ') + ' cm /Im1 Do Q'); return P; },
      raw(s) { o.push(s); return P; } };
    return P;
  }
  const initials = s => String(s || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  function layout(r, img) {
    const W = 595.28, H = 841.89, M = 48, c = ink(r.color), grey = '#5B6B7C', dark = '#14202E', line = '#DCE3EB', pages = []; let p;
    const foot = () => { p.stroke(line).line(M, 64, W - M, 64); p.fill(grey).text(r.foot || 'Made with Veyra Academy · academy.veyracreatives.com', M, 48, 8.5).text(r.no + (pages.length > 1 ? '  ·  page ' + pages.length : ''), W - M, 48, 8.5, false, 'right'); };
    const tableHead = y => { p.fill('#F1F4F8').rrect(M, y - 8, W - 2 * M, 26, 6); p.fill(grey).text(r.descLabel || 'DESCRIPTION', M + 12, y + 1, 8.5, true).text(r.periodLabel || 'PERIOD', 360, y + 1, 8.5, true).text('AMOUNT', W - M - 12, y + 1, 8.5, true, 'right'); return y - 32; };
    const more = () => { foot(); p = Page(); pages.push(p); p.fill(c).rect(0, H - 56, W, 56); p.fill('#FFFFFF').text(fit(r.org, 14, true, 330), M, H - 34, 14, true).text(r.no + ' (continued)', W - M, H - 34, 10.5, false, 'right'); return H - 96; };
    p = Page(); pages.push(p);
    /* header band */
    p.fill(c).rect(0, H - 132, W, 132);
    p.fill('#FFFFFF').rrect(M, H - 112, 84, 84, 14);
    if (img) { const s = 72 / Math.max(img.w, img.h); p.img(M + 6 + (72 - img.w * s) / 2, H - 106 + (72 - img.h * s) / 2, img.w * s, img.h * s); }
    else p.fill(c).text(initials(r.org), M + 42, H - 79, 26, true, 'center');
    p.fill('#FFFFFF').text(fit(r.org, 20, true, 250), M + 102, H - 64, 20, true);
    if (r.place) p.fill('#DDE7F3').text(fit(r.place, 10.5, false, 250), M + 102, H - 82, 10.5);
    (r.legal || []).forEach((s, i) => p.fill('#DDE7F3').text(fit(s, 8.5, false, 250), M + 102, H - 98 - i * 11, 8.5));
    p.fill('#FFFFFF').text(r.title || 'RECEIPT', W - M, H - 62, 22, true, 'right');
    p.fill('#DDE7F3').text(r.no, W - M, H - 82, 11, false, 'right');
    /* billed to + details */
    let y = H - 176;
    p.fill(grey).text(r.billLabel || 'BILLED TO', M, y, 8.5, true);
    p.fill(dark).text(fit(r.billTo, 15, true, 250), M, y - 22, 15, true);
    (r.billSub || []).forEach((s, i) => p.fill(grey).text(fit(s, 10.5, false, 250), M, y - 40 - i * 15, 10.5));
    (r.meta || []).forEach(([a, b], i) => { const yy = y - i * 19; p.fill(grey).text(a, 330, yy, 9.5); p.fill(dark).text(fit(b, 10.5, true, W - M - 420), W - M, yy, 10.5, true, 'right'); });
    /* items table */
    y = tableHead(H - 176 - Math.max(40 + (r.billSub || []).length * 15, (r.meta || []).length * 19) - 34);
    (r.rows || []).forEach(([d, sub, per, amt]) => { if (y < 120) y = tableHead(more());
      p.fill(dark).text(fit(d, 11, true, 290), M + 12, y, 11, true); if (sub) p.fill(grey).text(fit(sub, 9.5, false, 290), M + 12, y - 14, 9.5);
      p.fill(dark).text(fit(per || '', 10.5, false, 120), 360, y, 10.5).text(amt, W - M - 12, y, 11, true, 'right'); p.stroke(line).line(M, y - (sub ? 26 : 12), W - M, y - (sub ? 26 : 12)); y -= sub ? 44 : 28; });
    const need = 30 + (r.extra || []).length * 20 + (r.stamp !== false ? 140 : 40) + (r.notes || []).length * 16;
    if (y - need < 80) y = more();
    (r.extra || []).forEach(([a, b]) => { p.fill(grey).text(a, 360, y, 10.5).fill(dark).text(b, W - M - 12, y, 10.5, false, 'right'); y -= 20; });
    p.fill(dark).text(r.totalLabel || 'Total paid', 360, y - 4, 12, true); p.fill(c).text(r.total, W - M - 12, y - 6, 18, true, 'right');
    (r.after || []).forEach(([a, b], i) => { p.fill(grey).text(fit(a, 9.5, false, 120), 360, y - 28 - i * 16, 9.5).fill(dark).text(b, W - M - 12, y - 28 - i * 16, 9.5, false, 'right'); });
    const ay = (r.after || []).length * 16;
    /* PAID stamp */
    if (r.stamp !== false) { const g = r.stampColor || '#1E8E3E', a = -10 * Math.PI / 180, sx = M + 4, sy = y - 96 - ay, cs = Math.cos(a), sn = Math.sin(a);
      p.raw('q ' + [cs, sn, -sn, cs, sx, sy].map(n).join(' ') + ' cm'); p.stroke(g).raw('2 w'); p.rrect(0, 0, 150, 58, 10, 'S'); p.raw('0.8 w'); p.rrect(5, 5, 140, 48, 7, 'S');
      p.fill(g).text(r.stampText || 'PAID', 75, 25, 26, true, 'center').text(r.stampSub || '', 75, 11, 8.5, true, 'center'); p.raw('Q'); }
    /* notes */
    y -= (r.stamp !== false ? 150 : 50) + ay; (r.notes || []).forEach((s, i) => p.fill(i ? grey : dark).text(fit(s, 10, i === 0, W - 2 * M), M, y - i * 16, 10, i === 0));
    foot();
    return pages.map(x => x.o.join('\n'));
  }
  const B = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
  function build(r, img) {
    const contents = layout(r, img), np = contents.length, objs = [];
    /* 1 catalog, 2 pages, 3-4 fonts, 5 image (or empty), then page + content per page */
    const kids = contents.map((_, i) => (6 + i * 2) + ' 0 R').join(' ');
    const res = '/Font << /F1 3 0 R /F2 4 0 R >>' + (img ? ' /XObject << /Im1 5 0 R >>' : '');
    objs.push('<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [' + kids + '] /Count ' + np + ' >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      img ? [B('<< /Type /XObject /Subtype /Image /Width ' + img.w + ' /Height ' + img.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /' + (img.type === 'jpeg' ? 'DCTDecode' : 'FlateDecode') + ' /Length ' + img.bytes.length + ' >>\nstream\n'), img.bytes, B('\nendstream')] : '<< >>');
    contents.forEach((cs, i) => objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << ' + res + ' >> /Contents ' + (7 + i * 2) + ' 0 R >>', [B('<< /Length ' + cs.length + ' >>\nstream\n'), B(cs), B('\nendstream')]));
    const parts = [B('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')]; let off = parts[0].length; const xref = [];
    objs.forEach((ob, i) => { xref.push(off); const chunk = [B((i + 1) + ' 0 obj\n')].concat(typeof ob === 'string' ? [B(ob)] : ob).concat([B('\nendobj\n')]); chunk.forEach(x => { parts.push(x); off += x.length; }); });
    const x = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + xref.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info << /Producer (Veyra) /Title ' + lit(r.title2 || ((r.title || 'Receipt') + ' ' + r.no)) + ' >> >>\nstartxref\n' + off + '\n%%EOF\n';
    parts.push(B(x)); const all = new Uint8Array(parts.reduce((t, a) => t + a.length, 0)); let k = 0; parts.forEach(a => { all.set(a, k); k += a.length; }); return all;
  }
  /* JPEG size from its SOF marker */
  function jpegSize(b) { let i = 2; while (i < b.length) { if (b[i] !== 0xFF) return null; const m = b[i + 1], len = b[i + 2] << 8 | b[i + 3]; if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { h: b[i + 5] << 8 | b[i + 6], w: b[i + 7] << 8 | b[i + 8], c: b[i + 9] }; i += 2 + len; } return null; }
  return { build, width, fit, ink, jpegSize };
});
