# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.7.4)

| Area | Highlights |
| --- | --- |
| **Strict Two-Key Setup Gate & Clean Onboarding** | Startup & refresh enforce both **Gemini AI** and **Discogs** before entering the app (jumping straight to Welcome Slide 0 if both are missing, or directly to Step 2 / Step 3 for the first missing/invalid key). Removes the obsolete Scan-view `#setupNotice`, renders inline `[Optional]` / `[Required]` step badges directly after each step title, suppresses redundant "Load Saved Keys" boxes when API Key Sync is ON, and shows `✅ Verified · <model> (…XXXX)` on Gemini verification. |
| **Clean Google Account Switcher** | Fixes Google OAuth `select_account` `hint` lock so switching Google accounts always displays all available accounts cleanly without getting stuck on the previous account. |
| **Categorized 2×2 Scan Toggles, Camera/Spine Auto-Crop & Mid-Scan Lock** | Organizes Scan checkboxes into **COPY FLAGS** (`🔒 Factory Sealed` \| `✍️ Signed`) and **SCAN OPTIONS** (`🏷️ Grade in one go` \| `✂️ Auto-Crop Photos`, two-way synced with Settings #1). Camera shots and newly enabled auto-crop runs visibly frame media and upright spines before OCR (zero extra calls on already-cropped uploads), while `#btnRunSearch` stays cleanly disabled throughout `runFullScan()`. |
| **Fluid Monochrome Motion System** | Pure GPU (`opacity`/`transform`) industrial easing (`cubic-bezier(0.22, 1, 0.36, 1)`, 160ms–220ms) across tabs, modals, fullscreen overlays, menus, dynamic cards, accordions, loading status banner shimmer, and capped staggered lists — with full `prefers-reduced-motion` support. |
| **Accurate Exact Match & Barcode-First Discogs Sweeps** | Verified barcode/catno exact matches display **`✅ Exact Match`** cleanly (no bogus `"broad unchecked"` badge or `Broaden Search` clutter in `#detectiveActions`), and clean barcode matches skip redundant `catno` sweeps so foreign editions sharing the same catalog # don't pollute US barcode scans (while Broaden Search remains available in Compare Finalists). |
| **Logical Grading Box & Fair Goldmine Rules** | Reorders both Inspector and Stash Detail Grading top-to-bottom: **🎧 Play-Test / Playback** → **Media / Sleeve** → **Condition / Listing Report** + manual-grading hint → **✨ AI Visual Grade** & **🎤 AI Voice Grade / Re-Grade**. Ensures `Plays Clean` never downgrades `Near Mint (NM or M-)` to `VG+`, allows spotless sleeves to earn `Near Mint (NM or M-)`, and upgrades `📷 Photos to Save` cards to a clean 3-tier layout (Title → Thumbnail → `✨ AI` \| `✂️ Crop`). |
| **Practical Crate-Finder Pile / Shelf Scan & Taste Polish** | Extracts partial shelf spines where at least the artist OR title is readable with a monochrome **`Partial read`** badge, still evaluates partial library-artist hits against your Taste Profile, and displays a muted `—/10` Taste placeholder when Taste is not yet configured. |

---

## Project Structure (`v2.7.4/`)

```text
v2.7.4/
├── index.html          # Main PWA shell (+ Open Graph / Twitter Card previews)
├── sw.js               # Scope-isolated Service Worker with release-marker verification (SHELL_VERSION = '2.7.4')
├── privacy.html        # Privacy Policy (offline-cached, clean /privacy route)
├── terms.html          # Terms of Service (offline-cached, clean /terms route)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout (/* softspot-shell: 2.7.4 */)
│   ├── apis.js         # Gemini (temp 0 JSON), Discogs, Google Cloud Sync V2 CRDT, Smart Folder Router & ZIP/CSV engines
│   └── app.js          # UI state, strict 5-step setup, Goldmine grading, Play-Test checklist, verification & Stash logic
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
   - **1. ☁️ Google Cloud Sync (`Optional`):** Connect **Google Cloud Sync** (`drive.appdata`) — returning users get a live-verified **👋 Welcome Back** card, and switching accounts always opens the full Google account picker cleanly.
   - **2. 🤖 Gemini AI (`Required`):** Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), tap **📋 Paste**, and tap **Save & Test Gemini**.
   - **3. 💿 Discogs Account (`Required`):** Generate a Discogs Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), tap **📋 Paste**, tap **Save & Verify Discogs**, and optionally tap **📀 Sync Collection**.
   - **4. 📚 Import Music Library (`Optional`):** Pick your streaming service and upload your `.zip` / `.csv` music library (100% on-device).
   - **5. 🎧 Your Taste Profile (`Optional`):** Tap **🧠 Auto-Draft Profile from Imported Tracks** or write your Taste Profile directly, polish with **✨ Expand with AI**, and tap **✅ Finish Setup**.
   - **Setup Complete:** Launch the 30-second **📖 Quick Scan Tutorial** or tap **🚀 Start Scanning Now**.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, iTunes/Deezer, and Google Drive `appDataFolder`. Zero Spotify OAuth API usage.
- **Strictly Sandboxed Google Cloud Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Verified-Only Cross-Device Key Sync & Clean Account Switching:** Syncing verified Gemini & Discogs credentials to your private `appDataFolder` (`ss_v2_secrets_*.json`) is ON by default when connected and can be turned OFF anytime in **Settings → 2. Google Cloud Sync & Data**. Erase all local and cloud Soft Spot data anytime via **Danger Zone → Delete Everything & Start Fresh**.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static HTTPS host (such as GitHub Pages, Cloudflare Pages, or Netlify):

1. Copy the **contents of `v2.7.4/` directly into your deployment web root** (e.g., your repository root or `docs/` folder, so `index.html`, `sw.js`, `privacy.html`, `terms.html`, `src/`, and `logo/` sit at the root of the hosted URL).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera and Google Sign-In).
3. *(Optional)* To enable Google Cloud Sync on your own custom domain, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID authorized for your domain's origin, and set `CC.DEFAULT_GOOGLE_CLIENT_ID` in `src/apis.js`.
