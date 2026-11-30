# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.6.2)

| Area | Highlights |
| --- | --- |
| **Hardened Auth & Anti-Clobber Key Sync** | Monotonic `secretsUpdatedAt` timestamps prevent Google Cloud Sync from ever overwriting unpushed local key edits/clears (`secretsDirty`). Immediate HTTP `401` Discogs token invalidation & Gemini `API_KEY_INVALID` detection clear stale state and flag red `Discogs API: Invalid` / `Gemini API: Invalid` pills with human-friendly recovery messages. |
| **Honest Offline Mode** | Checks `navigator.onLine === false` before attempting Gemini or Discogs requests — auto-crop skips cleanly offline, scans immediately prompt **📥 Save Now, Verify Later (Offline Queue)** without hanging, and the manual `✂️` crop modal works 100% offline with its AI button honestly disabled when disconnected. |
| **5 Clean Settings Accordions & Smart Key Boxes** | Reorganized Settings into **1. ⚙️ General** (Appearance, Scanning & Capture, Pricing/Region/Alerts, Audio & Mini-Player Open-In Platforms), **2. ☁️ Google Cloud Sync & Data**, **3. 🤖 Gemini AI**, **4. 💿 Discogs Account**, and **5. 🎧 Music Library & Taste Profile**. Verified API key `<details>` blocks auto-collapse cleanly and auto-open when missing, invalid, or targeted from header pills. |
| **10-Photo Capture & Fixed Pile Spotlight Geometry** | Up to **10 photos** for BOTH Single Item and Pile / Shelf Scans. Hardened `normalizePileGeometry` sorts polygon vertices clockwise (`atan2`), auto-corrects swapped `[x, y]` or vertically flipped `1000 - y` coordinates against the anchor point, rejects degenerate polygons, and locks inline & fullscreen SVG/pin overlays 1:1 to rendered image bounds. |
| **Integrated 5-Step Setup & Format-Neutral Scan Guide** | Crisp symmetrical Scan bar (equal 50/50 `🔒 Factory Sealed` & `✍️ Signed`), 3-column single-row tutorial footer, compact monochrome Vinyl/CD/Cassette/Other photo guide table, and seamless Step 5 Quick Scan Guide built into the first-run Setup Wizard. |
| **API Conservation & Live Header RPM Pills** | Live 60s sliding **`Gemini API`** (`0/15` Free Tier or `0/m` Paid Tier) and **`Discogs API`** (`0/58`) pills, 1-call bulk Discogs hydration, 5-min/2-min TTL GET cache with in-flight dedupe, auto-created Discogs format folders, Display Currency conversion, batched auto-crop, and 6+6 Recalibrate split fallback. |

---

## Project Structure (`v2.6.2/`)

```text
v2.6.2/
├── index.html          # Main PWA shell
├── sw.js               # Scope-isolated Service Worker with release-marker verification (SHELL_VERSION = '2.6.2')
├── privacy.html        # Privacy Policy (offline-cached, clean /privacy route)
├── terms.html          # Terms of Service (offline-cached, clean /terms route)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout (/* softspot-shell: 2.6.2 */)
│   ├── apis.js         # Gemini, Discogs, Google Cloud Sync V2 CRDT, ZIP/CSV Library & Audio engines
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
2. **Follow the 5-Step First-Run Setup Wizard:**
   - **Step 1 (Optional):** Connect **Google Cloud Sync** (`drive.appdata`) to sync your Stash, photos, music libraries, and Taste Profile across phone & PC (or tap **🔑 Load Saved Keys** on returning devices).
   - **Step 2 (Required):** Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), tap **📋 Paste**, and tap **Save & Test Gemini**.
   - **Step 3 (Required):** Generate a Discogs Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), tap **📋 Paste**, tap **Save & Verify Discogs**, and optionally tap **📀 Sync Collection**.
   - **Step 4 (Optional):** Upload your music library `.zip` / `.csv` (auto-detected across 19 services) + tap **🧠 Auto-Draft Profile**, or type a quick manual Taste Profile + **✨ Expand with AI**.
   - **Step 5 (Quick Scan Guide):** Review the 3-slide format-neutral photo guide, Pile Scan workflow, and Offline Queue before starting your first scan.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, iTunes/Deezer, and Google Drive `appDataFolder`. Zero Spotify OAuth API usage.
- **Strictly Sandboxed Google Cloud Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Opt-Out Cross-Device Key Sync & One-Click Full Wipe:** Syncing your personal Gemini key & Discogs token to your private `appDataFolder` (`ss_v2_secrets_*.json`) is ON by default when connected and can be turned OFF anytime in **Settings → 2. Google Cloud Sync & Data**. Erase all local and cloud Soft Spot data anytime via **Danger Zone → Delete Everything & Start Fresh**.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static HTTPS host (such as GitHub Pages, Cloudflare Pages, or Netlify):

1. Copy the **contents of `v2.6.2/` directly into your deployment web root** (e.g., your repository root or `docs/` folder, so `index.html`, `sw.js`, `privacy.html`, `terms.html`, `src/`, and `logo/` sit at the root of the hosted URL).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera and Google Sign-In).
3. *(Optional)* To enable Google Cloud Sync on your own custom domain, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID authorized for your domain's origin, and set `CC.DEFAULT_GOOGLE_CLIENT_ID` in `src/apis.js`.
