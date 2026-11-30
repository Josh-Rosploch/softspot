# Soft Spot v2.7.2 Changelog

**Release Date:** 2026-11-30  
**Scope:** Strictly inside `./v2.7.2/` (zero breaking storage changes — preserves `CrateCheckDB` and all `cratecheck_*` keys; `./v1.7/` through `./v2.7.1/` untouched).

---

## Fixes & Refinements

1. **Strict Two-Key Setup Gate, Inline Step Badges & Clean Onboarding Status**
   - Enforced both **Gemini AI** (`isSetupGeminiReady()`) and **Discogs** (`isSetupDiscogsReady()`) on startup/refresh: opens Welcome Slide 0 when neither is set, or jumps straight to Step 2 (Gemini) or Step 3 (Discogs) when one is missing or invalid.
   - Removed the obsolete Scan-view `#setupNotice` banner (keeping `#settingsSetupBanner` in Settings with smart jump-to-missing-step routing).
   - Placed `[Optional]` / `[Required]` badges inline directly after each Step 1–5 title (`1. ☁️ Google Cloud Sync [Optional]`, `2. 🤖 Gemini AI [Required]`, etc.) with `justify-content: flex-start; flex-wrap: wrap; gap: 8px;`.
   - Suppressed redundant `#obRemoteSecretsBox` and `#googleRemoteSecretsBanner` ("Load Saved Keys") whenever `cfg.googleSyncSecrets` is ON (auto-loaded during pull).
   - Displayed `✅ Verified · <model> (…XXXX)` (masked last-4 key suffix) on Step 2 and Settings #3, automatically persisted across reloads.

2. **Fixed Google Account Switcher `hint` Lock Bug**
   - Updated `CC.requestGoogleAccessToken(promptMode, explicitHint)` so `promptMode === 'select_account'` ONLY passes `reqOpts.hint` when `explicitHint` is explicitly non-empty (never falling back to `googleEmail` / `googleBoundEmail`), preventing account-picker lock-in.

3. **Categorized 2×2 Scan Toggles (`✂️ Auto-Crop Photos`) & Mid-Scan Button Lock**
   - Grouped Scan checkboxes into **COPY FLAGS** (`🔒 Factory Sealed` \| `✍️ Signed`) and **SCAN OPTIONS** (`🏷️ Grade in one go` \| `✂️ Auto-Crop Photos`), synced two-way with Settings #1 `#cfgAutoCropPhotos` (`toggleAutoCropPhotos`) and locked alongside all scanner controls until setup completes.
   - Tracked `scanInFlight` across `runFullScan()` so intermediate `updateStageUI()` updates during OCR never unlock or flash `#btnRunSearch` green mid-scan.

4. **Clean `✅ Exact Match` Badge & Barcode-First Discogs Search Purity**
   - Verified exact barcode/catno matches with `rem === 0` now display **`✅ Exact Match`** cleanly (never `"Best of Cat#/UPC (broad unchecked)"`) and omit `Broaden Search` clutter from `#detectiveActions`, keeping it available on non-exact outcomes and as a subtle fallback inside Compare Finalists.
   - In `runDiscogsSearch()`, when a scanned barcode already returns `>= 1` format-matching release in Phase 1, the redundant `catno` sweep is skipped (preventing foreign pressings sharing the same catalog # from polluting clean barcode scans) and deferred to **Broaden Search**.

5. **Muted `—/10` Taste Placeholder**
   - Rendered `#tasteScore` (and unrated Stash Detail items) as muted `—/10` instead of a lone green `—` when Taste is not configured.

6. **Logical Grading Box Order, `Plays Clean` NM Preservation & Fair NM Sleeves**
   - Reordered Grading top-to-bottom in both Inspector and Stash Detail: **🎧 Play-Test / Playback** → **Media / Sleeve** → **Condition / Listing Report** + manual-grading hint → **✨ AI Visual Grade** (`✨ Re-Run Visual Grade` after run) + **🎤 AI Voice Grade** (`🎤 AI Voice Re-Grade` once AI graded) with concise 1-line voice helper.
   - Added on-demand **✨ AI Visual Grade** (`gradeStashPhotosOnDemand`) to Stash Detail whenever saved local photos exist.
   - Guaranteed `Plays Clean` never downgrades `Near Mint (NM or M-)` to `VG+` in `applyPlaybackToNoteAndGrade`, `GOLDMINE_GRADING_RULES_BLOCK`, `gradeCurrentPhotosOnDemand`, `gradeStashPhotosOnDemand`, and `regradeWithAI`, and clarified fair `Near Mint (NM or M-)` grading for spotless sleeves/J-cards/booklets.

7. **Upgraded `📷 Photos to Save` Cards**
   - Redesigned `.insp-save-photo-card` in `renderInspectorPhotosToSave()` with a clean 3-tier vertical layout: top role title (`FRONT`, `BACK`, `SPINE`, etc.), middle square/contained lightbox thumbnail, and equal bottom `✨ AI` \| `✂️ Crop` action buttons.

8. **More Lenient, Practical Pile / Shelf Scan ("Middle Ground" Crate Finder)**
   - Updated `runPileScan()` OCR prompt to extract spines/covers where at least artist OR album title is reasonably legible (`"partial": true | false`), scoring partial library-artist / taste hits generously in `runPileTasteBatch()` and tagging them with a subtle monochrome **`Partial read`** badge.
