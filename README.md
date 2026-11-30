# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.6.0)

| Area | Highlights |
| --- | --- |
| **Hardened Drive Sync, IDB & Gemini Resilience** | Transaction-complete IDB writes, immutable `{ epoch, token }` Google Drive sessions, `q=trashed = false` + `incompleteSearch` protection, verified-file-only compaction, unique pending-library tokens, atomic `updateMusicProfile`, anti-resurrection Stash edits, ZIP CRC32 & size/row bounds, safe URL/DOM hygiene, CSV formula neutralization, and release-marker verified Service Worker installs. Gemini requests now enforce 60s timeouts, HTTP 429 `Retry-After` / 15s→30s→60s countdown backoff, immediate safety-block handling, and 12-item Stash Recalibration batches. |
| **Streamlined 4-Accordion Settings & Danger Zone Wipe** | Consolidated Settings into 4 crisp accordions (**1. Cloud Sync & Data**, **2. Gemini Cloud & Playback**, **3. Discogs Account & Preferences**, **4. Music Library & Taste Profile**) with Local Point-in-Time JSON/CSV Backups, **Re-run Setup Guide** + **How to Scan Tutorial** buttons, one-click **Delete Everything & Start Fresh** (local + Drive `appDataFolder`), and a symmetrical 3-item footer (`Privacy Policy · Terms of Service · Contact`). |
| **Unified Auto-Detecting Music Library Manager** | One primary **`📂 Upload Music Library (.zip or .csv)`** button auto-detects Spotify (Exportify `.zip`/`.csv`), Apple Music, YouTube Music, Amazon Music, Tidal, SoundCloud, Last.fm, and 12 more platforms from `<Service> - id` headers, Exportify `Track URI`, filenames, playlist names, and headerless scrobbles. Only imported/added service cards are rendered, every service is deletable, and expanded playlist lists stay open across toggles. |
| **Signed / Autographed Copy Support** | First-class **`✍️ Signed`** flag across Scan, Inspector, Stash cards, Stash Detail (editable toggle), CSV export, and Drive sync. Gemini Vision detects visible autographs, documents signature placement & legibility in condition notes, and treats signed + shrink-wrapped copies as **Signed / Resealed** rather than auto-`Mint (M)`. |
| **Interactive "How to Scan" Tutorial & Clean URLs** | Crisp 3-slide monochrome quick tutorial accessible from the subtle `?` button in Scan view and Settings #1 covering Single Item, Pile / Shelf Scan, and Offline Queue & Stash. Clickable header logos everywhere and clean extensionless `./privacy` and `./terms` routes backed by `sw.js`. |
| **8-Photo Capture, Zero-Hallucination Verification & Pile Scanner** | Up to **8 photos** per scan with format-aware camera guides, **🔒 Factory Sealed** & **✍️ Signed** flags, multi-copy support, slot-cited `visual_proof` verification, **🧟 Franken-Copy Detector**, **📥 Offline Thrift Queue**, and **Multi-Shot Pile Scanner**. |

---

## Project Structure (`v2.6.0/`)

```text
v2.6.0/
├── index.html          # Main PWA shell
├── sw.js               # Scope-isolated Service Worker with release-marker verification (SHELL_VERSION = '2.6.0')
├── privacy.html        # Privacy Policy (offline-cached, clean /privacy route)
├── terms.html          # Terms of Service (offline-cached, clean /terms route)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout (/* softspot-shell: 2.6.0 */)
│   ├── apis.js         # Gemini, Discogs, Google Drive V2 CRDT, ZIP/CSV Library & Audio engines
│   └── app.js          # UI state, camera viewfinder, verification, library manager & Stash logic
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
   - **Step 1 (Optional):** Connect Google Drive (`drive.appdata`) to sync your Stash, photos, music libraries, and Taste Profile across phone & PC (or tap **🔑 Load Saved Keys** on returning devices).
   - **Step 2 (Required):** Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), paste, and tap **Save & Test Gemini**.
   - **Step 3 (Required):** Generate a Discogs Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), paste, and tap **Save & Verify Discogs**.
   - **Step 4 (Optional):** Upload your music library `.zip` / `.csv` (auto-detected across 19 services) or type a quick manual Taste Profile + **✨ Expand with AI**.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, iTunes/Deezer, and Google Drive. Zero Spotify OAuth API usage.
- **Strictly Sandboxed Google Drive Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Opt-Out Cross-Device Key Sync & One-Click Full Wipe:** Syncing your personal Gemini key & Discogs token to your private `appDataFolder` (`ss_v2_secrets_*.json`) is ON by default when connected and can be turned OFF anytime in **Settings → 1. Cloud Sync & Data**. Erase all local and cloud Soft Spot data anytime via **Delete Everything & Start Fresh**.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static HTTPS host (such as GitHub Pages, Cloudflare Pages, or Netlify):

1. Copy the **contents of `v2.6.0/` directly into your deployment web root** (e.g., your repository root or `docs/` folder, so `index.html`, `sw.js`, `privacy.html`, `terms.html`, `src/`, and `logo/` sit at the root of the hosted URL).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera and Google Sign-In).
3. *(Optional)* To enable Google Drive Sync on your own custom domain, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID authorized for your domain's origin, and set `CC.DEFAULT_GOOGLE_CLIENT_ID` in `src/apis.js`.
