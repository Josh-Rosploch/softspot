# Changelog — Soft Spot v2.4.0

## v2.4.0 (2026-11-29)

### 1. First-Run Welcome, Gated Setup Wizard & Legal Pages
- Added matching sharp monochrome [`privacy.html`](./privacy.html) and [`terms.html`](./terms.html) pages covering zero-backend architecture, strictly sandboxed `drive.appdata` scope, Google API Services Limited Use disclosure, third-party API notes, deletion steps, and contact placeholder (`YOUR_CONTACT_EMAIL`), linked visibly on the Welcome screen and in Settings #5.
- Added compact, single-screen **`#onboardingModal`** first-run Welcome & Gated Setup Wizard (auto-opens on fresh installs when Gemini/Discogs are unconfigured and Stash is empty; re-runnable via **🧭 Re-run Setup Guide** in Settings #5):
  - **Slide 0:** Minimalist summary, upfront 5–10 min one-time setup note, **`▶ Start Setup`**, **`Skip to App`**, and legal links.
  - **Step 1 (Google Drive — Optional):** Connect Google Drive with returning-user one-tap **`🔑 Load Saved Keys & Finish`** when remote `ss_v2_secrets_*.json` is detected.
  - **Step 2 (Gemini AI — Required)** & **Step 3 (Discogs — Required):** Action-first instructions (external link last) with gated `Next →` disabled until verification succeeds.
  - **Step 4 (Taste Profile & Spotify — Branching):** Branches cleanly for **Spotify Premium** (clarifying "Create app" is just to obtain a Client ID), **Spotify Free** (`exportify.net` CSV import + Auto-Draft), or **No Spotify** (direct Taste Profile & Soft Spots).
- Rewrote Settings #1–#4 inline guides in consistent **action-first order** (copy/paste instructions before external link).

### 2. Zero-Scroll Settings, Unmistakable Disabled Buttons & Global Async Spam Protection
- Reformatted Settings #2 (Gemini) and #3 (Discogs) with top `.sub-panel` key/action blocks (`[Save Key | 🧪 Test Gemini]` and `[Save Token | 🔗 Verify & Load Folders]`) so paste, save, verify, and status fit on screen without scrolling; all preference dropdowns and toggles below now **auto-save immediately on `change`** with a subtle `Saved` toast.
- Added inline **`Save Client ID`** next to `#cfgSpotifyClientId` in Settings #4.
- Replaced faded `.btn:disabled` opacity with unmistakable flat recessed styling (`#161616` background, `#4a4a4a` text, `opacity: 1`).
- Added reusable `runButtonGuarded()` spam protection across all major async action buttons (Gemini test, Discogs verify/sync, Drive connect/sync, single/pile scans, variant detective, deep search, offline queue save, and Taste recalibration).

### 3. Persistent Google Drive Auth, Auto-Compaction (Max 5 Files) & Secrets Sync Fix
- Persisted `GDRIVE_SESSION_KEY` in `localStorage` and added single-flight `CC.trySilentGoogleRefresh()` (8s timeout) running automatically on boot, visibility/focus regain, and inside `gdriveFetch` / `syncNowWithGoogleDrive` before expiring; 1-tap `Reconnect` uses `{ prompt: '', hint: email }`.
- Added **Google Drive Auto-Compaction**: recognizes immutable `ss_v2_snapshot_*.json` files and automatically compacts whenever uncompacted `ss_v2_batch_*.json` files reach `>= 5` (creating & confirming 1 new snapshot before deleting compacted batches, older snapshots, and legacy deltas).
- Fixed opt-in `googleSyncSecrets` with `cfg.secretsDirty` tracking, automatic secret upload on toggle/change, and fresh-device detection (`hasRemoteSecrets`) displaying **`🔑 Cloud API Keys Found — Load & Enable Key Sync`** in Settings #1 and Onboarding Step 1.

### 4. 100% Local Spotify During Normal Use & Single-Flight Refresh Lock
- Removed `querySpotifyExact` / `spFetch` from `CC.fetchAudioAndPlatforms`; Spotify "Open In" now returns a keyless search link (`Spotify (keyless search link)`), ensuring Spotify OAuth/API is NEVER called during scanning, inspecting, or audio previews.
- Added single-flight `spRefreshPromise` lock in `CC.refreshSpotifyToken()` with 1 transient-error retry (preserving stored tokens unless Spotify explicitly returns `400`/`401` auth expiry).

### 5. 8-Photo Capture, Vinyl 4-Shot Flow, Square-First Tiles & Expanded Photo Roles
- Raised `MAX_SCAN_PHOTOS` from `4` to **`8`** across camera capture, uploads, queued preloading, and HUD badges.
- Added format-aware camera prompts (**Vinyl**: Front Cover → Back Cover → Label Side A → Label Side B → Shots 5–8 Extras; no Vinyl spine prompt).
- Made all staged photos render as square `.photo-tile` cards initially (horizontal `.photo-gallery-spine` appears only when confirmed as `role === 'spine'` or cropped in spine mode), and expanded photo roles to `front`, `back`, `spine`, `label_a`, `label_b`, `disc`, `extra` across auto-crop, OCR, scanner gallery, Inspector strip, and AI grading.

### 6. 🔒 Factory Sealed Mode
- Added **`🔒 Factory Sealed`** toggle (`#scanSealedChk`) alongside `"Grade in one go"` and automatic `is_sealed` shrink-wrap detection in `runVisionOCR`.
- Sealed items bypass the `⚠️ MEDIA UNVERIFIED (PACKAGING ONLY)` pause, verify strictly from outer jacket/case/barcode/hype stickers without asking uncheckable internal questions, default Media Condition to `Mint (M)` with `"Factory sealed."` prefix, sync `is_sealed` via Drive CRDT fields, and display **`🔒 SEALED`** badges in Stash & Stash Detail.

### 7. Multiple Copies of the Exact Same Release
- Added full Copy #2 / Copy #3+ support: Inspector lists existing owned copies and dynamically labels save buttons **`✅ Add Copy #N to Discogs + Local Stash`** / **`💾 Save Copy #N Locally`**, always creating a fresh `sync_id` and new Discogs instance (`POST`) without overwriting Copy #1, and renders **`COPY 1/2`**, **`COPY 2/2`** badges in Stash & Stash Detail.

### 8. Live-Album Awareness & No-Taste Bypass
- Added `CC.isLiveRelease(item)` for live-aware audio preview queries & scoring (`+0.25` boost instead of `-0.26` live penalty), studio-vs-live Spotify `Alt Version` classification, and `is_live_album` Taste prompt accuracy (never calling live tracks `"studio cuts"`).
- Added `hasTasteData()` so scans with no Taste Profile or Spotify library skip the Gemini Taste call (`—` + `⚙️ Set Up Taste` button) while still loading the 30s audio preview; bumped Taste cache key to `|v240`.

### 9. Anti-Hallucination Evidence Gate, Smart Discogs Pool Narrowing & Focused Finalists Drawer
- Added explicit attached/missing photo-slot inventory, tagged verification images, required `visual_proof` schema, and JS post-validation downgrading unverified `exact_match` claims to `likely_match` when proof is missing or cites unphotographed slots.
- **Smart Discogs Pool Narrowing:** runs barcode/cat# searches first and holds broad `artist + title` searches in reserve (`broadSearchPending`) when tight searches find format-matching hits; strictly filters by detected visual format before counting remaining pressings.
- **Carry-Forward Deep Search & Honest Match Scope:** carries reigning champion + up to 5 surviving contenders into every Deep Search batch and labels partial sweeps honestly as **`✅ Best of Top 15 (N unchecked)`**.
- **Ask-Questions-First & Focused Finalists Drawer:** prioritizes `needs_user` before conservative tie-breaking, adds **`📷 Add Missing Side`** inside `#detectiveQuestionBox`, defaults drawer to **`⚖️ Compare N Finalists`** with a **`Show M eliminated`** toggle, immediately updates `#detectiveCard` to **`👤 Manual Selection (#ID)`** + **`↩️ Back to AI Pick`** on manual clicks, and adds a direct **`🌐 Search on Discogs.com ↗`** link.
