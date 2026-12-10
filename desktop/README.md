# Veyra Academy for Windows

A small Electron app that opens https://academy.veyracreatives.com in its own window. It stores no academy data, so login, data and features are always the same as the website.

- `main.js` window, menu, links, downloads, updates. `policy.js` decides which links stay in the app (our site, Razorpay) and which open in the browser (WhatsApp, maps, email).
- The website spots the app by `VeyraAcademyWindows/` in the user agent (`WINAPP` in `src/p1.js`): it hides "Install the app", and "Continue with Google" opens the normal browser (Google blocks its sign-in inside app windows).
- Browser login: the page keeps a secret and opens `/#applogin-<sha256>` in the browser. After the login the site opens `veyra-academy://login?code=…`, and the app swaps code + secret for a session (`/api/applink`, `/api/applink/claim`). Codes work once, for 3 minutes.
- Try it: `npm i && VA_SERVER_URL=http://localhost:3100 npm start`
- Build: `npm i && npm run dist:win` (on Linux it needs Wine). Output: `dist/Veyra-Academy-Setup.exe`.

## New version
1. Raise `version` in `desktop/package.json` and build.
2. Push the new .exe to the branch `claude/academy-windows-download`.
3. Update `desktop/release.json`: version, date, size, sha512 (from `dist/latest.yml`) and the commit in `source`.
4. Merge and update the server. The server downloads the file, checks the fingerprint and serves it. Installed apps update when closed.

Website changes need no new version: the app always opens the live site.

The .exe is not code-signed, so Windows can show "Windows protected your PC" (More info, Run anyway). A code-signing certificate removes that.
