# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.7.0)

| Area | Highlights |
| --- | --- |
| **Bulletproof Google Account Switching ("Switch Cleanly")** | Explicit `account_mismatch` handling in both Onboarding Step 1 and Settings #2 — never shows a false Connected or Welcome Back state. Choose **🔄 Switch Cleanly (Clear Local Cache)** to wipe only local browser data (`CC.wipeLocalForAccountSwitch`) and pull the new account fresh without touching the previous account's cloud backup, **↩️ Reconnect** the previous account, or (in Settings #2) explicitly copy local data into the new account. |
| **5-Step Setup Wizard & Enforced First-Run Setup** | Splits Music Library Import (Step 4) and Taste Profile (Step 5) with a single unified editable Taste Profile textarea (`#obTasteDna`), prominent **🧠 Auto-Draft Profile from Imported Tracks**, and **✨ Expand with AI** / **↩️ Edit Raw Notes**. Only persists onboarding completion once both Gemini and Discogs are verified, and jumps directly to Step 2 or Step 3 if a user taps Search & Verify with missing credentials. |
| **Goldmine & Official Discogs Grading Engine + Play-Test Checklist** | Upgrades all AI grading prompts to official Discogs + Goldmine Magazine standards (no age sliding scale, Sealed ≠ Auto-Mint sleeve, cut-out/promo stamp VG+ ceiling, standard replaceable CD jewel cases excluded from sleeve grade, True Promo vs. Designate Promo & Import/Obi detection, and `"Visually graded only (not play-tested)."` honesty). Adds a zero-API-call side-aware **🎧 Play-Test / Playback** checklist in both Inspector and Stash Detail that syncs condition notes and enforces Goldmine media grade caps automatically. |
| **Deterministic Spine Orientation & Flat J-Card Awareness** | Replaces degree guessing with explicit `spine_text_direction` (`left_to_right`, `right_to_left`, `bottom_to_top`, `top_to_bottom`) mapped deterministically to clockwise rotation degrees, adds a quick **↻ 180°** flip button next to **↻ 90°** on spine bars, and recognizes flat/unfolded cassette J-cards without falsely marking them `"No Cover"`. |
| **Top Pressing Notes & Highlighted Verification Clues** | Moves collapsible **🔎 View Pressing Notes & Matched Clues** to the top of Inspector with AI Visual Proof bullets, `<mark class="clue-highlight">` highlighted verbatim phrases cited from Discogs notes/identifiers, and a 1-tap **✕ That's Wrong — Compare Finalists** shortcut. |
| **Smart Custom Discogs Auto-Folder Routing** | Supports **Auto-Match by Format**, **Artist**, **Decade**, **Primary Genre**, and **Custom Rule (AI Folder Router)** with automatic Discogs folder creation (`CC.ensureDiscogsTargetFolder`). Also adds **🔄 Re-check** inside `🎧 Taste & Context`, removes duplicate Taste setup cards, and makes the unverified Discogs Save button a clickable Settings shortcut. |

---

## Project Structure (`v2.7.0/`)

```text
v2.7.0/
├── index.html          # Main PWA shell
├── sw.js               # Scope-isolated Service Worker with release-marker verification (SHELL_VERSION = '2.7.0')
├── privacy.html        # Privacy Policy (offline-cached, clean /privacy route)
├── terms.html          # Terms of Service (offline-cached, clean /terms route)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout (/* softspot-shell: 2.7.0 */)
│   ├── apis.js         # Gemini, Discogs, Google Cloud Sync V2 CRDT, Smart Folder Router & ZIP/CSV engines
│   └── app.js          # UI state, 5-step setup, Goldmine grading, Play-Test checklist, verification & Stash logic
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
   - **Step 1 (Optional):** Connect **Google Cloud Sync** (`drive.appdata`) — returning users get a live-verified **👋 Welcome Back** card, and account mismatches offer **🔄 Switch Cleanly** without mixing accounts.
   - **Step 2 (Required):** Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), tap **📋 Paste**, and tap **Save & Test Gemini**.
   - **Step 3 (Required):** Generate a Discogs Personal Access Token at [discogs.com/settings/developers](https://www.discogs.com/settings/developers), tap **📋 Paste**, tap **Save & Verify Discogs**, and optionally tap **📀 Sync Collection**.
   - **Step 4 (Optional):** Pick your streaming service and upload your `.zip` / `.csv` music library (100% on-device).
   - **Step 5 (Optional):** Tap **🧠 Auto-Draft Profile from Imported Tracks** or write your Taste Profile directly, polish with **✨ Expand with AI**, and tap **✅ Finish Setup**.
   - **Setup Complete:** Launch the 30-second **📖 Quick Scan Tutorial** or tap **🚀 Start Scanning Now**.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, iTunes/Deezer, and Google Drive `appDataFolder`. Zero Spotify OAuth API usage.
- **Strictly Sandboxed Google Cloud Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Verified-Only Cross-Device Key Sync & Clean Account Switching:** Syncing verified Gemini & Discogs credentials to your private `appDataFolder` (`ss_v2_secrets_*.json`) is ON by default when connected and can be turned OFF anytime in **Settings → 2. Google Cloud Sync & Data**. Erase all local and cloud Soft Spot data anytime via **Danger Zone → Delete Everything & Start Fresh**.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static HTTPS host (such as GitHub Pages, Cloudflare Pages, or Netlify):

1. Copy the **contents of `v2.7.0/` directly into your deployment web root** (e.g., your repository root or `docs/` folder, so `index.html`, `sw.js`, `privacy.html`, `terms.html`, `src/`, and `logo/` sit at the root of the hosted URL).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera and Google Sign-In).
3. *(Optional)* To enable Google Cloud Sync on your own custom domain, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID authorized for your domain's origin, and set `CC.DEFAULT_GOOGLE_CLIENT_ID` in `src/apis.js`.
