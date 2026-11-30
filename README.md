# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.7.1)

| Area | Highlights |
| --- | --- |
| **Mandatory Free Setup & Locked Unconfigured Scanner** | Clean 5-step Setup Wizard with left-aligned `[Optional]` / `[Required]` step badges and clear free BYO-key onboarding (no dead-end `Skip to App`). Unified missing-items banner across Scan & Settings views, with scanner controls disabled until both Gemini & Discogs are verified. |
| **Manual-Crop Protection, Deletable AI Spines & On-Demand Auto-Crop** | Manual photo and spine crops are never overwritten during `Search & Verify`. Any spine (including AI-created spines) can be deleted permanently per scan, `cfg.autoExtractSpineFromCover` defaults OFF to keep cover/J-card scans clean, and staged photos gain per-photo **✨** and batched **✨ Auto-Crop All** controls. |
| **Deterministic Verification (Top-20 + Temperature 0 + Barcode Clues)** | Structured Gemini JSON calls run at `temperature: 0` for repeatable OCR & pressing verdicts. Expands the initial pass to **Top-20**, adds exact barcode (`+0.28`) & catalog # (`+0.26`) ranking bonuses with deterministic tie-breaks, always opens & scrolls `#candidatesCard` on **✕ That's Wrong — Compare Finalists**, and auto-highlights scanned barcodes & catalog #s inside Pressing Notes. |
| **Smart Taste Re-Check Gating & Live Music Preference** | Disables **🔄 Re-check** when no Taste data exists or nothing in your library/Taste Profile changed since scoring (re-enabling automatically on edits). Computes `liveSharePct` in the library statistical fingerprint so Gemini accurately weights live vs. studio albums, and highlights the full `#accMusic` accordion from **⚙️ Set Up Taste**. |
| **Streamlined Music Library Manager** | Moves the platform export guide dropdown to the top above the upload button, fixes platform auto-detection so uploads from any guide always auto-detect properly, cleans up service cards (left ON/OFF checkbox + top-right **🗑️ Delete**), and adds **☑️ Check All / ☐ Uncheck All** inside playlist lists. |
| **Economical Stash Price Refresh, Cloud Storage Breakdown & Social Previews** | Adds a Stash header **💰 Refresh Values** button with 24h stale-only economical refresh planning, displays Google Cloud Storage breakdown (total MB + photo count vs. catalog/music data) inside Settings #2 with zero extra API calls, preserves scroll positions across Scan / Stash / Settings tabs, adds a 1-line Voice Re-Grade guide, and ships full Open Graph / Twitter Card link previews with `logo/og-preview.png` (`1200×630`). |

---

## Project Structure (`v2.7.1/`)

```text
v2.7.1/
├── index.html          # Main PWA shell (+ Open Graph / Twitter Card previews)
├── sw.js               # Scope-isolated Service Worker with release-marker verification (SHELL_VERSION = '2.7.1')
├── privacy.html        # Privacy Policy (offline-cached, clean /privacy route)
├── terms.html          # Terms of Service (offline-cached, clean /terms route)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout (/* softspot-shell: 2.7.1 */)
│   ├── apis.js         # Gemini (temp 0 JSON), Discogs, Google Cloud Sync V2 CRDT, Smart Folder Router & ZIP/CSV engines
│   └── app.js          # UI state, 5-step setup, Goldmine grading, Play-Test checklist, verification & Stash logic
└── logo/
    ├── logo.svg
    ├── favicon.svg
    ├── favicon-32.png
    ├── apple-touch-icon.png
    ├── icon-192.png
    ├── icon-512.png
    ├── icon-512-maskable.png
    ├── google-oauth-120.png
    └── og-preview.png  # 1200×630 monochrome social link preview card
```

---

## Quick Start (Phone + PC — ~5 Minutes)

1. **Open Soft Spot:** Visit **[https://softspot.k1s.co](https://softspot.k1s.co)** (or **[https://ss.k1s.co](https://ss.k1s.co)**) on Chrome (Android/Desktop) or Safari (iOS), and optionally tap **Add to Home Screen** to install as a full-screen PWA.
2. **Complete the Free 5-Step One-Time Setup Wizard:**
   - **Step 1 (`Optional`):** Connect **Google Cloud Sync** (`drive.appdata`) — returning users get a live-verified **👋 Welcome Back** card, and account mismatches offer **🔄 Switch Cleanly** without mixing accounts.
   - **Step 2 (`Required`):** Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), tap **📋 Paste**, and tap **Save & Test Gemini**.
   - **Step 3 (`Required`):** Generate a Discogs Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), tap **📋 Paste**, tap **Save & Verify Discogs**, and optionally tap **📀 Sync Collection**.
   - **Step 4 (`Optional`):** Pick your streaming service and upload your `.zip` / `.csv` music library (100% on-device).
   - **Step 5 (`Optional`):** Tap **🧠 Auto-Draft Profile from Imported Tracks** or write your Taste Profile directly, polish with **✨ Expand with AI**, and tap **✅ Finish Setup**.
   - **Setup Complete:** Launch the 30-second **📖 Quick Scan Tutorial** or tap **🚀 Start Scanning Now**.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, iTunes/Deezer, and Google Drive `appDataFolder`. Zero Spotify OAuth API usage.
- **Strictly Sandboxed Google Cloud Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Verified-Only Cross-Device Key Sync & Clean Account Switching:** Syncing verified Gemini & Discogs credentials to your private `appDataFolder` (`ss_v2_secrets_*.json`) is ON by default when connected and can be turned OFF anytime in **Settings → 2. Google Cloud Sync & Data**. Erase all local and cloud Soft Spot data anytime via **Danger Zone → Delete Everything & Start Fresh**.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static HTTPS host (such as GitHub Pages, Cloudflare Pages, or Netlify):

1. Copy the **contents of `v2.7.1/` directly into your deployment web root** (e.g., your repository root or `docs/` folder, so `index.html`, `sw.js`, `privacy.html`, `terms.html`, `src/`, and `logo/` sit at the root of the hosted URL).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera and Google Sign-In).
3. *(Optional)* To enable Google Cloud Sync on your own custom domain, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID authorized for your domain's origin, and set `CC.DEFAULT_GOOGLE_CLIENT_ID` in `src/apis.js`.
