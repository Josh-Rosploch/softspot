# Soft Spot — Changelog

## v2.5.0 (2026-11-29)

### Folder Structure & Official Branding
- **Clean Root & `src/` + `logo/` Layout:** Moved `style.css`, `apis.js`, and `app.js` into `./src/`, synced all 8 official logo assets into `./logo/`, and removed legacy mock `logo-120x120.png` / `logo-350x350.png` files while keeping `index.html`, `sw.js`, `privacy.html`, `terms.html`, `DESIGN.md`, `README.md`, and `CHANGELOG.md` at root.
- **Logo-Only Header & Adaptive Favicon:** Replaced the duplicate header brand text across `index.html`, `privacy.html`, and `terms.html` with `logo/logo.svg` + `v2.5.0` badge (CSS-inverted in Dark Mode, native black in Light Mode). Injected `prefers-color-scheme: dark` SVG styling into `logo/favicon.svg` and registered official PNG icons (`icon-192.png`, `icon-512.png`, `icon-512-maskable.png`) in the PWA manifest and Service Worker.

### Monochrome Light Mode
- **Pure Achromatic Light Palette:** Added a Dark / Light Mode switch in Settings (`Appearance`) plus a subtle header quick-toggle (`☀️`/`🌙`), backed by `cratecheck_theme_v1` and synced via `CC.cfg.theme`.
- **Anti-Flash Boot & Contrast Tokens:** Added an inline anti-flash `<script>` in `<head>` across all HTML pages, WCAG-AA semantic text tokens (`--text-body`, `--accent-text`, `--green-text`, `--yellow-text`, `--purple-text`, etc.), and kept camera viewfinder, lightbox, and crop overlays dark in both themes.

### Zero Unprompted Google Popups
- **Strict User-Triggered OAuth Only:** Removed all automatic background `trySilentGoogleRefresh()` calls on boot, tab focus/visibility, and inside non-interactive `gdriveFetch` / `syncNowWithGoogleDrive`. Active sessions still persist across reloads in `localStorage`; when expired, the header `☁️ Reconnect` pill waits cleanly for a manual click.

### Guided Setup & Smarter Header Status Pills
- **Top-of-Settings Setup Banner & Field Guidance:** Added `#settingsSetupBanner` while Gemini or Discogs setup is incomplete, plus `guideUserToSetting('gemini' | 'discogs' | 'taste')` which auto-opens the right accordion, scrolls to and focuses the field, and plays a `.pulse-highlight` ring.
- **Onboarding Wizard Fixes & Walkthroughs:** Fixed the re-run setup gate bug so already-configured Gemini and Discogs keys pre-verify cleanly unless edited; split Step 1 into scannable sub-cards; added exact click-by-click walkthroughs (external link last) for Google AI Studio (Step 2) and Discogs Developers (Step 3), mirrored concisely in Settings #2/#3.
- **Gemini Daily Usage & Cost Tracker + Discogs Status Pill:** `#ratePill` now displays `Discogs: Off` (`warn`) when no token is saved and opens Discogs Settings on click. Added Pacific-time (`America/Los_Angeles`) daily tracking of Gemini requests, input/output/thought tokens, and per-model USD cost estimates (`cratecheck_gemini_usage_v1`), displayed live in `#aiPill` (`Gemini: X/500` in Free Tier or `Gemini: X · ~$0.02` in Paid Tier) and in Settings #2 with a `Reset Counter` button.

### Unified Taste Profile & Universal Multi-Service CSV/TSV Importer
- **Single Unified Taste Profile + Zero-Data-Loss Migration:** Removed the separate `#cfgSoftSpots` / `#obSoftSpots` boxes and unified everything into **Your Taste Profile**, with automatic `migrateLegacySoftSpots()` on boot, Drive pull, and JSON restore so existing notes are preserved.
- **`✨ Expand with AI`:** Added one-tap AI Taste Profile expansion in Settings #4 and Onboarding Step 4 to turn brief casual notes into a structured ~250-word profile.
- **Universal Multi-Service CSV / TSV Import & Merge:** Replaced the Spotify-only Exportify importer with `importMusicLibraryCSVs()` supporting multi-file `.csv` / `.tsv` / `.txt` additive merges from Tidal, Apple Music, YouTube Music, Deezer, and Spotify Free (TuneMyMusic, Soundiiz, Exportify, Google Takeout), smart header auto-detection, YouTube `"Artist - Track"` splitting, **`🗑️ Clear Library`** (preserving written Taste Profile), and an inclusive 3-choice Onboarding Step 4.
