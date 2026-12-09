#!/usr/bin/env python3
"""Print the PDF guide: python3 tools/guide-pdf.py [CHROME_PATH]
Needs node, Python playwright and pypdf. Builds the HTML twice (second pass fills contents page numbers),
then writes public/guide/veyra-academy-guide.pdf (cover + numbered pages)."""
import json, os, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
from pypdf import PdfReader, PdfWriter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'guide', 'veyra-academy-guide.pdf')
TMP = tempfile.mkdtemp()
CHROME = sys.argv[1] if len(sys.argv) > 1 else None
FOOT = '''<div style="width:100%;font:7.5px Inter,Arial,sans-serif;color:#66768A;padding:0 17mm;display:flex;justify-content:space-between">
<span style="letter-spacing:.14em">VEYRA ACADEMY · THE COMPLETE GUIDE</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>'''


IMGJ = os.path.join(TMP, 'img'); os.makedirs(IMGJ, exist_ok=True)
from PIL import Image
for f in os.listdir(os.path.join(ROOT, 'public', 'guide', 'img')):
    im = Image.open(os.path.join(ROOT, 'public', 'guide', 'img', f)).convert('RGB'); im.save(os.path.join(IMGJ, f.rsplit('.', 1)[0] + '.jpg'), 'JPEG', quality=80, optimize=True)
os.environ['GUIDE_IMG'] = IMGJ  # JPEG copies keep the PDF small


def build(pages=None):
    args = ['node', os.path.join(ROOT, 'tools', 'guide-pdf.js'), TMP]
    if pages:
        pj = os.path.join(TMP, 'pages.json'); json.dump(pages, open(pj, 'w')); args.append(pj)
    subprocess.run(args, check=True)


def pdf(b, name, foot):
    pg = b.new_page()
    pg.goto('file://' + os.path.join(TMP, name + '.html'), wait_until='networkidle'); pg.wait_for_timeout(800)
    out = os.path.join(TMP, name + '.pdf')
    opts = dict(path=out, format='A4', print_background=True, prefer_css_page_size=True)
    if foot:
        opts.update(display_header_footer=True, header_template='<span></span>', footer_template=FOOT)
    pg.pdf(**opts); pg.close(); return out


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME) if CHROME else p.chromium.launch()
    build()
    body = pdf(b, 'body', True)
    slugs = json.loads(subprocess.check_output(['node', '-e', "console.log(JSON.stringify(require('%s/lib/guide-content.js').ARTICLES.map(a=>a.slug)))" % ROOT]))
    r = PdfReader(body); pages = {}
    for i, pgx in enumerate(r.pages):
        t = re.sub(r'\s+', '', pgx.extract_text() or '')
        for s in slugs:
            if s not in pages and ('Online:academy.veyracreatives.com/guide/' + s) in t:
                pages[s] = i + 1
    missing = [s for s in slugs if s not in pages]
    if missing: print('no page found for', missing)
    build(pages)
    body = pdf(b, 'body', True)
    cover = pdf(b, 'cover', False)
    b.close()

w = PdfWriter()
for f in (cover, body):
    for pgx in PdfReader(f).pages: w.add_page(pgx)
w.add_metadata({'/Title': 'How to use Veyra Academy: the complete guide', '/Author': 'Veyra Creatives', '/Subject': 'Veyra Academy user guide for owners, managers, coaches and parents'})
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'wb') as f: w.write(f)
print('PDF', OUT, len(PdfReader(OUT).pages), 'pages')
