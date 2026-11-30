# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.6.3)

| Area | Highlights |
| --- | --- |
| **Race-Free Cloud Sync & Verified-Only Key Uploads** | `runCloudSerialized` awaits active `googleSyncPromise` instead of returning `null`, eliminating false Discogs-sync cancellations right after verification. Unverified or invalid API keys are never uploaded to Google Cloud (`CC.buildSafeSecretsForUpload`). Interactive Connect & Switch Account always display the Google account chooser (`select_account`) without getting stuck disabled on cancel. |
| **Smart Returning-User "Welcome Back" & 4-Step Setup** | Onboarding Step 1 live-verifies pulled Gemini & Discogs keys and renders a **👋 Welcome Back** status card with 1-tap **🚀 Enter Soft Spot** (or jumps directly to the first missing/invalid step). Clean 4-step Setup Wizard finishes with a dedicated **✅ Setup Complete!** card decoupling the standalone 3-slide **📖 Quick Scan Tutorial**. |
| **Discogs Seller Auto-Probe & Bulk Stash Value Refresh** | Automatically probes Discogs Seller Settings on verify (and via compact **↻ Recheck** buttons) to accurately unlock or lock VG+ Price Suggestions. Adds a full-width **💰 Refresh All Stash Values** button in Settings #4 to refresh market prices across all unique Discogs releases in Stash without touching photos, grades, or notes. |
| **Streamlined Settings & Unbiased Pressing ID** | Removed artificial Pressing Region Bias (`homeCountry = ''`) so Variant Detective relies strictly on physical cover/label clues. Added a live currency symbol prefix (`$`, `€`, `£`, `CA$`, `A$`, `¥`) on High-Value Alert, and unwrapped nested API key `<details>` blocks inside Settings #3 (`Gemini AI`) & #4 (`Discogs Account`). |
| **Case Candy / Inserts Detection & Polished Guides** | Added explicit **case candy & inserts** guidance (posters, stickers, hype stickers, mail-in cards, lyric sleeves, obi strips, booklets) across the How to Scan photo table and Gemini OCR/grading prompts. Reformatted Slide 2 (Pile / Shelf Scan) with a crisp 3-row workflow table and upgraded Onboarding Step 4 with a single clean service dropdown, taller manual box, and editable drafted Taste Profile preview. |
| **10-Photo Capture, Honest Offline & API Conservation** | Up to **10 photos** for Single Item & Pile / Shelf Scans, hardened clockwise/swap/flip-proof Pile spotlight polygons, 0-fetch offline mode, 1-call bulk Discogs hydration, TTL GET cache + in-flight dedupe, live 60s sliding `Gemini API` & `Discogs API` header pills, and auto-created Discogs format folders. |

---

## Project Structure (`v2.6.3/`)

```text
v2.6.3/
├── index.html          # Main PWA shell
├── sw.js               # Scope-isolated Service Worker with release-marker verification (SHELL_VERSION = '2.6.3')
├── privacy.html        # Privacy Policy (offline-cached, clean /privacy route)
├── terms.html          # Terms of Service (offline-cached, clean /terms route)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout (/* softspot-shell: 2.6.3 */)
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
2. **Follow the 4-Step First-Run Setup Wizard:**
   - **Step 1 (Optional):** Connect **Google Cloud Sync** (`drive.appdata`) — returning users get a live-verified **👋 Welcome Back** card to jump straight into the app.
   - **Step 2 (Required):** Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), tap **📋 Paste**, and tap **Save & Test Gemini**.
   - **Step 3 (Required):** Generate a Discogs Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), tap **📋 Paste**, tap **Save & Verify Discogs**, and optionally tap **📀 Sync Collection**.
   - **Step 4 (Optional):** Pick your streaming service from the dropdown, upload your `.zip` / `.csv` library, tap **🧠 Auto-Draft Profile** (with live editable preview), or write a manual Taste Profile + **✨ Expand with AI**.
   - **Setup Complete:** Launch the 30-second **📖 Quick Scan Tutorial** or tap **🚀 Start Scanning Now**.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, iTunes/Deezer, and Google Drive `appDataFolder`. Zero Spotify OAuth API usage.
- **Strictly Sandboxed Google Cloud Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Verified-Only Cross-Device Key Sync & One-Click Full Wipe:** Syncing verified Gemini & Discogs credentials to your private `appDataFolder` (`ss_v2_secrets_*.json`) is ON by default when connected and can be turned OFF anytime in **Settings → 2. Google Cloud Sync & Data**. Erase all local and cloud Soft Spot data anytime via **Danger Zone → Delete Everything & Start Fresh**.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static HTTPS host (such as GitHub Pages, Cloudflare Pages, or Netlify):

1. Copy the **contents of `v2.6.3/` directly into your deployment web root** (e.g., your repository root or `docs/` folder, so `index.html`, `sw.js`, `privacy.html`, `terms.html`, `src/`, and `logo/` sit at the root of the hosted URL).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera and Google Sign-In).
3. *(Optional)* To enable Google Cloud Sync on your own custom domain, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID authorized for your domain's origin, and set `CC.DEFAULT_GOOGLE_CLIENT_ID` in `src/apis.js`.
