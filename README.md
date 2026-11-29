# 📼 Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.4.1)

| Area | Highlights |
| --- | --- |
| **Gated First-Run Setup Wizard, Zero-Scroll Settings & Legal Pages** | Compact mobile-first **Welcome & Gated Setup Wizard** with custom Soft Spot logo assets (Google Drive with returning-user one-tap key load → Gemini AI → Discogs → branching Spotify Premium / Free Exportify / Taste Profile), action-first inline setup guides across Settings #1–#4, zero-scroll Settings #2/#3/#4 top credential panels with immediate auto-save on preference changes, unmistakable flat recessed disabled buttons, global async button spam protection, and offline-cached monochrome [`privacy.html`](./privacy.html) &amp; [`terms.html`](./terms.html) pages. |
| **Persistent Google Drive Auth, Auto-Compaction (Max 5 Files) & 100% Local Spotify** | Google Drive session persisted in `localStorage` with single-flight silent token refresh (`CC.trySilentGoogleRefresh`) on boot, focus, and before expiry; automatic Drive compaction into 1 immutable `ss_v2_snapshot_*.json` + up to 4 batches (eliminating 100+ batch pull stalls); fixed opt-in `ss_v2_secrets_*.json` upload/detection (`secretsDirty` + one-tap Cloud Key Load); **100% keyless/local Spotify during normal use** (Spotify OAuth/API is never touched during scanning or previews) with single-flight refresh lock. |
| **8-Photo Capture, Vinyl 4-Shot Flow, Square-First Tiles & 🔒 Factory Sealed Mode** | Raised scan photo cap to **8 photos** with format-aware camera guides (**Vinyl**: Front → Back → Label Side A → Label Side B → Extras), square-first photo tiles with expanded roles (`FRONT`, `BACK`, `SPINE`, `LABEL A`, `LABEL B`, `DISC`, `EXTRA`), and **🔒 Factory Sealed Mode** (manual toggle + automatic shrink-wrap detection) that bypasses packaging-only pauses, verifies strictly from outer jacket/barcode/hype stickers, defaults Media to `Mint (M)`, and badges Stash items. |
| **Multiple Copies, Live-Album Audio/Taste Awareness & Smart Zero-Hallucination Verification** | Full support for owning &amp; cataloging **Copy #2, Copy #3+** of the same release with `COPY 1/2` badges; **live-album detection** (`CC.isLiveRelease`) for live-aware audio previews, studio-vs-live Spotify `Alt Version` tagging, and honest Taste prompts; automatic Taste bypass (`—`) when no Taste/Spotify data exists; **anti-hallucination visual proof gate** tied to photographed slots; **Smart Discogs Pool Narrowing**, **carry-forward Deep Search**, ask-questions-first tie-breaking with **`📷 Add Missing Side`**, and a focused **`⚖️ Compare N Finalists`** drawer with manual-selection header override. |
| **🧟 Franken-Copy Detector, 📥 Offline Thrift Queue & Multi-Shot Pile Scanner** | Independently inspects **Packaging** vs. **Physical Media** to catch Franken-Copies, supports 100% offline thrift queuing under **`⏳ To Verify`**, and scans 1–4 ultra-high-detail (`3072px`) shelf photos with 2-finger pinch + pan zoom, rotated SVG spotlights, and non-blocking Discogs pricing. |
| **Clean Sorted Stash, A–Z Scrubber, All-Photo AI Grading & Maintenance Workflow** | Persisted Stash sort + monochrome Artist/Title headers + right-edge `# A–Z` scrub rail, per-slot CRDT photo revisions, one-tap **✨ AI Grade Photos** + cancellable **🎤 AI Voice Re-Grade**, **🔧 Rebuild & Sync Workflow**, and atomic self-contained JSON export/restore. |

---

## Quick Start (Phone + PC — ~2 Minutes)

1. **Open Soft Spot:** Visit **[https://softspot.k1s.co](https://softspot.k1s.co)** (or **[https://ss.k1s.co](https://ss.k1s.co)**) on Chrome (Android/Desktop) or Safari (iOS), and optionally tap **Add to Home Screen** to install as a full-screen PWA.
2. **Connect Google Drive:** Open **Settings → 1. Google Drive Cloud Sync** and tap **☁️ Connect Google Drive**:
   - **☁️ Connect Google Drive:** Signs in, identifies your Google account, and immediately loads your existing cloud profile, photos, spines, Taste Profile, Soft Spots, and applicable settings in one click. If Drive is empty and you already have local data, Soft Spot shows a clear empty-cloud status and waits for you to tap **🔄 Sync Now**.
   - **🔄 Sync Now:** Pulls, merges, uploads missing photos, and uploads pending batches. Once connected and bound to your Google account, optional **Auto-Sync** quietly keeps edits synced in the background (or tap the header **Cloud** pill anytime to check for remote updates).
3. **Add Your Free Gemini API Key:** Open **Settings → 2. Gemini Cloud & Playback**, create a free key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) *(free tier includes generous daily scans)*, and paste it in.
4. **Connect Discogs (+ Optional Spotify / Taste Profile):**
   - Open **Settings → 3. Discogs Account & Preferences**, generate a free Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), paste it, and tap **🔗 Verify & Load Folders**. Tap **🔄 Sync with Discogs** in Settings anytime to pull your collection copies and mirror your Discogs folders (Google Drive automatically syncs first when connected so your photos and grades stay protected). Tap the header **Cloud** pill or **Settings → 🔄 Sync Now** anytime to sync phone & PC.
   - Open **Settings → 4. Music Services & Taste Profile** to edit your **Taste Profile & Soft Spots** and optionally run **💚 Sync Liked Songs** (or **🎧 Full Library Pass** — resumable via **▶ Resume Spotify Sync** if paused or rate-limited).

