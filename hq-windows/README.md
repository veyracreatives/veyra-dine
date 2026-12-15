# Veyra Academy HQ for Windows

The private Veyra admin: academies, licence keys, sales, prices, visitors, SEO, emails, ads and the marketplace.
It is only an app, never on the website. It talks to https://academy.veyracreatives.com with the HQ password.

- `main.js` window, server calls (`x-hq-token`), daily backups. `preload.js` gives the screens `window.hqBridge`.
- The screens are `public/hq.html`, `hq.js`, `hq.css`, `hq-market.js` and `hq-assets/`. `sh build-ui.sh` copies them into `ui/`.
- Settings (server address) and daily backups (last 60) are in `%APPDATA%\Veyra Academy HQ`. Updates and uninstalls never touch them.
- `appId` must stay `in.veyralab.academyhq` so a new installer updates the installed app in place.

## Build
`npm i && npm run dist:win` (on Linux it needs Wine). Output: `dist/Veyra-Academy-HQ-Setup.exe`.
Try it: `npm i && npm start` (Settings > Server on the lock screen can point it at a test server).

## New version
1. Raise `version` in `package.json`.
2. Build, then install the new `Veyra-Academy-HQ-Setup.exe` over the old one. Login, server and backups stay.
