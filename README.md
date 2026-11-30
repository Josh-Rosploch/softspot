# Soft Spot

**Live App:** [softspot.k1s.co](https://softspot.k1s.co) · **Short Link:** [ss.k1s.co](https://ss.k1s.co)

A zero-backend, sharp monochrome industrial Progressive Web App (PWA) for scanning, verifying, grading, pricing, and cataloging physical media (**Cassettes, CDs, Vinyl, and Other Discogs Media** — 8-Track, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Shellac, SACD, and more) in the field at thrift stores/record shops or at home on phone and PC.

---

## Core Features (v2.5.5)

| Area | Highlights |
| --- | --- |
| **Per-Service Multi-Platform `.zip` / `.csv` Music Library Manager** | Zero Spotify OAuth/PKCE friction! Independent upload cards for **Top 5 services** (**Spotify via Exportify — Recommended**, **Apple Music**, **YouTube Music**, **Amazon Music**, **Tidal**) plus **14 more services** (SoundCloud, Deezer, Pandora, YouTube, Last.fm, Qobuz, iTunes, Beatport, Audiomack, Yandex Music, Anghami, KKBOX, Boomplay, SoundMachine). Built-in pure-JS `.zip` extractor (`STORED` + `DEFLATED`, content-hash deduplication), smart parsers for Exportify, TuneMyMusic (`Favorite`/`Playlist`/`Album`/`Artist`), and Last.fm, plus granular per-service and per-playlist Enable/Disable/Delete controls. |
| **Exportify Statistical Taste Fingerprint & Anti-Double-Expand Profile** | Computes Top 25 core genres + distinct niche/long-tail genre pockets, Artist Frequency Transform (`Core Favorite >= 10`, `Familiar 3–9`, `1–2 song discovery` + eclecticness %), Era curve, Popularity profile, and Sonic Audio Feature fingerprint (energy, valence, danceability, acousticness, instrumentalness, BPM, Major/Minor %, duration). Powers both low-token **Auto-Draft Profile** and scan-time matching, with an anti-double-expand guard + `↩️ Edit Raw Notes` on `✨ Expand with AI`. |
| **True Auto-Save, Live Sync Pill & Concurrent-Safe Google Drive CRDT** | Eliminated manual Save buttons across Gemini, Discogs, and Taste Profile with debounced/paste/blur auto-save and `✓ Auto-saved` indicators. Live header pill (`☁️ Syncing...`, `☁️ Synced`, `☁️ Pending (N)`, `☁️ Reconnect`, `☁️ Off`). Dedicated `ss_v2_library_<batchId>.json` sync with deterministic CRDT merge, safe snapshot compaction, multi-snapshot convergence, post-upload concurrent verification pull, and **opt-out API key sync** (ON by default). |
| **11-Service Mini-Player "Open In" & Streamlined 4-Step Rebuild** | Keyless Mini-Player "Open In" links for **Spotify, Apple Music, Tidal, YouTube Music, Amazon Music, Deezer, SoundCloud, Qobuz, Pandora, Last.fm, and YouTube** (auto-enabled when importing that service and synced across devices). Streamlined 4-step **Rebuild & Sync Workflow** in Settings #5 with automatic Drive pre-sync. |
| **Official `logo/` Suite, Monochrome Dark & Light Modes & Smart Onboarding** | Logo-only `<header>` powered by `logo/logo.svg`, auto-adapting `logo/favicon.svg`, full **Monochrome Light & Dark Modes** (`0px` sharp corners, pure achromatic grayscale), smart Step 1 **`🔑 Load Saved Keys`** routing, and crisp 2-card Step 4 Taste setup. |
| **8-Photo Capture, Zero-Hallucination Verification & Pile Scanner** | Up to **8 photos** per scan with format-aware camera guides, **🔒 Factory Sealed Mode**, multi-copy support, slot-cited `visual_proof` anti-hallucination verification, **🧟 Franken-Copy Detector**, **📥 Offline Thrift Queue**, and **Multi-Shot Pile Scanner**. |

---

## Project Structure (`v2.5.5/`)

```text
v2.5.5/
├── index.html          # Main PWA shell
├── sw.js               # Scope-isolated Service Worker (SHELL_VERSION = '2.5.5')
├── privacy.html        # Privacy Policy (offline-cached)
├── terms.html          # Terms of Service (offline-cached)
├── DESIGN.md           # Sharp Monochrome Dark & Light Design System
├── CHANGELOG.md        # Release notes
├── README.md           # Project overview
├── src/
│   ├── style.css       # Monochrome Dark & Light CSS tokens & layout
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
   - **Step 4 (Optional):** Choose **📥 Import Your Music Library (`.zip` or `.csv`)** (Exportify for Spotify, TuneMyMusic for Apple/YouTube/Amazon/Tidal & 14 more) or **✍️ Quick Manual Taste Profile** + **✨ Expand with AI**.

---

## Privacy & Security Architecture

- **100% Client-Side, Zero Backend:** Pure HTML, CSS, and Vanilla JavaScript with no server, no database, and no analytics. All requests go directly from your browser to Google Gemini, Discogs, iTunes/Deezer, and Google Drive. Zero Spotify OAuth API usage.
- **Strictly Sandboxed Google Drive Sync:** Uses only `https://www.googleapis.com/auth/drive.appdata` — Soft Spot cannot see, read, or modify any of your normal Drive files.
- **Opt-Out Cross-Device Key Sync:** Syncing your personal Gemini key & Discogs token to your private `appDataFolder` (`ss_v2_secrets_*.json`) is enabled by default when Cloud Sync is connected and can be turned OFF anytime in **Settings → 1. Google Drive Cloud Sync** (recommended on shared/public computers). Local `.zip`/`.csv` music imports are unpacked and parsed 100% on-device.

---

## Self-Hosting Guide

Soft Spot requires **zero build step** and runs on any static host (such as GitHub Pages):

1. Fork or clone this repository and point GitHub Pages (or any static web server) at `v2.5.5/` (or copy its contents to root).
2. *(Optional)* Add a `CNAME` file for your custom subdomain with HTTPS enabled (required for in-app Camera and Google Sign-In).
3. *(Optional)* To use your own Google Cloud OAuth Client ID for Drive Sync, enable **Google Drive API** in [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com), create a **Web application** OAuth Client ID with your exact origin, and paste it under **Settings → 1. Google Drive Cloud Sync → Advanced**.
