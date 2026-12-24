# Read AO3 (RAO3) — React + Capacitor

Unofficial [Archive of Our Own](https://archiveofourown.org) client for Android, built with React and packaged with Capacitor.
**Not affiliated with the AO3 or the OTW.** If the app is useful to you, please support the archive at https://otw.org/donate.

landingpage: [RAO3](https://rao3.vercel.app)

> Versão em português: [README.md](README.md)

## What's in the app

- **Search** by text, with advanced search (work filters) and an on-device search history.
- **Work page** with tags, warnings, stats, chapters and category/rating symbols.
- **Reader** with font, line height, width and theme settings (light/dark/black).
- **Library** in three tabs: saved works, reading history and downloaded works.
- **Offline**: download a work's chapters, delete single chapters or the whole work.
- **On-device translation** (Android) through ML Kit, with a paragraph cache; the models live in Play Services.
- **Settings**: appearance, reading, translation, storage & data, and about.
- **Updates** from the public GitHub releases: checked when the app opens and via a "Check" button on the About screen, with a download for the APK attached to the release.

## Stack

React 19 · Vite 8 · Tailwind v4 · shadcn/Radix · React Router (hash) · i18next (pt/en) · Zustand · axios · cheerio/slim · DOMPurify · Capacitor 8

## Running (web/dev, no CORS thanks to the proxy)

```bash
npm install
npm run dev          # http://127.0.0.1:5173 — /ao3/* is proxied to the AO3
npm test             # vitest
npm run typecheck
npm run lint
npm run build        # writes dist/
```

The version shown on Settings/About comes from `package.json` (injected at build time as `__APP_VERSION__`), so there is no hardcoded version number in the code.

## Android (APK)

```bash
npm run build
npx cap sync
npx cap open android   # or: ./android/gradlew -p android app:assembleDebug
```

On the native app, requests go through the Cordova HTTP plugin (`cordova-plugin-advanced-http`), so there is no CORS.
On the web in production, host it behind a reverse proxy that exposes the AO3 under `/ao3/*` (same as `server.proxy` in `vite.config.ts`) or use the Capacitor shell.

## Network and limits

- Queue with 1 request every 1500 ms and at most 10 per minute per session.
- Short retries only for transient failures: 5xx (1 attempt), 429 (2, with a longer wait), timeout (1). Blocking and offline fail immediately.
- Cache: chapters 30 days (IndexedDB), search 6 h, work 24 h, trending 2 h.
- An anti-bot challenge response (403/418 or a challenge HTML page) switches the domain to WebView mode for 24 h, which solves the challenge with real cookies and JS.
- Public content only, no login. Blocking shows an explanatory message and a link to support the OTW.

## Privacy

No personal data is collected and nothing is sent to servers of our own.
Favourites, history, settings, downloaded chapters and cache stay on the device (`localStorage`/IndexedDB).
The only external call outside the AO3 is the public GitHub API, used to check the latest release.
