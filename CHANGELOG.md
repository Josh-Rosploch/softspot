# Changelog — Soft Spot v2.6.0

## v2.6.0 (2026-11-29)

### Reliability, Security & Audit Hardening (C01–C12, H01–H02)
- **IDB & Cloud Sync Safety (C01–C05):**
  - `CC.idbPut` and `CC.idbDelete` now resolve strictly on `tx.oncomplete` (rejecting on `tx.onabort`/`tx.onerror`).
  - Bound every Google Drive pull, sync, secrets load, and wipe to an immutable `{ epoch, token }` session (`assertDriveSession`) so mid-sync sign-out or re-auth can never mix accounts or clear a newer token.
  - Added `q=trashed = false` and `incompleteSearch` guards to `listAppDataFiles`.
  - Restricted Drive compaction and deletion of old batches, snapshots, library files, and secrets files strictly to files verified readable in the current pull with zero `partialErrors`, reading snapshot state inside one single readonly transaction (`readDriveSnapshotState`).
  - Stripped incoming numeric `id` from remote Stash rows before folding by `sync_id`.
  - Added unique IDB pending-library token (`music_library_pending_v2`) + atomic `CC.updateMusicProfile` with monotonic `CC.nextEditTime` so mid-upload edits are never lost.
  - Re-reads live Stash + tombstones inside `commitLocalMutation` so stale edits never resurrect deleted items.
- **Security, Import & Photo Bounds (C06–C08, C12):**
  - Added `CC.safeExternalUrl()` (`http:`/`https:` only) across Discogs & Open-In links; replaced inline JS string interpolation of `sourceId`, `conflictId`, and `folderId` with `data-*` attributes + `Number(...)`.
  - Added ZIP IEEE CRC32 validation, declared-size checks, and safety caps (`32 MiB` input, `24 MiB` expanded, `2,000` entries, `100,000` CSV rows); `Replace` mode aborts cleanly if any file fails to parse.
  - Released temporary canvas buffers (`c.width = c.height = 0`), enforced `24 MiB` / `64 MP` photo limits, capped non-Raw edit copies to `3072px`, and released camera streams on `visibilitychange` and `pagehide`.
  - Neutralized spreadsheet formula injection (`=`, `+`, `-`, `@`) in `exportCSV`.
- **Service Worker & Discogs/Offline Hardening (C09–C11):**
  - Added `/* softspot-shell: 2.6.0 */` release markers to `src/style.css`, `src/apis.js`, and `src/app.js`; `sw.js` verifies markers and HTML version links before caching, avoids forced `skipWaiting()`, and registers with `{ updateViaCache: 'none' }`.
  - Made `reconcileDiscogsCollectionIntoStash` read & write inside one atomic transaction; reset `discogsUser`/folders when `discogsToken` changes; guarded `saveUnverifiedOffline` during edit mode and `stageSeq` races in `startEditStashItem`.
- **Gemini 429 Backoff, Timeouts & Bigger Recalibrate Batches (H01–H02):**
  - Added 60s `AbortController` timeout per Gemini attempt, capped transient/5xx retries at 4, added HTTP 429 `Retry-After` / 15s→30s→60s live countdown backoff (up to 3 retries), and immediately surfaced `SAFETY` blocks.
  - Increased Stash Recalibration batch size from 5 → **12 items per request** with a 1.5s inter-batch pause.
  - Removed the guesswork Gemini `/500` usage counter and Billing Mode dropdown; header pill now displays honest `Gemini: On` / `Gemini: Off`.

### New Features & UX Upgrades
- **Streamlined 4-Accordion Settings + Symmetrical Footer:** Removed Settings #5 (Rebuild Workflow & Workflow Tips) and Custom Google Client ID; upgraded Settings #1 to **Cloud Sync & Data** with Local Point-in-Time JSON/CSV Backups, **Re-run Setup Guide** + **How to Scan Tutorial** buttons, and a Danger Zone **Delete Everything & Start Fresh** wipe (local + Drive `appDataFolder`) with confirmation modal. Added an always-visible symmetrical `Privacy Policy · Terms of Service · Contact` footer bar.
- **Interactive "How to Scan" Quick Tutorial:** Crisp 3-slide monochrome modal covering Single Item, Pile / Shelf Scan, and Offline Queue & Stash, accessible via the subtle `?` button in Scan view and Settings #1.
- **Signed / Autographed Support (`✍️ Signed`):** Added `is_signed` across Scan, Inspector, Stash cards, Stash Detail (editable toggle), CSV export, and Drive sync. Gemini Vision & AI Grading detect visible autographs, document placement/legibility in `condition_note`, and treat signed + shrink-wrapped copies as **Signed / Resealed** (never auto-forcing `Mint (M)`).
- **Unified Auto-Detecting Music Library Uploader & Non-Collapsing Playlists:** Single primary **`📂 Upload Music Library (.zip or .csv)`** button auto-detects service per file across 19 platforms; only imported/added service cards appear and all cards are deletable; compact **`+ Export Guide / Add Service`** dropdown shows exact 4-step TuneMyMusic/Exportify instructions; expanded playlist lists stay open via persistent `expandedMusicServiceIds` state.
- **Clean Extensionless URLs & Clickable Logos:** Header logos link home cleanly (`switchView('scan')` in app, `<a href="./">` on legal pages), legal links use `./privacy` and `./terms`, and `sw.js` maps `/privacy` and `/terms` seamlessly.
