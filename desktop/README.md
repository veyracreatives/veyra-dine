# Veyra Academy for Windows

A small Electron app that opens https://academy.veyracreatives.com in its own window. It stores no academy data, so login, data and features are always the same as the website.

- `main.js` window, menu, links, downloads, updates. `policy.js` decides which links stay in the app (our site, Razorpay) and which open in the browser (WhatsApp, maps, email).
- The website spots the app by `VeyraAcademyWindows/` in the user agent (`WINAPP` in `src/p1.js`): it hides "Install the app", and "Continue with Google" opens the normal browser (Google blocks its sign-in inside app windows).
- Browser login: the page keeps a secret and opens `/#applogin-<sha256>` in the browser. After the login the site opens `veyra-academy://login?code=…`, and the app swaps code + secret for a session (`/api/applink`, `/api/applink/claim`). Codes work once, for 3 minutes.
- Try it: `npm i && VA_SERVER_URL=http://localhost:3100 npm start`
- Build: `npm i && npm run dist:win` (on Linux it needs Wine). Output: `dist/Veyra-Academy-Setup.exe`.

## Updates
The app checks 8 seconds after opening and every 3 hours. `preload.js` gives the website a small bridge (`window.VAWin`), and `src/p10.js` draws the download bar, the Restart now card and the App & updates window. If the person does nothing, the update installs when they close the app.
Only the changed parts are downloaded (about 1 MB when Electron stays the same), using `desktop/blockmaps/<version>.blockmap`. If that fails, the whole file is downloaded.

## New version
1. Raise `version` in `desktop/package.json` and build. Keep the same Electron version when you can: updates stay tiny.
2. Copy `dist/*.blockmap` to `desktop/blockmaps/<version>.blockmap`. Never delete the old ones.
3. Split the .exe into parts under 100 MB (`split -b 60000000 -d -a 1`) and push them to `claude/academy-windows-download`.
4. Update `desktop/release.json`: version, date, size, sha512 (from `dist/latest.yml`) and the part links in `source`.
5. Merge and update the server. The server joins the parts, checks the fingerprint and serves the file.

Website changes need no new version: the app always opens the live site.

The .exe is not code-signed, so Windows can show "Windows protected your PC" (More info, Run anyway). A code-signing certificate removes that.
