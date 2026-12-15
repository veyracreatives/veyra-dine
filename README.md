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
No data changes: data/ is read exactly as before.

## First-day fixes from a real-user check (1.20.2)
Tested as a new owner (sign-up to first fee), a coach, a manager and a parent on phones.
- Sign-up: no sport is picked for you ("Pick your sport"); boxes are checked top to bottom and the cursor goes to the first empty one; the password box matches the others; one welcome message; new owners start on the Dashboard with the setup checklist.
- Checklist "Add your UPI ID" jumps straight to the UPI box.
- A new academy's first venue is named for its sport (Court 1, Main pool, Net 1, Main pitch...). Existing academies keep their names.
- Phones: messages show at the top while a pop-up is open, so they never cover Copy / Send on WhatsApp / Save.
- Adult players: their login card and emails use their own name (not "Parent"), and they are not asked for a parent name.
- Missing-details banner says what is actually missing (usually the emergency contact), not "parent details".
- No "#0" when a player has no number; "1 player", "1 batch", "1 court" (not "1 players").
- "Saved. Nobody was absent, so no parent was messaged." instead of "0 parents told about an absence".
- Manager home: "Staff in today" (it counts the manager too).
- The UPI QR code library is served from this server (public/vendor), not cdnjs, and works offline in the app.
- Live updates start only after login (no repeated "not logged in" calls on the website).

## Branches, staff and fee updates (1.21.0)
Asked for by a multi-branch academy, built for every academy.
- **Branches.** A batch can have a branch / centre name (for example "Ryan"). Same name = same branch, capitals ignored. Batches are grouped by branch.
- **Fee reminders to one branch or batch.** Fee reminders page: pick Everyone, a branch, or a batch, then "Remind now". The automatic 9 AM reminders still go to everyone who owes.
- **Notices to a branch.** Owner and manager can post to one branch's parents.
- **Attendance on earlier days.** Owner (up to 2 months back) and manager (up to 30 days back) pick any day with the date box, and can filter by branch. Coaches still mark today only.
- **"Message parents" switch** on attendance (owner and manager). On by default for today, off by default for earlier days. Off = saved quietly, no parent gets a message.
- **Who marked it.** Each saved batch shows who first marked it and who last changed it, and if parents were not messaged.
- **Joining dates.** The owner can change a player's joining date, or set it for a whole branch or batch at once (Players page shows a tip when many players share one date). Moving a date earlier never adds fees for earlier months; moving it after a month that is already paid is blocked.
- **Coaches see their batches' fees** (Settings, off by default). Read only: who paid and who owes in their own batches, with a WhatsApp reminder button. Coaches still cannot mark fees paid or see other batches, totals or money pages.
- **Owner sets passwords.** When adding a coach or manager, and with "New password" for staff and parents, the owner can type a password (at least 8 characters; very easy ones like 12345678 or password are refused) or let the app make one.
- **Manager: Leads.** The manager's Admissions tab is now "Leads & admissions" (bottom bar: Leads), and their home shows new leads from the last 7 days. Website trial requests already land there.
No data changes: existing data is read exactly as before; all new fields are optional.

## Older fees, import and bulk mark paid (1.22.0)
- **Fees start from** (Settings & plan › Fee collection): bills normally start the month the academy joined Veyra. The owner can pick up to 24 months earlier. A player gets bills from this month or their joining month, whichever is later (set real joining dates in Players). Months before joining Veyra never get a late fee and never trigger automatic 9 AM reminders. Moving the start later is blocked if it would hide a paid or pending month.
- **Import payments** (Fees & billing): CSV with Player name, Batch (only for same names), Month (Nov 2026, 2026-11, 11/2026…), Amount (empty = normal fee), Paid by, Paid on. A check runs first and lists rows that can't be added and why. Each payment gets a receipt; parents are not emailed or notified.
- **Bulk mark paid / waive**: tick players with a due or overdue bill for the shown month (or tick all), pick how they paid, then Mark paid or Waive. "Email receipts" is off by default.
- Actions: `fee.import` (`check: true` previews), `fee.bulk`; `academy.save` takes `feesFrom` ('' = when the academy joined).

## Help guide and PDF guide (1.23.0)
- **/guide**: help centre with instant search (works offline from an index in the page; `/` focuses the box, arrows + Enter pick), role filter (Owner, Manager, Coach, Parent) and every topic by section. `?q=fees` opens with a search.
- **/guide/<slug>**: one server-rendered page per topic (55 topics) with its own title, description, canonical, screenshot, steps, related topics and prev/next. JSON-LD: TechArticle, BreadcrumbList, HowTo (topics with steps) and FAQPage (questions page). The hub adds a WebSite SearchAction. All topics are in `/sitemap.xml`. `/guide/search.json` is the search index.
- Content lives in `lib/guide-content.js` (one source for the website and the PDF). Prices use {TRIAL} {MONTHLY} {YEARLY} {XM} {XY} and come from HQ › Plans & prices when the page is served. Only describe what the app does.
- Screenshots: `public/guide/img/*.webp`, taken from the demo academy.
- PDF: `public/guide/veyra-academy-guide.pdf`. Rebuild after changing the text: `FONT_DIR=<folder with @fontsource packages> python3 tools/guide-pdf.py [chrome path]` (needs node, Python playwright, pypdf, Pillow). Without FONT_DIR it uses Google Fonts.
- Links: "Guide" in the website menu and footer, "Help guide" in every app menu.
- Website header: between 1181 and 1400 px wide, "Get the app" shows as an icon only, so the menu, Log in and Free trial always fit (Free trial was cut off at 1200–1340 px).

