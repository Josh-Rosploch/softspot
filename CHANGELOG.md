# Soft Spot v2.7.0 Changelog

**Release Date:** 2026-11-30  
**Scope:** Strictly inside `./v2.7.0/` (zero breaking storage changes — preserves `CrateCheckDB` and all `cratecheck_*` keys; `./v1.7/` through `./v2.6.3/` untouched).

---

## Highlights & Upgrades

1. **Bulletproof Google Account Switching ("Switch Cleanly" Without Cross-Account Contamination)**
   - Added explicit `res?.status === 'account_mismatch'` handling in both **Onboarding Step 1** (`#obAccountMismatchBox`) and **Settings #2** (`#googleAccountMismatchBox`) — never shows a false `✅ Connected` or `Welcome Back` card on mismatch.
   - Added `CC.wipeLocalForAccountSwitch(newEmail)` and `googleSwitchCleanlyToNewAccount()` to wipe ONLY local browser storage/IDB cache (never touching the previous account's Google Drive backup), preserve the new OAuth session, bind `<newEmail>`, and pull `<newEmail>`'s cloud profile fresh.
   - Kept **↩️ Reconnect `<previousEmail>`** in both places and **📦 Copy Local Profile into `<newEmail>`** (with explicit confirmation warning) in Settings #2.

2. **5-Step Setup Wizard + Clean Welcome Back + Enforced First-Run Setup**
   - `finishOnboardingWizard()` now persists `ONBOARDING_DONE_KEY` ONLY once both Gemini and Discogs are verified; skipping with missing keys re-opens Setup on refresh, and tapping **Search & Verify** without credentials jumps directly into Onboarding Step 2 (Gemini) or Step 3 (Discogs).
   - Hid redundant `#obStep1NextBtn` on Step 1 whenever `#obWelcomeBackBox` is visible.
   - Split Step 4 into **Step 4 of 5: `4. 📚 Import Music Library`** and **Step 5 of 5: `5. 🎧 Your Taste Profile`** with a single unified editable `#obTasteDna` textarea, prominent **🧠 Auto-Draft Profile from Imported Tracks** button when tracks exist, and always-visible **✨ Expand with AI** + **↩️ Edit Raw Notes**.
   - Added `.ob-subcard-title` styling so all Setup Wizard & How-to-Scan Tutorial subheaders render crisp and bold.

3. **Goldmine & Official Discogs Grading Engine + Promo/Import Detection + Side-Aware Play-Test Checklist**
   - Upgraded `runVisionOCR`, `gradeCurrentPhotosOnDemand`, and `regradeWithAI` with official Goldmine + Discogs standards: no age sliding scale, conservative lower-grade tie-break, Sealed ≠ Auto-Mint sleeve (`"Sealed — inner media uninspected."`), cut-out & cover promo stamp `VG+` ceiling, standard replaceable CD jewel cases excluded from `sleeve_condition`, True Promo vs. Designate Promo & Import/Obi detection, and `"Visually graded only (not play-tested)."` honesty.
   - Added zero-API-call side-aware **🎧 Play-Test / Playback** checklist (`Not Play-Tested` | `Plays Clean` | `Has Issues`, Vinyl/Cassette side selector, format-specific flaw checkboxes) in both Inspector and Stash Detail, persisted in `playback_status`, `playback_issues`, and `playback_side` (also synced via `STASH_MERGE_FIELDS`), with deterministic condition-note sync and Goldmine media grade capping (`Fair (F)` / `Good Plus (G+)` / `Very Good (VG)`).

4. **Deterministic Spine Orientation + `↻ 180°` Flip + Unfolded J-Card Awareness**
   - Replaced degree guessing with explicit `spine_text_direction` (`left_to_right`, `right_to_left`, `bottom_to_top`, `top_to_bottom`) mapped deterministically via `spineTextDirectionToDeg` across `autoCropImageWithGemini`, `autoCropStagedPhotosNow`, and `runVisionOCR`.
   - Added a true 180° **`↻ 180°`** flip button next to `↻ 90°` on spine bars in both Scanner and Stash Detail.
   - Taught `runVisionOCR` and `gradeCurrentPhotosOnDemand` to recognize flat/unfolded cassette J-cards as valid sleeves (`has_case_or_insert: true`, accurate spine strip crop, never `"No Cover"`).

5. **Top Pressing Notes + Highlighted AI Verification Clues**
   - Variant Detective now returns `cited_notes_phrases` alongside `visual_proof`.
   - Moved collapsible **🔎 View Pressing Notes & Matched Clues** (`#inspNotesDetails`) to the top of Inspector with AI Visual Proof bullets, `<mark class="clue-highlight">` highlights in Pressing Notes, and a quick **✕ That's Wrong — Compare Finalists** button.

6. **Taste & Context Refinements**
   - Added **🔄 Re-check** inside the `🎧 Taste & Context` header in both Inspector and Stash Detail.
   - Eliminated duplicate setup cards in `#tasteLocalBadges` when no Taste data exists yet.
   - Updated `buildTasteEvaluationPrompt()` so Gemini never references a written Taste Profile when `tasteDna` is blank and only imported music libraries exist.

7. **Clickable Unverified Discogs Save Button & Balanced Inspector Bottom Row**
   - Kept `#btnSaveBoth` clickable as **`🔗 Verify Discogs in Settings to Enable Save →`** (`btn-secondary`) routing directly to Settings when Discogs isn't verified yet.
   - Consolidated Inspector bottom links into one balanced `.insp-bottom-row` (`⚖️ Compare N Finalists` | `🔗 Paste URL / ID` | `🌐 Discogs Search ↗`).

8. **Smart Custom Discogs Auto-Folder Routing**
   - Upgraded Target Discogs Folder with **Auto-Match by Format**, **Artist**, **Decade**, **Primary Genre**, and **Custom Rule (AI Folder Router)** (`#cfgDiscogsCustomFolderRule`, synced in `PREF_KEYS`), with automatic Discogs folder creation via `CC.ensureDiscogsTargetFolder`.

9. **Release Hygiene**
   - Bumped all version references, cache keys (`|v270`), release markers (`/* softspot-shell: 2.7.0 */`), `sw.js` (`SHELL_VERSION = '2.7.0'`), `privacy.html`, `terms.html`, and `README.md`.
