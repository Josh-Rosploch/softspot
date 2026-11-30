# Soft Spot v2.7.4 Changelog

**Release Date:** 2026-11-30  
**Scope:** Strictly inside `./v2.7.4/` (zero breaking storage changes — preserves `CrateCheckDB` and all `cratecheck_*` keys; `./v1.7/` through `./v2.7.3/` untouched).

---

## Fixes & Refinements

1. **Loose-Media ("I Don't Have the J-Card / Cover") Button & Verification Fix (`src/app.js`)**
   - Added scan-session flag `userMarkedLooseMedia` (reset in `resetScanner()` and `runFullScan()`) and a format-aware button inside `#detectiveQuestionBox` (`🚫 I don't have the J-card / case`, `🚫 Loose disc (no case/insert)`, `🚫 Loose record (no jacket)`, `🚫 Don't have the cover / case`) wired to `answerDetectiveMissingPackaging()`.
   - Clicking sets `userMarkedLooseMedia = true`, `currentExtracted.has_case_or_insert = false`, and `currentExtracted.sleeve_condition = 'No Cover'`, then re-runs `runVariantDetective()` strictly against bare physical media clues.
   - Rewrote `verifyCandidateBatch()` prompt rules (`HARD LOOSE-MEDIA RULE` + loose-media Rule `2c`) and added a JS post-guard automatically converting any loose-media packaging-only `needs_user` loop into `likely_match` + `conservative_tiebreak: true` (highest `community.have`).

2. **Auto-Orientation Inside Auto-Crop (`src/app.js`)**
   - Added `contentTopEdgeToDeg(edge, fallbackDeg)` (`"top" -> 0`, `"left" -> 90`, `"bottom" -> 180`, `"right" -> 270`) and requested `"content_top_edge"` / `"photo_top_edges"` across `autoCropStagedPhotosNow()`, `autoCropImageWithGemini()`, and `runVisionOCR()`.
   - Automatically rotates sideways/upside-down non-spine photos upright both during cropping and when already tightly framed (`!needsCrop && rot !== 0`), and applies `res.content_rotation` inside `autoCropModalNow()` and Stash photo uploads.

3. **Top-Right Quick-Rotate (`↻`) Button on Every Photo (`src/app.js`, `src/style.css`)**
   - Added a crisp monochrome `.photo-tile-rotate` (`↻`) button in the top-right corner of every photo tile across Staged Photos (`#previewStrip`), Inspector `📷 Photos to Save` (with `position: relative` on `.insp-save-photo-thumb`), and Stash Detail Photo Gallery.
   - Implemented lossless `rotateStagedPhoto90()` (re-rendering from `origDataUrl` + `cropBox` when present, setting `manualCropped = true`) and `rotateStashPhoto90()` (persisting via `CC.mutateStashItemIfAlive` + cloud auto-sync).

4. **Global "Finish One-Time Setup" Banner Across All Tabs (`index.html`, `src/style.css`)**
   - Moved `#settingsSetupBanner` to the top of `<main>` above `<section id="view-scan">` so missing/invalid Gemini or Discogs keys remain visibly flagged across Scan, Stash, and Settings, with `#settingsSetupBanner:not(.hidden)` animated via `ssCardIn`.

5. **Loading Status Banner Above Modals & Immediate Onboarding Auto-Draft Busy Feedback (`src/style.css`, `src/app.js`)**
   - Raised `.global-status-banner` `z-index` from `78` to `99` (above Onboarding, Crop, and Lightbox overlays) so live progress and `✕ Cancel` stay crisp and clickable.
   - Updated `obAutoDraftTaste()` to immediately disable `#obBtnAutoDraft` (`⏳ Drafting Profile...`) and update `#obManualStatus` before the first `await`.

6. **Smart Auto-Draft Button State Across Step 5 & Settings #5 (`src/app.js`, `src/apis.js`)**
   - Added deterministic `getActiveLibraryDraftSig(profile)` and persisted `dnaDraftedLibrarySig` across `normalizeMusicLibraryProfile`, `taste_profile` outbox ops, Drive snapshot/pull merge, and JSON backup import/export.
   - Shared `syncAutoDraftButtonsState()` automatically manages all 4 states (No Library / Up to Date disabled `✅ Auto-Drafted` / Library Updated `🧠 Re-Draft Profile` / Ready to Draft) across imports, deletes, playlist toggles, and Taste textarea edits.

7. **Single-Photo Auto-Crop Spine Re-Slotting Fix (`src/app.js`)**
   - In `autoCropSingleStagedPhoto()`, when Gemini detects `res.role === 'spine'` on a photo not currently in `stagedSlots.spine`, updates `photo.detectedRole = 'spine'` and re-slots via `applyDetectedRolesToStagedSlots()` so the photo moves cleanly to the Spine bar without duplicating.