---

## Upgrading & Domain Migration Notes

- **Update Both Phone & PC to v2.4.1:** v2.4.1 wires Soft Spot logo assets into the header, Welcome hero, favicon, PWA manifest, and Service Worker; reorders Settings #4 with Spotify Client ID at the top; publishes verified contact email & domain metadata in `privacy.html`/`terms.html`; fixes offline legal route caching in `sw.js`; eliminates studio-album false positives in `CC.isLiveRelease`; makes multi-copy Discogs saves idempotent across IndexedDB retries; unifies CRDT extra-photo keys to deterministic `fp_` fingerprints; and hardens `runButtonGuarded` button-state restoration. Update **both** your phone and PC to v2.4.1 for the smoothest two-device sync.
- **Migrating a Local-Only Stash from an Old Domain:** Browser IndexedDB storage is scoped per origin (`https://old-domain` vs `https://softspot.k1s.co`). If you have an unsynced local-only Stash on an older domain:
  1. Open the old domain → **Settings → 5. Data, Backup & Workflow Guide** → tap **⬇️ Export JSON**.
  2. Open Soft Spot on the new domain → **Settings → 5. Data, Backup & Workflow Guide** → tap **⬆️ Restore JSON**.
  3. Optionally connect Google Drive and tap **🔄 Sync Now** to publish your restored profile to the cloud.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Soft Spot is pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, Spotify, iTunes/Deezer, and Google Drive.
- **Strictly Sandboxed Google Drive Sync:** Cloud Sync uses **only** the `https://www.googleapis.com/auth/drive.appdata` scope — a hidden, app-specific sandbox folder inside your own Google Drive. Soft Spot **cannot see, read, or modify** any of your normal Drive files or folders.
- **Keys Stay Local by Default:** Your Gemini API key and Discogs token stay strictly in your browser's `localStorage`. Syncing API keys across your own devices is **OFF by default** (`Sync API Keys & Tokens across my devices`) and, when explicitly enabled, writes only to a separate `ss_v2_secrets_*.json` file inside your private `appDataFolder` — never mixed into normal Stash/photo batches. Rotating Spotify OAuth tokens and device-specific camera preferences stay strictly local.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static host (such as GitHub Pages):

1. Fork or clone this repository and point GitHub Pages (or any static web server) at the active version directory (e.g., `v2.4.1/` or copied to root).
2. *(Optional)* Add a `CNAME` file for your custom subdomain (e.g., `softspot.yourdomain.com`) with HTTPS enabled (required for in-app Camera, Spotify PKCE, and Google Sign-In).
3. *(Optional)* To use your own Google Cloud OAuth Client ID for Drive Sync:
   - Enable the **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com).
   - Create an **OAuth 2.0 Client ID (Web application)** and add your exact `https://yourdomain.com` as an **Authorized JavaScript Origin**.
   - Open **Settings → 1. Google Drive Cloud Sync → Advanced: Self-Hosting / Custom Google Client ID** and paste your Client ID.

---

## Tech Stack

- **Core:** Plain HTML5, CSS3 (Sharp Monochrome Industrial UI, CSS Grid, `tabular-nums`), Vanilla ES6+ JavaScript — zero frameworks, zero bundlers.
- **Local Storage:** IndexedDB (`CrateCheckDB` with `stash` & `meta` stores for user-configured WebP/Raw photos, cropped spines, Spotify checkpoints, Drive outbox, and collection indexes) + `localStorage` configuration & durable Discogs recovery ledger.
- **Cloud Sync:** Google Identity Services (GIS) Token Client + Google Drive API v3 (`spaces=appDataFolder`, coalesced immutable `ss_v2_batch_*.json` uploads + backwards-compatible snapshot reading, SHA-256 hashed photo deduplication, deterministic per-field merge).
- **APIs:** Google Gemini REST API (`generateContent` with `MEDIA_RESOLUTION_ULTRA_HIGH`), Discogs API v2 (sliding-window burst queue + collection-instance folder moves), Spotify Web API (PKCE OAuth + single global rate-limit scheduler), iTunes Search API & Deezer JSONP (keyless 30s audio previews).
