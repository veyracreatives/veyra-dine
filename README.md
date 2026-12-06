# Veyra Academy

Sports academy management for any sport: landing page, sign-up/login (email + Google), admin, manager, coach and parent apps, and the private Veyra HQ. Every app reads one academy record on the server and updates live (server-sent events). Works in a browser and installs as an app (PWA).

Prices: ₹1,450/month, ₹8,500/year, 10-day trial, no GST (changeable in HQ → Plans & prices).
Razorpay is used only when an academy buys a plan. Parents pay fees to the academy's own UPI ID and paste the 12-digit transaction ID.

## Run locally
    node server.js            # Node 18+, no other dependencies
    npm i nodemailer          # optional, for emails
Open http://localhost:3100 (site) and /demo (demo academy). Veyra HQ is NOT on the website: it is the Windows app in hq-windows/ (talks to /api/hq/* with the HQ password).
On first start the server prints an HQ setup code (also in data/hq-setup-code.txt). Enter it in the Veyra Academy HQ app and choose the HQ password.

## Environment
PORT (3100), HOST (127.0.0.1), BASE_URL (public https URL), DATA_DIR (./data).
Data: data/db.json (atomic writes), daily backups in data/backups (60 kept), uploads in data/files. Updates never touch data/.

## Deploy (Veyra server, next to Dine In)
1. DNS: A record `academy` -> 200.234.43.29.
2. In the hPanel Browser terminal:
       curl -fsSL https://raw.githubusercontent.com/veyracreatives/veyra-dine/claude/project-thread-7g2j4d/deploy/setup.sh | sudo bash
   It installs to /opt/veyra-academy (port 3100), adds academy.veyracreatives.com to Caddy without touching Dine In, and prints the HQ setup code. Run the same line again to update; data/ is never touched.
3. Install Veyra-Academy-HQ-Setup.exe on your PC, open it, enter the setup code, pick the HQ password, then add in Settings: Razorpay key ID + secret, webhook secret (webhook URL is shown there, event payment.captured), Google OAuth client ID (add https://academy.veyracreatives.com as an authorised JavaScript origin), SMTP for marketing@veyracreatives.com.

## Code
public/core.js   shared rules (same code runs on server and in the demo)
src/p1–p6.js     apps; `sh build.sh` builds public/app.js
public/hq.html + hq.js   Veyra HQ screens (used by hq-windows; the server never serves them)
hq-windows/      Electron app: `sh build-ui.sh && npm i && npm run dist:win` (needs wine on Linux). Settings + daily backups in %APPDATA%\Veyra Academy HQ
server.js        API, auth, live updates, Razorpay, HQ, reminders at 9 AM IST
mkdemo.py        builds the static preview (no server)

## Visitor stats, users and SEO (1.1.0)
- `public/va.js` is a small first-party tracker on the website (no cookies, no third parties). It sends page views, button clicks, sections seen and time on page to `/api/va`.
- `lib/analytics.js` saves one file per day in `data/analytics/` (kept 400 days) and builds the HQ Visitors report. The IP is only used to look up the city and is never saved.
- `lib/geo.js` downloads the free DB-IP city database once a month into `data/geo/` (about 130 MB). Attribution: IP Geolocation by DB-IP.
- Sign-ups, logins and payments are linked to the visitor id, so HQ shows which visitor became which academy.
- `lib/seo.js`: Google Search Console API (service account key pasted in HQ › SEO), Bing Webmaster API (backlinks), PageSpeed Insights, and a page check.
- HQ endpoints: `GET /api/hq/analytics?days=30`, `GET /api/hq/users`, `GET /api/hq/seo`, `POST /api/hq/seo-run`.
- Stop counting your own visits on a device: open the site once with `?notrack` (undo with `?track`).

## Offers for parents (1.8.0)
- Admin and manager: **Offers** page. Pick a type (fee discount, holiday camp, kit sale, bring a friend, clinic/event, other), who gets it (all parents, one sport when the academy runs several, or one batch), title, details, optional offer/regular price and last day.
- Parents: **Offers** page + a card on Home. They get a phone notification (web push) and a bell entry. "I'm interested" tells the academy (name + WhatsApp/call in the Interested list). No email is sent.
- Opt-out: parents turn offer notifications off on the Offers page. They then get no phone notification and no bell entry, but still see offers in the app.
- Web push needs no setup and no extra package: `lib/push.js` (VAPID + aes128gcm with Node crypto). Keys are made on first start and kept in `data/db.json` (`push`), so updates keep them. Only real push services (Google, Mozilla, Microsoft, Apple) are accepted as endpoints.
- iPhone: notifications work only after "Add to Home Screen" (iOS 16.4+). The app tells parents this.

## Grow: marketplace (1.15.0)
Ten add-ons that earn for the academy and for Veyra, all managed in the HQ app's Marketplace tab (switch each on or off, set prices, approve partners and scouts, see income, export CSV):
- Veyra Find (`/find`): parents search academies and book trials. Free trial requests per month, then paid packs; featured spots per sport.
- Kit store: bulk orders from partner stores (partner gets a private link `/partner/<token>` to confirm and dispatch); Veyra commission per order.
- Coach jobs (`/jobs`), courses with certificates (`/courses`, `/cert/<id>`), ground booking (`/grounds`), event tickets with QR (`/events`, `/ticket/<code>`), sponsors (`/sponsor`), scout profiles with parent consent (`/scouts`), sports cover referral to a licensed partner (`/cover`, off until HQ adds the partner), anonymous data reports (`/reports`, groups under 5 hidden).
- Money: Razorpay only for Veyra's own fees (`notes.product = 'market'`). Ground and ticket money goes to the academy's UPI ID; the buyer pastes the 12-digit UTR and the academy confirms. Veyra's per-booking and per-ticket fees build up in the app (Courses & cover) and are paid by Razorpay; after 30 days unpaid the academy's public grounds and events pause.
- Storage: `lib/store.js` keeps each collection in its own file under `data/market/` (debounced atomic writes, backed up with the daily backup). The interface (get/put/find/save) is small so it can move to a real database later without touching `lib/market.js`.
- Code: `lib/market.js` (rules, app/HQ/public API, hourly tick, digest items for sport emails), `lib/market-pages.js` (server-rendered public pages), `public/mk-pub.js` + `public/mk.css`, `public/hq-market.js` (HQ tab, copied into the Windows app), `src/p9.js` (app screens).

## Safety fixes (1.20.1)
- A strange web address (for example `//x:y`) could stop the whole server. It now gets "Bad address" and the server keeps running. Broken connections are closed quietly, and a slip in a background job is logged instead of stopping the server.
- People never see internal error text; they get "Something went wrong. Please try again."
- Changing your password logs out your other phones and computers. Resetting it from the email link logs out every device.
- Coaches get medical details, forms and uploaded files only for players in their own batches (main or second coach), and log injuries only for them.
- Licence keys use strong randomness.
- Every day, uploaded player forms, fee screenshots and academy logos are also copied to `data/backups/uploads/` (new and changed files only; nothing is ever deleted there).
- Try limits use the visitor's real address from Caddy, and old tries are forgotten so memory stays small.
- Small phones (320 px): the website and marketplace headers fit without sideways scrolling.
- Marketplace top menu stays on one line on laptops and desktops ("For academies" used to drop to a second row).
- `/cover` shows a "Sports cover is coming soon" page (hidden from Google, no form) until HQ switches cover on and adds the partner.
No data changes: data/ is read exactly as before.