## Windows app (1.25.0)
- `desktop/` is the Windows app (see `desktop/README.md`). Download: `/download/Veyra-Academy-Setup.exe`, served by `lib/winapp.js` from a checked copy in `data/downloads`.
- On a Windows computer the website header shows "Windows app" and the hero shows "Download for Windows". Phones and Macs keep "Get the app". Between 1181 and 1480 px on Windows, "Advertise" leaves the top menu (it stays in the hero and footer) so everything fits.

## One person in several academies (1.29.0)
- One login (email) can belong to many academies. `B.memberships` has `unread` per other academy (`C.unread`), shown at the top of the parent Home and Fees pages and in the menu. `/api/events` listens to all of them.
- Phone alerts link to `#role-tab-<academy id>`, so tapping one opens the right academy.

## Two coaches, pay by place, previous dues (1.24.0)
- **Coaches of a batch**: `batch.coach` (main), `coach2`, then `more: [ids]` (any number, 1.27.0). Use `C.coaches(b, sid)` / `C.coachIds(b)`, never `b.coach ===`, so every coach get the batch, its alerts, medical notes and attendance.
- **Pay by place**: `staff.pay = { type: 'place', amt: usual, rates: { 'b:Branch' | 'g:venueId': amount } }`. A place is the batch's branch, else its venue. Marking a coach saves the day's places in `staffAtt[day][sid].pl`, so later batch changes don't alter past pay. Two places in a day pay both; no batch that day pays the usual amount. Renaming a branch moves its rate.
- **Previous dues**: `player.old = { m, amt, at }`, owner only. It is one extra bill (`old: 1`) kept under the month before the player's first normal bill. No late fee. Part payments reduce it. Included in automatic reminders. Import column: "Previous pending".
- No data changes: existing academies see exactly what they saw before.

### Windows app: login and counts
- Google login goes through the normal browser: see `APPLINK` in `server.js` and `winGoogle`, `winClaim`, `openWinApp` in `src/p2.js`.
- Downloads and people using the app are kept in `data/winapp.json`. Bots, app updates and repeat clicks are not counted. HQ shows them as the first line of Recent activity, and as a card on Overview from the next HQ build.

### Updates people can see (1.26.0)
- `src/p10.js`: the download bar, the "Update ready" card with Restart now, and the App & updates window (menu under the person's name, Windows app only). Details in `desktop/README.md`.
- The website reloads itself after a server update, but never while a window is open, someone is typing, or attendance is marked and not saved (`unsavedAtt`).

### HTTP/3 is off on the server (11 Dec 2026)
Over HTTP/3 the Windows app download took 10 minutes on an Airtel connection, and seconds over HTTP/2. `/etc/caddy/Caddyfile` has `servers { protocols h1 h2 }` in its global options, for Academy and Dine In. Keep it when the server is rebuilt.

## Send to everyone, Mark asked, search everywhere (1.28.0)
- Missing details: **Send to everyone at once** gives one message with one academy link (`/d/<aid>.all.<exp>.<ver>.<sig>`, 30 days) to paste in a WhatsApp group or broadcast list. The family types the WhatsApp number the academy has and the child's first name (`POST /api/d/find`, 20 tries an hour per IP); only a match opens that child's personal form. **New group link** (`details.newall`, bumps `ac.dgv`) stops the old one.
- **Mark asked** on each family and **Mark all as asked**, for messages sent by copy-paste or from another phone.
- On a computer, WhatsApp buttons open WhatsApp Web in one reused tab (`veyra-wa`) straight on the chat, instead of a new wa.me tab every time. Phones and the Windows app are unchanged.
- Search: the Fees page has its own search (player, parent, phone, batch, jersey number). Every other page or pop-up with 6 or more rows gets a search box that filters as you type. Press `/` to jump to it.

## HQ 2.0: glass look (1.29.4)
- Veyra Academy HQ (the Windows app in `hq-windows/`, now in the repo again) has a new look: dark frosted glass over an aerial ground at night (`public/hq.css`, art and fonts in `public/hq-assets/`, no Google Fonts needed).
- Overview: academies as tags on the ground (All, Paid, Trial, Ended, Paused), academies by status, sales for the last 12 months, and tiles for monthly revenue, this month's sales, paying academies, trials and auto-debit. Same data and buttons as before.
- Top bar search jumps to Academies. The menu is grouped (Growth, Business, System) and the highlight slides between items.
- Smooth: the background is a pre-blurred picture on its own layer, live blur only on the top bar and pop-ups, motion only when a page opens, numbers count up once. "Reduce motion" turns it off.
- The server no longer serves `hq.css` or `hq-assets/` (HQ is never on the website). Nothing else on the server changed.
- HQ 2.0.1: one website button (side panel, or More on a narrow window). In the Windows app it opens the academy website in the browser and says so. The top bar keeps only the lock button on narrow windows.
- New HQ installer: `cd hq-windows && npm i && npm run dist:win` (appId `in.veyralab.academyhq`, installs over HQ 1.9.0 and keeps the server address and backups).
