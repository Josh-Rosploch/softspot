# Soft Spot v2.7.1 Changelog

**Release Date:** 2026-11-30  
**Scope:** Strictly inside `./v2.7.1/` (zero breaking storage changes — preserves `CrateCheckDB` and all `cratecheck_*` keys; `./v1.7/` through `./v2.7.0/` untouched).

---

## Fixes & Refinements

1. **Mandatory Free Setup, Left-Side Step Badges, Unified Banner & Locked Scanner Controls**
   - Removed `Skip to App` from Welcome Slide (`#obSlide0`) and replaced callout with clear free BYO-key setup copy keeping only **▶ Start Setup**.
   - Moved `[Optional]` / `[Required]` badges directly after the step number (`1. [Optional] ☁️ Google Cloud Sync`, etc.) in a left-aligned row across Steps 1–5.
   - Unified `#setupNotice` (Scan view) and `#settingsSetupBanner` (Settings view) via one shared missing-items message builder in `refreshNotice()`, and disabled/grayed out scanner capture, upload, manual/URL, pile-scan, and scan option controls until both Gemini & Discogs are configured and valid.

2. **Manual Crop Protection, Deletable AI Spines & On-Demand Auto-Crop Controls**
   - Tracked `photo.manualCropped`, `stagedSpineManual`, and `stagedSpineDismissed` so `runVisionOCR()` never overwrites user manual crops or resurrects deleted spines.
   - Added `cfg.autoExtractSpineFromCover` (default `false`, synced in `PREF_KEYS`) in Settings #1 General so full cover/J-card shots don't create unsolicited spine strips unless opted in.
   - Always rendered `×` delete on `.photo-gallery-spine` (even for AI-created spines when `stagedSlots.spine` is `null`).
   - Added per-photo **✨** auto-crop buttons (`autoCropSingleStagedPhoto`) and a batched **✨ Auto-Crop All** button (`autoCropAllStagedPhotosUI`) inside `#stagedSummary`.

3. **Deterministic Verification (Top-20 + Temperature 0 + Fixed Compare Panel + Barcode Highlighting)**
   - Set `temperature: 0` for all structured JSON Gemini requests (`expectJSON === true`) in `runGeminiRequest`.
   - Raised `VERIFY_INITIAL_LIMIT` from `15` to **`20`** (`Top-20 Fast Pass`), added explicit exact barcode (`+0.28`) & exact normalized catalog # (`+0.26`) scoring bonuses in `scoreDiscogsSearchCandidate()`, and enforced deterministic tie-breaking (`have` desc, release `id` asc).
   - Added `openCandidatesPanel()` (always shows and scrolls smoothly to `#candidatesCard`) for **✕ That's Wrong — Compare Finalists** and detective Compare buttons, clarified **🔎 Broaden Search (Also check pressings without matching Cat#/UPC)**, and auto-highlighted scanned barcodes (including spaced/hyphenated variants) & catalog #s in Pressing Notes.

4. **Smart `🔄 Re-check` Taste Gating, Live Music Preference & Full-Accordion Highlight**
   - Recorded `taste_profile_ts` (synced in `STASH_MERGE_FIELDS`) whenever a release is scored and disabled `#btnRecheckTaste` / `#sdBtnRecheckTaste` when `!hasTasteData()` or when nothing in the music library/Taste Profile changed since scoring (automatically re-enabling on edits or after errors).
   - Added `liveSharePct` & `LIVE RECORDINGS SHARE` classification to `CC.computeLibraryTasteFingerprint()` and `CC.formatTasteFingerprintForPrompt()`.
   - Updated `guideUserToSetting('taste')` to open, scroll to the top of, and highlight the entire `#accMusic` accordion card.

5. **Music Library Manager Rework**
   - Fixed platform override bug in `handleServiceFileImportChange()` by always passing `forcedServiceId: 'auto'` (using the selected platform strictly as `fallbackServiceId`).
   - Moved `#moreMusicServiceSelect` + `#svcExportGuideBox` to the top directly above the unified upload button.
   - Cleaned up service cards: removed redundant Add/Replace buttons, put the ON/OFF checkbox on the left next to service name/stats, put **🗑️ Delete** top-right, and added **☑️ Check All / ☐ Uncheck All** (`toggleAllServiceBuckets`) inside playlist dropdowns.

6. **Scroll Position Persistence Across Bottom Nav Tabs**
   - Preserved per-tab scroll positions (`viewScrollY`) across Scan, Stash, and Settings in `switchView()`.

7. **Voice Re-Grade 1-Line Guide**
   - Added a concise muted 1-line usage helper directly below the `🎤 AI Voice Re-Grade` row in both Inspector and Stash Detail.

8. **Economical `💰 Refresh Values` Button in Stash View**
   - Added `#btnStashRefreshPrices` directly inside the Stash view header and upgraded `CC.refreshAllStashPrices({ onlyStaleHours = 24 })` with `CC.getStashPriceRefreshPlan()` and `price_refreshed_at` tracking (skipping releases refreshed within 24h by default, with exact unique release count & estimated API calls).

9. **Google Cloud Sync Storage Breakdown**
   - Requested `size` in `listAppDataFiles()` (zero extra API calls), computed `cfg.googleStorageStats` safely after account verification, and rendered the monochrome storage breakdown readout in Settings #2.

10. **Social Link Preview Meta Tags & `og-preview.png`**
    - Added full Open Graph & Twitter Card meta tags to `index.html`, generated sharp monochrome `1200×630` `logo/og-preview.png`, and added `/logo/og-preview.png` to `sw.js`.
