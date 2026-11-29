# Changelog — Soft Spot v2.4.1

## v2.4.1 (2026-11-29)

### 1. Legal Contact & Domain Metadata (`privacy.html`, `terms.html`)
- Replaced `YOUR_CONTACT_EMAIL` placeholders in [`privacy.html`](./privacy.html) and [`terms.html`](./terms.html) with clickable [`josh.rosploch@gmail.com`](mailto:josh.rosploch@gmail.com) mailto links.
- Added `softspot.k1s.co` and `Version 2.4.1` to the `.legal-meta` subtitle line of both legal pages.

### 2. Soft Spot Logo Wiring (`index.html`, `privacy.html`, `terms.html`, `style.css`, `app.js`, `sw.js`)
- Wired `logo-120x120.png` (favicon + `28x28` sharp header `.brand-logo`) and `logo-350x350.png` (`apple-touch-icon` + `88x88` centered Welcome hero `.ob-hero-logo`) across all pages with graceful `onerror` hiding if absent.
- Updated `injectManifest()` in `app.js` to register absolute PNG URLs for `logo-120x120.png` (`120x120`) and `logo-350x350.png` (`350x350`) as primary PWA icons while keeping the inline SVG as a fallback.
- Updated `sw.js` (`SHELL_VERSION = '2.4.1'`) to handle `/logo-120x120.png` and `/logo-350x350.png` in `isShellRequest` and cache them individually with `.catch(() => {})` on install so missing assets never fail installation.

### 3. Settings #4 Reordered for Zero-Scroll Credential Setup (`index.html`)
- Reordered **Settings → 4. Music Services & Taste Profile** (`#accMusic`) to match Settings #2 and #3: **Spotify Connection & Client ID** `.sub-panel` at the top (with `#cfgSpotifyClientId` + **`Save Client ID`** immediately above Redirect URI and Sync controls), **Taste Profile & Soft Spots** in the middle, and **Mini-Player "Open In" Platforms** at the bottom.

### 4. Bug Fixes (`apis.js`, `app.js`, `sw.js`)
- **`CC.isLiveRelease` Studio-Album False Positives (`apis.js`):** Replaced the overly broad `/\bLive\b/` notes match (which falsely flagged studio albums mentioning `"Live Wire"`, `"Live Nation"`, or `"Live Oak Studios"`) with targeted `/^Format:[^\n]*\bLive\b/mi` and explicit live-recording phrase checks while keeping album-title, format-description, and `>= 50%` `(Live)` tracklist checks intact.
- **Offline Service Worker Routing for Legal Pages (`sw.js`):** Matched `req`, `./privacy.html`, and `./terms.html` before falling back to `./index.html` during offline/5xx navigations, and cached online `privacy.html` / `terms.html` responses under their own keys instead of overwriting `./index.html`.
- **Multi-Copy Durable Discogs `ledgerKey` Idempotency (`app.js`):** Stamped a stable per-inspect `_saveAttemptId` in `inspectCandidate` / `inspectUnlistedItem` and used `rel:<id>:attempt:<attemptId>` in `saveCurrentItem` so retrying after an IndexedDB failure reuses the exact same durable ledger entry without creating duplicate Discogs copies, while each new scan still creates Copy #2/#3 cleanly.
- **CRDT Extra-Photo Key Parity (`apis.js`):** Kept `extra_added` and `extra_tombstones` keys consistently normalized to deterministic `fp_<16hex>` fingerprints during `dehydrateRecord` (retaining backward-compatible `gdrive:` -> `fp_` translation in `hydrateExtraMetaMapFromCache` for `v2.4.0` Drive batches).
- **Safe Button-State Restoration (`app.js`):** Added optional `onDone` callback to `runButtonGuarded()` and wired `updateStageUI` (`runFullScan`) and `updateCloudUI` (`googleConnectAndLoad`, `syncGoogleDriveNow`) so buttons always reflect live state instead of restoring stale `prevDisabled`.
- **Verified `cfg.secretsDirty` Coverage (`app.js`):** Confirmed `saveSettings` sets `cfg.secretsDirty = true` whenever `#cfgGoogleSyncSecrets` is toggled ON or any `SECRET_KEYS` credential changes.
