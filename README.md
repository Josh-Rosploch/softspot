# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.5.0)

| Area | Highlights |
| --- | --- |
| **Official `logo/` Suite, Monochrome Dark & Light Modes & Clean `src/` Layout** | Logo-only `<header>` powered by `logo/logo.svg` (CSS auto-inverted in Dark Mode, crisp black in Light Mode), auto-adapting `logo/favicon.svg` (`prefers-color-scheme`), complete PWA/iOS icon set (`icon-192`, `icon-512`, `icon-512-maskable`, `apple-touch-icon`), full **Monochrome Light Mode** (`#f5f5f5`–`#ffffff` achromatic surfaces with WCAG-AA semantic text tokens and cloud-synced preference), and clean `src/` (`src/style.css`, `src/apis.js`, `src/app.js`) + `logo/` directory structure. |
| **Zero Unprompted Popups, Top-of-Settings Setup Guide & Click-by-Click Onboarding** | Removed all background silent Google OAuth popups so browsers never show "Pop-up blocked" banners (1-tap manual `Reconnect` skips consent); added prominent top-of-Settings Setup card + `guideUserToSetting()` auto-open/scroll/pulsing field highlight; fixed re-run Setup Wizard gates and added exact click-by-click walkthroughs for Google AI Studio & Discogs Developers. |
| **Smarter Header Pills & Gemini Daily Usage / Cost Tracker** | Shows honest **`Discogs: Off`** pill when unconfigured (tapping jumps straight to the Discogs token input) and tracks daily Gemini requests, input/output tokens, and estimated USD cost reset on **Pacific Time midnight** (`Free Tier` shows `Gemini: X/500`, `Paid Tier` shows `Gemini: X · ~$0.02`, with full breakdown & reset in Settings #2). |
| **Unified Taste Profile + `✨ Expand with AI` & Universal Multi-Service CSV Importer** | Unified single **Your Taste Profile** box (with automatic zero-data-loss migration of legacy Soft Spots), one-tap **`✨ Expand with AI`** turning a casual band list into a structured ~250-word profile, and **Universal Multi-Service CSV/TSV Importer & Merger** supporting **Tidal, Apple Music, YouTube Music, Deezer, and Spotify** (via Exportify, TuneMyMusic, Soundiiz, or Google Takeout) with additive merging and a `Clear Library` control. |
| **8-Photo Capture, Vinyl 4-Shot Flow, 🔒 Factory Sealed Mode & Multi-Copy Support** | Up to **8 photos** per scan with format-aware camera guides (**Vinyl**: Front → Back → Label A → Label B → Extras), square-first photo tiles with expanded roles (`FRONT`, `BACK`, `SPINE`, `LABEL A`, `LABEL B`, `DISC`, `EXTRA`), **🔒 Factory Sealed Mode**, full **Copy #2/#3+** support with idempotent Discogs saves & `COPY 1/2` badges, **live-album detection**, and no-profile Taste bypass. |
| **Zero-Hallucination Verification, Drive Auto-Compaction & 100% Local Spotify** | Slot-cited `visual_proof` anti-hallucination gate, **Smart Discogs Pool Narrowing**, **carry-forward Deep Search**, focused **`⚖️ Compare N Finalists`** drawer, automatic Google Drive compaction (max 5 sync files) + opt-in `ss_v2_secrets_*.json` sync, **100% local/keyless Spotify during normal scanning**, **🧟 Franken-Copy Detector**, **📥 Offline Thrift Queue**, and **Multi-Shot Pile Scanner**. |

---

## Project Structure (`v2.5.0/`)

```text
v2.5.0/
├── index.html          # Main PWA shell
├── sw.js               # Scope-isolated Service Worker (root scope)
├── privacy.html        # Privacy Policy (offline-cached)
├── terms.html          # Terms of Service (offline-cached)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout
│   ├── apis.js         # Gemini, Discogs, Google Drive V2, Spotify & Audio engines
│   └── app.js          # UI state, camera viewfinder, verification & Stash logic
└── logo/
    ├── logo.svg
    ├── favicon.svg
    ├── favicon-32.png
    ├── apple-touch-icon.png
    ├── icon-192.png
    ├── icon-512.png
    ├── icon-512-maskable.png
    └── google-oauth-120.png
```

---

## Quick Start (Phone + PC — ~5 Minutes)

1. **Open Soft Spot:** Visit **[https://softspot.k1s.co](https://softspot.k1s.co)** (or **[https://ss.k1s.co](https://ss.k1s.co)**) on Chrome (Android/Desktop) or Safari (iOS), and optionally tap **Add to Home Screen** to install as a full-screen PWA.
2. **Follow the First-Run Setup Wizard:**
   - **Step 1 (Optional):** Connect Google Drive (`drive.appdata`) to sync your Stash, photos, and Taste Profile across phone & PC (or one-tap **🔑 Load Saved Keys & Finish** on returning devices).
   - **Step 2 (Required):** Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), paste, and tap **Save & Test Gemini**.
   - **Step 3 (Required):** Generate a Discogs Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), paste, and tap **Save & Verify Discogs**.
   - **Step 4 (Optional):** Choose **Spotify Premium** (live sync), **Universal CSV Import** (Tidal / Apple Music / YouTube Music / Deezer / Spotify Free), or type a few favorite bands and tap **✨ Expand with AI**.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, Spotify (only on explicit Sync/Resume), iTunes/Deezer, and Google Drive.
- **Strictly Sandboxed Google Drive Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Keys Stay Local by Default:** API keys stay in `localStorage` unless you explicitly opt into **Sync API Keys & Tokens across my devices**. Local CSV/TSV music imports are parsed entirely on-device.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static host (such as GitHub Pages):

1. Fork or clone this repository and point GitHub Pages (or any static web server) at `v2.5.0/` (or copy its contents to root).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera, Spotify PKCE, and Google Sign-In).
3. *(Optional)* To use your own Google Cloud OAuth Client ID for Drive Sync, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID with your exact origin, and paste it under **Settings → 1. Google Drive Cloud Sync → Advanced**.
