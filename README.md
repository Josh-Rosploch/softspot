# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.6.1)

| Area | Highlights |
| --- | --- |
| **API Conservation & Live Header RPM Pills** | Matching **`Gemini API`** (`0/15` Free Tier or `0/m` Paid Billing Tier) and **`Discogs API`** (`0/58`) sliding 60-second rate pills in the header. Eliminates Gemini double-pull on capture, batches multi-photo auto-crop into 1 call, splits failed 12-item Recalibrate chunks into 6+6 before 1-by-1, and caches per-model 400 capabilities. Cuts bulk Discogs hydration by **3×** (1 call per release), adds a 5-min/2-min TTL GET cache with in-flight dedupe, skips redundant catalog variants & Pile VG+ sweeps, and shares duplicate Pile row lookups. |
| **Auto-Created Discogs Folders & Display Currency** | **`✨ Auto-Match by Format`** automatically creates missing Discogs format folders (`Cassette`, `CD`, `Vinyl`, etc.) on first save/push. Clarifies **Pressing Region Bias** vs. **Display Currency** (`USD`, `EUR`, `GBP`, `CAD`, `AUD`, `JPY`) with dynamic High-Value Alert thresholds and opt-in VG+ Price Suggestions (with Seller Settings link & 401/403/404 session guard). |
| **Google Cloud Sync, Account Switching & CRDT Fixes** | Renamed user-facing sync copy to **Google Cloud Sync** (retaining explicit `drive.appdata` privacy clarity), added **🔄 Switch Account** (`select_account`) in Onboarding Step 1 and Settings #1, tucked Danger Zone into a collapsed `<details>` block, fixed first-time empty-cloud auto-binding so Discogs sync & auto-sync work immediately, and fixed deleted music service resurrection with strict `(updatedAt, rev)` & monotonic tombstones. |
| **Polished Setup Wizard & Export Guides** | Added **`📋 Paste`** clipboard buttons for Gemini & Discogs keys, trimmed Gemini dropdown to **`gemini-3.5-flash-lite`** & **`gemini-3.8-flash`**, upgraded Step 3 with anti-spam **`✅ Verified @user`** + optional **`🔄 Sync Collection`** button, improved Step 4 Back navigation + Finish Auto-Draft gating, updated Exportify & TuneMyMusic walkthroughs (links last), and updated Tidal to **`🌊 Tidal`**. |
| **Hardened Sync, IDB & Offline Security** | Transaction-complete IDB writes, immutable `{ epoch, token }` Google sessions, `q=trashed = false` + `incompleteSearch` guards, verified-file-only compaction, unique pending-library tokens, ZIP CRC32 & size/row bounds, safe URL/DOM hygiene, CSV formula neutralization, and release-marker verified Service Worker installs. |
| **8-Photo Capture, Verification & Pile Scanner** | Up to **8 photos** per scan with format-aware camera guides, **🔒 Factory Sealed** & **✍️ Signed** flags, multi-copy support, slot-cited `visual_proof` verification, **🧟 Franken-Copy Detector**, **📥 Offline Thrift Queue**, and **Multi-Shot Pile Scanner**. |

---

## Project Structure (`v2.6.1/`)

```text
v2.6.1/
├── index.html          # Main PWA shell
├── sw.js               # Scope-isolated Service Worker with release-marker verification (SHELL_VERSION = '2.6.1')
├── privacy.html        # Privacy Policy (offline-cached, clean /privacy route)
├── terms.html          # Terms of Service (offline-cached, clean /terms route)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout (/* softspot-shell: 2.6.1 */)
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
2. **Follow the First-Run Setup Wizard:**
   - **Step 1 (Optional):** Connect **Google Cloud Sync** (`drive.appdata`) to sync your Stash, photos, music libraries, and Taste Profile across phone & PC (or tap **🔑 Load Saved Keys** on returning devices).
   - **Step 2 (Required):** Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), tap **📋 Paste**, and tap **Save & Test Gemini**.
   - **Step 3 (Required):** Generate a Discogs Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), tap **📋 Paste**, tap **Verify Discogs Account**, and optionally tap **🔄 Sync Collection**.
   - **Step 4 (Optional):** Upload your music library `.zip` / `.csv` (auto-detected across 19 services) + tap **🧠 Auto-Draft Profile**, or type a quick manual Taste Profile + **✨ Expand with AI**.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, iTunes/Deezer, and Google Drive `appDataFolder`. Zero Spotify OAuth API usage.
- **Strictly Sandboxed Google Cloud Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Opt-Out Cross-Device Key Sync & One-Click Full Wipe:** Syncing your personal Gemini key & Discogs token to your private `appDataFolder` (`ss_v2_secrets_*.json`) is ON by default when connected and can be turned OFF anytime in **Settings → 1. Google Cloud Sync & Data**. Erase all local and cloud Soft Spot data anytime via **Danger Zone → Delete Everything & Start Fresh**.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static HTTPS host (such as GitHub Pages, Cloudflare Pages, or Netlify):

1. Copy the **contents of `v2.6.1/` directly into your deployment web root** (e.g., your repository root or `docs/` folder, so `index.html`, `sw.js`, `privacy.html`, `terms.html`, `src/`, and `logo/` sit at the root of the hosted URL).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera and Google Sign-In).
3. *(Optional)* To enable Google Cloud Sync on your own custom domain, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID authorized for your domain's origin, and set `CC.DEFAULT_GOOGLE_CLIENT_ID` in `src/apis.js`.
