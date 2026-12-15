#!/bin/sh
# Copies the HQ screens from ../public into ui/ for the Windows app, in desktop mode.
# Run it before `npm start` or `npm run dist:win` (both scripts run it for you).
set -e
cd "$(dirname "$0")"
P=../public
rm -rf ui && mkdir -p ui/hq-assets/fonts
for f in core.js icons.js style.css hq.css hq-market.js hq.js icon.svg; do cp "$P/$f" ui/; done
cp "$P"/hq-assets/*.jpg ui/hq-assets/
cp "$P"/hq-assets/fonts/*.woff2 ui/hq-assets/fonts/
sed 's#<!--CFG-->#<script>window.HQ_CFG={mode:"desktop"}</script>#' "$P/hq.html" > ui/hq.html
grep -q 'HQ_CFG={mode:"desktop"}' ui/hq.html
echo "ui/ ready: $(ls ui | wc -l) files"
