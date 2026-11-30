/* softspot-shell: 2.7.4 */
(() => {
  'use strict';
  const CC = window.CC;
  const { cfg, esc, norm, normFull, similarity, formatMoney, formatMoneyWithUsd, toApproxUsd, MEDIA_GRADES, SLEEVE_GRADES } = CC;

  // Dynamic PWA Manifest (official PNG icon suite with inline SVG fallback)
  (function injectManifest() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" fill="#121212"/><rect x="26" y="48" width="140" height="96" fill="#f3f3f3"/><circle cx="68" cy="96" r="18" fill="#0a0a0a"/><circle cx="124" cy="96" r="18" fill="#0a0a0a"/><rect x="64" y="122" width="64" height="14" fill="#0a0a0a"/></svg>`;
    const icon192 = new URL('logo/icon-192.png', location.href).href;
    const icon512 = new URL('logo/icon-512.png', location.href).href;
    const iconMaskable = new URL('logo/icon-512-maskable.png', location.href).href;
    const m = {
      name: 'Soft Spot — Media Scanner',
      short_name: 'Soft Spot',
      start_url: CC.APP_URL,
      display: 'standalone',
      background_color: '#0a0a0a',
      theme_color: '#0a0a0a',
      icons: [
        { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: iconMaskable, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        { src: 'data:image/svg+xml;base64,' + btoa(svg), sizes: '192x192', type: 'image/svg+xml', purpose: 'any' }
      ]
    };
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/json' }));
    document.head.appendChild(link);
  })();

  const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  const VOICE_BTN_FIRST = '🎤 AI Voice Grade';
  const VOICE_BTN_IDLE = '🎤 AI Voice Re-Grade';
  const MAX_SCAN_PHOTOS = 10;
  const MAX_PILE_PHOTOS = 10;
  const VERIFY_INITIAL_LIMIT = 20;
  const VERIFY_DEEP_BATCH = 25;
  const PENDING_DISCOGS_KEY = 'cratecheck_pending_discogs_v1';
  const STASH_SORT_KEY = 'cratecheck_stash_sort_v1';
  const ONBOARDING_DONE_KEY = 'cratecheck_onboarding_done_v1';
  const THEME_KEY = 'cratecheck_theme_v1';
  const TASTE_CACHE_VER = 'v274';
  const RAW_EXT_RX = /\.(arw|dng|cr2|cr3|nef|nrw|orf|raf|rw2|pef|srw|raw)$/i;
  const RAW_MIME_RX = /(raw|x-sony-arw|x-canon-cr2|x-nikon-nef|x-adobe-dng)/i;
  const MAX_PHOTO_BYTES = 24 * 1024 * 1024;
  const MAX_PHOTO_PIXELS = 64 * 1000 * 1000;

  let scanInFlight = false;
  let userMarkedLooseMedia = false;
  let isDraftingTasteNow = false;
  let spotifyProfile = null;
  let pendingSvcUpload = { serviceId: 'spotify', mode: 'add' };
  let obSelectedServiceId = 'spotify';
  let activeMusicGuideServiceId = '';
  const expandedMusicServiceIds = new Set();
  const autoSaveFieldTimers = {};
  let tasteAutoSaveTimer = null;
  let discogsCollectionIndex = null;
  let stashCache = [];
  let currentView = 'scan';
  let scanMode = 'single';
  let activeFormat = 'Auto';
  let activeOtherFormat = '';
  let activeStashFilter = 'all';
  let activeStashOtherFormat = '';
  let activeDiscogsFolderFilter = null;
  let activeStashView = 'list';
  let activeStashSort = (() => {
    try { return localStorage.getItem(STASH_SORT_KEY) || 'newest'; } catch (_) { return 'newest'; }
  })();
  let frankenState = null;
  let lastQuietFocusPullAt = 0;
  const hydratingStashIds = new Set();
  const autoHydrateAttemptedIds = new Set();
  let googleSyncInFlight = false;
  let googleSyncPromise = null;
  let obDriveConnecting = false;
  let googleAutoSyncTimer = null;
  let cloudFollowupNeeded = false;
  let cloudAccountMismatch = null;
  let cloudEmptyAwaitingPublish = false;
  let hasRemoteCloudSecrets = false;
  let scanManualSealed = false;
  let scanManualSigned = false;
  let tutCurrentSlide = 0;
  let broadSearchPending = false;
  let lastSearchContext = null;
  let showEliminatedCandidates = false;
  let obCurrentStep = 0;
  let obGeminiVerified = false;
  let obDiscogsVerified = false;
  const activeGuardedButtons = new WeakSet();
  const activeGuardedKeys = new Set();
  let activeDiscogsRefreshPromise = null;
  let activeDiscogsRefreshAccount = '';
  const DISCOGS_FRESH_MS = 5 * 60 * 1000;

  let stagedPhotos = [];
  let stagedSlots = { front: null, back: null, spine: null, extras: [] };
  let stagedSpineThumbUrl = '';
  let stagedSpineSourceUrl = '';
  let stagedSpineFlipped = false;
  let stagedSpineManual = false;
  let stagedSpineDismissed = false;
  const viewScrollY = { scan: 0, stash: 0, settings: 0 };
  let stashPhotoManagerOpen = false;
  let stashAddPhotoMenuOpen = false;
  let stagedUpc = '';
  let camIgnoredUpc = '';
  let camIgnoredUpcMisses = 0;
  let camOpenSeq = 0;
  let camReplaceSlotOnMax = false;
  let inspectSeq = 0;
  let stageSeq = 0;
  let batchAutoCropCancelled = false;
  let activeFolderMoveConflict = null;
  let currentExtracted = null;
  let currentCandidates = [];
  let visibleCandidateIds = null;
  let detectiveDiffs = {};
  let detectivePickId = null;
  let detectiveEliminatedIds = new Set();
  let detectiveInspectedIds = new Set();
  let detectiveInspectedCount = 0;
  let priorBestVerdict = null;
  let deepSearchCancelled = false;
  let recalibratingStash = false;
  let recalibrateProgressText = '';
  let rescoringStashItemId = null;
  const activeDiscogsSaves = new Set();
  let currentInspected = null;
  let activeStashItem = null;
  let editingStashItem = null;

  // Pile Scan + Interactive Zoom/Pan + Non-Blocking Price Fill state
  let pilePhotos = [];
  let activePilePhotoIdx = 0;
  let pileResults = [];
  let activePileIdx = null;
  let pileRunId = 0;
  let pileBatchPriceRunning = false;
  let pileZoomInline = null;
  let pileZoomFs = null;

  // Audio + Platform Menu state
  const tasteCache = new Map();
  let activeTrackBtnKey = '';
  let activePlaybackKey = '';
  let activeClipState = 'idle'; // 'idle' | 'loading' | 'playing' | 'paused'
  let activeDirectYoutubeUrl = '';
  let activePlatforms = null;
  let activeFallbackClip = null;
  let scanRunId = 0;
  let clipReqId = 0;

  // Camera / Lightbox / Voice state
  let camMode = 'single';
  let camStream = null;
  let camImageCapture = null;
  let camCapturing = false;
  let camFocusTimer = null;
  let camUpcRaf = null;
  let camTorchOn = false;
  let camRearDevices = [];
  let camActiveDeviceId = '';
  let camZoomMin = 1;
  let camZoomWideOn = false;
  let camPeakingOn = false;
  let camPeakRaf = null;
  let camPeakLastTs = 0;
  let camPeakOffscreen = null;
  let camPeakW = 0;
  let camPeakH = 0;
  let camPeakGray = null;
  let camPeakOutImg = null;
  let camPeakOutU32 = null;
  let lbPhotos = [];
  let lbIdx = 0;
  let lbTouchX = 0;

  let activeRecognition = null;
  let voiceWantListening = false;
  let voiceTranscriptFinal = '';
  let voiceTranscriptInterim = '';
  let voiceContext = null;
  let pendingVoiceRetry = null;

  // ==================== UI HELPERS & CANCELLABLE STATUS ====================
  function aiEngineLabel() {
    return `Gemini (${cfg.geminiModel || 'Cloud'})`;
  }

  function toast(msg, ms = 2800) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), ms);
  }

  function renderBanner(el, text, show, cancellable) {
    if (!el) return;
    if (!show) { el.classList.remove('show', 'is-cancellable'); return; }
    el.classList.toggle('is-cancellable', Boolean(cancellable));
    if (!el.querySelector('.banner-text')) {
      el.innerHTML = `
        <div class="spinner"></div>
        <div class="banner-text" style="flex:1; font-size:0.84rem;"></div>
        <button type="button" class="btn btn-danger btn-sm banner-cancel hidden" style="min-height:32px; padding:4px 10px;" onclick="cancelActiveAI()">✕ Cancel</button>
      `;
    }
    const textEl = el.querySelector('.banner-text');
    const cancelBtn = el.querySelector('.banner-cancel');
    if (textEl) textEl.textContent = text;
    if (cancelBtn) cancelBtn.classList.toggle('hidden', !cancellable);
    el.classList.add('show');
  }

  function setStatus(text, show = true, opts = {}) {
    const cancellable = Boolean(opts?.cancellable);
    const isShowing = Boolean(show);
    renderBanner(document.getElementById('globalStatusBanner'), text, isShowing, cancellable);
    document.body.classList.toggle('has-status', isShowing);
  }

  function syncStagedPhotosCompat() {
    const arr = [];
    if (stagedSlots.front) arr.push(stagedSlots.front);
    if (stagedSlots.back) arr.push(stagedSlots.back);
    if (stagedSlots.spine) arr.push(stagedSlots.spine);
    if (Array.isArray(stagedSlots.extras)) {
      stagedSlots.extras.forEach(p => { if (p) arr.push(p); });
    }
    stagedPhotos = arr;
    return arr;
  }

  // Reusable global async button spam-protection guard
  async function runButtonGuarded(btnOrId, busyLabel, asyncFn, onDone = null) {
    const btn = typeof btnOrId === 'string' ? document.getElementById(btnOrId) : btnOrId;
    const key = typeof btnOrId === 'string' ? `id:${btnOrId}` : '';
    if (btn && activeGuardedButtons.has(btn)) return null;
    if (key && activeGuardedKeys.has(key)) return null;
    if (btn) activeGuardedButtons.add(btn);
    if (key) activeGuardedKeys.add(key);

    const prevText = btn ? btn.textContent : '';
    const prevDisabled = btn ? btn.disabled : false;
    if (btn) {
      btn.disabled = true;
      if (busyLabel) btn.textContent = busyLabel;
    }
    try {
      return await asyncFn();
    } finally {
      if (btn) {
        activeGuardedButtons.delete(btn);
        if (busyLabel && btn.textContent === busyLabel) {
          btn.textContent = prevText;
        }
        if (typeof onDone !== 'function') {
          btn.disabled = prevDisabled;
        }
      }
      if (key) activeGuardedKeys.delete(key);
      if (typeof onDone === 'function') {
        try { onDone(); } catch (_) {}
      }
    }
  }

  function formatPhotoRoleLabel(role, slotKey = 'extra', extraIdx = 0) {
    const r = String(role || '').trim().toLowerCase();
    if (r === 'front') return 'FRONT';
    if (r === 'back') return 'BACK';
    if (r === 'spine') return 'SPINE';
    if (r === 'label_a') return 'LABEL A';
    if (r === 'label_b') return 'LABEL B';
    if (r === 'disc') return 'DISC';
    if (slotKey === 'front') return 'FRONT';
    if (slotKey === 'back') return 'BACK';
    if (slotKey === 'spine') return 'SPINE';
    return extraIdx > 0 ? `EXTRA ${extraIdx + 1}` : 'EXTRA';
  }

  function formatPhotoRoleTag(role, slotKey = 'extra', extraIdx = 0) {
    const r = String(role || '').trim().toLowerCase();
    if (r === 'front') return '[Front]';
    if (r === 'back') return '[Back]';
    if (r === 'spine') return '[Spine]';
    if (r === 'label_a') return '[Label A]';
    if (r === 'label_b') return '[Label B]';
    if (r === 'disc') return '[Disc]';
    if (slotKey === 'front') return '[Front]';
    if (slotKey === 'back') return '[Back]';
    if (slotKey === 'spine') return '[Spine]';
    return `[Extra ${Math.max(1, extraIdx + 1)}]`;
  }

  function getStagedSlotEntries() {
    const out = [];
    if (stagedSlots.front) {
      const p = stagedSlots.front;
      out.push({ slotKey: 'front', extraIdx: -1, label: formatPhotoRoleLabel(p.detectedRole, 'front', -1), tag: formatPhotoRoleTag(p.detectedRole, 'front', -1), photo: p });
    }
    if (stagedSlots.back) {
      const p = stagedSlots.back;
      out.push({ slotKey: 'back', extraIdx: -1, label: formatPhotoRoleLabel(p.detectedRole, 'back', -1), tag: formatPhotoRoleTag(p.detectedRole, 'back', -1), photo: p });
    }
    if (stagedSlots.spine) {
      const p = stagedSlots.spine;
      out.push({ slotKey: 'spine', extraIdx: -1, label: 'SPINE', tag: '[Spine]', photo: p });
    }
    (stagedSlots.extras || []).forEach((p, i) => {
      if (p) {
        out.push({
          slotKey: 'extra',
          extraIdx: i,
          label: formatPhotoRoleLabel(p.detectedRole, 'extra', i),
          tag: formatPhotoRoleTag(p.detectedRole, 'extra', i),
          photo: p
        });
      }
    });
    return out;
  }

  function getStagedPhotoCount() {
    return (stagedSlots.front ? 1 : 0) + (stagedSlots.back ? 1 : 0) + (stagedSlots.spine ? 1 : 0) + (stagedSlots.extras || []).filter(Boolean).length;
  }

  // Square-first staging: NEVER place an unconfirmed photo into the horizontal spine slot initially.
  // Photos render as square tiles until Gemini confirms role === 'spine' or the user explicitly crops as a spine.
  function assignPhotoToFirstEmptySlot(pair) {
    if (!stagedSlots.front) {
      if (!pair.detectedRole) pair.detectedRole = 'front';
      stagedSlots.front = pair;
      syncStagedPhotosCompat();
      return { slotKey: 'front', extraIdx: -1 };
    }
    if (!stagedSlots.back) {
      if (!pair.detectedRole) pair.detectedRole = 'back';
      stagedSlots.back = pair;
      syncStagedPhotosCompat();
      return { slotKey: 'back', extraIdx: -1 };
    }
    if (!pair.detectedRole && activeFormat === 'Vinyl') {
      const hasA = (stagedSlots.extras || []).some(p => p?.detectedRole === 'label_a');
      const hasB = (stagedSlots.extras || []).some(p => p?.detectedRole === 'label_b');
      if (!hasA) pair.detectedRole = 'label_a';
      else if (!hasB) pair.detectedRole = 'label_b';
    }
    stagedSlots.extras.push(pair);
    const eIdx = stagedSlots.extras.length - 1;
    syncStagedPhotosCompat();
    return { slotKey: 'extra', extraIdx: eIdx };
  }

  function getStagedSlotPhoto(slotKey, extraIdx = -1) {
    if (slotKey === 'front') return stagedSlots.front;
    if (slotKey === 'back') return stagedSlots.back;
    if (slotKey === 'spine') return stagedSlots.spine;
    if (slotKey === 'extra') return (stagedSlots.extras || [])[extraIdx] || null;
    return null;
  }

  function isOwnedByActiveDiscogsAccount(itemOrAccount) {
    const curAcct = String(cfg.discogsUser || '').trim().toLowerCase();
    const rawOwner = typeof itemOrAccount === 'string'
      ? itemOrAccount
      : (itemOrAccount?.discogs_account ?? itemOrAccount?.account ?? '');
    const ownerAcct = String(rawOwner || '').trim().toLowerCase();
    if (!ownerAcct) return true;
    if (!curAcct) return false;
    return ownerAcct === curAcct;
  }

  function isUnresolvedDriveRef(src) {
    return String(src || '').trim().startsWith('gdrive:');
  }

  function renderPhotoImgOrPlaceholder(src, cls = '', extraAttrs = '') {
    const s = String(src || '').trim();
    if (isUnresolvedDriveRef(s)) {
      return `<div class="photo-unresolved-ph ${cls}" title="Photo stored in Google Cloud Sync — tap Sync with Cloud to download"><span>☁️</span><span>Sync Cloud</span></div>`;
    }
    return `<img ${cls ? `class="${cls}" ` : ''}src="${esc(s)}" ${extraAttrs} />`;
  }

  window.cancelActiveAI = () => {
    deepSearchCancelled = true;
    recalibratingStash = false;
    batchAutoCropCancelled = true;
    CC.cancelAI();
    CC.cancelDiscogsEnrich();
    CC.cancelStashPriceRefresh();
    setStatus('', false);
    toast('Cancelled');
  };

  function getEffectiveScanFormat() {
    if (activeFormat === 'Other') return activeOtherFormat || 'Other';
    return activeFormat || 'Auto';
  }

  function setSelectFormatValue(selectId, fmt) {
    const sel = document.getElementById(selectId);
    const val = String(fmt || '').trim();
    if (!sel || !val || val === 'Auto' || val === 'Other' || val === 'Unknown') return;
    let found = Array.from(sel.options).some(o => o.value === val);
    if (!found) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = val;
      sel.appendChild(opt);
    }
    sel.value = val;
  }

  window.onOtherFormatChange = (val) => {
    activeOtherFormat = String(val || '').trim();
    if (activeOtherFormat) setSelectFormatValue('fFormat', activeOtherFormat);
    const otherBtn = document.querySelector('#formatSeg .seg-btn[data-fmt="Other"]');
    if (otherBtn) {
      otherBtn.textContent = activeOtherFormat ? `${activeOtherFormat.split(/[\s-]/)[0]} ▾` : 'Other ▾';
    }
  };

  window.onStashOtherFormatChange = (val) => {
    activeStashOtherFormat = String(val || '').trim();
    renderStash();
  };

  function applyThemeToDom(mode = 'dark') {
    const normalized = mode === 'light' ? 'light' : 'dark';
    if (normalized === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try { localStorage.setItem(THEME_KEY, normalized); } catch (_) {}
    const mt = document.getElementById('metaThemeColor');
    if (mt) mt.setAttribute('content', normalized === 'light' ? '#f5f5f5' : '#0a0a0a');
    const qBtn = document.getElementById('themeQuickBtn');
    if (qBtn) {
      qBtn.textContent = normalized === 'light' ? '🌙' : '☀️';
      qBtn.title = normalized === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode';
    }
    const bDark = document.getElementById('btnThemeDark');
    const bLight = document.getElementById('btnThemeLight');
    if (bDark) bDark.classList.toggle('active', normalized === 'dark');
    if (bLight) bLight.classList.toggle('active', normalized === 'light');
  }

  window.setAppTheme = (mode) => {
    const normalized = mode === 'light' ? 'light' : 'dark';
    const changed = (cfg.theme || 'dark') !== normalized;
    cfg.theme = normalized;
    applyThemeToDom(normalized);
    CC.persistCfg(changed);
    if (changed) {
      const prefKeys = CC.PREF_KEYS || ['theme'];
      const outPrefs = { cfgUpdatedAt: Number(cfg.cfgUpdatedAt || Date.now()) };
      prefKeys.forEach(k => { outPrefs[k] = cfg[k]; });
      CC.commitLocalMutation({ extraOps: [{ type: 'prefs', prefs: outPrefs }], queueOutbox: true }).then(() => {
        updateCloudUI();
        scheduleGoogleAutoSync();
      }).catch(() => {});
    }
  };

  window.toggleAppTheme = () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    setAppTheme(cur === 'light' ? 'dark' : 'light');
  };

  function formatCompactTokens(n) {
    const val = Math.max(0, Number(n || 0) || 0);
    if (val >= 1000000) return `${(val / 1000000).toFixed(2)}M`;
    if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
    return String(Math.round(val));
  }

  function isDeviceOffline() {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  }

  function updateAiPillUI(count = CC.getGeminiRateCount()) {
    const hAi = document.getElementById('aiPill');
    const aiOk = CC.isAiReady();
    if (!hAi) return;
    if (!aiOk) {
      hAi.textContent = 'Gemini API: Off';
      hAi.className = 'pill warn';
      hAi.title = 'Add your Gemini API Key in Settings #3';
      return;
    }
    if (cfg.geminiKeyInvalid) {
      hAi.textContent = 'Gemini API: Invalid';
      hAi.className = 'pill err';
      hAi.title = 'Invalid Gemini API key — tap to update in Settings #3';
      return;
    }
    const n = Number(count) || 0;
    if (cfg.geminiPaidTier) {
      hAi.textContent = `Gemini API ${n}/m`;
      hAi.className = 'pill ok';
      hAi.title = `Gemini Paid Tier (${cfg.geminiModel}) · ${n} request(s) in the last 60s`;
    } else {
      hAi.textContent = `Gemini API ${n}/15`;
      hAi.className = 'pill ' + (n >= 14 ? 'err' : n >= 11 ? 'warn' : 'ok');
      hAi.title = `Gemini Free Tier (${cfg.geminiModel}) · ${n}/15 requests in the last 60s`;
    }
  }

  window.onToggleFetchVg = (checked) => {
    if (cfg.discogsSellerEnabled === false) {
      updateVgSellerUI();
      toast('Enable free Discogs Seller Settings first, then tap ↻ Recheck', 3800);
      return;
    }
    const val = Boolean(checked);
    const el1 = document.getElementById('cfgFetchVg');
    const el2 = document.getElementById('cfgFetchVgGeneral');
    if (el1) el1.checked = val;
    if (el2) el2.checked = val;
    autoSavePreference('discogs');
  };

  function updateVgSellerUI() {
    const el1 = document.getElementById('cfgFetchVg');
    const el2 = document.getElementById('cfgFetchVgGeneral');
    const h1 = document.getElementById('vgSellerHintGeneral');
    const h2 = document.getElementById('vgSellerHintDiscogs');
    const sellerDisabled = cfg.discogsSellerEnabled === false;
    const checkedVal = sellerDisabled ? false : cfg.fetchVgSuggestions === true;
    [el1, el2].forEach(el => {
      if (!el) return;
      el.checked = checkedVal;
      el.disabled = sellerDisabled;
    });
    const hintHtml = sellerDisabled
      ? `Enable free <a href="https://www.discogs.com/settings/seller/" target="_blank" rel="noopener" style="color:var(--accent-text); font-weight:700;">Discogs Seller Settings ↗</a> to unlock VG+ estimates, then tap <strong>↻ Recheck</strong>.`
      : (cfg.discogsSellerEnabled === true
        ? `✅ Discogs Seller Settings active — adds +1 API call per single scan for VG+ price suggestions.`
        : `Free to enable in <a href="https://www.discogs.com/settings/seller/" target="_blank" rel="noopener" style="color:var(--accent-text); font-weight:700;">Discogs Seller Settings ↗</a> (no fees or listings required; adds +1 API call per scan).`);
    [h1, h2].forEach(h => { if (h) h.innerHTML = hintHtml; });
  }

  window.recheckDiscogsSellerSettingsUI = async () => {
    if (!String(cfg.discogsToken || '').trim() || !String(cfg.discogsUser || '').trim()) {
      toast('Verify your Discogs account first', 3000);
      return;
    }
    if (isDeviceOffline()) {
      toast('Could not reach Discogs — you appear to be offline.', 3200);
      return;
    }
    setStatus('Checking Discogs Seller Settings...', true);
    const res = await CC.probeDiscogsSellerSettings();
    setStatus('', false);
    updateVgSellerUI();
    if (res.enabled === true) {
      toast('✅ Discogs Seller Settings active — VG+ price suggestions unlocked!', 3600);
    } else if (res.enabled === false) {
      toast('Seller Settings not enabled yet — enable free at discogs.com/settings/seller/ then tap ↻ Recheck', 4600);
    } else {
      toast('Could not check Seller Settings right now — try again in a moment', 3400);
    }
  };

  window.refreshAllStashPricesUI = async () => runButtonGuarded('refreshAllStashPrices', '⏳ Refreshing...', async () => {
    if (!String(cfg.discogsToken || '').trim() || !String(cfg.discogsUser || '').trim() || cfg.discogsTokenInvalid) {
      toast('Verify your Discogs account first');
      return;
    }
    if (isDeviceOffline()) {
      toast('Could not reach Discogs — you appear to be offline.', 3200);
      return;
    }
    const plan = CC.getStashPriceRefreshPlan(stashCache, { onlyStaleHours: 24 });
    if (!plan.totalUnique) {
      toast('No Discogs-linked items in your Stash yet', 3000);
      return;
    }
    let forceAll = false;
    if (plan.staleCount > 0) {
      const freshNote = plan.freshCount > 0
        ? ` (${plan.freshCount} already refreshed within 24h will be skipped.)`
        : '';
      if (!confirm(`Refresh Discogs values for ${plan.staleCount} stale release${plan.staleCount === 1 ? '' : 's'} (~${plan.estimatedStaleCalls} API call${plan.estimatedStaleCalls === 1 ? '' : 's'})?${freshNote}\n\nPhotos, grades, and notes will not be touched.`)) {
        return;
      }
    } else {
      if (!confirm(`All ${plan.totalUnique} Discogs release${plan.totalUnique === 1 ? '' : 's'} in your Stash were refreshed within the last 24 hours.\n\nForce-refresh all ${plan.totalUnique} anyway (~${plan.estimatedAllCalls} API calls)?`)) {
        return;
      }
      forceAll = true;
    }

    const setRefreshBtnsBusy = (busy) => {
      const b1 = document.getElementById('btnRefreshAllStashPrices');
      const b2 = document.getElementById('btnStashRefreshPrices');
      if (b1) { b1.disabled = busy; b1.textContent = busy ? '⏳ Refreshing...' : '💰 Refresh All Stash Values'; }
      if (b2) { b2.disabled = busy; b2.textContent = busy ? '⏳ Refreshing...' : '💰 Refresh Values'; }
    };
    setRefreshBtnsBusy(true);
    try {
      const res = await CC.refreshAllStashPrices({
        onlyStaleHours: forceAll ? 0 : 24,
        force: forceAll,
        onItemUpdated: async () => {
          await loadStashCache();
          if (currentView === 'stash') renderStash();
        }
      });
      await loadStashCache();
      renderStash();
      updateVgSellerUI();
      updateCloudUI();
      if (res.updatedRows > 0) scheduleGoogleAutoSync();
      setStatus('', false);
      if (res.cancelled) {
        toast(`Stopped — refreshed ${res.refreshedReleases}/${res.totalTargets} release(s)`, 3800);
      } else if (res.vgBlockedNotice) {
        toast(`💰 Refreshed ${res.refreshedReleases} release(s) · VG+ skipped (enable Discogs Seller Settings)`, 4600);
      } else {
        const skipNote = res.skippedFreshReleases > 0 ? ` · ${res.skippedFreshReleases} fresh skipped` : '';
        toast(`💰 Refreshed ${res.refreshedReleases} release(s) (${res.updatedRows} row${res.updatedRows === 1 ? '' : 's'} updated${skipNote})!`, 4000);
      }
    } catch (err) {
      setStatus('', false);
      toast('Refresh failed: ' + (err?.message || 'Error'), 4600);
    } finally {
      setRefreshBtnsBusy(false);
    }
  });

  function handleAuthStateChange(kind) {
    if (kind === 'discogs_invalid') {
      populateFolders();
      updateDiscogsCollectionUI();
      updateVgSellerUI();
      const badge = document.getElementById('discogsUserBadge');
      if (badge) {
        badge.style.color = 'var(--red-text)';
        badge.textContent = '❌ Invalid or revoked token — generate a new Personal Access Token';
      }
      refreshNotice();
    } else if (kind === 'gemini_invalid') {
      const badge = document.getElementById('aiStatusBadge');
      if (badge) {
        badge.style.color = 'var(--red-text)';
        badge.textContent = '❌ Invalid Gemini API key — paste a valid key from Google AI Studio';
      }
      refreshNotice();
    } else {
      updateVgSellerUI();
      refreshNotice();
    }
  }

  window.pasteIntoField = async (inputId, onAfterPaste) => {
    const el = document.getElementById(inputId);
    if (!el) return;
    try {
      if (!navigator.clipboard?.readText) throw new Error('Clipboard API unavailable');
      const txt = (await navigator.clipboard.readText() || '').trim();
      if (!txt) {
        toast('Clipboard is empty', 2200);
        return;
      }
      el.value = txt;
      try { el.focus({ preventScroll: true }); } catch (_) {}
      if (typeof onAfterPaste === 'function') onAfterPaste();
      toast('📋 Pasted!', 1600);
    } catch (_) {
      try { el.focus({ preventScroll: true }); } catch (__) {}
      toast('Clipboard blocked — long-press or Ctrl+V to paste', 3200);
    }
  };

  function updateThresholdCurrencyLabel() {
    const code = CC.getDisplayCurrency();
    const sym = CC.getCurrencySymbol(code);
    const lbl = document.getElementById('cfgThresholdLabel');
    if (lbl) lbl.textContent = 'High-Value Alert';
    const pref = document.getElementById('thresholdCurrencyPrefix');
    if (pref) pref.textContent = sym;
  }

  window.onDisplayCurrencyChange = (code) => {
    cfg.displayCurrency = CC.CURRENCY_SYMBOLS[String(code || '').toUpperCase()] ? String(code).toUpperCase() : 'USD';
    updateThresholdCurrencyLabel();
    saveSettings(true, 'discogs');
    if (currentView === 'stash') renderStash();
    if (activeStashItem?.id && !document.getElementById('stashDetailModal')?.classList.contains('hidden')) {
      openStashDetail(activeStashItem.id, true);
    }
    if (currentInspected && !document.getElementById('inspectorCard')?.classList.contains('hidden')) {
      renderInspector(currentInspected, Boolean(currentInspected.discogs_id));
    }
    toast(`Currency set to ${cfg.displayCurrency} (${CC.getCurrencySymbol(cfg.displayCurrency)})`, 1800);
  };

  window.guideUserToSetting = (which = 'gemini') => {
    const map = {
      general: { accId: 'accGeneral', fieldId: 'cfgDisplayCurrency', highlightAcc: false },
      gemini: { accId: 'accAi', fieldId: 'cfgGeminiKey', highlightAcc: false },
      discogs: { accId: 'accDiscogs', fieldId: 'cfgDiscogsToken', highlightAcc: false },
      taste: { accId: 'accMusic', fieldId: null, highlightAcc: true },
      cloud: { accId: 'accCloud', fieldId: 'btnGoogleSignIn', highlightAcc: false }
    };
    const target = map[which] || map.gemini;
    switchView('settings');
    const acc = document.getElementById(target.accId);
    if (acc) acc.open = true;
    const highlightEl = target.highlightAcc ? acc : (document.getElementById(target.fieldId) || acc);
    if (highlightEl) {
      setTimeout(() => {
        try {
          highlightEl.scrollIntoView({ behavior: 'smooth', block: target.highlightAcc ? 'start' : 'center' });
        } catch (_) {}
        if (!target.highlightAcc && highlightEl.focus) {
          try { highlightEl.focus({ preventScroll: true }); } catch (_) {}
        }
        highlightEl.classList.remove('pulse-highlight');
        void highlightEl.offsetWidth;
        highlightEl.classList.add('pulse-highlight');
        setTimeout(() => highlightEl.classList.remove('pulse-highlight'), 2600);
      }, 60);
    }
  };

  function updateRatePill(count = CC.getRateCount()) {
    const pill = document.getElementById('ratePill');
    if (!pill) return;
    if (!cfg.discogsToken?.trim()) {
      pill.textContent = 'Discogs API: Off';
      pill.className = 'pill warn';
      pill.title = 'Add your Discogs Personal Access Token in Settings #4';
      return;
    }
    if (cfg.discogsTokenInvalid) {
      pill.textContent = 'Discogs API: Invalid';
      pill.className = 'pill err';
      pill.title = 'Invalid or revoked Discogs token — tap to fix in Settings #4';
      return;
    }
    pill.textContent = `Discogs API ${count}/58`;
    pill.className = 'pill ' + (count >= 52 ? 'err' : count >= 40 ? 'warn' : 'ok');
    pill.title = `Discogs API · ${count}/58 requests in the last 60s`;
  }
  setInterval(() => { updateRatePill(); updateAiPillUI(); }, 3000);

  function playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const now = ctx.currentTime;
      [587.33, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.12);
        gain.gain.setValueAtTime(0.14, now + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.35);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now + i * 0.12); osc.stop(now + i * 0.12 + 0.36);
      });
    } catch (_) {}
  }

  function speakText(text) {
    if (!cfg.voice || !('speechSynthesis' in window)) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.05; speechSynthesis.speak(u); } catch (_) {}
  }

  function gradeOptionsHtml(list, selected) {
    return list.map(g => `<option value="${esc(g)}" ${g === selected ? 'selected' : ''}>${esc(g)}</option>`).join('');
  }

  function shortGrade(g) {
    if (!g || g === 'Not Graded') return 'NG';
    if (g === 'No Cover') return 'NC';
    if (g === 'Generic') return 'GEN';
    const m = g.match(/\(([^)]+)\)/);
    return m ? m[1].split(' ')[0] : g;
  }

  function formatGridGrade(media, sleeve) {
    const mEmpty = !media || media === 'Not Graded';
    const sEmpty = !sleeve || sleeve === 'Not Graded';
    if (mEmpty && sEmpty) return '—';
    return `${mEmpty ? '—' : shortGrade(media)}/${sEmpty ? '—' : shortGrade(sleeve)}`;
  }

  window.toggleSecretField = (inputId, btnEl) => {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    const shown = inp.classList.toggle('revealed');
    if (btnEl) btnEl.textContent = shown ? 'Hide' : 'Show';
  };

  function normalizeGrade(val, allowed, fallback) {
    if (!val) return fallback;
    const exact = allowed.find(g => g.toLowerCase() === String(val).trim().toLowerCase());
    if (exact) return exact;
    const n = norm(val);
    return allowed.find(g => norm(g).includes(n) || n.includes(norm(g))) || fallback;
  }

  function parseDiscogsId(val) {
    const s = String(val || '').trim();
    if (!s) return null;
    const m = s.match(/\/release\/(\d+)/i) || s.match(/\[r=?(\d+)\]/i) || s.match(/^#?(\d{4,12})$/);
    if (m) return Number(m[1]);
    const anyNum = s.match(/(\d{5,12})/);
    return anyNum ? Number(anyNum[1]) : null;
  }

  function extractReferencedIds(notes) {
    const ids = new Set();
    const rx = /\[r=?(\d+)\]/gi;
    let m;
    while ((m = rx.exec(String(notes || ''))) !== null) ids.add(Number(m[1]));
    return Array.from(ids);
  }

  function formatPressingNotesHtml(text, clickable = true) {
    const safe = esc(text || '');
    if (!clickable) return safe;
    return safe.replace(/\[r=?(\d+)\]/gi, (_, id) =>
      `<button type="button" class="btn btn-secondary btn-sm" style="display:inline-flex; min-height:24px; padding:1px 8px; font-size:0.74rem; margin:1px 2px; vertical-align:baseline; color:var(--accent-text);" onclick="loadReleaseById(${id})">🔗 #${id}</button>`
    );
  }

  // Deterministic spine reading direction -> clockwise rotation degrees so text always reads upright left-to-right
  function spineTextDirectionToDeg(dir, fallbackDeg = 0) {
    const d = String(dir || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (d === 'left_to_right') return 0;
    if (d === 'right_to_left') return 180;
    if (d === 'bottom_to_top') return 90;
    if (d === 'top_to_bottom') return 270;
    const fb = Number(fallbackDeg);
    return [0, 90, 180, 270].includes(fb) ? fb : 0;
  }
  CC.spineTextDirectionToDeg = spineTextDirectionToDeg;

  // Deterministic content top-edge -> clockwise rotation degrees so covers/cassettes/labels always stand upright
  function contentTopEdgeToDeg(edge, fallbackDeg = 0) {
    const e = String(edge || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (e === 'top') return 0;
    if (e === 'left') return 90;
    if (e === 'bottom') return 180;
    if (e === 'right') return 270;
    const fb = Number(fallbackDeg);
    return [0, 90, 180, 270].includes(fb) ? fb : 0;
  }
  CC.contentTopEdgeToDeg = contentTopEdgeToDeg;

  function escapeRegExpStr(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Safely highlight verbatim AI-cited pressing clues inside Discogs Pressing Notes without corrupting HTML or [r123] buttons
  function highlightCluesInNotesHtml(rawNotes, phrases = [], clickable = true) {
    const cleanPhrases = Array.from(new Set(
      (Array.isArray(phrases) ? phrases : [])
        .map(p => String(p || '').trim())
        .filter(p => p.length >= 3 && p.length <= 160)
    )).sort((a, b) => b.length - a.length);

    let safe = esc(rawNotes || '');
    const tokens = [];
    if (clickable) {
      safe = safe.replace(/\[r=?(\d+)\]/gi, (_, id) => {
        const key = `\u0000REL_${tokens.length}\u0000`;
        tokens.push(`<button type="button" class="btn btn-secondary btn-sm" style="display:inline-flex; min-height:24px; padding:1px 8px; font-size:0.74rem; margin:1px 2px; vertical-align:baseline; color:var(--accent-text);" onclick="loadReleaseById(${id})">🔗 #${id}</button>`);
        return key;
      });
    }

    let matchCount = 0;
    if (cleanPhrases.length) {
      // Mask already-highlighted spans so nested/overlapping phrases never corrupt <mark> tags
      const marks = [];
      for (const phrase of cleanPhrases) {
        const escPhrase = esc(phrase);
        const rx = new RegExp(escapeRegExpStr(escPhrase), 'gi');
        safe = safe.replace(rx, (m) => {
          matchCount++;
          const mKey = `\u0000MK_${marks.length}\u0000`;
          marks.push(`<mark class="clue-highlight">${m}</mark>`);
          return mKey;
        });
      }
      marks.forEach((html, i) => {
        safe = safe.replace(`\u0000MK_${i}\u0000`, html);
      });
    }

    tokens.forEach((html, i) => {
      safe = safe.replace(`\u0000REL_${i}\u0000`, html);
    });
    return { html: safe, matchCount };
  }
  CC.highlightCluesInNotesHtml = highlightCluesInNotesHtml;

  // Authoritative Goldmine Magazine & Official Discogs Grading Engine rules shared by OCR, On-Demand Visual Grade, and Voice Re-Grade
  const GOLDMINE_GRADING_RULES_BLOCK = `OFFICIAL DISCOGS + GOLDMINE MAGAZINE GRADING STANDARDS (STRICT — ZERO OVER-GRADING):
1. NO SLIDING SCALE BY AGE & CONSERVATIVE TIE-BREAK:
   - Judge 1950s/1960s/1970s pressings by the EXACT SAME standard as modern releases — NEVER forgive wear "for its age".
   - Whenever an item falls between two grades, ALWAYS pick the LOWER grade.
2. SEALED ≠ AUTO-MINT ("Mint (M)"):
   - Use "Mint (M)" sparingly! Even if factory sealed, NEVER automatically assume "Mint (M)" for "sleeve_condition" — grade the visible outer jacket/case/shrink honestly for corner dings, creases, seam splits, torn/split shrink, or cut-outs.
   - For unopened factory-sealed items, explicitly note "Sealed — inner media uninspected." in "condition_note".
   - If an item is BOTH signed AND shrink-wrapped, treat it as Signed / Resealed — NEVER grade it as "Mint (M)".
3. STRICT GOLDMINE TIERS, FAIR NEAR MINT SLEEVES & HARD CAPS:
   - "Near Mint (NM or M-)": Freshly opened look — zero visible defects, zero spindle marks, zero writing, zero stickers, zero cut-outs.
   - FAIR NEAR MINT SLEEVE GRADING: While staying honest and conservative on real flaws, genuinely crisp, clean sleeves, jackets, J-cards, and booklets with sharp edges and zero visible creases, seam splits, ring wear, cut-outs, or stamps SHOULD be graded "Near Mint (NM or M-)" — do NOT artificially cap spotless sleeves at "Very Good Plus (VG+)".
   - PLAY-TESTED CLEAN RULE: Per Goldmine Magazine, a carefully play-tested record, CD, or cassette that plays cleanly with zero playback defects REMAINS "Near Mint (NM or M-)" — NEVER downgrade Near Mint to "Very Good Plus (VG+)" just because it was play-tested!
   - HARD CAP FOR CUT-OUTS & COVER PROMO STAMPS: ANY cut-out marking (drill hole, punch hole, saw cut, notched corner/spine) OR rubber/gold foil cover promo stamp HARD-CAPS "sleeve_condition" at "Very Good Plus (VG+)" MAXIMUM (or lower if other wear exists).
   - "Very Good Plus (VG+)": Very clean; only slight handling signs, tiny paper scuffs, crisp flat label/insert; maximum grade for cut-outs or cover promo stamps.
   - "Very Good (VG)": Noticeable scratches/scuffs, moderate ring wear, creases, seam wear, light label wear, or small writing/stickers.
   - "Good Plus (G+)" / "Good (G)": Heavy scratches/scuffing, deep creases, seam splits, peeling/stained labels, tape/writing, or noticeable playback flaws.
   - "Fair (F)" / "Poor (P)": Cracked/warped/mangled media, skips/repeats, missing felt pressure pad, torn/water-damaged sleeve.
   - Loose media with no jacket/case/insert = "No Cover". Plain blank/company sleeve = "Generic".
4. CD JEWEL CASE RULE (OFFICIAL DISCOGS):
   - Standard replaceable plastic CD jewel cases are NOT graded in "sleeve_condition"!
   - For CDs in standard jewel cases, grade ONLY the paper booklet/front insert, back tray inlay, obi strip (or Digipak/cardboard sleeve) for "sleeve_condition". Mention cracked/scuffed plastic jewel cases transparently in "condition_note" WITHOUT downgrading "sleeve_condition".
5. TRUE PROMO vs. DESIGNATE PROMO & IMPORT / OBI DETECTION:
   - True Promo pressings: look for white/promo labels, "Demonstration — Not for Sale", "Audition Record", "For Radio-TV Use Only", "Promotional Copy", or promo prefixes (AS / CAS / PRO / PRO-A / SPRO / MK).
   - Designate Promo: retail stock copy with a rubber/gold foil promo stamp on the cover/jacket (explicitly note it and cap sleeve at VG+).
   - Import & Obi Clues: capture and report rights/origin clues (BIEM, GEMA, MAPL, JASRAC, pre-2000 Parlophone, Made in Japan / Germany / UK / Canada) and Japanese "obi strip" presence & condition.
6. VERBATIM MARKINGS, CASE CANDY & VISUAL-ONLY HONESTY:
   - TRANSCRIBE VERBATIM any notable ink stamps, radio/library/club property stamps, promo stamps, hype/price stickers, or handwritten markings in "condition_note".
   - Explicitly document visible case candy/inserts (posters, hype stickers, mail-in cards, lyric sleeves, booklets, obi strips) and their condition.
   - VISUAL-ONLY HONESTY RULE: NEVER claim playback quality ("plays great", "no skips") from photos alone! Unless the seller explicitly reported play-testing results, ALWAYS include "Visually graded only (not play-tested)." in "condition_note".`;

  const PLAYBACK_ISSUES_BY_FORMAT = {
    Vinyl: [
      'Light surface noise (soft passages)',
      'Audible ticks / pops',
      'Skips or repeats',
      'Warp affects playback',
      'Groove wear / distortion'
    ],
    CD: [
      'Light skips / stutters',
      'Fails to read / stops on tracks',
      'Disc rot / pinholes'
    ],
    Cassette: [
      'Noticeable hiss / muffled highs',
      'Warble / speed drag',
      'Dropouts / squeal',
      'Missing felt pressure pad',
      'Broken / tangled tape'
    ],
    Other: [
      'Audio/video distortion',
      'Skips / freezes',
      "Won't play through"
    ]
  };

  const PLAYBACK_SEVERE_ISSUES = new Set([
    'Skips or repeats',
    'Warp affects playback',
    'Fails to read / stops on tracks',
    'Disc rot / pinholes',
    'Broken / tangled tape',
    'Skips / freezes',
    "Won't play through"
  ]);
  const PLAYBACK_MODERATE_ISSUES = new Set([
    'Audible ticks / pops',
    'Missing felt pressure pad',
    'Dropouts / squeal',
    'Groove wear / distortion',
    'Light skips / stutters',
    'Audio/video distortion'
  ]);
  const PLAYBACK_MILD_ISSUES = new Set([
    'Light surface noise (soft passages)',
    'Noticeable hiss / muffled highs',
    'Warble / speed drag'
  ]);

  function getPlaybackFormatGroup(formatStr) {
    const f = String(formatStr || '').toLowerCase();
    if (/(vinyl|shellac|\blp\b|\b7"|\b12"|\b10")/.test(f)) return 'Vinyl';
    if (/(cassette|tape|8-track|reel|dat\b)/.test(f)) return 'Cassette';
    if (/(\bcd\b|sacd|minidisc|dvd|blu-ray|laserdisc|umd)/.test(f)) return 'CD';
    return 'Other';
  }
  CC.getPlaybackFormatGroup = getPlaybackFormatGroup;

  function computePlaybackGradeCap(issues) {
    const list = Array.isArray(issues) ? issues : [];
    if (list.some(i => PLAYBACK_SEVERE_ISSUES.has(i))) return 'Fair (F)';
    if (list.some(i => PLAYBACK_MODERATE_ISSUES.has(i))) return 'Good Plus (G+)';
    if (list.some(i => PLAYBACK_MILD_ISSUES.has(i))) return 'Very Good (VG)';
    return null;
  }
  CC.computePlaybackGradeCap = computePlaybackGradeCap;

  function capMediaGradeByGoldmine(currentGrade, capGrade) {
    if (!capGrade) return currentGrade || 'Not Graded';
    const order = MEDIA_GRADES.filter(g => g !== 'Not Graded');
    const capIdx = order.indexOf(capGrade);
    if (capIdx === -1) return currentGrade || capGrade;
    const curIdx = order.indexOf(currentGrade);
    if (curIdx === -1) return capGrade;
    return curIdx < capIdx ? capGrade : currentGrade;
  }
  CC.capMediaGradeByGoldmine = capMediaGradeByGoldmine;

  function syncPlaybackNoteText(existingNote, status, issues = [], side = '') {
    let base = String(existingNote || '')
      .replace(/\s*Visually graded only \(not play-tested\)\.?/gi, '')
      .replace(/\s*Play-tested(?:\s*\([^)]*\))?:\s*[^.\n]*\.?/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    let sentence = '';
    if (status === 'clean') {
      sentence = 'Play-tested: plays cleanly with no issues.';
    } else if (status === 'issues') {
      const sideTag = side ? ` (${side})` : '';
      const issueText = Array.isArray(issues) && issues.length ? issues.join(', ') : 'playback issues noted';
      sentence = `Play-tested${sideTag}: ${issueText}.`;
    } else {
      sentence = 'Visually graded only (not play-tested).';
    }
    if (!base) return sentence;
    const sep = /[.!?]$/.test(base) ? ' ' : '. ';
    return `${base}${sep}${sentence}`;
  }
  CC.syncPlaybackNoteText = syncPlaybackNoteText;

  function getPlaybackTarget(ctx) {
    const isStash = ctx === 'stash';
    return {
      isStash,
      item: isStash ? activeStashItem : currentInspected,
      wrapEl: document.getElementById(isStash ? 'sdPlaybackWrap' : 'inspPlaybackWrap'),
      mediaEl: document.getElementById(isStash ? 'sdMediaCond' : 'gMediaCond'),
      notesEl: document.getElementById(isStash ? 'sdNotes' : 'gNotes')
    };
  }

  function renderPlaybackChecklist(ctx, item) {
    const { wrapEl } = getPlaybackTarget(ctx);
    if (!wrapEl || !item) return;
    const status = ['untested', 'clean', 'issues'].includes(item.playback_status) ? item.playback_status : 'untested';
    const issues = Array.isArray(item.playback_issues) ? item.playback_issues : [];
    const side = String(item.playback_side || '');
    const fmtGroup = getPlaybackFormatGroup(item.format);
    const issueOpts = PLAYBACK_ISSUES_BY_FORMAT[fmtGroup] || PLAYBACK_ISSUES_BY_FORMAT.Other;
    const showSides = fmtGroup === 'Vinyl' || fmtGroup === 'Cassette';
    const cap = status === 'issues' ? computePlaybackGradeCap(issues) : null;

    let bodyHtml = `
      <div class="playback-hdr">
        <span>🎧 Play-Test / Playback</span>
        <span style="font-size:0.7rem; color:var(--muted); font-weight:700;">${esc(fmtGroup)}</span>
      </div>
      <div class="playback-seg" role="group" aria-label="Play-test status">
        <button type="button" class="playback-seg-btn ${status === 'untested' ? 'active' : ''}" onclick="setPlaybackStatus('${ctx}', 'untested')">Not Play-Tested</button>
        <button type="button" class="playback-seg-btn ${status === 'clean' ? 'active-ok' : ''}" onclick="setPlaybackStatus('${ctx}', 'clean')">Plays Clean</button>
        <button type="button" class="playback-seg-btn ${status === 'issues' ? 'active-err' : ''}" onclick="setPlaybackStatus('${ctx}', 'issues')">Has Issues</button>
      </div>
    `;

    if (status === 'issues') {
      if (showSides) {
        const sides = ['Side A', 'Side B', 'Both / General'];
        bodyHtml += `
          <div class="playback-side-row">
            <span class="playback-side-lbl">Affected:</span>
            ${sides.map(s => `<button type="button" class="playback-side-btn ${side === s ? 'active' : ''}" onclick="setPlaybackSide('${ctx}', '${esc(s)}')">${esc(s)}</button>`).join('')}
          </div>
        `;
      }
      bodyHtml += `
        <div class="playback-issues-grid">
          ${issueOpts.map((label, idx) => `
            <label class="playback-issue-lbl">
              <input type="checkbox" ${issues.includes(label) ? 'checked' : ''} onchange="togglePlaybackIssue('${ctx}', ${idx}, this.checked)" />
              <span>${esc(label)}</span>
            </label>
          `).join('')}
        </div>
        ${cap ? `<div class="playback-cap-note">⚖️ Goldmine playback cap applied: Media max <strong>${esc(cap)}</strong></div>` : ''}
      `;
    }

    wrapEl.innerHTML = bodyHtml;
  }

  function applyPlaybackToNoteAndGrade(ctx) {
    const { isStash, item, mediaEl, notesEl } = getPlaybackTarget(ctx);
    if (!item) return;
    const status = item.playback_status || 'untested';
    const issues = Array.isArray(item.playback_issues) ? item.playback_issues : [];
    const side = String(item.playback_side || '');

    if (notesEl) {
      const nextNote = syncPlaybackNoteText(notesEl.value, status, issues, side);
      notesEl.value = nextNote;
      item.condition_note = nextNote;
      if (!isStash && currentExtracted) currentExtracted.condition_note = nextNote;
    }

    // Per Goldmine Magazine: "Plays Clean" (and "Not Play-Tested") MUST NEVER downgrade Near Mint (NM or M-)
    // or any other media grade. ONLY "Has Issues" with checked playback defects applies Goldmine grade caps.
    if (status === 'issues' && mediaEl && issues.length > 0) {
      const cap = computePlaybackGradeCap(issues);
      if (cap) {
        const capped = capMediaGradeByGoldmine(mediaEl.value, cap);
        if (capped !== mediaEl.value) {
          mediaEl.value = capped;
          item.media_condition = capped;
          if (!isStash && currentExtracted) currentExtracted.media_condition = capped;
        }
      }
    }
    renderPlaybackChecklist(ctx, item);
  }

  window.setPlaybackStatus = (ctx, status) => {
    const { item } = getPlaybackTarget(ctx);
    if (!item) return;
    item.playback_status = ['untested', 'clean', 'issues'].includes(status) ? status : 'untested';
    if (item.playback_status !== 'issues') {
      item.playback_issues = [];
      item.playback_side = '';
    } else if (!Array.isArray(item.playback_issues)) {
      item.playback_issues = [];
    }
    applyPlaybackToNoteAndGrade(ctx);
  };

  window.setPlaybackSide = (ctx, side) => {
    const { item } = getPlaybackTarget(ctx);
    if (!item) return;
    item.playback_side = (item.playback_side === side) ? '' : side;
    applyPlaybackToNoteAndGrade(ctx);
  };

  window.togglePlaybackIssue = (ctx, issueIdx, checked) => {
    const { item } = getPlaybackTarget(ctx);
    if (!item) return;
    const fmtGroup = getPlaybackFormatGroup(item.format);
    const issueOpts = PLAYBACK_ISSUES_BY_FORMAT[fmtGroup] || PLAYBACK_ISSUES_BY_FORMAT.Other;
    const label = issueOpts[Number(issueIdx)];
    if (!label) return;
    const list = Array.isArray(item.playback_issues) ? item.playback_issues.slice() : [];
    const pos = list.indexOf(label);
    if (checked && pos === -1) list.push(label);
    else if (!checked && pos !== -1) list.splice(pos, 1);
    item.playback_issues = list;
    item.playback_status = 'issues';
    applyPlaybackToNoteAndGrade(ctx);
  };

  function cleanDiscogsArtist(arr) {
    return (arr || []).map(a => a.name.replace(/\s*\(\d+\)$/, '')).join(', ');
  }

  function updateSettingsPills() {
    const pGen = document.getElementById('pillGeneral');
    const pAi = document.getElementById('pillAi');
    const pD = document.getElementById('pillDiscogs');
    const pM = document.getElementById('pillMusic');
    const bCnt = document.getElementById('backupStashCount');
    updateCloudUI();
    updateAiPillUI();
    updateRatePill();
    updateVgSellerUI();

    if (pGen) {
      pGen.textContent = `${CC.getDisplayCurrency()} · ${cfg.theme === 'light' ? 'Light' : 'Dark'}`;
      pGen.className = 'pill';
    }

    const aiOk = CC.isAiReady();
    if (pAi) {
      if (!aiOk) { pAi.textContent = 'Setup'; pAi.className = 'pill warn'; }
      else if (cfg.geminiKeyInvalid) { pAi.textContent = 'Invalid'; pAi.className = 'pill err'; }
      else { pAi.textContent = 'Gemini'; pAi.className = 'pill ok'; }
    }

    if (pD) {
      if (cfg.discogsToken && cfg.discogsTokenInvalid) { pD.textContent = 'Invalid'; pD.className = 'pill err'; }
      else if (cfg.discogsToken && cfg.discogsUser) { pD.textContent = `@${cfg.discogsUser}`; pD.className = 'pill ok'; }
      else if (cfg.discogsToken) { pD.textContent = 'Verify'; pD.className = 'pill warn'; }
      else { pD.textContent = 'Setup'; pD.className = 'pill warn'; }
    }

    const hasProfile = Boolean(String(spotifyProfile?.tasteDna || '').trim());
    if (pM) {
      if (spotifyProfile?.totalArtists) {
        pM.textContent = hasProfile ? 'Ready' : `${spotifyProfile.totalArtists} art`;
        pM.className = 'pill ok';
      } else if (hasProfile) {
        pM.textContent = 'Profile Ready';
        pM.className = 'pill ok';
      } else {
        pM.textContent = 'Off';
        pM.className = 'pill';
      }
    }

    if (bCnt) {
      bCnt.textContent = `${stashCache.length} item${stashCache.length === 1 ? '' : 's'}`;
      bCnt.className = 'pill';
    }
  }

  // ==================== NAVIGATION & ANDROID BACK GESTURE ====================
  function hideStashDetailUI() {
    activeStashItem = null;
    pendingVoiceRetry = null;
    document.getElementById('stashDetailModal').classList.add('hidden');
  }

  function hideManualModalUI() {
    document.getElementById('manualModal').classList.add('hidden');
  }

  function hidePileFsUI() {
    document.getElementById('pileFullscreenModal').classList.add('hidden');
  }

  function hideCameraUI() {
    camOpenSeq++;
    if (camUpcRaf) cancelAnimationFrame(camUpcRaf);
    camUpcRaf = null;
    camIgnoredUpc = '';
    camIgnoredUpcMisses = 0;
    stopFocusPeaking(true);
    camTorchOn = false;
    camZoomWideOn = false;
    camImageCapture = null;
    camCapturing = false;
    camReplaceSlotOnMax = false;
    clearTimeout(camFocusTimer);
    document.getElementById('camFocusRing')?.classList.remove('show');
    const zoomBtn = document.getElementById('camZoomBtn');
    if (zoomBtn) { zoomBtn.classList.add('hidden'); zoomBtn.classList.remove('wide-on'); }
    if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
    document.getElementById('camVideo').srcObject = null;
    document.getElementById('cameraModal').classList.add('hidden');
  }

  function hideLightboxUI() {
    document.getElementById('lightboxModal').classList.add('hidden');
    resetLightboxTransform();
  }

  function hideCropModalUI() {
    document.getElementById('cropModal')?.classList.add('hidden');
    cropState.active = false;
    cropState.onApply = null;
  }

  function hideScanTutorialUI() {
    document.getElementById('scanTutorialModal')?.classList.add('hidden');
  }

  function hideWipeModalUI() {
    document.getElementById('wipeAllModal')?.classList.add('hidden');
  }

  function renderScanTutorialSlide() {
    const total = 3;
    const idx = Math.max(0, Math.min(total - 1, tutCurrentSlide));
    tutCurrentSlide = idx;
    for (let i = 0; i < total; i++) {
      document.getElementById(`tutSlide${i}`)?.classList.toggle('hidden', i !== idx);
    }
    const lbl = document.getElementById('tutStepLabel');
    if (lbl) lbl.textContent = `HOW TO SCAN · ${idx + 1} OF ${total}`;
    const fill = document.getElementById('tutProgressFill');
    if (fill) fill.style.width = `${((idx + 1) / total) * 100}%`;
    document.querySelectorAll('#scanTutorialModal .tut-dot').forEach(d => {
      d.classList.toggle('active', Number(d.dataset.dot) === idx);
    });
    const prevBtn = document.getElementById('tutPrevBtn');
    const nextBtn = document.getElementById('tutNextBtn');
    if (prevBtn) prevBtn.disabled = idx === 0;
    if (nextBtn) nextBtn.textContent = idx === total - 1 ? 'Got It ✓' : 'Next →';
  }

  window.openScanTutorial = (startSlide = 0) => {
    tutCurrentSlide = Number(startSlide) || 0;
    renderScanTutorialSlide();
    document.getElementById('scanTutorialModal')?.classList.remove('hidden');
    try {
      if (history.state?.modal === 'scanTutorial') history.replaceState({ view: currentView, modal: 'scanTutorial' }, '');
      else history.pushState({ view: currentView, modal: 'scanTutorial' }, '');
    } catch (_) {}
  };

  window.stepScanTutorial = (delta) => {
    const next = tutCurrentSlide + Number(delta || 0);
    if (next >= 3) {
      closeScanTutorial();
      return;
    }
    tutCurrentSlide = Math.max(0, next);
    renderScanTutorialSlide();
  };

  window.closeScanTutorial = () => {
    hideScanTutorialUI();
    if (history.state?.modal === 'scanTutorial') {
      try { history.back(); } catch (_) {}
    }
  };

  window.openWipeEverythingModal = () => {
    const chk = document.getElementById('chkConfirmWipeAll');
    const btn = document.getElementById('btnConfirmWipeAll');
    const scopeEl = document.getElementById('wipeDriveScopeLine');
    if (chk) chk.checked = false;
    if (btn) { btn.disabled = true; btn.textContent = '🗑️ Delete Everything'; }
    if (scopeEl) {
      scopeEl.textContent = CC.isGoogleSignedIn()
        ? `ALL private Soft Spot files in Google Cloud Sync (private drive.appdata for ${cfg.googleEmail || cfg.googleBoundEmail || 'connected account'})`
        : 'Google Cloud Sync data (not currently signed in — sign in first if you also want to erase cloud files)';
    }
    document.getElementById('wipeAllModal')?.classList.remove('hidden');
  };

  window.closeWipeEverythingModal = () => {
    hideWipeModalUI();
  };

  window.confirmWipeEverything = async () => {
    const chk = document.getElementById('chkConfirmWipeAll');
    if (!chk?.checked) return;
    const btn = document.getElementById('btnConfirmWipeAll');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Deleting...'; }
    clearTimeout(googleAutoSyncTimer);
    try {
      if (CC.isGoogleSignedIn()) {
        await CC.wipeAllGoogleDriveAppData();
      }
      setStatus('🗑️ Erasing local IndexedDB, settings & caches...', true);
      await CC.wipeAllLocalData();
      setStatus('', false);
      toast('🗑️ Everything deleted — reloading fresh...', 2000);
      setTimeout(() => location.reload(), 450);
    } catch (err) {
      setStatus('', false);
      if (btn) { btn.disabled = false; btn.textContent = '🗑️ Delete Everything'; }
      toast('Delete failed: ' + (err?.message || 'Error'), 5000);
    }
  };

  window.closeOpenInMenu = () => {
    document.getElementById('openInMenu').classList.add('hidden');
    document.getElementById('audioOpenInBtn').classList.remove('open');
  };

  window.switchView = (name, fromPop = false) => {
    const viewChanged = name !== currentView;
    if (viewChanged && currentView && Object.prototype.hasOwnProperty.call(viewScrollY, currentView)) {
      viewScrollY[currentView] = window.scrollY || window.pageYOffset || 0;
    }
    hideStashDetailUI();
    hideManualModalUI();
    hidePileFsUI();
    hideCameraUI();
    hideLightboxUI();
    hideCropModalUI();
    hideScanTutorialUI();
    hideWipeModalUI();
    closeOpenInMenu();

    if (!fromPop) {
      try {
        if (history.state?.modal) history.replaceState({ view: name, modal: null }, '');
        else if (viewChanged) history.pushState({ view: name, modal: null }, '');
      } catch (_) {}
    }

    currentView = name;
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    document.getElementById('view-' + name).classList.add('active');

    if (viewChanged) {
      if (name === 'stash') {
        renderStash();
      } else {
        renderStashAlphaRail(null, false);
      }
      if (name === 'settings') {
        updateSettingsDirtyButtons();
      }
      if (name === 'scan' && currentInspected) {
        updateInspectorTasteRecheckBtn();
      }
      window.scrollTo({ top: viewScrollY[name] || 0, behavior: 'instant' });
    }
  };

  window.addEventListener('popstate', (e) => {
    const st = e.state || { view: 'scan', modal: null };
    if (st.modal !== 'lightbox') hideLightboxUI();
    if (st.modal !== 'crop') hideCropModalUI();
    if (st.modal !== 'camera') hideCameraUI();
    if (st.modal !== 'manual') hideManualModalUI();
    if (st.modal !== 'pileFs') hidePileFsUI();
    if (st.modal !== 'scanTutorial') hideScanTutorialUI();

    if (st.modal === 'stashDetail' && st.itemId) {
      if (currentView !== 'stash') switchView('stash', true);
      openStashDetail(st.itemId, true);
    } else if (!st.modal) {
      hideStashDetailUI();
      switchView(st.view || 'scan', true);
    }
  });

  document.addEventListener('click', (e) => {
    const menu = document.getElementById('openInMenu');
    const btn = document.getElementById('audioOpenInBtn');
    if (!menu.classList.contains('hidden') && !menu.contains(e.target) && !btn.contains(e.target)) {
      closeOpenInMenu();
    }
    const addMenu = document.getElementById('sdAddSlotMenu');
    if (addMenu && !addMenu.classList.contains('hidden') && !addMenu.contains(e.target)) {
      stashAddPhotoMenuOpen = false;
      addMenu.classList.add('hidden');
    }
  });

  // ==================== MANUAL SEARCH & DIRECT DISCOGS ID MODAL ====================
  window.openManualModal = (focusTarget = 'search') => {
    const effFmt = getEffectiveScanFormat();
    if (effFmt !== 'Auto' && effFmt !== 'Other') setSelectFormatValue('fFormat', effFmt);
    document.getElementById('manualModal').classList.remove('hidden');
    try { history.pushState({ view: currentView, modal: 'manual' }, ''); } catch (_) {}
    setTimeout(() => {
      const target = focusTarget === 'id' ? document.getElementById('fDirectId') : document.getElementById('fTitle');
      if (target) target.focus();
    }, 80);
  };

  window.closeManualModal = () => {
    hideManualModalUI();
    if (history.state?.modal === 'manual') {
      try { history.back(); } catch (_) {}
    }
  };

  window.submitManualDiscogsSearch = async () => {
    hideManualModalUI();
    if (history.state?.modal === 'manual') {
      try { history.replaceState({ view: currentView, modal: null }, ''); } catch (_) {}
    }
    await runDiscogsSearch();
  };

  window.submitUnlistedItem = async () => {
    hideManualModalUI();
    if (history.state?.modal === 'manual') {
      try { history.replaceState({ view: currentView, modal: null }, ''); } catch (_) {}
    }
    await inspectUnlistedItem();
  };

  // ==================== FULLSCREEN ZOOMABLE / PANNABLE PHOTO LIGHTBOX ====================
  const lbZoomState = {
    scale: 1,
    tx: 0,
    ty: 0,
    pointers: new Map(),
    panStartX: 0,
    panStartY: 0,
    panOriginTx: 0,
    panOriginTy: 0,
    pinchStartDist: 0,
    pinchStartScale: 1,
    pinchMidX: 0,
    pinchMidY: 0,
    pinchOriginTx: 0,
    pinchOriginTy: 0,
    hadMultiTouch: false,
    swipeStartX: 0,
    swipeMoved: false,
    lastTapAt: 0,
    lastTapX: 0,
    lastTapY: 0
  };

  function applyLightboxTransform() {
    const img = document.getElementById('lbImg');
    const wrap = document.getElementById('lbImgWrap');
    const zoomBtn = document.getElementById('lbZoomBtn');
    if (!img || !wrap) return;

    lbZoomState.scale = Math.max(1, Math.min(6, lbZoomState.scale));
    if (lbZoomState.scale <= 1.01) {
      lbZoomState.scale = 1;
      lbZoomState.tx = 0;
      lbZoomState.ty = 0;
    } else {
      const rect = wrap.getBoundingClientRect();
      const maxTx = Math.max(80, ((img.clientWidth || rect.width) * lbZoomState.scale - rect.width) / 2 + 80);
      const maxTy = Math.max(80, ((img.clientHeight || rect.height) * lbZoomState.scale - rect.height) / 2 + 80);
      lbZoomState.tx = Math.max(-maxTx, Math.min(maxTx, lbZoomState.tx));
      lbZoomState.ty = Math.max(-maxTy, Math.min(maxTy, lbZoomState.ty));
    }

    img.style.transform = `translate3d(${lbZoomState.tx.toFixed(1)}px, ${lbZoomState.ty.toFixed(1)}px, 0) scale(${lbZoomState.scale.toFixed(3)})`;
    wrap.classList.toggle('is-zoomed', lbZoomState.scale > 1.01);
    if (zoomBtn) {
      zoomBtn.textContent = lbZoomState.scale > 1.01 ? `🔎 ${lbZoomState.scale.toFixed(1)}x` : '🔍 Zoom';
    }
  }

  function resetLightboxTransform() {
    lbZoomState.scale = 1;
    lbZoomState.tx = 0;
    lbZoomState.ty = 0;
    lbZoomState.pointers.clear();
    lbZoomState.hadMultiTouch = false;
    document.getElementById('lbImgWrap')?.classList.remove('is-panning', 'is-zoomed');
    applyLightboxTransform();
  }

  function zoomLightboxTowardPoint(nextScale, clientX, clientY) {
    const wrap = document.getElementById('lbImgWrap');
    if (!wrap) return;
    const clamped = Math.max(1, Math.min(6, nextScale));
    const prevScale = lbZoomState.scale;
    if (Math.abs(clamped - prevScale) < 0.001) return;
    if (clamped <= 1.01) {
      lbZoomState.scale = 1;
      lbZoomState.tx = 0;
      lbZoomState.ty = 0;
      applyLightboxTransform();
      return;
    }
    const r = wrap.getBoundingClientRect();
    const rx = clientX - (r.left + r.width / 2);
    const ry = clientY - (r.top + r.height / 2);
    const ratio = clamped / prevScale;
    lbZoomState.tx = rx - ratio * (rx - lbZoomState.tx);
    lbZoomState.ty = ry - ratio * (ry - lbZoomState.ty);
    lbZoomState.scale = clamped;
    applyLightboxTransform();
  }

  window.openLightbox = (photos, startIdx = 0) => {
    if (!Array.isArray(photos) || !photos.length) return;
    lbPhotos = photos;
    lbIdx = Math.max(0, Math.min(startIdx, photos.length - 1));
    renderLightboxFrame();
    document.getElementById('lightboxModal').classList.remove('hidden');
    try { history.pushState({ view: currentView, modal: 'lightbox', itemId: activeStashItem?.id || null }, ''); } catch (_) {}
  };

  function renderLightboxFrame() {
    const img = document.getElementById('lbImg');
    img.src = lbPhotos[lbIdx] || '';
    resetLightboxTransform();
    document.getElementById('lbCounter').textContent = `${lbIdx + 1} / ${lbPhotos.length}`;
    document.getElementById('lbPrevBtn').disabled = lbIdx <= 0;
    document.getElementById('lbNextBtn').disabled = lbIdx >= lbPhotos.length - 1;
  }

  window.stepLightbox = (dir) => {
    const next = lbIdx + dir;
    if (next < 0 || next >= lbPhotos.length) return;
    lbIdx = next;
    renderLightboxFrame();
  };

  window.toggleLightboxZoom = () => {
    if (lbZoomState.scale > 1.05) {
      resetLightboxTransform();
    } else {
      lbZoomState.scale = 2.5;
      lbZoomState.tx = 0;
      lbZoomState.ty = 0;
      applyLightboxTransform();
    }
  };

  window.closeLightbox = () => {
    hideLightboxUI();
    if (history.state?.modal === 'lightbox') {
      try { history.back(); } catch (_) {}
    }
  };

  (function bindLightboxInteractions() {
    const wrap = document.getElementById('lbImgWrap');
    if (!wrap) return;

    // Smooth mouse scroll-wheel zoom (1x to 6x toward cursor)
    wrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.22 : (1 / 1.22);
      zoomLightboxTowardPoint(lbZoomState.scale * factor, e.clientX, e.clientY);
    }, { passive: false });

    // Double-click desktop toggle 1x <-> 2.5x toward cursor
    wrap.addEventListener('dblclick', (e) => {
      e.preventDefault();
      if (lbZoomState.scale > 1.05) resetLightboxTransform();
      else zoomLightboxTowardPoint(2.5, e.clientX, e.clientY);
    });

    const beginPinch = () => {
      const pts = Array.from(lbZoomState.pointers.values());
      if (pts.length < 2) return;
      const r = wrap.getBoundingClientRect();
      lbZoomState.pinchStartDist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      lbZoomState.pinchStartScale = lbZoomState.scale;
      lbZoomState.pinchMidX = (pts[0].x + pts[1].x) / 2 - (r.left + r.width / 2);
      lbZoomState.pinchMidY = (pts[0].y + pts[1].y) / 2 - (r.top + r.height / 2);
      lbZoomState.pinchOriginTx = lbZoomState.tx;
      lbZoomState.pinchOriginTy = lbZoomState.ty;
      lbZoomState.hadMultiTouch = true;
    };

    wrap.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      wrap.setPointerCapture(e.pointerId);
      lbZoomState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (lbZoomState.pointers.size === 1) {
        lbZoomState.hadMultiTouch = false;
        lbZoomState.swipeMoved = false;
        lbZoomState.swipeStartX = e.clientX;
        lbZoomState.panStartX = e.clientX;
        lbZoomState.panStartY = e.clientY;
        lbZoomState.panOriginTx = lbZoomState.tx;
        lbZoomState.panOriginTy = lbZoomState.ty;
        if (lbZoomState.scale > 1.01) wrap.classList.add('is-panning');
      } else if (lbZoomState.pointers.size === 2) {
        wrap.classList.remove('is-panning');
        beginPinch();
      }
    });

    wrap.addEventListener('pointermove', (e) => {
      if (!lbZoomState.pointers.has(e.pointerId)) return;
      lbZoomState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (lbZoomState.pointers.size >= 2) {
        const pts = Array.from(lbZoomState.pointers.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const nextScale = Math.max(1, Math.min(6, lbZoomState.pinchStartScale * (dist / lbZoomState.pinchStartDist)));
        const r = wrap.getBoundingClientRect();
        const curMidX = (pts[0].x + pts[1].x) / 2 - (r.left + r.width / 2);
        const curMidY = (pts[0].y + pts[1].y) / 2 - (r.top + r.height / 2);
        const ratio = nextScale / Math.max(0.01, lbZoomState.pinchStartScale);
        lbZoomState.scale = nextScale;
        lbZoomState.tx = curMidX - ratio * (lbZoomState.pinchMidX - lbZoomState.pinchOriginTx);
        lbZoomState.ty = curMidY - ratio * (lbZoomState.pinchMidY - lbZoomState.pinchOriginTy);
        applyLightboxTransform();
      } else if (lbZoomState.pointers.size === 1) {
        const dx = e.clientX - lbZoomState.panStartX;
        const dy = e.clientY - lbZoomState.panStartY;
        if (Math.hypot(dx, dy) > 8) lbZoomState.swipeMoved = true;
        if (lbZoomState.scale > 1.01) {
          lbZoomState.tx = lbZoomState.panOriginTx + dx;
          lbZoomState.ty = lbZoomState.panOriginTy + dy;
          applyLightboxTransform();
        }
      }
    });

    const releasePtr = (e, isUp) => {
      if (!lbZoomState.pointers.has(e.pointerId)) return;
      const wasSingle = lbZoomState.pointers.size === 1 && !lbZoomState.hadMultiTouch;
      lbZoomState.pointers.delete(e.pointerId);
      wrap.classList.remove('is-panning');
      if (lbZoomState.pointers.size === 1) {
        const rem = Array.from(lbZoomState.pointers.values())[0];
        lbZoomState.panStartX = rem.x;
        lbZoomState.panStartY = rem.y;
        lbZoomState.panOriginTx = lbZoomState.tx;
        lbZoomState.panOriginTy = lbZoomState.ty;
      } else if (lbZoomState.pointers.size === 0 && isUp && wasSingle) {
        const dx = e.clientX - lbZoomState.swipeStartX;
        if (lbZoomState.scale <= 1.01 && Math.abs(dx) > 55) {
          stepLightbox(dx < 0 ? 1 : -1);
          return;
        }
        // Touch double-tap toggle 1x <-> 2.5x
        if (e.pointerType === 'touch' && !lbZoomState.swipeMoved) {
          const now = Date.now();
          if (now - lbZoomState.lastTapAt < 320 && Math.hypot(e.clientX - lbZoomState.lastTapX, e.clientY - lbZoomState.lastTapY) < 42) {
            lbZoomState.lastTapAt = 0;
            if (lbZoomState.scale > 1.05) resetLightboxTransform();
            else zoomLightboxTowardPoint(2.5, e.clientX, e.clientY);
          } else {
            lbZoomState.lastTapAt = now;
            lbZoomState.lastTapX = e.clientX;
            lbZoomState.lastTapY = e.clientY;
          }
        }
      }
    };

    wrap.addEventListener('pointerup', (e) => releasePtr(e, true));
    wrap.addEventListener('pointercancel', (e) => releasePtr(e, false));
  })();

  // ==================== INTERACTIVE MONOCHROME CROP & 90° ROTATE MODAL ====================
  const cropState = {
    active: false,
    mode: 'cover', // 'cover' | 'spine'
    srcCanvas: null,
    rect: { x: 0.04, y: 0.04, w: 0.92, h: 0.92 },
    dragMode: null, // 'move' | 'nw' | 'ne' | 'sw' | 'se'
    dragStartX: 0,
    dragStartY: 0,
    dragStartRect: null,
    displayW: 1,
    displayH: 1,
    onApply: null
  };

  function defaultCropRectForMode(mode) {
    if (mode === 'spine') return { x: 0.04, y: 0.28, w: 0.92, h: 0.44 };
    return { x: 0.04, y: 0.04, w: 0.92, h: 0.92 };
  }

  function renderCropCanvas() {
    if (!cropState.active || !cropState.srcCanvas) return;
    const stage = document.getElementById('cropStage');
    const canvas = document.getElementById('cropCanvas');
    if (!stage || !canvas) return;

    const src = cropState.srcCanvas;
    const sw = src.width || 1;
    const sh = src.height || 1;
    const maxW = Math.max(180, stage.clientWidth - 24);
    const maxH = Math.max(180, stage.clientHeight - 24);
    const scale = Math.min(maxW / sw, maxH / sh);
    const dispW = Math.max(1, Math.round(sw * scale));
    const dispH = Math.max(1, Math.round(sh * scale));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    cropState.displayW = dispW;
    cropState.displayH = dispH;
    canvas.style.width = `${dispW}px`;
    canvas.style.height = `${dispH}px`;
    canvas.width = Math.round(dispW * dpr);
    canvas.height = Math.round(dispH * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, dispW, dispH);
    ctx.drawImage(src, 0, 0, dispW, dispH);

    const r = cropState.rect;
    const rx = r.x * dispW;
    const ry = r.y * dispH;
    const rw = r.w * dispW;
    const rh = r.h * dispH;

    // Dark scrim outside selection
    ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
    ctx.fillRect(0, 0, dispW, ry);
    ctx.fillRect(0, ry + rh, dispW, dispH - (ry + rh));
    ctx.fillRect(0, ry, rx, rh);
    ctx.fillRect(rx + rw, ry, dispW - (rx + rw), rh);

    // Subtle rule-of-thirds guides
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx + rw / 3, ry); ctx.lineTo(rx + rw / 3, ry + rh);
    ctx.moveTo(rx + (2 * rw) / 3, ry); ctx.lineTo(rx + (2 * rw) / 3, ry + rh);
    ctx.moveTo(rx, ry + rh / 3); ctx.lineTo(rx + rw, ry + rh / 3);
    ctx.moveTo(rx, ry + (2 * rh) / 3); ctx.lineTo(rx + rw, ry + (2 * rh) / 3);
    ctx.stroke();

    // Crisp 0px selection box
    ctx.strokeStyle = '#f3f3f3';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx + 1, ry + 1, Math.max(1, rw - 2), Math.max(1, rh - 2));

    // Sharp square corner handles
    const hs = 14;
    const corners = [
      [rx, ry],
      [rx + rw - hs, ry],
      [rx, ry + rh - hs],
      [rx + rw - hs, ry + rh - hs]
    ];
    corners.forEach(([cx, cy]) => {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx, cy, hs, hs);
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(cx + 4, cy + 4, hs - 8, hs - 8);
    });
  }

  function initCropPointerEvents() {
    const canvas = document.getElementById('cropCanvas');
    if (!canvas || canvas._cropBound) return;
    canvas._cropBound = true;

    const getLocalPt = (e) => {
      const b = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(b.width, e.clientX - b.left)),
        y: Math.max(0, Math.min(b.height, e.clientY - b.top)),
        w: Math.max(1, b.width),
        h: Math.max(1, b.height)
      };
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (!cropState.active) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const pt = getLocalPt(e);
      const r = cropState.rect;
      const rx = r.x * pt.w, ry = r.y * pt.h, rw = r.w * pt.w, rh = r.h * pt.h;
      const hit = 28;

      if (Math.hypot(pt.x - rx, pt.y - ry) <= hit) cropState.dragMode = 'nw';
      else if (Math.hypot(pt.x - (rx + rw), pt.y - ry) <= hit) cropState.dragMode = 'ne';
      else if (Math.hypot(pt.x - rx, pt.y - (ry + rh)) <= hit) cropState.dragMode = 'sw';
      else if (Math.hypot(pt.x - (rx + rw), pt.y - (ry + rh)) <= hit) cropState.dragMode = 'se';
      else if (pt.x >= rx && pt.x <= rx + rw && pt.y >= ry && pt.y <= ry + rh) cropState.dragMode = 'move';
      else cropState.dragMode = null;

      cropState.dragStartX = pt.x / pt.w;
      cropState.dragStartY = pt.y / pt.h;
      cropState.dragStartRect = { ...r };
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!cropState.active || !cropState.dragMode || !cropState.dragStartRect) return;
      e.preventDefault();
      const pt = getLocalPt(e);
      const nx = pt.x / pt.w;
      const ny = pt.y / pt.h;
      const dx = nx - cropState.dragStartX;
      const dy = ny - cropState.dragStartY;
      const s = cropState.dragStartRect;
      const minSize = 0.08;
      let { x, y, w, h } = s;

      if (cropState.dragMode === 'move') {
        x = Math.max(0, Math.min(1 - w, s.x + dx));
        y = Math.max(0, Math.min(1 - h, s.y + dy));
      } else if (cropState.dragMode === 'nw') {
        const right = s.x + s.w;
        const bottom = s.y + s.h;
        x = Math.max(0, Math.min(right - minSize, s.x + dx));
        y = Math.max(0, Math.min(bottom - minSize, s.y + dy));
        w = right - x;
        h = bottom - y;
      } else if (cropState.dragMode === 'ne') {
        const bottom = s.y + s.h;
        const right = Math.min(1, Math.max(s.x + minSize, s.x + s.w + dx));
        y = Math.max(0, Math.min(bottom - minSize, s.y + dy));
        w = right - x;
        h = bottom - y;
      } else if (cropState.dragMode === 'sw') {
        const right = s.x + s.w;
        x = Math.max(0, Math.min(right - minSize, s.x + dx));
        const bottom = Math.min(1, Math.max(s.y + minSize, s.y + s.h + dy));
        w = right - x;
        h = bottom - y;
      } else if (cropState.dragMode === 'se') {
        const right = Math.min(1, Math.max(s.x + minSize, s.x + s.w + dx));
        const bottom = Math.min(1, Math.max(s.y + minSize, s.y + s.h + dy));
        w = right - x;
        h = bottom - y;
      }
      cropState.rect = { x, y, w, h };
      renderCropCanvas();
    });

    const endDrag = () => { cropState.dragMode = null; cropState.dragStartRect = null; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', () => { if (cropState.active) renderCropCanvas(); });
  }

  function getPhotoQualitySpec(mode = cfg.photoQuality) {
    const key = String(mode || 'medium').toLowerCase();
    if (key === 'low') return { key: 'low', label: 'Low (800px)', maxEdge: 800, spineMaxW: 800, quality: 0.78, raw: false };
    if (key === 'high') return { key: 'high', label: 'High (1600px)', maxEdge: 1600, spineMaxW: 1200, quality: 0.86, raw: false };
    if (key === 'very_high') return { key: 'very_high', label: 'Very High (2400px)', maxEdge: 2400, spineMaxW: 1600, quality: 0.90, raw: false };
    if (key === 'raw') return { key: 'raw', label: 'Raw (Original)', maxEdge: null, spineMaxW: null, quality: 0.95, raw: true };
    return { key: 'medium', label: 'Medium (1200px)', maxEdge: 1200, spineMaxW: 960, quality: 0.84, raw: false };
  }

  function readBlobAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
      try {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('Could not read file'));
        reader.readAsDataURL(blob);
      } catch (err) {
        reject(err);
      }
    });
  }

  function box2dToNormRect(box2d, padFrac = 0.025, minBoxSpan = 25) {
    if (!Array.isArray(box2d) || box2d.length !== 4) return null;
    const nums = box2d.map(Number);
    if (!nums.every(Number.isFinite)) return null;
    const isUnit = Math.max(...nums) > 0 && Math.max(...nums) <= 1.01;
    let [y1, x1, y2, x2] = nums.map(v => Math.max(0, Math.min(1000, isUnit ? v * 1000 : v)));
    if (y1 > y2) [y1, y2] = [y2, y1];
    if (x1 > x2) [x1, x2] = [x2, x1];
    const bw = x2 - x1;
    const bh = y2 - y1;
    if (bw < minBoxSpan || bh < minBoxSpan) return null;
    if (padFrac > 0) {
      const padX = Math.max(6, bw * padFrac);
      const padY = Math.max(6, bh * padFrac);
      x1 = Math.max(0, x1 - padX);
      x2 = Math.min(1000, x2 + padX);
      y1 = Math.max(0, y1 - padY);
      y2 = Math.min(1000, y2 + padY);
    }
    return {
      x: Math.max(0, Math.min(0.95, x1 / 1000)),
      y: Math.max(0, Math.min(0.95, y1 / 1000)),
      w: Math.max(0.05, Math.min(1, (x2 - x1) / 1000)),
      h: Math.max(0.05, Math.min(1, (y2 - y1) / 1000))
    };
  }

  function normRectToBox2d(rect) {
    if (!rect || typeof rect !== 'object') return null;
    const x1 = Math.max(0, Math.min(1000, Math.round((Number(rect.x) || 0) * 1000)));
    const y1 = Math.max(0, Math.min(1000, Math.round((Number(rect.y) || 0) * 1000)));
    const x2 = Math.max(x1 + 10, Math.min(1000, Math.round(((Number(rect.x) || 0) + (Number(rect.w) || 1)) * 1000)));
    const y2 = Math.max(y1 + 10, Math.min(1000, Math.round(((Number(rect.y) || 0) + (Number(rect.h) || 1)) * 1000)));
    return [y1, x1, y2, x2];
  }

  function rotateBox2dClockwise(box2d, rotDeg) {
    const r = ((Number(rotDeg) % 360) + 360) % 360;
    if (!Array.isArray(box2d) || box2d.length !== 4 || r === 0) return box2d;
    let [y1, x1, y2, x2] = box2d.map(Number);
    if (r === 90) return [x1, 1000 - y2, x2, 1000 - y1];
    if (r === 180) return [1000 - y2, 1000 - x2, 1000 - y1, 1000 - x1];
    if (r === 270) return [1000 - x2, y1, 1000 - x1, y2];
    return box2d;
  }

  function renderDataUrlToCompactJpegB64(dataUrl, maxDim = 1280, quality = 0.82) {
    return new Promise((resolve) => {
      if (!dataUrl) { resolve(''); return; }
      const img = new Image();
      img.onload = () => {
        try {
          const nw = img.naturalWidth || img.width;
          const nh = img.naturalHeight || img.height;
          if (!nw || !nh) { resolve(''); return; }
          const out = renderSourceToDataUrl(img, nw, nh, maxDim, 'image/jpeg', quality);
          resolve(out.split(',')[1] || '');
        } catch (_) {
          resolve('');
        }
      };
      img.onerror = () => resolve('');
      img.src = dataUrl;
    });
  }

  function shouldApplyCropBox(box2d) {
    if (!Array.isArray(box2d) || box2d.length !== 4) return false;
    const nums = box2d.map(Number);
    if (!nums.every(Number.isFinite)) return false;
    const isUnit = Math.max(...nums) > 0 && Math.max(...nums) <= 1.01;
    let [y1, x1, y2, x2] = nums.map(v => Math.max(0, Math.min(1000, isUnit ? v * 1000 : v)));
    if (y1 > y2) [y1, y2] = [y2, y1];
    if (x1 > x2) [x1, x2] = [x2, x1];
    const w = x2 - x1;
    const h = y2 - y1;
    // Skip canvas cropping ONLY if returned box already covers >= 96% of BOTH width and height!
    if (w >= 960 && h >= 960) return false;
    return true;
  }

  function applyDetectedRolesToStagedSlots(entriesWithRoles) {
    if (!Array.isArray(entriesWithRoles) || !entriesWithRoles.length) return false;
    const validRoles = new Set(['front', 'back', 'spine', 'label_a', 'label_b', 'disc', 'extra']);
    const hasAnyValid = entriesWithRoles.some(x => x?.photo && validRoles.has(String(x.role || '').toLowerCase()));
    if (!hasAnyValid) return false;

    const next = { front: null, back: null, spine: null, extras: [] };
    const extrasOrdered = [];

    for (const item of entriesWithRoles) {
      if (!item?.photo) continue;
      const rawRole = String(item.role || '').toLowerCase();
      const role = validRoles.has(rawRole) ? rawRole : 'extra';
      item.photo.detectedRole = role;
      if (role === 'front' && !next.front) next.front = item.photo;
      else if (role === 'back' && !next.back) next.back = item.photo;
      else if (role === 'spine' && !next.spine) next.spine = item.photo;
      else extrasOrdered.push({ role, photo: item.photo });
    }
    const roleRank = { label_a: 1, label_b: 2, disc: 3, extra: 4, front: 5, back: 6, spine: 7 };
    extrasOrdered.sort((a, b) => (roleRank[a.role] || 9) - (roleRank[b.role] || 9));
    extrasOrdered.forEach(x => { next.extras.push(x.photo); });

    const changed = next.front !== stagedSlots.front ||
      next.back !== stagedSlots.back ||
      next.spine !== stagedSlots.spine ||
      JSON.stringify(next.extras.map(p => `${p.saveWebp}|${p.detectedRole || ''}`)) !== JSON.stringify((stagedSlots.extras || []).map(p => `${p?.saveWebp || ''}|${p?.detectedRole || ''}`));

    if (changed) {
      stagedSlots = next;
      syncStagedPhotosCompat();
      if (stagedSlots.spine) {
        stagedSpineSourceUrl = stagedSlots.spine.origDataUrl || stagedSlots.spine.saveWebp;
        stagedSpineThumbUrl = stagedSlots.spine.saveWebp;
        stagedSpineFlipped = Number(stagedSlots.spine.rotationDeg || 0) === 180;
      } else {
        stagedSpineSourceUrl = '';
        stagedSpineThumbUrl = '';
        stagedSpineFlipped = false;
      }
    }
    return changed;
  }

  // Shared Gemini Vision auto-crop + role detection helper (MEDIUM thinking, always requires tight box_2d & letter-top spine orientation)
  async function autoCropImageWithGemini(dataUrl, slot = 'auto') {
    if (!dataUrl || !CC.isAiReady()) return { box_2d: null, spine_rotation: 0, content_rotation: 0, role: null, error: '' };
    const b64 = await renderDataUrlToCompactJpegB64(dataUrl, 1280, 0.84);
    if (!b64) return { box_2d: null, spine_rotation: 0, content_rotation: 0, role: null, error: '' };

    const isForcedSpine = slot === 'spine';
    const isAutoRole = slot === 'auto';
    const prompt = isForcedSpine
      ? `Inspect this photo of a physical music media SPINE (cassette, CD, vinyl, VHS, 8-track, etc., or the spine strip of an unfolded cassette J-card).
ALWAYS return a tight [ymin, xmin, ymax, xmax] bounding box on a 0-1000 scale tightly framing ONLY the physical spine strip (even if it already fills most of the frame — NEVER return null).
SPINE TEXT READING DIRECTION RULE (CRITICAL — DO NOT GUESS DEGREES):
Look at the printed title/artist text on the spine and report the exact direction the text reads in the original photo:
- "left_to_right": normal horizontal text reading left → right, right-side up
- "right_to_left": horizontal text that is UPSIDE-DOWN (reading right → left, tops of letters point downward)
- "bottom_to_top": vertical text running upward from bottom → top (tops of letters face LEFT)
- "top_to_bottom": vertical text running downward from top → bottom (tops of letters face RIGHT)
Return ONLY valid JSON:
{
  "role": "spine",
  "box_2d": [ymin, xmin, ymax, xmax],
  "spine_text_direction": "left_to_right" | "right_to_left" | "bottom_to_top" | "top_to_bottom",
  "content_top_edge": "top" | "left" | "bottom" | "right"
}`
      : `Inspect this photo of physical music media (cassette, CD, vinyl, VHS, 8-track, or an unfolded/flat cassette J-card).
1. Identify the photo's "role" from what is visually shown (do NOT assume any order):
   - "front": front cover artwork, front of case/jacket, unfolded/flat cassette J-card showing front cover + spine, or Side A with front cover
   - "back": back cover tracklist/barcode, back of case/jacket, or Side B
   - "spine": close-up focused on the narrow side edge/spine ONLY
   - "label_a": close-up of a Vinyl center label Side A / Side 1
   - "label_b": close-up of a Vinyl center label Side B / Side 2
   - "disc": close-up of a CD/DVD/MiniDisc disc face or bare cassette shell
   - "extra": gatefold, inner sleeve, runout/matrix close-up, insert, lyric sheet, or defect detail
2. ALWAYS return "box_2d": [ymin, xmin, ymax, xmax] on a 0-1000 scale tightly framing the physical media/case/sleeve/spine to remove dead table, background, and hand whitespace (even if already tightly framed — NEVER return null!).
3. Report "content_top_edge": which edge of this photo the TOP of the cover art, cassette shell, or upright text currently faces ("top" = already upright, "left" = sideways with top facing left edge, "bottom" = upside down, "right" = sideways with top facing right edge).
4. If "role" is "spine", return "spine_text_direction" describing the exact reading direction of the spine text in the photo ("left_to_right" = upright horizontal, "right_to_left" = upside-down horizontal, "bottom_to_top" = vertical reading upward, "top_to_bottom" = vertical reading downward). Otherwise return "left_to_right".
Return ONLY valid JSON:
{
  "role": "front" | "back" | "spine" | "label_a" | "label_b" | "disc" | "extra",
  "box_2d": [ymin, xmin, ymax, xmax],
  "content_top_edge": "top" | "left" | "bottom" | "right",
  "spine_text_direction": "left_to_right" | "right_to_left" | "bottom_to_top" | "top_to_bottom"
}`;

    try {
      const res = await CC.callAI(
        [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }],
        'MEDIUM',
        { retryLabel: 'Auto-Crop' }
      );
      const rawRole = String(res?.role || '').trim().toLowerCase();
      const allowedRoles = ['front', 'back', 'spine', 'label_a', 'label_b', 'disc', 'extra'];
      const detectedRole = allowedRoles.includes(rawRole) ? rawRole : (isForcedSpine ? 'spine' : (isAutoRole ? null : slot));
      const treatAsSpine = isForcedSpine || detectedRole === 'spine';
      const validBox = extractBox2d(res);
      const minSpan = treatAsSpine ? 25 : 120;
      let cleanBox = null;
      if (validBox) {
        const isUnit = Math.max(...validBox) > 0 && Math.max(...validBox) <= 1.01;
        let [y1, x1, y2, x2] = validBox.map(v => Math.max(0, Math.min(1000, isUnit ? v * 1000 : v)));
        if (y1 > y2) [y1, y2] = [y2, y1];
        if (x1 > x2) [x1, x2] = [x2, x1];
        if ((x2 - x1) >= minSpan && (y2 - y1) >= minSpan) {
          cleanBox = [Math.round(y1), Math.round(x1), Math.round(y2), Math.round(x2)];
        }
      }
      const spineRotation = spineTextDirectionToDeg(res?.spine_text_direction, res?.spine_rotation);
      const contentRotation = treatAsSpine ? 0 : contentTopEdgeToDeg(res?.content_top_edge, res?.content_rotation);
      return {
        box_2d: cleanBox,
        spine_rotation: treatAsSpine ? spineRotation : 0,
        content_rotation: contentRotation,
        role: detectedRole,
        error: ''
      };
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      return { box_2d: null, spine_rotation: 0, content_rotation: 0, role: null, error: err?.message || 'Auto-crop unavailable' };
    }
  }

  function rotateCanvasByDeg(srcCanvas, deg) {
    const normDeg = ((Number(deg) % 360) + 360) % 360;
    if (!srcCanvas || normDeg === 0) return srcCanvas;
    const swap = normDeg === 90 || normDeg === 270;
    const next = document.createElement('canvas');
    next.width = swap ? srcCanvas.height : srcCanvas.width;
    next.height = swap ? srcCanvas.width : srcCanvas.height;
    const ctx = next.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(next.width / 2, next.height / 2);
    ctx.rotate((normDeg * Math.PI) / 180);
    ctx.drawImage(srcCanvas, -srcCanvas.width / 2, -srcCanvas.height / 2);
    return next;
  }

  function openCropModal({ dataUrl, title = '✂️ Crop & Rotate', mode = 'cover', initialRect = null, initialRotation = 0, onApply }) {
    if (!dataUrl) return;
    initCropPointerEvents();
    const img = new Image();
    img.onload = () => {
      const nw = img.naturalWidth || img.width;
      const nh = img.naturalHeight || img.height;
      if (!nw || !nh) { toast('Could not load photo for cropping'); return; }
      // Preview canvas capped for smooth UI; actual applyCropModal slices from full-res origImg directly!
      const { width, height } = fitDims(nw, nh, 1800);
      let c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      const initRot = ((Number(initialRotation) % 360) + 360) % 360;
      if (initRot) c = rotateCanvasByDeg(c, initRot);

      cropState.active = true;
      cropState.mode = mode === 'spine' ? 'spine' : 'cover';
      cropState.srcCanvas = c;
      cropState.origImg = img;
      cropState.origDataUrl = dataUrl;
      cropState.rotationDeg = initRot;
      cropState.rotatedInModal = Boolean(initRot);
      if (initialRect && typeof initialRect === 'object' && Number(initialRect.w) >= 0.05 && Number(initialRect.h) >= 0.05) {
        cropState.rect = {
          x: Math.max(0, Math.min(0.95, Number(initialRect.x) || 0)),
          y: Math.max(0, Math.min(0.95, Number(initialRect.y) || 0)),
          w: Math.max(0.05, Math.min(1, Number(initialRect.w) || 1)),
          h: Math.max(0.05, Math.min(1, Number(initialRect.h) || 1))
        };
      } else {
        cropState.rect = defaultCropRectForMode(cropState.mode);
      }
      cropState.dragMode = null;
      cropState.onApply = onApply || null;

      document.getElementById('cropTitle').textContent = title;
      document.getElementById('cropHint').textContent = cropState.mode === 'spine'
        ? 'Frame the spine tightly · Tap ✨ Auto-Crop or ↻ Rotate 90°'
        : 'Drag inside to move · Drag corners to resize · Tap Full Frame to uncrop';
      const autoBtn = document.getElementById('btnCropAuto');
      if (autoBtn) {
        const off = isDeviceOffline();
        autoBtn.disabled = off;
        autoBtn.textContent = off ? '✨ Auto-Crop (Offline)' : '✨ Auto-Crop';
        autoBtn.title = off ? 'Offline — manual crop handles work 100% offline' : 'Auto-frame with Gemini Vision';
      }
      document.getElementById('cropModal').classList.remove('hidden');
      try { history.pushState({ view: currentView, modal: 'crop', itemId: activeStashItem?.id || null }, ''); } catch (_) {}
      requestAnimationFrame(() => renderCropCanvas());
    };
    img.onerror = () => toast('Could not decode photo for cropping');
    img.src = dataUrl;
  }

  window.setCropFullFrame = () => {
    if (!cropState.active) return;
    cropState.rect = { x: 0, y: 0, w: 1, h: 1 };
    renderCropCanvas();
  };

  window.autoCropModalNow = async () => {
    if (!cropState.active || !cropState.srcCanvas) return;
    if (isDeviceOffline()) { toast('Offline — auto-crop unavailable; drag the corners manually', 3000); return; }
    if (!CC.isAiReady()) { toast('Add your Gemini API Key in Settings first'); return; }
    const btn = document.getElementById('btnCropAuto');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Framing...'; }
    try {
      const snapUrl = canvasToDataUrl(cropState.srcCanvas, 'image/jpeg', 0.85);
      const res = await autoCropImageWithGemini(snapUrl, cropState.mode);
      if (!cropState.active) return;
      let box = res.box_2d;
      const autoRot = cropState.mode === 'spine' ? (res.spine_rotation || 0) : (res.content_rotation || 0);
      if (autoRot) {
        cropState.srcCanvas = rotateCanvasByDeg(cropState.srcCanvas, autoRot);
        cropState.rotationDeg = ((Number(cropState.rotationDeg) || 0) + autoRot) % 360;
        cropState.rotatedInModal = true;
        if (box) box = rotateBox2dClockwise(box, autoRot);
      }
      const nextRect = box ? box2dToNormRect(box, 0.025, cropState.mode === 'spine' ? 25 : 150) : null;
      if (nextRect) {
        cropState.rect = nextRect;
        renderCropCanvas();
        toast(autoRot ? '✨ Auto-rotated & framed!' : '✨ Auto-crop framed!', 1800);
      } else {
        renderCropCanvas();
        toast(autoRot ? '↻ Auto-oriented upright — drag corners if needed' : 'Already tightly framed — drag corners to fine-tune', 2200);
      }
    } catch (err) {
      if (err?.name !== 'AbortError') toast('Auto-crop failed: ' + (err?.message || 'Error'), 3200);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '✨ Auto-Crop'; }
    }
  };

  window.rotateCropImage90 = () => {
    if (!cropState.active || !cropState.srcCanvas) return;
    cropState.srcCanvas = rotateCanvasByDeg(cropState.srcCanvas, 90);
    cropState.rotationDeg = ((Number(cropState.rotationDeg) || 0) + 90) % 360;
    cropState.rotatedInModal = true;
    cropState.rect = defaultCropRectForMode(cropState.mode);
    renderCropCanvas();
  };

  window.resetCropRect = () => {
    if (!cropState.active) return;
    cropState.rect = defaultCropRectForMode(cropState.mode);
    renderCropCanvas();
  };

  window.closeCropModal = () => {
    hideCropModalUI();
    if (history.state?.modal === 'crop') {
      try { history.back(); } catch (_) {}
    }
  };

  window.applyCropModal = async () => {
    if (!cropState.active || !cropState.srcCanvas) return;
    const r = { ...cropState.rect };
    const finalRotDeg = ((Number(cropState.rotationDeg) % 360) + 360) % 360;

    // Perform actual crop & rotation directly from the FULL-RESOLUTION original image,
    // then scale once to getPhotoQualitySpec() for exact parity with cropImageByBox!
    let fullCanvas = cropState.srcCanvas;
    if (cropState.origImg && cropState.origImg.naturalWidth && cropState.origImg.naturalHeight) {
      const nw = cropState.origImg.naturalWidth;
      const nh = cropState.origImg.naturalHeight;
      const swap = finalRotDeg === 90 || finalRotDeg === 270;
      const rc = document.createElement('canvas');
      rc.width = swap ? nh : nw;
      rc.height = swap ? nw : nh;
      const rctx = rc.getContext('2d');
      rctx.imageSmoothingEnabled = true;
      rctx.imageSmoothingQuality = 'high';
      rctx.translate(rc.width / 2, rc.height / 2);
      rctx.rotate((finalRotDeg * Math.PI) / 180);
      rctx.drawImage(cropState.origImg, -nw / 2, -nh / 2, nw, nh);
      fullCanvas = rc;
    }

    const sx = Math.max(0, Math.round(r.x * fullCanvas.width));
    const sy = Math.max(0, Math.round(r.y * fullCanvas.height));
    const sw = Math.max(16, Math.min(fullCanvas.width - sx, Math.round(r.w * fullCanvas.width)));
    const sh = Math.max(16, Math.min(fullCanvas.height - sy, Math.round(r.h * fullCanvas.height)));

    const spec = getPhotoQualitySpec();
    let dstW = sw, dstH = sh;
    if (!spec.raw) {
      const maxEdge = cropState.mode === 'spine' ? spec.spineMaxW : spec.maxEdge;
      const fitted = cropState.mode === 'spine'
        ? (sw > maxEdge ? { width: maxEdge, height: Math.max(1, Math.round(sh * (maxEdge / sw))) } : { width: sw, height: sh })
        : fitDims(sw, sh, maxEdge);
      dstW = fitted.width;
      dstH = fitted.height;
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = dstW;
    outCanvas.height = dstH;
    const ctx = outCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, dstW, dstH);

    const croppedWebp = canvasToDataUrl(outCanvas, 'image/webp', spec.quality);
    const workingSourceWebp = cropState.origDataUrl || canvasToDataUrl(cropState.srcCanvas, 'image/webp', spec.quality);
    const cb = cropState.onApply;
    const wasRotated = Boolean(cropState.rotatedInModal || finalRotDeg !== 0);

    hideCropModalUI();
    if (history.state?.modal === 'crop') {
      try { history.replaceState({ view: currentView, modal: activeStashItem ? 'stashDetail' : null, itemId: activeStashItem?.id || null }, ''); } catch (_) {}
    }
    if (typeof cb === 'function') await cb(croppedWebp, workingSourceWebp, r, wasRotated, finalRotDeg);
  };

  // ==================== HIGH-RES MEMORY-SAFE IMAGE DECODING ====================
  function describeBlob(blob) {
    const name = blob?.name ? `"${blob.name}"` : 'captured photo';
    const mime = blob?.type || 'unknown MIME';
    const sizeMb = blob?.size ? `${(blob.size / (1024 * 1024)).toFixed(2)} MB` : '0 MB';
    return `${name} (${mime}, ${sizeMb})`;
  }

  function fitDims(w, h, maxDim) {
    let width = w, height = h;
    if (width > maxDim || height > maxDim) {
      if (width >= height) { height = Math.max(1, Math.round(height * (maxDim / width))); width = maxDim; }
      else { width = Math.max(1, Math.round(width * (maxDim / height))); height = maxDim; }
    }
    return { width, height };
  }

  function canvasToDataUrl(canvas, mime, quality) {
    const out = canvas.toDataURL(mime, quality);
    if (mime === 'image/webp' && !out.startsWith('data:image/webp')) {
      return canvas.toDataURL('image/jpeg', quality);
    }
    return out;
  }

  function renderSourceToDataUrl(srcEl, w, h, maxDim, mime, quality) {
    const { width, height } = fitDims(w, h, maxDim);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    try {
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(srcEl, 0, 0, width, height);
      return canvasToDataUrl(c, mime, quality);
    } finally {
      c.width = 0;
      c.height = 0;
    }
  }

  // Fit entire uncropped image inside a square (default 1600x1600) with neutral #0d0d0d padding — NEVER crop or stretch
  function renderSquareFittedPreview(srcEl, w, h, size = 1600, mime = 'image/webp', quality = 0.84) {
    const rect = CC.computeSquareFitRect(w, h, size);
    const c = document.createElement('canvas');
    c.width = rect.size;
    c.height = rect.size;
    try {
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0d0d0d';
      ctx.fillRect(0, 0, rect.size, rect.size);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(srcEl, rect.dx, rect.dy, rect.drawW, rect.drawH);
      return canvasToDataUrl(c, mime, quality);
    } finally {
      c.width = 0;
      c.height = 0;
    }
  }

  function rotateDataUrlByDeg(dataUrl, angleDeg = 180, mime = 'image/webp', quality = 0.84, maxLongEdge = 1600) {
    return new Promise((resolve) => {
      if (!dataUrl) { resolve(''); return; }
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        try {
          const nw = img.naturalWidth || img.width;
          const nh = img.naturalHeight || img.height;
          if (!nw || !nh) { resolve(dataUrl); return; }
          const normDeg = ((Number(angleDeg) % 360) + 360) % 360;
          const swap = normDeg === 90 || normDeg === 270;
          const rawW = swap ? nh : nw;
          const rawH = swap ? nw : nh;
          const { width: dstW, height: dstH } = (maxLongEdge === null || maxLongEdge === undefined)
            ? { width: rawW, height: rawH }
            : fitDims(rawW, rawH, maxLongEdge);
          c.width = dstW;
          c.height = dstH;
          const ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.translate(dstW / 2, dstH / 2);
          ctx.rotate((normDeg * Math.PI) / 180);
          if (swap) ctx.drawImage(img, -dstH / 2, -dstW / 2, dstH, dstW);
          else ctx.drawImage(img, -dstW / 2, -dstH / 2, dstW, dstH);
          resolve(canvasToDataUrl(c, mime, quality));
        } catch (_) {
          resolve(dataUrl);
        } finally {
          c.width = 0;
          c.height = 0;
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function normalizeSpineDataUrl(dataUrl, rotationHint = '') {
    return new Promise((resolve) => {
      if (!dataUrl) { resolve(''); return; }
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        try {
          const nw = img.naturalWidth || img.width;
          const nh = img.naturalHeight || img.height;
          if (!nw || !nh) { resolve(dataUrl); return; }
          const tr = CC.resolveSpineTransform(nw, nh, rotationHint);
          const rawW = tr.swapDims ? nh : nw;
          const rawH = tr.swapDims ? nw : nh;
          const { width: dstW, height: dstH } = fitDims(rawW, rawH, 1200);
          c.width = dstW;
          c.height = dstH;
          const ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.translate(dstW / 2, dstH / 2);
          ctx.rotate((tr.angleDeg * Math.PI) / 180);
          if (tr.swapDims) ctx.drawImage(img, -dstH / 2, -dstW / 2, dstH, dstW);
          else ctx.drawImage(img, -dstW / 2, -dstH / 2, dstW, dstH);
          resolve(canvasToDataUrl(c, 'image/webp', 0.84));
        } catch (_) {
          resolve(dataUrl);
        } finally {
          c.width = 0;
          c.height = 0;
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  async function readJpegDimensions(blob) {
    if (!blob || typeof blob.slice !== 'function') return null;
    const buf = await blob.slice(0, 131072).arrayBuffer();
    const view = new DataView(buf);
    const len = view.byteLength;
    if (len < 4 || view.getUint16(0, false) !== 0xFFD8) return null;

    let orientation = 1;
    let offset = 2;

    while (offset + 4 <= len) {
      while (offset < len && view.getUint8(offset) === 0xFF) offset++;
      if (offset >= len) break;
      const marker = view.getUint8(offset++);

      // Standalone markers without length
      if (marker === 0xD9 || marker === 0xDA) break;
      if (marker === 0x01 || (marker >= 0xD0 && marker <= 0xD8)) continue;
      if (offset + 2 > len) break;

      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > len) break;

      // APP1 EXIF orientation check (handles rotated phone/Sony JPEGs accurately)
      if (marker === 0xE1 && segLen >= 16 && offset + 8 <= len) {
        if (view.getUint32(offset + 2, false) === 0x45786966 && view.getUint16(offset + 6, false) === 0x0000) {
          const tiffStart = offset + 8;
          if (tiffStart + 8 <= len) {
            const little = view.getUint16(tiffStart, false) === 0x4949;
            const firstIfd = view.getUint32(tiffStart + 4, little);
            const ifdOff = tiffStart + firstIfd;
            if (ifdOff + 2 <= len) {
              const entries = view.getUint16(ifdOff, little);
              for (let i = 0; i < entries; i++) {
                const eOff = ifdOff + 2 + i * 12;
                if (eOff + 12 > len) break;
                if (view.getUint16(eOff, little) === 0x0112) {
                  orientation = view.getUint16(eOff + 8, little);
                  break;
                }
              }
            }
          }
        }
      }

      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      const isSof = (marker >= 0xC0 && marker <= 0xC3) ||
                    (marker >= 0xC5 && marker <= 0xC7) ||
                    (marker >= 0xC9 && marker <= 0xCB) ||
                    (marker >= 0xCD && marker <= 0xCF);
      if (isSof && offset + 7 <= len) {
        let height = view.getUint16(offset + 3, false);
        let width = view.getUint16(offset + 5, false);
        if (width > 0 && height > 0) {
          if (orientation >= 5 && orientation <= 8) return { width: height, height: width };
          return { width, height };
        }
        return null;
      }

      offset += segLen;
    }
    return null;
  }

  async function decodeViaImageBitmap(blob, opts) {
    const { aiMaxDim, aiQuality, saveMaxDim, saveQuality, squarePreview = false } = opts;
    const dims = await readJpegDimensions(blob).catch(() => null);
    const isLargeFile = (blob.size || 0) > 3.5 * 1024 * 1024;

    let probe = null;
    if (dims && (dims.width > aiMaxDim || dims.height > aiMaxDim)) {
      const target = fitDims(dims.width, dims.height, aiMaxDim);
      probe = await createImageBitmap(blob, {
        resizeWidth: target.width,
        resizeHeight: target.height,
        resizeQuality: 'high'
      });
    } else if (!dims && isLargeFile) {
      // Avoid allocating a full 24MP–61MP bitmap in mobile Chrome RAM when dimensions weren't parsed
      probe = await createImageBitmap(blob, { resizeWidth: aiMaxDim, resizeQuality: 'high' });
    } else {
      try {
        probe = await createImageBitmap(blob);
      } catch (_) {
        probe = await createImageBitmap(blob, { resizeWidth: aiMaxDim, resizeQuality: 'high' });
      }
    }

    try {
      const srcW = probe.width;
      const srcH = probe.height;
      const aiDims = fitDims(srcW, srcH, aiMaxDim);
      const saveDims = fitDims(srcW, srcH, saveMaxDim);

      let apiDataUrl = '';
      if (aiDims.width < srcW || aiDims.height < srcH) {
        const aiBmp = await createImageBitmap(probe, {
          resizeWidth: aiDims.width,
          resizeHeight: aiDims.height,
          resizeQuality: 'high'
        });
        try {
          apiDataUrl = renderSourceToDataUrl(aiBmp, aiBmp.width, aiBmp.height, aiMaxDim, 'image/jpeg', aiQuality);
        } finally {
          if (typeof aiBmp.close === 'function') aiBmp.close();
        }
      } else {
        apiDataUrl = renderSourceToDataUrl(probe, srcW, srcH, aiMaxDim, 'image/jpeg', aiQuality);
      }

      let saveWebp = '';
      if (saveDims.width < srcW || saveDims.height < srcH) {
        const saveBmp = await createImageBitmap(probe, {
          resizeWidth: saveDims.width,
          resizeHeight: saveDims.height,
          resizeQuality: 'high'
        });
        try {
          saveWebp = squarePreview
            ? renderSquareFittedPreview(saveBmp, saveBmp.width, saveBmp.height, saveMaxDim, 'image/webp', saveQuality)
            : renderSourceToDataUrl(saveBmp, saveBmp.width, saveBmp.height, saveMaxDim, 'image/webp', saveQuality);
        } finally {
          if (typeof saveBmp.close === 'function') saveBmp.close();
        }
      } else {
        saveWebp = squarePreview
          ? renderSquareFittedPreview(probe, srcW, srcH, saveMaxDim, 'image/webp', saveQuality)
          : renderSourceToDataUrl(probe, srcW, srcH, saveMaxDim, 'image/webp', saveQuality);
      }

      return { apiB64: apiDataUrl.split(',')[1], saveWebp };
    } finally {
      if (probe && typeof probe.close === 'function') probe.close();
    }
  }

  function decodeViaImgElement(blob, opts) {
    const { aiMaxDim, aiQuality, saveMaxDim, saveQuality, squarePreview = false } = opts;
    const meta = describeBlob(blob);
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (!w || !h) {
            reject(new Error(`Image decoded with empty dimensions for ${meta}.`));
            return;
          }
          if ((w * h) > MAX_PHOTO_PIXELS) {
            reject(new Error(`Photo ${meta} (${w}×${h}) exceeds the 64 MP safety limit.`));
            return;
          }
          const apiDataUrl = renderSourceToDataUrl(img, w, h, aiMaxDim, 'image/jpeg', aiQuality);
          const saveWebp = squarePreview
            ? renderSquareFittedPreview(img, w, h, saveMaxDim, 'image/webp', saveQuality)
            : renderSourceToDataUrl(img, w, h, saveMaxDim, 'image/webp', saveQuality);
          resolve({ apiB64: apiDataUrl.split(',')[1], saveWebp });
        } catch (err) {
          reject(new Error(`Failed to render ${meta}: ${err?.message || 'Canvas memory limit exceeded'}`));
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(`Browser could not decode ${meta}. Please use a standard JPEG or PNG file.`));
      };
      img.src = url;
    });
  }

  async function decodeBlobToPhotoPair(blob, customOpts = {}) {
    if (!blob) throw new Error('No image file provided.');
    const meta = describeBlob(blob);
    const fname = String(blob.name || '');
    const mime = String(blob.type || '');

    if (RAW_EXT_RX.test(fname) || RAW_MIME_RX.test(mime)) {
      throw new Error(`Unsupported camera RAW file ${meta}. Please shoot or export as JPEG/PNG.`);
    }
    if (Number(blob.size || 0) > MAX_PHOTO_BYTES) {
      throw new Error(`Photo ${meta} exceeds the ${Math.round(MAX_PHOTO_BYTES / (1024 * 1024))} MiB safety limit.`);
    }

    const jpegDims = await readJpegDimensions(blob).catch(() => null);
    if (jpegDims && (jpegDims.width * jpegDims.height) > MAX_PHOTO_PIXELS) {
      throw new Error(`Photo ${meta} (${jpegDims.width}×${jpegDims.height}) exceeds the 64 MP safety limit.`);
    }

    const spec = getPhotoQualitySpec();
    const opts = Object.assign({
      aiMaxDim: 2048,
      aiQuality: 0.90,
      saveMaxDim: spec.maxEdge || 2400,
      saveQuality: spec.quality,
      rawSave: spec.raw,
      keepOrigDataUrl: false,
      squarePreview: false
    }, customOpts);

    let pair = null;
    if (typeof window.createImageBitmap === 'function') {
      try {
        pair = await decodeViaImageBitmap(blob, opts);
      } catch (_) {
        pair = null;
      }
    }
    if (!pair) {
      pair = await decodeViaImgElement(blob, opts);
    }

    if (opts.rawSave) {
      try {
        const rawUrl = await readBlobAsDataUrl(blob);
        if (rawUrl && rawUrl.startsWith('data:image/')) {
          pair.origDataUrl = rawUrl;
          pair.saveWebp = rawUrl;
        }
      } catch (_) {}
    } else if (opts.keepOrigDataUrl) {
      // C08: Cap non-Raw edit copies to 3072px to avoid mobile browser RAM exhaustion!
      try {
        const editPair = await decodeViaImageBitmap(blob, {
          aiMaxDim: 3072,
          aiQuality: 0.92,
          saveMaxDim: 3072,
          saveQuality: 0.90,
          squarePreview: false
        }).catch(() => null);
        if (editPair?.apiB64) {
          pair.origDataUrl = `data:image/jpeg;base64,${editPair.apiB64}`;
        }
      } catch (_) {}
    }
    if (!pair.origDataUrl) {
      pair.origDataUrl = pair.apiB64 ? `data:image/jpeg;base64,${pair.apiB64}` : pair.saveWebp;
    }
    return pair;
  }

  // ==================== CONTINUOUS 2-SHOT & MULTI-SHOT PILE FULL-RES CAMERA VIEWFINDER ====================
  function stopFocusPeaking(resetToggle = false) {
    if (camPeakRaf) cancelAnimationFrame(camPeakRaf);
    camPeakRaf = null;
    if (resetToggle) camPeakingOn = false;
    const canvas = document.getElementById('camPeakCanvas');
    if (canvas) {
      canvas.classList.add('hidden');
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    const btn = document.getElementById('camPeakBtn');
    if (btn) btn.classList.toggle('active', Boolean(camPeakingOn));
  }

  function runFocusPeakingLoop(ts) {
    if (!camPeakingOn || !camStream) {
      stopFocusPeaking(false);
      return;
    }
    camPeakRaf = requestAnimationFrame(runFocusPeakingLoop);
    if (ts - camPeakLastTs < 125) return;
    camPeakLastTs = ts;

    const video = document.getElementById('camVideo');
    const canvas = document.getElementById('camPeakCanvas');
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;

    const w = 160;
    const h = Math.max(1, Math.round(w * (video.videoHeight / video.videoWidth)));
    if (!camPeakOffscreen) camPeakOffscreen = document.createElement('canvas');

    const pctx = canvas.getContext('2d');
    const octx = camPeakOffscreen.getContext('2d', { willReadFrequently: true });
    if (!octx || !pctx) return;

    if (camPeakW !== w || camPeakH !== h || !camPeakGray || !camPeakOutImg) {
      camPeakW = w;
      camPeakH = h;
      camPeakOffscreen.width = w;
      camPeakOffscreen.height = h;
      canvas.width = w;
      canvas.height = h;
      camPeakGray = new Uint8Array(w * h);
      camPeakOutImg = pctx.createImageData(w, h);
      camPeakOutU32 = new Uint32Array(camPeakOutImg.data.buffer);
    }

    octx.drawImage(video, 0, 0, w, h);
    const src = octx.getImageData(0, 0, w, h).data;
    const gray = camPeakGray;
    const len = w * h;
    for (let i = 0, p = 0; i < len; i++, p += 4) {
      gray[i] = (src[p] * 77 + src[p + 1] * 150 + src[p + 2] * 29) >> 8;
    }

    camPeakOutU32.fill(0);
    const out = camPeakOutImg.data;
    const THRESH = 110;

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      const prev = row - w;
      const next = row + w;
      for (let x = 1; x < w - 1; x++) {
        const gx = -gray[prev + x - 1] + gray[prev + x + 1]
                   - (gray[row + x - 1] << 1) + (gray[row + x + 1] << 1)
                   - gray[next + x - 1] + gray[next + x + 1];
        const gy = -gray[prev + x - 1] - (gray[prev + x] << 1) - gray[prev + x + 1]
                   + gray[next + x - 1] + (gray[next + x] << 1) + gray[next + x + 1];
        const mag = (gx < 0 ? -gx : gx) + (gy < 0 ? -gy : gy);
        if (mag > THRESH) {
          const p = (row + x) << 2;
          out[p] = 255;
          out[p + 1] = 36;
          out[p + 2] = 66;
          out[p + 3] = Math.min(245, 120 + ((mag - THRESH) >> 1));
        }
      }
    }
    pctx.putImageData(camPeakOutImg, 0, 0);
  }

  window.toggleFocusPeaking = () => {
    camPeakingOn = !camPeakingOn;
    const btn = document.getElementById('camPeakBtn');
    const canvas = document.getElementById('camPeakCanvas');
    if (btn) btn.classList.toggle('active', camPeakingOn);
    if (camPeakingOn) {
      if (canvas) canvas.classList.remove('hidden');
      camPeakLastTs = 0;
      if (camPeakRaf) cancelAnimationFrame(camPeakRaf);
      camPeakRaf = requestAnimationFrame(runFocusPeakingLoop);
      toast('🎯 Focus peaking ON (sharp edges glow red)', 1800);
    } else {
      stopFocusPeaking(false);
    }
  };

  function getCameraLensShortLabel(dev, idx) {
    const lbl = String(dev?.label || '').toLowerCase();
    if (/\b(front|user|selfie|facetime)\b/.test(lbl)) return '📷 Front';
    if (/ultra|0\.5|0\.6|wide/.test(lbl)) return '📷 Wide';
    if (/tele|2x|3x|5x/.test(lbl)) return '📷 Tele';
    if (/macro/.test(lbl)) return '📷 Macro';
    if (/back|rear|environment/.test(lbl)) return idx === 0 ? '📷 Rear' : `📷 Rear ${idx + 1}`;
    return idx === 0 ? '📷 1x' : `📷 Cam ${idx + 1}`;
  }

  async function refreshCameraLensControls(track) {
    const lensBtn = document.getElementById('camLensBtn');
    const zoomBtn = document.getElementById('camZoomBtn');
    const caps = track?.getCapabilities ? track.getCapabilities() : {};
    const settings = track?.getSettings ? track.getSettings() : {};
    camActiveDeviceId = settings.deviceId || camActiveDeviceId || '';

    try {
      const allDevs = await navigator.mediaDevices.enumerateDevices();
      const vids = allDevs.filter(d => d.kind === 'videoinput');
      camRearDevices = vids;

      if (lensBtn) {
        if (camRearDevices.length > 1) {
          const curIdx = Math.max(0, camRearDevices.findIndex(d => d.deviceId === camActiveDeviceId));
          lensBtn.textContent = getCameraLensShortLabel(camRearDevices[curIdx], curIdx);
          lensBtn.classList.remove('hidden');
        } else {
          lensBtn.classList.add('hidden');
        }
      }
    } catch (_) {
      if (lensBtn) lensBtn.classList.add('hidden');
    }

    if (zoomBtn) {
      if (caps?.zoom && typeof caps.zoom.min === 'number' && caps.zoom.min < 0.99) {
        camZoomMin = caps.zoom.min;
        const curZoom = typeof settings.zoom === 'number' ? settings.zoom : 1;
        camZoomWideOn = curZoom < 0.95;
        const wideTxt = camZoomMin <= 0.65 ? '0.5x' : `${camZoomMin.toFixed(1)}x`;
        zoomBtn.textContent = camZoomWideOn ? `${wideTxt} ✓` : wideTxt;
        zoomBtn.classList.toggle('wide-on', camZoomWideOn);
        zoomBtn.classList.remove('hidden');
      } else {
        camZoomMin = 1;
        camZoomWideOn = false;
        zoomBtn.classList.add('hidden');
        zoomBtn.classList.remove('wide-on');
      }
    }
  }

  window.toggleCamUltrawideZoom = async () => {
    const track = camStream?.getVideoTracks?.()[0];
    if (!track) return;
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (!caps?.zoom || caps.zoom.min >= 0.99) return;
    const nextWide = !camZoomWideOn;
    const targetZoom = nextWide
      ? caps.zoom.min
      : Math.max(caps.zoom.min, Math.min(caps.zoom.max || 1, 1));
    try {
      await track.applyConstraints({ advanced: [{ zoom: targetZoom }] });
      camZoomWideOn = nextWide;
      const zoomBtn = document.getElementById('camZoomBtn');
      const wideTxt = caps.zoom.min <= 0.65 ? '0.5x' : `${caps.zoom.min.toFixed(1)}x`;
      if (zoomBtn) {
        zoomBtn.textContent = camZoomWideOn ? `${wideTxt} ✓` : wideTxt;
        zoomBtn.classList.toggle('wide-on', camZoomWideOn);
      }
      toast(camZoomWideOn ? `Ultrawide ${wideTxt} lens active` : 'Standard 1x lens active', 1600);
    } catch (_) {
      toast('Zoom control not supported on this lens', 2200);
    }
  };

  function isSecondaryRearLensLabel(lbl) {
    return /ultra|wide|0\.5|0\.6|macro|tele|depth|ir\b|tof\b/i.test(String(lbl || ''));
  }

  function pickPrimaryRearCameraId(devices) {
    const vids = (Array.isArray(devices) ? devices : []).filter(d => d && d.kind === 'videoinput' && d.deviceId);
    if (!vids.length) return '';
    const rear = vids.filter(d => {
      const l = String(d.label || '').toLowerCase();
      if (/\b(front|user|selfie|facetime)\b/.test(l)) return false;
      return /back|rear|environment|camera2\s*0/i.test(l) || !l;
    });
    const pool = rear.length ? rear : vids;
    const mainCandidates = pool.filter(d => !isSecondaryRearLensLabel(d.label));
    const cam0 = mainCandidates.find(d => /camera2\s*0\b|facing back/i.test(d.label || '') && /\b0\b/.test(d.label || ''));
    if (cam0) return cam0.deviceId;
    if (mainCandidates.length) return mainCandidates[0].deviceId;
    return pool[0]?.deviceId || '';
  }

  function isCameraStillActive(expectedCamSeq) {
    const modal = document.getElementById('cameraModal');
    return expectedCamSeq === camOpenSeq && Boolean(modal && !modal.classList.contains('hidden'));
  }

  async function bindStreamToViewfinder(stream, allowPrimaryLensSwitch = true, expectedCamSeq = camOpenSeq) {
    if (!isCameraStillActive(expectedCamSeq)) {
      stream?.getTracks?.().forEach(t => t.stop());
      return false;
    }
    const video = document.getElementById('camVideo');
    camStream = stream;
    video.srcObject = stream;
    await video.play();
    if (!isCameraStillActive(expectedCamSeq)) {
      stream?.getTracks?.().forEach(t => t.stop());
      if (camStream === stream) camStream = null;
      return false;
    }

    let track = camStream.getVideoTracks()[0];
    let caps = track?.getCapabilities ? track.getCapabilities() : {};

    // Force main 1x rear camera if Android auto-picked an ultrawide/macro/tele lens and user hasn't picked a custom lens
    if (allowPrimaryLensSwitch && !cfg.preferredCameraId && track) {
      let stoppedOld = false;
      try {
        const allDevs = await navigator.mediaDevices.enumerateDevices();
        if (!isCameraStillActive(expectedCamSeq)) {
          stream?.getTracks?.().forEach(t => t.stop());
          return false;
        }
        const curLabel = track.label || '';
        const primaryId = pickPrimaryRearCameraId(allDevs);
        const curDevId = track.getSettings?.()?.deviceId || '';
        if (primaryId && primaryId !== curDevId && isSecondaryRearLensLabel(curLabel)) {
          camStream.getTracks().forEach(t => t.stop());
          stoppedOld = true;
          const mainStream = await openHighResCameraStream(primaryId);
          return await bindStreamToViewfinder(mainStream, false, expectedCamSeq);
        }
      } catch (_) {
        if (stoppedOld && isCameraStillActive(expectedCamSeq)) {
          try {
            const recovered = await openHighResCameraStream('');
            return await bindStreamToViewfinder(recovered, false, expectedCamSeq);
          } catch (recErr) {
            hideCameraUI();
            toast('Camera lens switch failed — opening phone camera', 3200);
            document.getElementById(camMode === 'pile' ? 'pileCamInput' : 'nativeCamInput')?.click();
            return false;
          }
        }
      }
    }

    if (!isCameraStillActive(expectedCamSeq)) {
      stream?.getTracks?.().forEach(t => t.stop());
      if (camStream === stream) camStream = null;
      return false;
    }

    camTorchOn = false;
    const torchBtn = document.getElementById('camTorchBtn');
    if (torchBtn) {
      torchBtn.style.visibility = caps.torch ? 'visible' : 'hidden';
      torchBtn.textContent = '🔦';
    }

    // Explicitly lock zoom to 1.0x when sensor exposes ultrawide < 1.0 so Android never drops to blurry 0.5x
    if (track && caps?.zoom && typeof caps.zoom.min === 'number' && caps.zoom.min < 0.99 && (caps.zoom.max ?? 1) >= 1) {
      try {
        await track.applyConstraints({ advanced: [{ zoom: 1.0 }] });
      } catch (_) {}
    }

    if (track && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
      track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    }

    camImageCapture = null;
    if ('ImageCapture' in window && track) {
      try { camImageCapture = new window.ImageCapture(track); } catch (_) { camImageCapture = null; }
    }

    await refreshCameraLensControls(track);
    if (!isCameraStillActive(expectedCamSeq)) {
      stream?.getTracks?.().forEach(t => t.stop());
      if (camStream === stream) camStream = null;
      return false;
    }
    if (camPeakingOn) {
      document.getElementById('camPeakCanvas')?.classList.remove('hidden');
      if (camPeakRaf) cancelAnimationFrame(camPeakRaf);
      camPeakRaf = requestAnimationFrame(runFocusPeakingLoop);
    }
    return true;
  }

  window.cycleCameraLens = async () => {
    if (camRearDevices.length < 2 || camCapturing) return;
    const curIdx = camRearDevices.findIndex(d => d.deviceId === camActiveDeviceId);
    const nextIdx = (curIdx + 1) % camRearDevices.length;
    const nextDev = camRearDevices[nextIdx];
    if (!nextDev?.deviceId) return;

    const myCamSeq = ++camOpenSeq;
    const prevStream = camStream;
    if (prevStream) {
      prevStream.getTracks().forEach(t => t.stop());
      camStream = null;
    }

    try {
      const nextStream = await openHighResCameraStream(nextDev.deviceId);
      if (!isCameraStillActive(myCamSeq)) {
        nextStream?.getTracks?.().forEach(t => t.stop());
        return;
      }
      cfg.preferredCameraId = nextDev.deviceId;
      CC.persistCfg();
      const bound = await bindStreamToViewfinder(nextStream, false, myCamSeq);
      if (bound) toast(`Switched to ${getCameraLensShortLabel(nextDev, nextIdx)}`, 1600);
    } catch (err) {
      if (!isCameraStillActive(myCamSeq)) return;
      try {
        const fallbackStream = await openHighResCameraStream('');
        await bindStreamToViewfinder(fallbackStream, false, myCamSeq);
      } catch (_) {}
      toast('Could not switch lens: ' + (err?.message || 'busy'), 2600);
    }
  };

  function updateCameraOverlayUI() {
    const badge = document.getElementById('camStepBadge');
    const thumbsEl = document.getElementById('camThumbs');
    const finishBtn = document.getElementById('camFinishBtn');
    const upcBadge = document.getElementById('camUpcBadge');

    if (camMode === 'pile') {
      const n = pilePhotos.length;
      const effFmt = getEffectiveScanFormat();
      const fmtNote = effFmt === 'Auto' ? 'All Formats' : (effFmt === 'Other' ? 'Other Media' : `${effFmt} Only`);
      thumbsEl.classList.remove('hidden');
      if (n === 0) {
        badge.textContent = `📚 Pile Shot 1 (${fmtNote})`;
        badge.className = 'badge badge-purple';
      } else if (n < MAX_PILE_PHOTOS) {
        badge.textContent = `📚 Pile Shot ${n + 1} (${n}/${MAX_PILE_PHOTOS} · ${fmtNote})`;
        badge.className = 'badge badge-green';
      } else {
        badge.textContent = `📚 ${MAX_PILE_PHOTOS}/${MAX_PILE_PHOTOS} Pile Shots Ready`;
        badge.className = 'badge badge-green';
      }
      finishBtn.className = n > 0 ? 'btn btn-green btn-sm' : 'btn btn-secondary btn-sm';
      finishBtn.innerHTML = `📚 Finish &amp; Analyze (<span id="camCountLbl">${n}</span>)`;
      thumbsEl.innerHTML = pilePhotos.map((p, i) => `
        <div class="cam-thumb-item" onclick="openCameraShotLightbox(${i})" title="Tap to inspect sharpness">
          <img src="${p.saveWebp}" />
          <button type="button" class="cam-thumb-remove" onclick="removeCameraShot(${i}, event)" title="Delete shot">×</button>
        </div>
      `).join('');
      upcBadge.classList.add('hidden');
      return;
    }

    const entries = getStagedSlotEntries();
    const n = entries.length;
    thumbsEl.classList.remove('hidden');
    const isVinylFlow = activeFormat === 'Vinyl';
    const isAutoFlow = activeFormat === 'Auto';
    if (camReplaceSlotOnMax && n >= MAX_SCAN_PHOTOS) {
      badge.textContent = stagedSlots.extras.length > 0
        ? 'Shot: Media Close-Up (replaces last Extra)'
        : 'Shot: Media Close-Up (replaces Back)';
      badge.className = 'badge badge-yellow';
    } else if (n >= MAX_SCAN_PHOTOS) {
      badge.textContent = `${MAX_SCAN_PHOTOS}/${MAX_SCAN_PHOTOS} Shots Ready`;
      badge.className = 'badge badge-green';
    } else if (isVinylFlow) {
      if (!stagedSlots.front) { badge.textContent = 'Shot 1: Front Cover'; badge.className = 'badge badge-blue'; }
      else if (!stagedSlots.back) { badge.textContent = 'Shot 2: Back Cover'; badge.className = 'badge badge-purple'; }
      else if (n === 2) { badge.textContent = 'Shot 3: Label Side A'; badge.className = 'badge badge-green'; }
      else if (n === 3) { badge.textContent = 'Shot 4: Label Side B'; badge.className = 'badge badge-green'; }
      else { badge.textContent = `Shot ${n + 1}/${MAX_SCAN_PHOTOS}: Extras (Gatefold / Sleeve / Runout / Defects)`; badge.className = 'badge badge-green'; }
    } else if (isAutoFlow) {
      if (!stagedSlots.front) { badge.textContent = 'Shot 1: Front / Cover'; badge.className = 'badge badge-blue'; }
      else if (!stagedSlots.back) { badge.textContent = 'Shot 2: Back / Side B'; badge.className = 'badge badge-purple'; }
      else if (n === 2) { badge.textContent = 'Shot 3: Spine or Disc/Label (Optional)'; badge.className = 'badge badge-green'; }
      else { badge.textContent = `Shot ${n + 1}/${MAX_SCAN_PHOTOS}: Extra Detail (Optional)`; badge.className = 'badge badge-green'; }
    } else {
      if (!stagedSlots.front) { badge.textContent = 'Shot 1: Front + Side A'; badge.className = 'badge badge-blue'; }
      else if (!stagedSlots.back) { badge.textContent = 'Shot 2: Back + Side B'; badge.className = 'badge badge-purple'; }
      else if (n === 2) { badge.textContent = 'Shot 3: Spine (Optional)'; badge.className = 'badge badge-green'; }
      else { badge.textContent = `Shot ${n + 1}/${MAX_SCAN_PHOTOS}: Extra Detail (Optional)`; badge.className = 'badge badge-green'; }
    }

    finishBtn.className = n > 0 ? 'btn btn-green btn-sm' : 'btn btn-secondary btn-sm';
    finishBtn.innerHTML = `🔍 Finish &amp; Search (<span id="camCountLbl">${n}</span>)`;
    thumbsEl.innerHTML = entries.map((e, i) => `
      <div class="cam-thumb-item" onclick="openCameraShotLightbox(${i})" title="Tap to inspect ${e.label}">
        <img src="${e.photo.saveWebp}" />
        <button type="button" class="cam-thumb-remove" onclick="removeStagedPhoto('${e.slotKey}', ${e.extraIdx}, event)" title="Delete ${e.label}">×</button>
      </div>
    `).join('');

    if (stagedUpc) {
      upcBadge.innerHTML = `<span>║▌ UPC Locked: ${esc(stagedUpc)}</span><button type="button" class="cam-upc-clear" onclick="clearStagedUpc(event)" title="Clear scanned UPC">✕</button>`;
      upcBadge.classList.remove('hidden');
    } else {
      upcBadge.innerHTML = '';
      upcBadge.classList.add('hidden');
    }
  }

  window.openCameraShotLightbox = (idx) => {
    const list = camMode === 'pile' ? pilePhotos : stagedPhotos;
    openLightbox(list.map(p => p.saveWebp), idx);
  };

  window.removeCameraShot = (idx, ev) => {
    if (ev) ev.stopPropagation();
    if (camMode === 'pile') {
      if (idx < 0 || idx >= pilePhotos.length) return;
      pilePhotos.splice(idx, 1);
      if (activePilePhotoIdx >= pilePhotos.length) activePilePhotoIdx = Math.max(0, pilePhotos.length - 1);
      updateCameraOverlayUI();
      if (pilePhotos.length > 0) {
        document.getElementById('pilePreviewImg').src = pilePhotos[activePilePhotoIdx].saveWebp;
        document.getElementById('pileFsImg').src = pilePhotos[activePilePhotoIdx].saveWebp;
        renderPileShotSwitchers();
      } else {
        document.getElementById('pilePreviewWrap').classList.add('hidden');
      }
      toast('Pile shot deleted — ready to retake');
      return;
    }
    const entries = getStagedSlotEntries();
    const target = entries[idx];
    if (!target) return;
    removeStagedPhoto(target.slotKey, target.extraIdx, null);
    toast('Shot deleted — ready to retake');
  };

  async function openHighResCameraStream(preferredId = '') {
    let devId = preferredId || cfg.preferredCameraId || '';
    if (!devId && navigator.mediaDevices?.enumerateDevices) {
      try {
        const devs = await navigator.mediaDevices.enumerateDevices();
        const labeled = devs.filter(d => d.kind === 'videoinput' && d.label);
        if (labeled.length) devId = pickPrimaryRearCameraId(labeled);
      } catch (_) {}
    }
    const attempts = [];
    // Prefer crisp 4K / high-res main 1x rear sensor (graceful fallback to 1080p -> 720p -> default)
    if (devId) {
      attempts.push(
        { video: { deviceId: { exact: devId }, width: { ideal: 3840 }, height: { ideal: 2160 }, focusMode: { ideal: 'continuous' } }, audio: false },
        { video: { deviceId: { exact: devId }, width: { ideal: 1920 }, height: { ideal: 1080 }, focusMode: { ideal: 'continuous' } }, audio: false },
        { video: { deviceId: { exact: devId }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
        { video: { deviceId: { exact: devId } }, audio: false }
      );
    }
    attempts.push(
      { video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 }, focusMode: { ideal: 'continuous' } }, audio: false },
      { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, focusMode: { ideal: 'continuous' } }, audio: false },
      { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: { facingMode: { ideal: 'environment' } }, audio: false }
    );
    let lastErr = null;
    for (const constraints of attempts) {
      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('Camera unavailable');
  }

  async function tapCameraToFocus(ev) {
    const track = camStream?.getVideoTracks?.()[0];
    const stage = document.getElementById('camStage');
    const ring = document.getElementById('camFocusRing');
    if (!track || !stage || !ring) return;

    const rect = stage.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    const nx = Math.max(0, Math.min(1, cx / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, cy / Math.max(1, rect.height)));

    ring.style.left = `${cx}px`;
    ring.style.top = `${cy}px`;
    ring.classList.remove('show');
    void ring.offsetWidth;
    ring.classList.add('show');
    clearTimeout(camFocusTimer);
    camFocusTimer = setTimeout(() => ring.classList.remove('show'), 950);

    try {
      const caps = track.getCapabilities ? track.getCapabilities() : {};
      const adv = {};
      if (caps.pointsOfInterest) adv.pointsOfInterest = [{ x: nx, y: ny }];
      if (Array.isArray(caps.focusMode)) {
        if (caps.focusMode.includes('single-shot')) adv.focusMode = 'single-shot';
        else if (caps.focusMode.includes('continuous')) adv.focusMode = 'continuous';
      }
      if (Object.keys(adv).length) {
        await track.applyConstraints({ advanced: [adv] });
        if (adv.focusMode === 'single-shot' && caps.focusMode.includes('continuous')) {
          setTimeout(() => {
            if (camStream) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
          }, 1600);
        }
      }
    } catch (_) {}
  }

  window.openCameraViewfinder = async (mode = 'single', opts = {}) => {
    camMode = mode === 'pile' ? 'pile' : 'single';
    camReplaceSlotOnMax = Boolean(camMode === 'single' && opts?.replaceSlotOnMax);
    if (!navigator.mediaDevices?.getUserMedia) {
      document.getElementById(camMode === 'pile' ? 'pileCamInput' : 'nativeCamInput').click();
      return;
    }
    const modal = document.getElementById('cameraModal');
    const video = document.getElementById('camVideo');
    const myCamSeq = ++camOpenSeq;
    modal.classList.remove('hidden');
    updateCameraOverlayUI();

    try {
      const stream = await openHighResCameraStream();
      if (!isCameraStillActive(myCamSeq)) {
        stream?.getTracks?.().forEach(t => t.stop());
        return;
      }
      const bound = await bindStreamToViewfinder(stream, true, myCamSeq);
      if (!bound || !isCameraStillActive(myCamSeq)) return;
      try { history.pushState({ view: currentView, modal: 'camera' }, ''); } catch (_) {}

      if (camMode === 'single' && 'BarcodeDetector' in window) {
        const detector = new BarcodeDetector({ formats: ['upc_a', 'upc_e', 'ean_13', 'ean_8', 'code_128'] });
        let lastCheck = 0;
        const detectLoop = async (ts) => {
          if (!camStream || camMode !== 'single') return;
          if (!camPeakingOn && !stagedUpc && ts - lastCheck > 450 && video.readyState >= 2) {
            lastCheck = ts;
            try {
              const codes = await detector.detect(video);
              const raw = codes?.[0]?.rawValue?.replace(/\D/g, '') || '';
              if (raw.length >= 8) {
                if (camIgnoredUpc && raw === camIgnoredUpc) {
                  // Still looking at the barcode the user just cleared — ignore until it leaves the frame!
                  camIgnoredUpcMisses = 0;
                } else {
                  camIgnoredUpc = '';
                  camIgnoredUpcMisses = 0;
                  stagedUpc = raw;
                  document.getElementById('fBarcode').value = raw;
                  playChime();
                  updateCameraOverlayUI();
                  updateStageUI();
                }
              } else if (camIgnoredUpc) {
                camIgnoredUpcMisses++;
                if (camIgnoredUpcMisses >= 3) {
                  camIgnoredUpc = '';
                  camIgnoredUpcMisses = 0;
                }
              }
            } catch (_) {}
          }
          camUpcRaf = requestAnimationFrame(detectLoop);
        };
        camUpcRaf = requestAnimationFrame(detectLoop);
      }
    } catch (_) {
      hideCameraUI();
      toast('In-app camera unavailable — opening phone camera');
      document.getElementById(camMode === 'pile' ? 'pileCamInput' : 'nativeCamInput').click();
    }
  };

  window.toggleCamTorch = async () => {
    const track = camStream?.getVideoTracks?.()[0];
    if (!track) return;
    try {
      camTorchOn = !camTorchOn;
      await track.applyConstraints({ advanced: [{ torch: camTorchOn }] });
      document.getElementById('camTorchBtn').textContent = camTorchOn ? '💡' : '🔦';
    } catch (_) {}
  };

  window.openMediaCloseUpCamera = () => openCameraViewfinder('single', { replaceSlotOnMax: true });

  window.captureViewfinderShot = async () => {
    if (camCapturing) return;
    if (camMode === 'single' && stagedPhotos.length >= MAX_SCAN_PHOTOS && !camReplaceSlotOnMax) { toast(`Max ${MAX_SCAN_PHOTOS} photos reached — tap Finish & Search`); return; }
    if (camMode === 'pile' && pilePhotos.length >= MAX_PILE_PHOTOS) { toast(`Max ${MAX_PILE_PHOTOS} pile photos reached — tap Finish & Analyze`); return; }
    const video = document.getElementById('camVideo');
    if (!video.videoWidth && !camImageCapture) return;

    camCapturing = true;
    const shutterBtn = document.getElementById('camShutterBtn');
    if (shutterBtn) shutterBtn.disabled = true;

    const flash = document.getElementById('camFlash');
    flash.classList.add('flash');
    setTimeout(() => flash.classList.remove('flash'), 160);

    const myStageSeq = stageSeq;
    const spec = getPhotoQualitySpec();
    const decodeOpts = camMode === 'pile'
      ? { aiMaxDim: 3072, aiQuality: 0.92, saveMaxDim: 2048, saveQuality: 0.82, rawSave: false, squarePreview: false }
      : { aiMaxDim: 2048, aiQuality: 0.90, saveMaxDim: spec.maxEdge || 2400, saveQuality: spec.quality, rawSave: spec.raw, keepOrigDataUrl: true, squarePreview: false };

    try {
      let pair = null;
      if (camImageCapture && typeof camImageCapture.takePhoto === 'function') {
        try {
          const photoBlob = await camImageCapture.takePhoto();
          if (photoBlob && photoBlob.size > 0) {
            pair = await decodeBlobToPhotoPair(photoBlob, decodeOpts);
          }
        } catch (_) {
          pair = null;
        }
      }

      if (!pair && video.videoWidth) {
        const apiDataUrl = renderSourceToDataUrl(video, video.videoWidth, video.videoHeight, decodeOpts.aiMaxDim, 'image/jpeg', decodeOpts.aiQuality);
        const origFull = decodeOpts.rawSave
          ? renderSourceToDataUrl(video, video.videoWidth, video.videoHeight, Math.max(video.videoWidth, video.videoHeight), 'image/webp', spec.quality)
          : renderSourceToDataUrl(video, video.videoWidth, video.videoHeight, Math.max(video.videoWidth, video.videoHeight), 'image/jpeg', 0.92);
        const saveWebp = decodeOpts.rawSave
          ? origFull
          : (decodeOpts.squarePreview
            ? renderSquareFittedPreview(video, video.videoWidth, video.videoHeight, decodeOpts.saveMaxDim, 'image/webp', decodeOpts.saveQuality)
            : renderSourceToDataUrl(video, video.videoWidth, video.videoHeight, decodeOpts.saveMaxDim, 'image/webp', decodeOpts.saveQuality));
        pair = { apiB64: apiDataUrl.split(',')[1], saveWebp, origDataUrl: origFull };
      }

      if (pair) {
        if (camMode === 'pile') {
          pilePhotos.push(pair);
          updateCameraOverlayUI();
          toast(`Shot ${pilePhotos.length} captured — tap thumb to check sharpness, or Finish & Analyze`);
        } else {
          if (myStageSeq !== stageSeq) return;
          if (!pair.origDataUrl) pair.origDataUrl = pair.apiB64 ? `data:image/jpeg;base64,${pair.apiB64}` : pair.saveWebp;
          pair.autoCropped = false;
          pair.spineCropped = false;
          pair.cropBox = null;
          pair.rotationDeg = 0;
          let placed;
          if (stagedPhotos.length >= MAX_SCAN_PHOTOS && camReplaceSlotOnMax) {
            if (Array.isArray(stagedSlots.extras) && stagedSlots.extras.length > 0) {
              const lastIdx = stagedSlots.extras.length - 1;
              stagedSlots.extras[lastIdx] = pair;
              placed = { slotKey: 'extra', extraIdx: lastIdx, replaced: true };
            } else {
              stagedSlots.back = pair;
              placed = { slotKey: 'back', extraIdx: -1, replaced: true };
            }
            syncStagedPhotosCompat();
          } else {
            placed = assignPhotoToFirstEmptySlot(pair);
          }
          updateStageUI();
          updateCameraOverlayUI();
          const nNow = getStagedPhotoCount();
          if (placed.replaced) toast('Media close-up captured! Tap 🔍 Finish & Search');
          else if (activeFormat === 'Vinyl') {
            if (placed.slotKey === 'front') toast('Front Cover captured! Flip for Back Cover');
            else if (placed.slotKey === 'back') toast('Back Cover captured! Snap Label Side A');
            else if (nNow === 3) toast('Label Side A captured! Flip for Label Side B');
            else if (nNow === 4) toast('Label Side B captured! Snap Extras (optional) or Finish & Search');
            else toast(`Extra shot (${nNow}/${MAX_SCAN_PHOTOS}) captured! Tap 🔍 Finish & Search`);
          } else if (activeFormat === 'Auto') {
            if (placed.slotKey === 'front') toast('Front / Cover captured! Flip for Back / Side B');
            else if (placed.slotKey === 'back') toast('Back / Side B captured! Snap Spine or Disc/Label (optional) or Finish & Search');
            else toast(`Shot ${nNow}/${MAX_SCAN_PHOTOS} captured! Tap 🔍 Finish & Search`);
          } else {
            if (placed.slotKey === 'front') toast('Front + Side A captured! Flip for Back + Side B');
            else if (placed.slotKey === 'back') toast('Back + Side B captured! Snap Spine (optional) or Finish & Search');
            else toast(`Shot ${nNow}/${MAX_SCAN_PHOTOS} captured! Tap 🔍 Finish & Search`);
          }
        }
      }
    } catch (err) {
      toast('Capture failed: ' + (err?.message || 'Unknown camera error'), 4200);
    } finally {
      camCapturing = false;
      if (shutterBtn) shutterBtn.disabled = false;
    }
  };

  function extractBox2d(entry) {
    const raw = Array.isArray(entry) ? entry : (Array.isArray(entry?.box_2d) ? entry.box_2d : null);
    if (!raw || raw.length !== 4) return null;
    const nums = raw.map(Number);
    return nums.every(Number.isFinite) ? nums : null;
  }

  async function autoCropStagedPhotosNow(targetSlots = null, opts = {}) {
    const { force = false, bypassSetting = false, allowManualOverride = false } = (opts && typeof opts === 'object') ? opts : {};
    const entries = getStagedSlotEntries();
    if ((!bypassSetting && !cfg.autoCropPhotos) || !CC.isAiReady() || !entries.length) return 0;
    if (isDeviceOffline()) {
      toast('Offline — auto-crop skipped (tap ✂️ anytime to crop locally)', 3200);
      return 0;
    }
    const myStageSeq = stageSeq;
    batchAutoCropCancelled = false;
    const spec = getPhotoQualitySpec();

    const targets = (Array.isArray(targetSlots) ? targetSlots : entries).filter(e => {
      if (!e || !e.photo) return false;
      if (e.photo.manualCropped && !allowManualOverride) return false;
      if (!force && e.photo.autoCropped) return false;
      return true;
    });
    if (!targets.length) return 0;

    let croppedCount = 0;
    let errorCount = 0;
    let anyRoleDetected = false;

    try {
      // Batch ALL target photos into ONE single multi-image Gemini call (1 API call instead of N!)
      setStatus(`✨ Auto-identifying & framing ${targets.length} photo${targets.length === 1 ? '' : 's'}...`, true, { cancellable: true });
      const prepared = [];
      for (let t = 0; t < targets.length; t++) {
        if (batchAutoCropCancelled || myStageSeq !== stageSeq) break;
        const entry = targets[t];
        const p = entry.photo;
        if (!p || !stagedPhotos.includes(p)) continue;
        if (p.manualCropped && !allowManualOverride) continue;
        if (!force && p.autoCropped) continue;
        const srcUrl = p.origDataUrl || (p.apiB64 ? `data:image/jpeg;base64,${p.apiB64}` : p.saveWebp);
        const b64 = await renderDataUrlToCompactJpegB64(srcUrl, 1280, 0.84);
        if (!b64) { errorCount++; continue; }
        prepared.push({ entry, photo: p, srcUrl, b64 });
      }
      if (!prepared.length || batchAutoCropCancelled || myStageSeq !== stageSeq) return 0;

      const batchPrompt = `Inspect these ${prepared.length} photo(s) of physical music media (cassette, CD, vinyl, VHS, 8-track, etc.) labeled [Photo 0] through [Photo ${prepared.length - 1}].
For EACH photo index 0..${prepared.length - 1}:
1. Identify the photo's "role" from what is visually shown (do NOT assume any order):
   - "front": front cover artwork, front of case/jacket, or Side A with front cover
   - "back": back cover tracklist/barcode, back of case/jacket, or Side B
   - "spine": close-up focused on the narrow side edge/spine ONLY
   - "label_a": close-up of a Vinyl center label Side A / Side 1
   - "label_b": close-up of a Vinyl center label Side B / Side 2
   - "disc": close-up of a CD/DVD/MiniDisc disc face or bare cassette shell
   - "extra": gatefold, inner sleeve, runout/matrix close-up, insert, lyric sheet, or defect detail
2. ALWAYS return "box_2d": [ymin, xmin, ymax, xmax] on a 0-1000 scale tightly framing the physical media/case/sleeve/spine to remove dead table, background, and hand whitespace (even if already tightly framed — NEVER return null).
3. ALWAYS return "content_top_edge": which edge of the photo the TOP of the cover artwork, cassette shell, disc label, or upright text currently faces ("top" = already upright, "left" = sideways with top facing left edge, "bottom" = upside down, "right" = sideways with top facing right edge).
4. If "role" is "spine", return "spine_text_direction" describing the exact reading direction of the spine text in the photo ("left_to_right" = upright horizontal, "right_to_left" = upside-down horizontal, "bottom_to_top" = vertical reading upward, "top_to_bottom" = vertical reading downward). Otherwise return "left_to_right".
Return ONLY valid JSON:
{
  "items": [
    { "index": 0, "role": "front" | "back" | "spine" | "label_a" | "label_b" | "disc" | "extra", "box_2d": [ymin, xmin, ymax, xmax], "content_top_edge": "top" | "left" | "bottom" | "right", "spine_text_direction": "left_to_right" | "right_to_left" | "bottom_to_top" | "top_to_bottom" }
  ]
}`;

      const parts = [{ text: batchPrompt }];
      prepared.forEach((item, idx) => {
        parts.push({ text: `[Photo ${idx}]` });
        parts.push({ inline_data: { mime_type: 'image/jpeg', data: item.b64 } });
      });

      const batchRes = await CC.callAI(parts, 'MEDIUM', { retryLabel: 'Batch Auto-Crop' });
      if (batchAutoCropCancelled || myStageSeq !== stageSeq) return 0;

      const allowedRoles = ['front', 'back', 'spine', 'label_a', 'label_b', 'disc', 'extra'];
      const byIndex = new Map();
      (Array.isArray(batchRes?.items) ? batchRes.items : []).forEach((it, i) => {
        const idx = (it && it.index !== undefined && it.index !== null && it.index !== '') ? Number(it.index) : i;
        if (Number.isInteger(idx) && idx >= 0 && idx < prepared.length && !byIndex.has(idx)) {
          byIndex.set(idx, it);
        }
      });

      for (let idx = 0; idx < prepared.length; idx++) {
        if (batchAutoCropCancelled || myStageSeq !== stageSeq) break;
        const { entry, photo: p, srcUrl } = prepared[idx];
        if (!stagedPhotos.includes(p)) continue;
        if (p.manualCropped && !allowManualOverride) continue;
        if (!force && p.autoCropped) continue;
        const raw = byIndex.get(idx);
        if (!raw) { errorCount++; continue; }

        const rawRole = String(raw.role || '').trim().toLowerCase();
        const detectedRole = allowedRoles.includes(rawRole) ? rawRole : null;
        if (detectedRole) {
          p.detectedRole = detectedRole;
          anyRoleDetected = true;
        }
        const isSpine = (detectedRole || entry.slotKey) === 'spine';
        const validBox = extractBox2d(raw);
        const minSpan = isSpine ? 25 : 120;
        let cleanBox = null;
        if (validBox) {
          const isUnit = Math.max(...validBox) > 0 && Math.max(...validBox) <= 1.01;
          let [y1, x1, y2, x2] = validBox.map(v => Math.max(0, Math.min(1000, isUnit ? v * 1000 : v)));
          if (y1 > y2) [y1, y2] = [y2, y1];
          if (x1 > x2) [x1, x2] = [x2, x1];
          if ((x2 - x1) >= minSpan && (y2 - y1) >= minSpan) {
            cleanBox = [Math.round(y1), Math.round(x1), Math.round(y2), Math.round(x2)];
          }
        }
        const rot = isSpine
          ? spineTextDirectionToDeg(raw.spine_text_direction, raw.spine_rotation)
          : contentTopEdgeToDeg(raw.content_top_edge, raw.content_rotation);
        const needsCrop = Boolean(cleanBox && shouldApplyCropBox(cleanBox));

        if (isSpine) {
          let thumbUrl = '';
          if (cleanBox && (needsCrop || rot !== 0)) {
            thumbUrl = await cropImageByBox(srcUrl, cleanBox, {
              minBoxSpan: 25,
              padFrac: 0.025,
              maxLongEdge: spec.raw ? null : spec.spineMaxW,
              maxWidthOnly: !spec.raw,
              rotationDeg: rot,
              quality: spec.quality
            }) || '';
            p.cropBox = cleanBox;
            p.rotationDeg = rot;
            p.spineRotation = rot;
          } else if (rot !== 0) {
            thumbUrl = await rotateDataUrlByDeg(srcUrl, rot, 'image/webp', spec.quality, spec.raw ? null : spec.spineMaxW);
            p.rotationDeg = rot;
            p.spineRotation = rot;
          }
          if (batchAutoCropCancelled || myStageSeq !== stageSeq) break;
          if (thumbUrl) {
            p.saveWebp = thumbUrl;
            stagedSpineSourceUrl = srcUrl;
            stagedSpineThumbUrl = thumbUrl;
            stagedSpineFlipped = rot === 180;
            stagedSpineDismissed = false;
            if (allowManualOverride) stagedSpineManual = false;
            croppedCount++;
          }
          p.autoCropped = true;
          p.spineCropped = true;
          if (allowManualOverride) p.manualCropped = false;
        } else {
          if (needsCrop) {
            const cropped = await cropImageByBox(srcUrl, cleanBox, {
              minBoxSpan: 120,
              padFrac: 0.025,
              maxLongEdge: spec.raw ? null : spec.maxEdge,
              maxWidthOnly: false,
              rotationDeg: rot,
              quality: spec.quality
            });
            if (batchAutoCropCancelled || myStageSeq !== stageSeq) break;
            if (cropped) {
              p.saveWebp = cropped;
              p.cropBox = cleanBox;
              p.rotationDeg = rot;
              croppedCount++;
            }
          } else if (rot !== 0) {
            const rotated = await rotateDataUrlByDeg(srcUrl, rot, 'image/webp', spec.quality, spec.raw ? null : spec.maxEdge);
            if (batchAutoCropCancelled || myStageSeq !== stageSeq) break;
            if (rotated) {
              p.saveWebp = rotated;
              p.rotationDeg = rot;
              croppedCount++;
            }
          }
          p.autoCropped = true;
          if (allowManualOverride) p.manualCropped = false;
        }
        updateStageUI();
      }

      // Automatically assign/re-slot staged photos using Gemini's detected roles (Front/Back/Spine/Extra)!
      if (anyRoleDetected && !batchAutoCropCancelled && myStageSeq === stageSeq) {
        const curEntries = getStagedSlotEntries();
        const rolePlan = curEntries.map(e => ({
          photo: e.photo,
          role: e.photo.detectedRole || (e.slotKey === 'extra' ? 'extra' : e.slotKey)
        }));
        if (applyDetectedRolesToStagedSlots(rolePlan)) {
          updateStageUI();
        }
      }
      if (errorCount > 0 && !batchAutoCropCancelled) {
        toast(`Auto-crop skipped ${errorCount} photo(s) — tap ✂️ to frame manually if needed`, 2800);
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toast('Auto-crop skipped — photos still staged cleanly', 2600);
      }
    } finally {
      setStatus('', false);
    }
    return croppedCount;
  }

  window.closeCameraViewfinder = () => {
    const modeNow = camMode;
    hideCameraUI();
    if (history.state?.modal === 'camera') {
      try { history.back(); } catch (_) {}
    }
    if (modeNow === 'pile' && pilePhotos.length > 0) {
      applyLoadedPilePhotos(pilePhotos, false);
    } else if (modeNow === 'single' && getStagedPhotoCount() > 0 && cfg.autoCropPhotos && CC.isAiReady()) {
      autoCropStagedPhotosNow().catch(() => {});
    }
  };

  window.finishCameraAndSearch = async () => {
    const modeNow = camMode;
    const hasSingleShots = getStagedPhotoCount() > 0;
    const hasPileShots = pilePhotos.length > 0;
    hideCameraUI();
    if (history.state?.modal === 'camera') {
      try { history.replaceState({ view: currentView, modal: null }, ''); } catch (_) {}
    }
    if (modeNow === 'single' && hasSingleShots) {
      // Zero double-pull: runFullScan() -> runVisionOCR() crops, rotates & assigns roles in the SAME single Gemini call!
      runFullScan();
    } else if (modeNow === 'pile' && hasPileShots) {
      applyLoadedPilePhotos(pilePhotos, true);
    }
  };

  window.fallbackToNativeCam = () => {
    const targetId = camMode === 'pile' ? 'pileCamInput' : 'nativeCamInput';
    closeCameraViewfinder();
    document.getElementById(targetId).click();
  };

  async function stagePhotoFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const myStageSeq = stageSeq;
    const spec = getPhotoQualitySpec();
    setStatus(`Processing ${files.length} photo(s) (${spec.label})...`, true);
    const addedEntries = [];
    try {
      for (const file of files) {
        if (myStageSeq !== stageSeq) return;
        if (getStagedPhotoCount() >= MAX_SCAN_PHOTOS) { toast(`Max ${MAX_SCAN_PHOTOS} photos per scan`); break; }
        const pair = await decodeBlobToPhotoPair(file, {
          aiMaxDim: 2048,
          aiQuality: 0.90,
          saveMaxDim: spec.maxEdge || 2400,
          saveQuality: spec.quality,
          rawSave: spec.raw,
          keepOrigDataUrl: true,
          squarePreview: false
        });
        if (myStageSeq !== stageSeq) return;
        pair.autoCropped = false;
        pair.spineCropped = false;
        pair.cropBox = null;
        pair.rotationDeg = 0;
        const placed = assignPhotoToFirstEmptySlot(pair);
        const lbl = formatPhotoRoleLabel(pair.detectedRole, placed.slotKey, placed.extraIdx);
        addedEntries.push({ slotKey: placed.slotKey, extraIdx: placed.extraIdx, label: lbl, photo: pair });
      }
      if (myStageSeq !== stageSeq) return;
      updateStageUI();
      if (cfg.autoCropPhotos && CC.isAiReady() && addedEntries.length) {
        const cnt = await autoCropStagedPhotosNow(addedEntries);
        if (myStageSeq !== stageSeq) return;
        toast(cnt > 0
          ? `✂️ Auto-cropped ${cnt} photo(s) — tap ✂️ to adjust or Search & Verify`
          : `${getStagedPhotoCount()} photo(s) ready — tap Search & Verify`);
      } else {
        setStatus('', false);
        toast(`${getStagedPhotoCount()} photo(s) ready — tap Search & Verify`);
      }
    } catch (err) {
      setStatus('', false);
      if (err?.name !== 'AbortError') toast('Photo error: ' + (err?.message || 'Could not read image'), 5000);
    }
  }

  window.autoCropAllStagedPhotosUI = async () => runButtonGuarded('btnAutoCropAllStaged', '⏳ Cropping...', async () => {
    const entries = getStagedSlotEntries();
    if (!entries.length) { toast('Stage photos first'); return; }
    if (isDeviceOffline()) { toast('Offline — use ✂️ manual crop instead', 3000); return; }
    if (!CC.isAiReady()) { toast('Add & verify your Gemini API Key first', 3000); openOnboardingWizard(2); return; }
    const manualCount = entries.filter(e => e.photo?.manualCropped).length;
    let allowManualOverride = false;
    if (manualCount > 0) {
      if (manualCount === entries.length) {
        if (!confirm(`Re-auto-crop all ${manualCount} manually cropped photo${manualCount === 1 ? '' : 's'}?`)) return;
        allowManualOverride = true;
      } else {
        allowManualOverride = confirm(`You have ${manualCount} manually cropped photo${manualCount === 1 ? '' : 's'}. Click OK to re-crop ALL photos, or Cancel to keep your manual crop${manualCount === 1 ? '' : 's'} and auto-crop the rest.`);
      }
    }
    const cnt = await autoCropStagedPhotosNow(entries, { force: true, bypassSetting: true, allowManualOverride });
    toast(cnt > 0 ? `✨ Auto-cropped ${cnt} photo${cnt === 1 ? '' : 's'}` : 'Photos already tightly framed', 2400);
  });

  window.autoCropSingleStagedPhoto = async (slotKey, extraIdx = -1, ev = null) => {
    if (typeof extraIdx === 'object' && extraIdx !== null && ev === null) { ev = extraIdx; extraIdx = -1; }
    if (ev) ev.stopPropagation();
    if (isDeviceOffline()) { toast('Offline — tap ✂️ to crop manually', 2800); return; }
    if (!CC.isAiReady()) { toast('Add & verify your Gemini API Key first', 2800); openOnboardingWizard(2); return; }
    const isSpine = slotKey === 'spine';
    const photo = getStagedSlotPhoto(slotKey, extraIdx);
    const srcUrl = isSpine
      ? (photo?.origDataUrl || stagedSpineSourceUrl || stagedSpineThumbUrl || photo?.saveWebp || '')
      : (photo?.origDataUrl || (photo?.apiB64 ? `data:image/jpeg;base64,${photo.apiB64}` : photo?.saveWebp) || '');
    if (!srcUrl) return;
    const mySeq = stageSeq;
    setStatus('✨ Auto-cropping photo...', true, { cancellable: true });
    try {
      const res = await autoCropImageWithGemini(srcUrl, isSpine ? 'spine' : 'auto');
      setStatus('', false);
      if (mySeq !== stageSeq) return;
      if (res.error && !res.box_2d && !res.spine_rotation && !res.content_rotation) {
        toast('Auto-crop: ' + res.error, 3200);
        return;
      }
      const spec = getPhotoQualitySpec();
      const treatAsSpine = isSpine || res.role === 'spine';
      if (treatAsSpine) {
        const rot = res.spine_rotation || 0;
        const thumbUrl = res.box_2d
          ? await cropImageByBox(srcUrl, res.box_2d, {
            minBoxSpan: 25,
            padFrac: 0.025,
            maxLongEdge: spec.raw ? null : spec.spineMaxW,
            maxWidthOnly: !spec.raw,
            rotationDeg: rot,
            quality: spec.quality
          })
          : (rot ? await rotateDataUrlByDeg(srcUrl, rot, 'image/webp', spec.quality, spec.raw ? null : spec.spineMaxW) : srcUrl);
        if (thumbUrl && mySeq === stageSeq) {
          stagedSpineThumbUrl = thumbUrl;
          stagedSpineSourceUrl = srcUrl;
          stagedSpineFlipped = rot === 180;
          stagedSpineManual = false;
          stagedSpineDismissed = false;
          if (photo) {
            photo.saveWebp = thumbUrl;
            photo.cropBox = res.box_2d || photo.cropBox || null;
            photo.rotationDeg = rot;
            photo.spineRotation = rot;
            photo.autoCropped = true;
            photo.manualCropped = false;
            photo.spineCropped = true;
            if (res.role === 'spine' && photo !== stagedSlots.spine) {
              photo.detectedRole = 'spine';
              const curEntries = getStagedSlotEntries();
              const rolePlan = curEntries.map(e => ({
                photo: e.photo,
                role: e.photo === photo ? 'spine' : (e.photo.detectedRole || (e.slotKey === 'extra' ? 'extra' : e.slotKey))
              }));
              applyDetectedRolesToStagedSlots(rolePlan);
            }
          }
          if (currentExtracted) {
            currentExtracted.spine_thumb_url = thumbUrl;
            currentExtracted.spine_source_url = srcUrl;
            currentExtracted.spine_flipped = stagedSpineFlipped;
          }
          if (currentInspected) {
            currentInspected.spine_thumb_url = thumbUrl;
            currentInspected.spine_source_url = srcUrl;
            currentInspected.spine_flipped = stagedSpineFlipped;
          }
          updateStageUI();
          toast('✨ Spine auto-cropped', 2000);
        }
      } else if (photo) {
        const rot = res.content_rotation || 0;
        if (res.box_2d && shouldApplyCropBox(res.box_2d)) {
          const cropped = await cropImageByBox(srcUrl, res.box_2d, {
            minBoxSpan: 120,
            padFrac: 0.025,
            maxLongEdge: spec.raw ? null : spec.maxEdge,
            maxWidthOnly: false,
            rotationDeg: rot,
            quality: spec.quality
          });
          if (cropped && mySeq === stageSeq) {
            photo.saveWebp = cropped;
            photo.cropBox = res.box_2d;
            photo.rotationDeg = rot;
            photo.autoCropped = true;
            photo.manualCropped = false;
            updateStageUI();
            toast(rot ? '✨ Photo auto-rotated & cropped' : '✨ Photo auto-cropped', 2000);
            return;
          }
        } else if (rot !== 0) {
          const rotated = await rotateDataUrlByDeg(srcUrl, rot, 'image/webp', spec.quality, spec.raw ? null : spec.maxEdge);
          if (rotated && mySeq === stageSeq) {
            photo.saveWebp = rotated;
            photo.rotationDeg = rot;
            photo.autoCropped = true;
            photo.manualCropped = false;
            updateStageUI();
            toast('↻ Photo auto-rotated upright', 2000);
            return;
          }
        }
        photo.autoCropped = true;
        toast('Already tightly framed — tap ✂️ to fine-tune', 2200);
      }
    } catch (err) {
      setStatus('', false);
      if (err?.name !== 'AbortError') toast('Auto-crop failed: ' + (err?.message || 'Error'), 3200);
    }
  };

  window.removeStagedPhoto = (slotKey, extraIdx = -1, ev = null) => {
    if (typeof extraIdx === 'object' && extraIdx !== null && ev === null) { ev = extraIdx; extraIdx = -1; }
    if (ev) ev.stopPropagation();
    if (slotKey === 'front') stagedSlots.front = null;
    else if (slotKey === 'back') stagedSlots.back = null;
    else if (slotKey === 'spine') {
      stagedSlots.spine = null;
      stagedSpineThumbUrl = '';
      stagedSpineSourceUrl = '';
      stagedSpineFlipped = false;
      stagedSpineManual = false;
      stagedSpineDismissed = true;
      if (currentExtracted) { currentExtracted.spine_thumb_url = ''; currentExtracted.spine_source_url = ''; currentExtracted.spine_flipped = false; }
      if (currentInspected) { currentInspected.spine_thumb_url = ''; currentInspected.spine_source_url = ''; currentInspected.spine_flipped = false; }
    } else if (slotKey === 'extra' && extraIdx >= 0 && extraIdx < stagedSlots.extras.length) {
      stagedSlots.extras.splice(extraIdx, 1);
    }
    syncStagedPhotosCompat();
    updateStageUI();
    updateCameraOverlayUI();
  };

  async function rotateStagedSpineByDeg(deg, ev) {
    if (ev) ev.stopPropagation();
    const cur = stagedSpineThumbUrl || currentExtracted?.spine_thumb_url || stagedSlots.spine?.saveWebp || '';
    if (!cur) return;
    if (!stagedSpineSourceUrl) stagedSpineSourceUrl = stagedSlots.spine?.origDataUrl || cur;
    const spec = getPhotoQualitySpec();
    const rotated = await rotateDataUrlByDeg(cur, deg, 'image/webp', spec.quality, spec.raw ? null : spec.spineMaxW);
    stagedSpineThumbUrl = rotated;
    stagedSpineFlipped = !stagedSpineFlipped;
    if (stagedSlots.spine) {
      stagedSlots.spine.saveWebp = rotated;
      stagedSlots.spine.rotationDeg = ((Number(stagedSlots.spine.rotationDeg) || 0) + deg) % 360;
      stagedSlots.spine.spineRotation = stagedSlots.spine.rotationDeg;
    }
    if (currentExtracted) {
      currentExtracted.spine_thumb_url = rotated;
      currentExtracted.spine_source_url = stagedSpineSourceUrl;
      currentExtracted.spine_flipped = stagedSpineFlipped;
    }
    if (currentInspected) {
      currentInspected.spine_thumb_url = rotated;
      currentInspected.spine_source_url = stagedSpineSourceUrl;
      currentInspected.spine_flipped = stagedSpineFlipped;
    }
    updateStageUI();
    toast(`↻ Spine rotated ${deg}°`, 1600);
  }
  window.rotateStagedSpine90 = (ev) => rotateStagedSpineByDeg(90, ev);
  window.flipStagedSpine180 = (ev) => rotateStagedSpineByDeg(180, ev);

  window.rotateStagedPhoto90 = async (slotKey, extraIdx = -1, ev = null) => {
    if (typeof extraIdx === 'object' && extraIdx !== null && ev === null) { ev = extraIdx; extraIdx = -1; }
    if (ev) ev.stopPropagation();
    if (slotKey === 'spine') {
      await rotateStagedSpineByDeg(90, ev);
      return;
    }
    const photo = getStagedSlotPhoto(slotKey, extraIdx);
    if (!photo) return;
    const spec = getPhotoQualitySpec();
    const nextRot = ((Number(photo.rotationDeg) || 0) + 90) % 360;
    let nextWebp = '';
    if (photo.origDataUrl && Array.isArray(photo.cropBox) && photo.cropBox.length === 4) {
      nextWebp = await cropImageByBox(photo.origDataUrl, photo.cropBox, {
        minBoxSpan: 120,
        padFrac: 0.025,
        maxLongEdge: spec.raw ? null : spec.maxEdge,
        maxWidthOnly: false,
        rotationDeg: nextRot,
        quality: spec.quality
      }) || '';
    } else if (photo.origDataUrl) {
      nextWebp = nextRot === 0
        ? (spec.raw ? photo.origDataUrl : await rotateDataUrlByDeg(photo.origDataUrl, 0, 'image/webp', spec.quality, spec.maxEdge))
        : await rotateDataUrlByDeg(photo.origDataUrl, nextRot, 'image/webp', spec.quality, spec.raw ? null : spec.maxEdge);
    } else if (photo.saveWebp) {
      nextWebp = await rotateDataUrlByDeg(photo.saveWebp, 90, 'image/webp', spec.quality, spec.raw ? null : spec.maxEdge);
    }
    if (!nextWebp) return;
    photo.saveWebp = nextWebp;
    photo.rotationDeg = nextRot;
    photo.manualCropped = true;
    updateStageUI();
    toast('↻ Rotated 90°', 1400);
  };

  window.openStagedSpineLightbox = () => {
    const src = stagedSpineThumbUrl || currentExtracted?.spine_thumb_url || stagedSlots.spine?.saveWebp || '';
    if (src) openLightbox([src], 0);
  };

  window.clearStagedUpc = (ev) => {
    if (ev) ev.stopPropagation();
    if (stagedUpc) {
      camIgnoredUpc = stagedUpc;
      camIgnoredUpcMisses = 0;
    }
    stagedUpc = '';
    const fBar = document.getElementById('fBarcode');
    if (fBar) fBar.value = '';
    updateStageUI();
    updateCameraOverlayUI();
    toast('UPC cleared — move away or aim at a new barcode', 1800);
  };

  window.updateStageUI = () => {
    const manualReady = Boolean(
      document.getElementById('fTitle').value.trim() ||
      document.getElementById('fArtist').value.trim() ||
      document.getElementById('fCatno').value.trim() ||
      document.getElementById('fBarcode').value.trim()
    );
    const activeSpineUrl = stagedSpineThumbUrl || currentExtracted?.spine_thumb_url || '';
    const hasAnything = stagedPhotos.length > 0 || Boolean(stagedUpc) || manualReady;

    document.getElementById('singleActionRow').classList.toggle('hidden', !hasAnything && !currentInspected);
    const runBtn = document.getElementById('btnRunSearch');
    if (runBtn) runBtn.disabled = scanInFlight || !hasAnything;
    const btnOff = document.getElementById('btnSaveOffline');
    if (btnOff) btnOff.disabled = !hasAnything;
    document.getElementById('btnClearStage').classList.toggle('hidden', !hasAnything && !currentInspected);

    const box = document.getElementById('stagedSummary');
    box.classList.toggle('hidden', stagedPhotos.length === 0 && !stagedUpc && !activeSpineUrl);
    const btnAutoAll = document.getElementById('btnAutoCropAllStaged');
    if (btnAutoAll) {
      btnAutoAll.classList.toggle('hidden', stagedPhotos.length === 0);
      btnAutoAll.disabled = isDeviceOffline() || !CC.isAiReady();
    }

    const upcRow = document.getElementById('stagedUpcRow');
    if (stagedUpc) {
      upcRow.classList.remove('hidden');
      upcRow.innerHTML = `<span class="upc-pill">║▌ UPC: ${esc(stagedUpc)} <button onclick="clearStagedUpc()" title="Remove UPC">×</button></span>`;
    } else {
      upcRow.classList.add('hidden');
      upcRow.innerHTML = '';
    }

    // Responsive square-first gallery using STABLE NAMED SLOTS + expanded role badges!
    // Horizontal .photo-gallery-spine bar ONLY appears once a photo is confirmed as role === 'spine' or cropped in spine mode.
    const coverCards = [];
    if (stagedSlots.front) coverCards.push({ slotKey: 'front', extraIdx: -1, label: formatPhotoRoleLabel(stagedSlots.front.detectedRole, 'front', -1), photo: stagedSlots.front });
    if (stagedSlots.back) coverCards.push({ slotKey: 'back', extraIdx: -1, label: formatPhotoRoleLabel(stagedSlots.back.detectedRole, 'back', -1), photo: stagedSlots.back });
    (stagedSlots.extras || []).forEach((p, i) => {
      if (p) coverCards.push({ slotKey: 'extra', extraIdx: i, label: formatPhotoRoleLabel(p.detectedRole, 'extra', i), photo: p });
    });

    let galleryHtml = '';
    if (coverCards.length > 0) {
      const singleCls = coverCards.length === 1 ? 'single-cover' : '';
      galleryHtml += `<div class="photo-gallery-covers ${singleCls}">${coverCards.map((c, lbI) => `
        <div class="photo-tile" onclick="openStagedLightbox(${lbI})">
          <img src="${c.photo.saveWebp}" alt="" />
          <span class="photo-tile-label">${c.label}</span>
          <button type="button" class="photo-tile-rotate" onclick="rotateStagedPhoto90('${c.slotKey}', ${c.extraIdx}, event)" title="Rotate ${c.label} 90° CW" aria-label="Rotate ${c.label} 90 degrees clockwise">↻</button>
          <div class="photo-tile-actions">
            <button type="button" class="photo-tile-btn" onclick="autoCropSingleStagedPhoto('${c.slotKey}', ${c.extraIdx}, event)" title="Auto-crop ${c.label} with AI">✨</button>
            <button type="button" class="photo-tile-btn" onclick="openStagedPhotoCrop('${c.slotKey}', ${c.extraIdx}, event)" title="Crop or rotate ${c.label}">✂️</button>
            <button type="button" class="photo-tile-btn danger" onclick="removeStagedPhoto('${c.slotKey}', ${c.extraIdx}, event)" title="Remove ${c.label}">×</button>
          </div>
        </div>
      `).join('')}</div>`;
    }

    const confirmedSpine = Boolean(
      stagedSlots.spine && (stagedSlots.spine.detectedRole === 'spine' || stagedSlots.spine.spineCropped)
    ) || Boolean(activeSpineUrl);
    const spinePreviewSrc = confirmedSpine ? (activeSpineUrl || stagedSlots.spine?.saveWebp || '') : '';
    if (spinePreviewSrc) {
      galleryHtml += `
        <div class="photo-gallery-spine">
          <div class="photo-gallery-spine-bar">
            <span style="font-size:0.7rem; font-weight:800; letter-spacing:0.06em; color:var(--muted);">SPINE</span>
            <div class="inline-actions" style="gap:4px;">
              <button type="button" class="photo-tile-btn" onclick="autoCropSingleStagedPhoto('spine', -1, event)" title="Auto-crop & upright spine with AI">✨</button>
              <button type="button" class="photo-tile-btn" onclick="openStagedPhotoCrop('spine', -1, event)" title="Crop & rotate spine">✂️</button>
              <button type="button" class="photo-tile-btn" onclick="rotateStagedSpine90(event)" title="Rotate spine 90°">↻ 90°</button>
              <button type="button" class="photo-tile-btn" onclick="flipStagedSpine180(event)" title="Flip spine 180° (fix upside-down)">↻ 180°</button>
              <button type="button" class="photo-tile-btn danger" onclick="removeStagedPhoto('spine', -1, event)" title="Remove spine">×</button>
            </div>
          </div>
          <div class="photo-gallery-spine-imgwrap" onclick="openStagedSpineLightbox()" title="Tap to zoom spine">
            <img src="${spinePreviewSrc}" alt="" />
          </div>
        </div>
      `;
    }

    document.getElementById('previewStrip').innerHTML = galleryHtml;
    const hintEl = document.getElementById('stagedPhotoHint');
    if (hintEl) {
      const spec = getPhotoQualitySpec();
      hintEl.textContent = `Tap any photo to inspect · Tap ✂️ to adjust crop · ${getStagedPhotoCount()}/${MAX_SCAN_PHOTOS} photos · ${spec.label}`;
    }
    renderInspectorPhotosToSave();
  };

  function renderInspectorPhotosToSave() {
    const wrap = document.getElementById('inspPhotosToSaveWrap');
    if (!wrap) return;
    const activeSpineUrl = stagedSpineThumbUrl || currentInspected?.spine_thumb_url || currentExtracted?.spine_thumb_url || stagedSlots.spine?.saveWebp || '';
    const cards = [];
    let coverLbIdx = 0;
    if (stagedSlots.front) cards.push({ slotKey: 'front', extraIdx: -1, lbIdx: coverLbIdx++, label: formatPhotoRoleLabel(stagedSlots.front.detectedRole, 'front', -1), src: stagedSlots.front.saveWebp, isSpine: false });
    if (stagedSlots.back) cards.push({ slotKey: 'back', extraIdx: -1, lbIdx: coverLbIdx++, label: formatPhotoRoleLabel(stagedSlots.back.detectedRole, 'back', -1), src: stagedSlots.back.saveWebp, isSpine: false });
    if (activeSpineUrl) cards.push({ slotKey: 'spine', extraIdx: -1, lbIdx: -1, label: 'SPINE', src: activeSpineUrl, isSpine: true });
    (stagedSlots.extras || []).forEach((p, i) => {
      if (p) cards.push({ slotKey: 'extra', extraIdx: i, lbIdx: coverLbIdx++, label: formatPhotoRoleLabel(p.detectedRole, 'extra', i), src: p.saveWebp, isSpine: false });
    });

    if (!currentInspected || !cards.length) {
      wrap.classList.add('hidden');
      wrap.innerHTML = '';
      return;
    }
    const spec = getPhotoQualitySpec();
    wrap.classList.remove('hidden');
    wrap.innerHTML = `
      <div class="insp-save-photos-hdr">
        <span>📷 Photos to Save (${cards.length})</span>
        <span style="font-size:0.7rem; color:var(--muted); font-weight:600;">${esc(spec.label)}</span>
      </div>
      <div class="insp-save-photos-strip">
        ${cards.map(c => `
          <div class="insp-save-photo-card">
            <div class="insp-save-photo-top">
              <span class="insp-save-photo-lbl">${c.label}</span>
            </div>
            <div class="insp-save-photo-thumb" onclick="${c.isSpine ? 'openStagedSpineLightbox()' : `openStagedLightbox(${c.lbIdx})`}" title="Tap to inspect">
              <img src="${c.src}" alt="" />
              <button type="button" class="photo-tile-rotate" onclick="${c.isSpine ? 'rotateStagedSpine90(event)' : `rotateStagedPhoto90('${c.slotKey}', ${c.extraIdx}, event)`}" title="Rotate ${c.label} 90° CW" aria-label="Rotate ${c.label} 90 degrees clockwise">↻</button>
            </div>
            <div class="insp-save-photo-actions">
              <button type="button" class="photo-tile-btn" onclick="autoCropSingleStagedPhoto('${c.slotKey}', ${c.extraIdx}, event)" title="Auto-crop ${c.label} with AI">✨ AI</button>
              <button type="button" class="photo-tile-btn" onclick="openStagedPhotoCrop('${c.slotKey}', ${c.extraIdx}, event)" title="Manually crop ${c.label}">✂️ Crop</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  window.openStagedPhotoCrop = (slotKey, extraIdx = -1, ev = null) => {
    if (typeof extraIdx === 'object' && extraIdx !== null && ev === null) { ev = extraIdx; extraIdx = -1; }
    if (ev) ev.stopPropagation();
    const isSpine = slotKey === 'spine';
    const photo = getStagedSlotPhoto(slotKey, extraIdx);
    const src = isSpine
      ? (photo?.origDataUrl || stagedSpineSourceUrl || stagedSpineThumbUrl || photo?.saveWebp || '')
      : (photo?.origDataUrl || (photo?.apiB64 ? `data:image/jpeg;base64,${photo.apiB64}` : photo?.saveWebp) || '');
    if (!src) return;
    const lbl = slotKey === 'front' ? 'Front' : (slotKey === 'back' ? 'Back' : (isSpine ? 'Spine' : `Extra ${Math.max(1, extraIdx + 1)}`));
    // Preserve cumulative rotationDeg for ALL slots (Front, Back, Spine, Extras)!
    const initRot = ((Number(photo?.rotationDeg ?? (isSpine ? photo?.spineRotation : 0)) % 360) + 360) % 360;
    const boxForModal = photo?.cropBox ? (initRot ? rotateBox2dClockwise(photo.cropBox, initRot) : photo.cropBox) : null;
    const initialRect = boxForModal ? box2dToNormRect(boxForModal, 0, isSpine ? 25 : 150) : null;

    openCropModal({
      dataUrl: src,
      title: `✂️ Crop & Rotate ${lbl}`,
      mode: isSpine ? 'spine' : 'cover',
      initialRect,
      initialRotation: initRot,
      onApply: async (croppedWebp, workingSourceWebp, appliedRect, _wasRotated, finalRotDeg = 0) => {
        // Store cropBox in unrotated original coordinates so reopening with rotationDeg round-trips accurately
        const invRot = (360 - (((Number(finalRotDeg) || 0) % 360 + 360) % 360)) % 360;
        const rotBox = normRectToBox2d(appliedRect);
        const origCoordsBox = invRot ? rotateBox2dClockwise(rotBox, invRot) : rotBox;

        if (isSpine) {
          stagedSpineThumbUrl = croppedWebp;
          stagedSpineSourceUrl = workingSourceWebp || src;
          stagedSpineFlipped = finalRotDeg === 180;
          stagedSpineManual = true;
          stagedSpineDismissed = false;
          if (stagedSlots.spine) {
            stagedSlots.spine.saveWebp = croppedWebp;
            stagedSlots.spine.autoCropped = true;
            stagedSlots.spine.manualCropped = true;
            stagedSlots.spine.spineCropped = true;
            stagedSlots.spine.cropBox = origCoordsBox;
            stagedSlots.spine.rotationDeg = finalRotDeg;
            stagedSlots.spine.spineRotation = finalRotDeg;
          }
          if (currentExtracted) {
            currentExtracted.spine_thumb_url = croppedWebp;
            currentExtracted.spine_source_url = stagedSpineSourceUrl;
            currentExtracted.spine_flipped = stagedSpineFlipped;
          }
          if (currentInspected) {
            currentInspected.spine_thumb_url = croppedWebp;
            currentInspected.spine_source_url = stagedSpineSourceUrl;
            currentInspected.spine_flipped = stagedSpineFlipped;
          }
        } else if (photo) {
          photo.saveWebp = croppedWebp;
          photo.autoCropped = true;
          photo.manualCropped = true;
          photo.cropBox = origCoordsBox;
          photo.rotationDeg = finalRotDeg;
        }
        updateStageUI();
        toast(`✂️ ${lbl} crop applied`);
      }
    });
  };

  window.openStagedLightbox = (idx) => {
    const coverList = [stagedSlots.front, stagedSlots.back, ...(stagedSlots.extras || [])].filter(Boolean).map(p => p.saveWebp);
    openLightbox(coverList, idx);
  };

  // Build labeled image parts for AI Grading / Voice Re-Grade: sends Front, Back, Spine, and all Extra photos,
  // enforcing a <= 2048px JPEG cap on Stash photos so Raw / Very High saves never bloat Gemini payloads!
  async function buildLabeledGradingImageParts(source, item) {
    const parts = [];
    const pushDownscaledDataUrl = async (label, dataUrl) => {
      const s = String(dataUrl || '').trim();
      if (!s || isUnresolvedDriveRef(s) || !s.startsWith('data:image/')) return;
      const b64 = await renderDataUrlToCompactJpegB64(s, 2048, 0.88);
      if (b64) {
        parts.push({ text: label });
        parts.push({ inline_data: { mime_type: 'image/jpeg', data: b64 } });
      }
    };

    if (source !== 'stash') {
      const entries = getStagedSlotEntries();
      let hasSpinePart = false;
      for (const e of entries) {
        if (!e.photo?.apiB64) continue;
        if (e.slotKey === 'spine') hasSpinePart = true;
        parts.push({ text: e.tag });
        parts.push({ inline_data: { mime_type: 'image/jpeg', data: e.photo.apiB64 } });
      }
      const extraSpine = stagedSpineThumbUrl || item?.spine_thumb_url || '';
      if (!hasSpinePart && extraSpine) {
        await pushDownscaledDataUrl('[Spine]', extraSpine);
      }
      return parts;
    }

    const slots = getStashPhotoSlots(item);
    if (slots.front) await pushDownscaledDataUrl('[Front]', slots.front);
    if (slots.back) await pushDownscaledDataUrl('[Back]', slots.back);
    for (let i = 0; i < slots.extras.length; i++) {
      await pushDownscaledDataUrl(`[Extra ${i + 1}]`, slots.extras[i]);
    }
    const spineSrc = item?.spine_thumb_url || item?.spine_source_url || '';
    if (spineSrc) {
      await pushDownscaledDataUrl('[Spine]', spineSrc);
    }
    return parts;
  }
  function getVoiceGradeBtnLabel(source, itemOverride = null) {
    const isStash = source === 'stash';
    const item = itemOverride || (isStash ? activeStashItem : currentInspected);
    const hasAiGrade = isStash
      ? Boolean(item?._aiGraded || item?.graded_by_ai)
      : Boolean(currentExtracted?.graded_by_ai || item?._aiGraded || item?.graded_by_ai);
    return hasAiGrade ? VOICE_BTN_IDLE : VOICE_BTN_FIRST;
  }

  function formatPlaybackContextForPrompt(item) {
    const st = item?.playback_status || 'untested';
    if (st === 'clean') {
      return 'Play-tested: PLAYS CLEAN with zero playback issues (per Goldmine Magazine, Plays Clean NEVER downgrades Near Mint (NM or M-) to VG+!).';
    }
    if (st === 'issues') {
      const side = item?.playback_side ? ` (${item.playback_side})` : '';
      const list = Array.isArray(item?.playback_issues) && item.playback_issues.length ? item.playback_issues.join(', ') : 'playback issues noted';
      return `Play-tested${side}: HAS ISSUES — ${list}.`;
    }
    return 'Not play-tested (visual grading only).';
  }

  function setVoiceCancelVisible(source, visible) {
    const cancelId = source === 'stash' ? 'btnVoiceCancelStash' : 'btnVoiceCancelScan';
    const el = document.getElementById(cancelId);
    if (el) el.classList.toggle('hidden', !visible);
  }

  window.cancelVoiceRegrade = () => {
    voiceWantListening = false;
    try { activeRecognition?.abort?.(); } catch (_) { try { activeRecognition?.stop?.(); } catch (_2) {} }
    activeRecognition = null;
    voiceTranscriptFinal = '';
    voiceTranscriptInterim = '';
    const ctx = voiceContext;
    voiceContext = null;
    if (ctx) {
      const btn = document.getElementById(ctx.btnId);
      const liveEl = document.getElementById(ctx.liveId);
      if (btn) { btn.classList.remove('listening'); btn.disabled = false; btn.textContent = getVoiceGradeBtnLabel(ctx.source); }
      if (liveEl) { liveEl.classList.add('hidden'); liveEl.textContent = ''; }
      setVoiceCancelVisible(ctx.source, false);
    }
    setVoiceCancelVisible('scan', false);
    setVoiceCancelVisible('stash', false);
    toast('Voice memo cancelled — no AI call made', 1800);
  };

  window.voiceRegrade = (source, btnId) => {
    if (!CC.isAiReady()) { toast('Add your Gemini API Key in Settings first'); return; }
    const btn = document.getElementById(btnId);
    const liveId = source === 'stash' ? 'voiceLiveStash' : 'voiceLiveScan';
    const liveEl = document.getElementById(liveId);

    if (voiceWantListening && voiceContext?.btnId === btnId) {
      voiceWantListening = false;
      try { activeRecognition?.stop(); } catch (_) {}
      activeRecognition = null;
      setVoiceCancelVisible(source, false);
      const fullMemo = `${voiceTranscriptFinal} ${voiceTranscriptInterim}`.trim();
      if (liveEl) { liveEl.classList.add('hidden'); liveEl.textContent = ''; }
      if (fullMemo) regradeWithAI(source, fullMemo, btnId);
      else {
        if (btn) { btn.classList.remove('listening'); btn.textContent = getVoiceGradeBtnLabel(source); }
        toast('No speech heard — try again');
      }
      return;
    }

    if (pendingVoiceRetry && pendingVoiceRetry.source === source && pendingVoiceRetry.btnId === btnId) {
      const saved = pendingVoiceRetry;
      pendingVoiceRetry = null;
      regradeWithAI(saved.source, saved.spoken, saved.btnId);
      return;
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('Voice recognition requires Chrome on Android!', 3800); return; }

    voiceWantListening = true;
    voiceTranscriptFinal = '';
    voiceTranscriptInterim = '';
    voiceContext = { source, btnId, liveId };

    if (!audioEl.paused) audioEl.pause();
    if (btn) { btn.classList.add('listening'); btn.textContent = '⏹️ Done & Grade'; }
    setVoiceCancelVisible(source, true);
    if (liveEl) { liveEl.classList.remove('hidden'); liveEl.textContent = '🎤 Listening — speak flaws clearly, or tap ✕ Cancel...'; }

    const startRec = () => {
      if (!voiceWantListening) return;
      const rec = new SR();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;
      activeRecognition = rec;

      rec.onresult = (e) => {
        if (!voiceWantListening) return;
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const txt = e.results[i][0].transcript;
          if (e.results[i].isFinal) voiceTranscriptFinal += (voiceTranscriptFinal ? ' ' : '') + txt.trim();
          else interim += txt;
        }
        voiceTranscriptInterim = interim.trim();
        const combined = `${voiceTranscriptFinal} ${voiceTranscriptInterim}`.trim();
        if (liveEl && combined) liveEl.textContent = `🎤 "${combined}"`;
      };

      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          voiceWantListening = false;
          setVoiceCancelVisible(source, false);
          if (btn) { btn.classList.remove('listening'); btn.textContent = getVoiceGradeBtnLabel(source); }
          if (liveEl) liveEl.classList.add('hidden');
          toast('Mic permission denied');
        }
      };

      rec.onend = () => {
        if (voiceWantListening) {
          if (voiceTranscriptInterim) {
            voiceTranscriptFinal += (voiceTranscriptFinal ? ' ' : '') + voiceTranscriptInterim;
            voiceTranscriptInterim = '';
          }
          setTimeout(() => { if (voiceWantListening) startRec(); }, 180);
        }
      };

      try { rec.start(); } catch (_) {}
    };
    startRec();
  };

  async function regradeWithAI(source, spokenDescription, btnId) {
    const isStash = source === 'stash';
    const item = isStash ? activeStashItem : currentInspected;
    if (!item) return;

    const mediaEl = document.getElementById(isStash ? 'sdMediaCond' : 'gMediaCond');
    const sleeveEl = document.getElementById(isStash ? 'sdSleeveCond' : 'gSleeveCond');
    const notesEl = document.getElementById(isStash ? 'sdNotes' : 'gNotes');
    const btn = document.getElementById(btnId);

    const priorNote = (notesEl?.value || '').trim();
    if (btn) {
      btn.classList.remove('listening');
      btn.disabled = true;
      btn.textContent = '⏳ Re-checking photos & re-grading...';
    }
    setStatus(`Re-grading via ${aiEngineLabel()}...`, true, { cancellable: true });

    const prompt = `You are a strict, conservative Discogs/Goldmine seller grading assistant.
The seller just described the item's flaws out loud in plain English.
Re-examine the attached photo(s) closely using what they told you, TRUST their physical and playback observations completely, pick the exact conservative Discogs Media Condition and Sleeve Condition grades for them, and rewrite their observations into a clean, concise, buyer-ready Discogs condition report.

Item: "${item.artist} - ${item.title}" (${item.format || 'Cassette'})
Current playback status: ${formatPlaybackContextForPrompt(item)}
Previous grades: Media="${mediaEl?.value || ''}", Sleeve="${sleeveEl?.value || ''}"
Previous note: "${priorNote || 'None'}"
Seller's voice description: "${spokenDescription}"

STRICT DISCOGS GOLDMINE RULES:
- Media Condition MUST be one of: ${JSON.stringify(MEDIA_GRADES.filter(g => g !== 'Not Graded'))}
- Sleeve Condition MUST be one of: ${JSON.stringify(SLEEVE_GRADES)}
${GOLDMINE_GRADING_RULES_BLOCK}
- VOICE RE-GRADE PLAYBACK RULE: If the seller explicitly told you how it plays (e.g. "plays clean", "skips on Side A") OR Current playback status is "Plays Clean", reflect that accurately and do NOT write "not play-tested". IMPORTANT: "Plays Clean" does NOT downgrade a spotless "Near Mint (NM or M-)" disc/tape/record to "Very Good Plus (VG+)"! If they only described visual flaws and playback status is Not play-tested, keep "Visually graded only (not play-tested)." in "polished_note".
- SPINE & VERBATIM MARKINGS RULE: Inspect EVERY attached image including [Spine] for promo punch holes, drill holes, saw cuts / cut-out notches, cracked hinges, spine fading/creases, and shell defects.

Return ONLY valid JSON:
{
  "media_condition": "exact Discogs media grade from list",
  "sleeve_condition": "exact Discogs sleeve grade from list",
  "polished_note": "clean, factual, buyer-ready Discogs listing note incorporating every flaw reported by the seller and visible in photos including verbatim stamps/markings (1-3 short sentences, no fluff)"
}`;

    const targetRunId = scanRunId;
    const targetInspectSeq = inspectSeq;
    const targetItemRef = item;
    const targetStashId = isStash ? item.id : null;
    const parts = [{ text: prompt }, ...(await buildLabeledGradingImageParts(source, item))];

    try {
      const res = await CC.callAI(parts, 'MEDIUM', { retryLabel: 'Voice Re-Grade' });
      // Discard stale Voice Re-Grade response if user switched pressings, reset scanner, or closed/switched Stash Detail!
      if (!isStash && (targetRunId !== scanRunId || targetInspectSeq !== inspectSeq || currentInspected !== targetItemRef)) {
        setStatus('', false);
        return;
      }
      if (isStash && (!activeStashItem || activeStashItem.id !== targetStashId || document.getElementById('stashDetailModal')?.classList.contains('hidden'))) {
        setStatus('', false);
        return;
      }
      pendingVoiceRetry = null;
      const newMedia = normalizeGrade(res.media_condition, MEDIA_GRADES, mediaEl.value);
      const newSleeve = normalizeGrade(res.sleeve_condition, SLEEVE_GRADES, sleeveEl.value);
      mediaEl.value = newMedia;
      sleeveEl.value = newSleeve;
      if (res.polished_note) notesEl.value = res.polished_note.trim();

      item.media_condition = newMedia;
      item.sleeve_condition = newSleeve;
      item.condition_note = notesEl.value.trim();
      item._aiGraded = true;

      if (!isStash && currentExtracted) {
        currentExtracted.media_condition = newMedia;
        currentExtracted.sleeve_condition = newSleeve;
        currentExtracted.condition_note = item.condition_note;
        currentExtracted.graded_by_ai = true;
      }

      const hint = !isStash ? document.getElementById('aiGradeHint') : null;
      if (hint) hint.textContent = '✅ Voice Graded';
      setStatus('', false);
      toast(`✅ Re-graded: ${shortGrade(newMedia)} / ${shortGrade(newSleeve)}`, 3400);
      if (btn) { btn.disabled = false; btn.textContent = getVoiceGradeBtnLabel(source, item); }
    } catch (err) {
      setStatus('', false);
      // Apply exact same staleness check in catch so a failed/aborted Voice Re-Grade from Pressing A
      // NEVER overwrites Pressing B's button state or pendingVoiceRetry!
      if (!isStash && (targetRunId !== scanRunId || targetInspectSeq !== inspectSeq || currentInspected !== targetItemRef)) {
        return;
      }
      if (isStash && (!activeStashItem || activeStashItem.id !== targetStashId || document.getElementById('stashDetailModal')?.classList.contains('hidden'))) {
        return;
      }
      pendingVoiceRetry = { source, spoken: spokenDescription, btnId };
      if (btn) {
        btn.disabled = false;
        btn.textContent = '🔄 Saved Your Memo — Tap to Retry Re-Grade';
      }
      if (err.name !== 'AbortError') toast('Re-grade error: ' + err.message, 4200);
    }
  }

  // ==================== FLOATING 30s AUDIO MINI-PLAYER ====================
  const audioEl = document.getElementById('previewAudio');

  function updateAudioMarquee(text) {
    const titleEl = document.getElementById('audioTitle');
    const wrap = document.getElementById('audioMarqueeWrap');
    titleEl.classList.remove('scrolling');
    titleEl.textContent = text;
    requestAnimationFrame(() => {
      const overflow = titleEl.scrollWidth - wrap.clientWidth;
      if (overflow > 6) {
        titleEl.style.setProperty('--marquee-dist', `${overflow + 18}px`);
        titleEl.style.setProperty('--marquee-dur', `${Math.max(7, Math.min(20, overflow / 24 + 5))}s`);
        titleEl.classList.add('scrolling');
      }
    });
  }

  function unlockAudioForAutoplay(force = false) {
    if (!force && !cfg.autoPlayHighlight) return;
    try {
      audioEl.muted = true;
      audioEl.src = SILENT_WAV;
      const p = audioEl.play();
      if (p && p.then) {
        p.then(() => {
          if (audioEl.src === SILENT_WAV) { audioEl.pause(); audioEl.currentTime = 0; }
          audioEl.muted = false;
        }).catch(() => { audioEl.muted = false; });
      } else audioEl.muted = false;
    } catch (_) { audioEl.muted = false; }
  }

  function setAudioArtwork(artUrl, format = '') {
    const el = document.getElementById('audioArt');
    if (!el) return;
    const f = String(format || '');
    let fallbackIcon = '📼';
    if (/\b(vhs|betamax|dvd|blu[\s-]*ray|laser\s*disc)\b/i.test(f)) fallbackIcon = '🎬';
    else if (/\b(vinyl|shellac)\b/i.test(f)) fallbackIcon = '💿';
    else if (/\b(cd|sacd|mini\s*disc|umd)\b/i.test(f)) fallbackIcon = '📀';
    else if (/\b(file|digital)\b/i.test(f)) fallbackIcon = '🎵';
    if (artUrl) {
      el.innerHTML = `<img src="${esc(artUrl)}" alt="" onerror="this.parentElement.textContent='${fallbackIcon}'" />`;
    } else {
      el.textContent = fallbackIcon;
    }
  }

  function clearAudioDirectYoutubeMode() {
    activeDirectYoutubeUrl = '';
    const bar = document.getElementById('audioBar');
    const playBtn = document.getElementById('audioPlayBtn');
    const openBtn = document.getElementById('audioOpenInBtn');
    if (bar) bar.classList.remove('is-yt-direct');
    if (playBtn) {
      playBtn.classList.remove('is-yt', 'is-playing');
      playBtn.title = 'Play / Pause';
    }
    if (openBtn) openBtn.classList.remove('hidden');
  }

  function setAudioDirectYoutubeMode(url, labelTarget) {
    activeDirectYoutubeUrl = url;
    const bar = document.getElementById('audioBar');
    const playBtn = document.getElementById('audioPlayBtn');
    const openBtn = document.getElementById('audioOpenInBtn');
    if (bar) bar.classList.add('is-yt-direct');
    if (playBtn) {
      playBtn.classList.add('is-yt');
      playBtn.textContent = '🔴';
      playBtn.title = 'Search on YouTube';
    }
    if (openBtn) openBtn.classList.add('hidden');
    updateAudioMarquee(`🔍 Not on streaming — Tap to search YouTube: ${labelTarget}`);
  }

  window.handleAudioMetaClick = () => {
    if (activeDirectYoutubeUrl) {
      window.open(activeDirectYoutubeUrl, '_blank', 'noopener');
    }
  };

  function syncTrackPlayButtons() {
    document.querySelectorAll('[data-play-key]').forEach(btn => {
      const k = btn.dataset.playKey || '';
      const isMatch = Boolean(activeTrackBtnKey && k === activeTrackBtnKey && activeClipState !== 'idle');
      const row = btn.closest('.track-row, .notable-row');

      btn.classList.remove('is-playing', 'is-loading', 'is-paused');
      if (row) row.classList.remove('is-playing', 'is-loading', 'is-paused');

      if (!isMatch) {
        btn.textContent = '▶';
        return;
      }

      if (activeClipState === 'playing') {
        btn.textContent = '⏸';
        btn.classList.add('is-playing');
        if (row) row.classList.add('is-playing');
      } else if (activeClipState === 'loading') {
        btn.textContent = '…';
        btn.classList.add('is-loading');
        if (row) row.classList.add('is-loading');
      } else if (activeClipState === 'paused') {
        btn.textContent = '▶';
        btn.classList.add('is-paused');
        if (row) row.classList.add('is-paused');
      } else {
        btn.textContent = '▶';
      }
    });
  }

  window.stopHighlightAudio = () => {
    clipReqId++;
    closeOpenInMenu();
    clearAudioDirectYoutubeMode();
    try { audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load(); } catch (_) {}
    activeTrackBtnKey = '';
    activePlaybackKey = '';
    activeClipState = 'idle';
    activePlatforms = null;
    activeFallbackClip = null;
    setAudioArtwork('');
    document.getElementById('audioBar').classList.add('hidden');
    document.body.classList.remove('has-audio');
    document.getElementById('audioProgress').style.width = '0%';
    document.getElementById('audioPlayBtn').textContent = '▶';
    syncTrackPlayButtons();
  };

  window.toggleHighlightAudio = () => {
    if (activeDirectYoutubeUrl) {
      window.open(activeDirectYoutubeUrl, '_blank', 'noopener');
      return;
    }
    if ((!audioEl.src || audioEl.src === SILENT_WAV) && activeFallbackClip?.previewUrl) {
      useFallbackClip();
      return;
    }
    if (!audioEl.src || audioEl.src === SILENT_WAV) return;
    audioEl.muted = false;
    if (audioEl.paused) audioEl.play().catch(() => toast('Tap ▶ again to start audio'));
    else audioEl.pause();
  };

  window.useFallbackClip = () => {
    if (!activeFallbackClip?.previewUrl) return;
    const c = activeFallbackClip;
    clearAudioDirectYoutubeMode();
    updateAudioMarquee(`🎵 ${c.trackName} — ${c.artistName} (closest available stream)`);
    audioEl.muted = false;
    audioEl.src = c.previewUrl;
    audioEl.load();
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {});
  };

  window.toggleOpenInMenu = () => {
    const menu = document.getElementById('openInMenu');
    const btn = document.getElementById('audioOpenInBtn');
    if (!menu.classList.contains('hidden')) { closeOpenInMenu(); return; }
    if (!activePlatforms) { toast('Still checking platform links...'); return; }

    const platformDefs = [
      { cfgKey: 'showSpotify', key: 'spotify', icon: '🟢' },
      { cfgKey: 'showApple', key: 'apple', icon: '🍎' },
      { cfgKey: 'showTidal', key: 'tidal', icon: '🌊' },
      { cfgKey: 'showYoutubeMusic', key: 'youtubeMusic', icon: '🔴' },
      { cfgKey: 'showAmazonMusic', key: 'amazonMusic', icon: '🔷' },
      { cfgKey: 'showDeezer', key: 'deezer', icon: '💜' },
      { cfgKey: 'showSoundCloud', key: 'soundCloud', icon: '🟠' },
      { cfgKey: 'showQobuz', key: 'qobuz', icon: '💿' },
      { cfgKey: 'showPandora', key: 'pandora', icon: '🔵' },
      { cfgKey: 'showLastFm', key: 'lastFm', icon: '📻' },
      { cfgKey: 'showYoutube', key: 'youtube', icon: '▶️' }
    ];

    const rows = [];
    for (const def of platformDefs) {
      if (cfg[def.cfgKey] && activePlatforms[def.key]?.url) {
        const p = activePlatforms[def.key];
        const safeUrl = CC.safeExternalUrl(p.url);
        if (safeUrl) {
          rows.push(`<a class="open-in-link" target="_blank" rel="noopener" onclick="closeOpenInMenu()" href="${esc(safeUrl)}"><span>${def.icon} ${esc(p.label)}</span><span>↗</span></a>`);
        }
      }
    }

    menu.innerHTML = `<div class="open-in-header">Open Track In</div>` +
      (rows.length ? rows.join('') : `<div style="padding:8px; font-size:0.8rem; color:var(--muted);">Enable platforms in Settings → Music Library &amp; Taste.</div>`);
    menu.classList.remove('hidden');
    btn.classList.add('open');
  };

  audioEl.addEventListener('play', () => {
    if (audioEl.src !== SILENT_WAV) {
      const btn = document.getElementById('audioPlayBtn');
      btn.textContent = '⏸';
      btn.classList.add('is-playing');
      if (activeTrackBtnKey) activeClipState = 'playing';
      syncTrackPlayButtons();
    }
  });
  audioEl.addEventListener('pause', () => {
    if (audioEl.src === SILENT_WAV) return;
    const btn = document.getElementById('audioPlayBtn');
    btn.classList.remove('is-playing');
    if (!activeDirectYoutubeUrl) btn.textContent = '▶';
    if (activeTrackBtnKey && activeClipState !== 'loading') activeClipState = 'paused';
    syncTrackPlayButtons();
  });
  audioEl.addEventListener('ended', () => {
    if (audioEl.src === SILENT_WAV) return;
    const btn = document.getElementById('audioPlayBtn');
    btn.classList.remove('is-playing');
    if (!activeDirectYoutubeUrl) btn.textContent = '▶';
    document.getElementById('audioProgress').style.width = '0%';
    if (activeTrackBtnKey) activeClipState = 'paused';
    syncTrackPlayButtons();
  });
  audioEl.addEventListener('timeupdate', () => {
    if (audioEl.src !== SILENT_WAV && audioEl.duration && isFinite(audioEl.duration)) {
      document.getElementById('audioProgress').style.width = `${Math.min(100, (audioEl.currentTime / audioEl.duration) * 100)}%`;
    }
  });

  async function loadHighlightClip(artist, track, album, myRunId, opts = {}) {
    const {
      forceReplace = true,
      forcePlay = cfg.autoPlayHighlight,
      strictTrack = true,
      notifyUser = false,
      ignoreRunId = false,
      targetYear = null,
      artworkUrl = undefined,
      format = ''
    } = opts;
    if (!artist && !track && !album) return;

    const resolvedYear = targetYear ?? (ignoreRunId ? activeStashItem?.year : currentInspected?.year) ?? null;
    const resolvedItem = ignoreRunId ? activeStashItem : currentInspected;
    const resolvedIsLive = opts.isLiveAlbum !== undefined ? Boolean(opts.isLiveAlbum) : CC.isLiveRelease(resolvedItem);
    const resolvedArt = artworkUrl !== undefined
      ? artworkUrl
      : (ignoreRunId
        ? (activeStashItem?.discogs_thumb || activeStashItem?.thumb_data_url || activeStashItem?.thumbs?.[0] || '')
        : (currentInspected?.discogs_thumb || stagedPhotos[0]?.saveWebp || ''));
    const resolvedFmt = format || (ignoreRunId ? activeStashItem?.format : currentInspected?.format) || '';

    const btnKey = normFull(`${artist}|${track || album}`);
    const playbackKey = normFull(`${artist}|${track || ''}|${album || ''}|${resolvedYear || ''}|${resolvedIsLive ? 'live' : ''}`);

    if (playbackKey === activePlaybackKey) {
      if (activeClipState === 'loading') return;
      if (audioEl.src && audioEl.src !== SILENT_WAV) {
        activeTrackBtnKey = btnKey;
        setAudioArtwork(resolvedArt, resolvedFmt);
        if (notifyUser) {
          toggleHighlightAudio();
        } else if (forcePlay && audioEl.paused) {
          audioEl.muted = false;
          audioEl.play().catch(() => {});
        }
        syncTrackPlayButtons();
        return;
      }
    }
    if (!forceReplace && activePlaybackKey && !audioEl.paused) return;

    if (notifyUser && forcePlay) {
      unlockAudioForAutoplay(true);
    }

    const myClipReq = ++clipReqId;
    closeOpenInMenu();
    clearAudioDirectYoutubeMode();
    activeFallbackClip = null;
    activePlatforms = null;
    activeTrackBtnKey = btnKey;
    activePlaybackKey = playbackKey;
    activeClipState = 'loading';
    syncTrackPlayButtons();

    const bar = document.getElementById('audioBar');
    const labelTarget = track || album;
    setAudioArtwork(resolvedArt, resolvedFmt);
    bar.classList.remove('hidden');
    document.body.classList.add('has-audio');
    document.getElementById('audioPlayBtn').textContent = '…';
    document.getElementById('audioProgress').style.width = '0%';
    updateAudioMarquee(`Finding clip & platforms: ${labelTarget}...`);

    const res = await CC.fetchAudioAndPlatforms(artist, track, album, strictTrack, resolvedYear, resolvedIsLive);
    if ((!ignoreRunId && myRunId !== scanRunId) || myClipReq !== clipReqId) return;

    activePlatforms = res.platforms;

    const chosenClip = res.clip || (res.fallbackClip?.previewUrl && res.fallbackClip.safeAlt !== false ? res.fallbackClip : null);
    const isAltVersion = !res.clip && Boolean(chosenClip);

    if (chosenClip) {
      activeTrackBtnKey = btnKey;
      activePlaybackKey = playbackKey;
      const marqueeTxt = isAltVersion
        ? `🎵 ${chosenClip.trackName} — ${chosenClip.artistName} (alt version — "${res.requestedVersion || 'exact mix'}" unavailable)`
        : `🎵 ${chosenClip.trackName} — ${chosenClip.artistName}`;
      updateAudioMarquee(marqueeTxt);
      audioEl.muted = false;
      audioEl.src = chosenClip.previewUrl;
      audioEl.load();
      audioEl.currentTime = 0;
      if (forcePlay) {
        audioEl.play().catch(() => {
          activeClipState = 'paused';
          document.getElementById('audioPlayBtn').textContent = '▶';
          updateAudioMarquee(`Tap ▶ for 30s clip: ${chosenClip.trackName} — ${chosenClip.artistName}`);
          syncTrackPlayButtons();
        });
      } else {
        activeClipState = 'paused';
        document.getElementById('audioPlayBtn').textContent = '▶';
        syncTrackPlayButtons();
      }
      return;
    }

    activeTrackBtnKey = '';
    activePlaybackKey = '';
    activeClipState = 'idle';
    try { audioEl.pause(); audioEl.removeAttribute('src'); } catch (_) {}
    syncTrackPlayButtons();

    if (res.fallbackClip?.previewUrl) {
      activeFallbackClip = res.fallbackClip;
      document.getElementById('audioPlayBtn').textContent = '▶';
      updateAudioMarquee(`No exact stream for "${labelTarget}" — tap ▶ for closest (${res.fallbackClip.trackName}) or ▲`);
      if (notifyUser) toast(`Exact mix not on streaming — tap ▶ for closest or ▲ YouTube`, 3200);
      return;
    }

    const hasStreamingPlatform = Boolean(
      res.platforms?.spotify || res.platforms?.apple || res.platforms?.deezer
    );
    if (!hasStreamingPlatform && res.platforms?.youtube?.url) {
      setAudioDirectYoutubeMode(res.platforms.youtube.url, labelTarget);
      if (notifyUser) toast(`Not on streaming — tap 🔴 to search YouTube`, 3000);
    } else {
      document.getElementById('audioPlayBtn').textContent = '—';
      updateAudioMarquee(`No 30s stream for "${labelTarget}" — tap ▲ to open on streaming/YouTube`);
      if (notifyUser) toast(`No 30s preview — tap ▲ to open streaming/YouTube`, 3000);
    }
  }

  // ==================== DIRECT DISCOGS URL / ID LOADER ====================
  window.loadReleaseById = async (rawInput) => {
    const id = parseDiscogsId(rawInput);
    if (!id) { toast('Paste a valid Discogs release URL or numeric ID'); return; }
    if (!cfg.discogsToken) { toast('Add your Discogs Token in Settings first'); return; }

    hideManualModalUI();
    if (history.state?.modal === 'manual') {
      try { history.replaceState({ view: currentView, modal: null }, ''); } catch (_) {}
    }

    if (currentInspected) {
      if (!currentExtracted) currentExtracted = {};
      currentExtracted.media_condition = document.getElementById('gMediaCond')?.value || currentInspected.media_condition;
      currentExtracted.sleeve_condition = document.getElementById('gSleeveCond')?.value || currentInspected.sleeve_condition;
      currentExtracted.condition_note = document.getElementById('gNotes')?.value.trim() ?? currentInspected.condition_note;
    }

    const existingIdx = currentCandidates.findIndex(c => Number(c.id) === id);
    if (existingIdx !== -1) {
      detectivePickId = id;
      document.getElementById('fDirectId').value = '';
      await inspectCandidate(existingIdx, scanRunId, { isConservativeTiebreak: false });
      toast(`✅ Switched to Discogs #${id} (photos & grades kept)`);
      return;
    }

    setStatus(`Loading Discogs release #${id}...`, true);
    try {
      const rel = await CC.getReleaseCached(id);
      const artistStr = cleanDiscogsArtist(rel.artists);
      currentCandidates.unshift({
        id: rel.id,
        title: artistStr ? `${artistStr} - ${rel.title}` : rel.title,
        year: rel.year || '',
        country: rel.country || '',
        catno: rel.labels?.[0]?.catno || '',
        label: rel.labels?.[0]?.name ? [rel.labels[0].name] : [],
        format: (rel.formats || []).flatMap(f => [f.name, ...(f.descriptions || [])]),
        thumb: rel.thumb || '',
        community: rel.community || { have: 0, want: 0 },
        _tier: 'direct',
        _check: { sim: 1, catMatch: true, score: 2 }
      });
      detectivePickId = rel.id;
      document.getElementById('fDirectId').value = '';
      document.getElementById('detectiveCard').classList.add('hidden');
      await inspectCandidate(0, scanRunId, { isConservativeTiebreak: false });
      toast(`✅ Loaded Discogs #${id} (photos & grades kept)`);
    } catch (err) {
      setStatus('', false);
      toast(`Could not load #${id}: ${err.message}`, 4000);
    }
  };

  function isCurrentScanSealed() {
    return Boolean(document.getElementById('scanSealedChk')?.checked || scanManualSealed || currentExtracted?.is_sealed);
  }

  function isCurrentScanSigned() {
    return Boolean(document.getElementById('scanSignedChk')?.checked || scanManualSigned || currentExtracted?.is_signed);
  }

  window.onScanSealedToggle = (checked) => {
    scanManualSealed = Boolean(checked);
    if (currentExtracted) currentExtracted.is_sealed = scanManualSealed;
  };

  window.onScanSignedToggle = (checked) => {
    scanManualSigned = Boolean(checked);
    if (currentExtracted) currentExtracted.is_signed = scanManualSigned;
  };

  // ==================== SINGLE-ITEM SCAN & ZERO-GUESSING ENGINE ====================
  window.runFullScan = async () => runButtonGuarded('btnRunSearch', '⏳ Scanning...', async () => {
    scanInFlight = true;
    try {
      if (isDeviceOffline()) {
        toast("📡 You're offline — tap 📥 Save Now, Verify Later to queue this scan locally.", 4600);
        return;
      }
      scanRunId++;
      const myRunId = scanRunId;
      userMarkedLooseMedia = false;
      stopHighlightAudio();
      unlockAudioForAutoplay(false);
      pendingVoiceRetry = null;

      document.getElementById('inspectorCard').classList.add('hidden');
      document.getElementById('detectiveCard').classList.add('hidden');
      document.getElementById('candidatesCard').classList.add('hidden');

      if (stagedPhotos.length > 0 && (!CC.isAiReady() || cfg.geminiKeyInvalid)) {
        toast('Add & verify your Gemini API Key first to scan photos', 3200);
        openOnboardingWizard(2);
        return;
      }
      if (!String(cfg.discogsToken || '').trim() || !String(cfg.discogsUser || '').trim() || cfg.discogsTokenInvalid) {
        toast('Verify your Discogs account first to search & match pressings', 3200);
        openOnboardingWizard(3);
        return;
      }

      if (stagedPhotos.length > 0) {
        if (cfg.autoCropPhotos && CC.isAiReady() && stagedPhotos.some(p => p && !p.autoCropped && !p.manualCropped)) {
          await autoCropStagedPhotosNow();
          if (myRunId !== scanRunId || batchAutoCropCancelled) return;
        }
        const ok = await runVisionOCR(myRunId);
        if (!ok || myRunId !== scanRunId) return;
      }

      await runDiscogsSearch(myRunId);
    } finally {
      scanInFlight = false;
    }
  }, updateStageUI);

  window.toggleAutoGradeOnScan = (checked) => {
    const nextVal = Boolean(checked);
    const changed = Boolean(cfg.autoGradeOnScan) !== nextVal;
    cfg.autoGradeOnScan = nextVal;
    const scanChk = document.getElementById('scanAutoGradeChk');
    const cfgChk = document.getElementById('cfgAutoGradeOnScan');
    if (scanChk) scanChk.checked = cfg.autoGradeOnScan;
    if (cfgChk) cfgChk.checked = cfg.autoGradeOnScan;
    CC.persistCfg(changed);
    if (changed) {
      const prefKeys = CC.PREF_KEYS || [
        'geminiModel', 'autoPlayHighlight', 'autoDetective', 'autoGradeOnScan',
        'autoCropPhotos', 'photoQuality', 'homeCountry', 'fetchVgSuggestions',
        'threshold', 'voice', 'showSpotify', 'showApple', 'showDeezer', 'showYoutube'
      ];
      const outPrefs = { cfgUpdatedAt: Number(cfg.cfgUpdatedAt || Date.now()) };
      prefKeys.forEach(k => { outPrefs[k] = cfg[k]; });
      CC.commitLocalMutation({ extraOps: [{ type: 'prefs', prefs: outPrefs }], queueOutbox: true }).then(() => {
        updateCloudUI();
        scheduleGoogleAutoSync();
      }).catch(() => {});
    }
  };

  window.toggleAutoCropPhotos = (checked) => {
    const nextVal = Boolean(checked);
    const changed = Boolean(cfg.autoCropPhotos) !== nextVal;
    cfg.autoCropPhotos = nextVal;
    const scanChk = document.getElementById('scanAutoCropChk');
    const cfgChk = document.getElementById('cfgAutoCropPhotos');
    if (scanChk) scanChk.checked = cfg.autoCropPhotos;
    if (cfgChk) cfgChk.checked = cfg.autoCropPhotos;
    CC.persistCfg(changed);
    if (changed) {
      const prefKeys = CC.PREF_KEYS || [
        'geminiModel', 'autoPlayHighlight', 'autoDetective', 'autoGradeOnScan',
        'autoCropPhotos', 'photoQuality', 'homeCountry', 'fetchVgSuggestions',
        'threshold', 'voice', 'showSpotify', 'showApple', 'showDeezer', 'showYoutube'
      ];
      const outPrefs = { cfgUpdatedAt: Number(cfg.cfgUpdatedAt || Date.now()) };
      prefKeys.forEach(k => { outPrefs[k] = cfg[k]; });
      CC.commitLocalMutation({ extraOps: [{ type: 'prefs', prefs: outPrefs }], queueOutbox: true }).then(() => {
        updateCloudUI();
        scheduleGoogleAutoSync();
      }).catch(() => {});
    }
  };

  async function cropImageByBox(sourceDataUrl, box2d, opts = {}) {
    const spec = getPhotoQualitySpec();
    const {
      minBoxSpan = 150,
      padFrac = 0.025,
      maxLongEdge = spec.raw ? null : spec.maxEdge,
      maxWidthOnly = false,
      rotationDeg = 0,
      quality = spec.quality
    } = opts || {};
    if (!sourceDataUrl || !Array.isArray(box2d) || box2d.length !== 4) return null;
    const nums = box2d.map(Number);
    if (!nums.every(Number.isFinite)) return null;
    const isUnit = Math.max(...nums) > 0 && Math.max(...nums) <= 1.01;
    let [y1, x1, y2, x2] = nums.map(v => Math.max(0, Math.min(1000, isUnit ? v * 1000 : v)));
    if (y1 > y2) [y1, y2] = [y2, y1];
    if (x1 > x2) [x1, x2] = [x2, x1];
    const boxW = x2 - x1;
    const boxH = y2 - y1;
    if (boxW < minBoxSpan || boxH < minBoxSpan) return null;

    // Expand by ~2.5% safety margin clamped cleanly to [0..1000]
    const padX = Math.max(8, boxW * padFrac);
    const padY = Math.max(8, boxH * padFrac);
    x1 = Math.max(0, x1 - padX);
    x2 = Math.min(1000, x2 + padX);
    y1 = Math.max(0, y1 - padY);
    y2 = Math.min(1000, y2 + padY);

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const nw = img.naturalWidth || img.width;
          const nh = img.naturalHeight || img.height;
          if (!nw || !nh) { resolve(null); return; }
          const sx = Math.max(0, Math.floor((x1 / 1000) * nw));
          const sy = Math.max(0, Math.floor((y1 / 1000) * nh));
          const sw = Math.max(16, Math.min(nw - sx, Math.ceil(((x2 - x1) / 1000) * nw)));
          const sh = Math.max(16, Math.min(nh - sy, Math.ceil(((y2 - y1) / 1000) * nh)));

          const normDeg = ((Number(rotationDeg) % 360) + 360) % 360;
          const swap = normDeg === 90 || normDeg === 270;
          const rawW = swap ? sh : sw;
          const rawH = swap ? sw : sh;
          let dstW = rawW, dstH = rawH;
          if (maxLongEdge !== null && maxLongEdge !== undefined) {
            if (maxWidthOnly) {
              if (rawW > maxLongEdge) {
                const s = maxLongEdge / rawW;
                dstW = maxLongEdge;
                dstH = Math.max(1, Math.round(rawH * s));
              }
            } else {
              const fitted = fitDims(rawW, rawH, maxLongEdge);
              dstW = fitted.width;
              dstH = fitted.height;
            }
          }

          const c = document.createElement('canvas');
          c.width = dstW;
          c.height = dstH;
          const ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.translate(dstW / 2, dstH / 2);
          ctx.rotate((normDeg * Math.PI) / 180);
          if (swap) ctx.drawImage(img, sx, sy, sw, sh, -dstH / 2, -dstW / 2, dstH, dstW);
          else ctx.drawImage(img, sx, sy, sw, sh, -dstW / 2, -dstH / 2, dstW, dstH);
          resolve(canvasToDataUrl(c, 'image/webp', quality));
        } catch (_) {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = sourceDataUrl;
    });
  }

  async function cropSpineFromStagedPhoto(spineCrop, explicitSpineRotation = null) {
    if (!spineCrop || typeof spineCrop !== 'object' || !Array.isArray(spineCrop.box_2d) || spineCrop.box_2d.length !== 4) {
      return { sourceUrl: '', thumbUrl: '', flipped: false };
    }
    const rawIdx = Number(spineCrop.photo_index);
    const pIdx = Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < stagedPhotos.length
      ? rawIdx
      : (stagedPhotos.length >= 3 ? 2 : 0);
    const photo = stagedPhotos[pIdx];
    if (!photo) return { sourceUrl: '', thumbUrl: '', flipped: false };

    const spec = getPhotoQualitySpec();
    const srcImgUrl = photo.origDataUrl || (photo.apiB64 ? `data:image/jpeg;base64,${photo.apiB64}` : photo.saveWebp);
    const hasExactRot = explicitSpineRotation !== null && explicitSpineRotation !== undefined && [0, 90, 180, 270].includes(Number(explicitSpineRotation));
    const exactDeg = hasExactRot ? Number(explicitSpineRotation) : null;

    const unrotatedCrop = await cropImageByBox(srcImgUrl, spineCrop.box_2d, {
      minBoxSpan: 25,
      padFrac: 0.025,
      maxLongEdge: spec.raw ? null : spec.spineMaxW,
      maxWidthOnly: false,
      rotationDeg: 0,
      quality: spec.quality
    });
    if (!unrotatedCrop) return { sourceUrl: '', thumbUrl: '', flipped: false };

    let finalAngle = exactDeg;
    if (finalAngle === null) {
      const nums = spineCrop.box_2d.map(Number);
      const tr = CC.resolveSpineTransform(Math.abs(nums[3] - nums[1]), Math.abs(nums[2] - nums[0]), spineCrop.rotation_hint || '');
      finalAngle = tr.angleDeg;
    }

    const rotatedThumb = await cropImageByBox(srcImgUrl, spineCrop.box_2d, {
      minBoxSpan: 25,
      padFrac: 0.025,
      maxLongEdge: spec.raw ? null : spec.spineMaxW,
      maxWidthOnly: !spec.raw,
      rotationDeg: finalAngle,
      quality: spec.quality
    });
    return {
      sourceUrl: srcImgUrl,
      thumbUrl: rotatedThumb || unrotatedCrop,
      flipped: finalAngle === 180,
      angle: finalAngle
    };
  }

  function cleanFrankenField(val) {
    const s = Array.isArray(val) ? val.filter(Boolean).join(', ').trim() : String(val || '').trim();
    if (!s || /^(unknown|unreadable|illegible|n\/a|none|\?+)$/i.test(s)) return '';
    return s;
  }

  function isIdentityReadable(ident) {
    if (!ident || typeof ident !== 'object') return false;
    return Boolean(cleanFrankenField(ident.title) || cleanFrankenField(ident.artist) || cleanFrankenField(ident.catno));
  }

  function buildCatalogVariantsFromCatno(catno) {
    const raw = cleanFrankenField(catno);
    if (!raw) return [];
    const stripped = raw.replace(/[\s\-_.]+/g, '');
    const spaced = raw.replace(/[-_.]+/g, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(new Set([raw, stripped, spaced].filter(Boolean)));
  }

  function applyIdentityToSearchFields(ident, fallbackExtracted = null, strict = false) {
    if (!ident) return;
    const titleVal = cleanFrankenField(ident.title);
    const artVal = cleanFrankenField(ident.artist);
    const catVal = cleanFrankenField(ident.catno);
    const lblVal = cleanFrankenField(ident.label);
    const yrVal = cleanFrankenField(ident.year);
    const fmtVal = cleanFrankenField(ident.format);

    document.getElementById('fTitle').value = strict ? titleVal : (titleVal || fallbackExtracted?.album_title || '');
    document.getElementById('fArtist').value = strict
      ? artVal
      : (artVal || (Array.isArray(fallbackExtracted?.artists) ? fallbackExtracted.artists.join(', ') : (fallbackExtracted?.artists || '')));
    document.getElementById('fCatno').value = catVal;
    document.getElementById('fLabel').value = lblVal;
    document.getElementById('fYear').value = yrVal;
    if (fmtVal && !/^unknown$/i.test(fmtVal)) {
      setSelectFormatValue('fFormat', CC.normalizeDiscogsFormat(fmtVal));
    }
  }

  function renderFrankenBanner() {
    const el = document.getElementById('frankenBanner');
    if (!el) return;
    if (!frankenState || !frankenState.active) {
      el.classList.add('hidden');
      el.classList.remove('is-warn');
      el.innerHTML = '';
      return;
    }
    const f = frankenState;
    const isMismatch = Boolean(f.mismatchType && f.mismatchType !== 'none');
    const packLabel = [cleanFrankenField(f.packaging?.artist), cleanFrankenField(f.packaging?.title)].filter(Boolean).join(' — ') || 'Unknown packaging';
    const packMeta = [cleanFrankenField(f.packaging?.format), cleanFrankenField(f.packaging?.catno), cleanFrankenField(f.packaging?.label), cleanFrankenField(f.packaging?.year)].filter(Boolean).join(' · ');

    el.classList.remove('hidden');

    if (!isMismatch && f.mediaUnverified) {
      el.classList.add('is-warn');
      el.innerHTML = `
        <div class="franken-banner-title is-warn">⚠️ MEDIA UNVERIFIED (PACKAGING ONLY)</div>
        <div class="franken-banner-reason">${esc(f.reason || 'Only the packaging/case text was readable — the physical tape/disc label was unreadable or not shown. Take a close-up of the physical media to avoid a Franken-Copy mismatch, or search by packaging anyway.')}</div>
        <div class="franken-banner-compare">
          <div class="franken-id-box">
            <strong>📼 Physical Media</strong>
            <div>Unreadable / Not shown</div>
          </div>
          <div class="franken-id-box">
            <strong>📦 Packaging / Case ${f.mode === 'packaging' ? '(Active)' : '(Detected)'}</strong>
            <div>${esc(packLabel)}</div>
            ${packMeta ? `<div style="margin-top:2px;">${esc(packMeta)}</div>` : ''}
          </div>
        </div>
        <div class="inline-actions" style="gap:6px;">
          <button type="button" class="btn btn-green btn-sm" onclick="openMediaCloseUpCamera()">📷 Take Media Close-Up</button>
          <button type="button" class="btn ${f.mode === 'packaging' ? 'btn-green' : 'btn-secondary'} btn-sm" onclick="switchFrankenVerifyMode('packaging')">📦 Search by Packaging Anyway</button>
        </div>
      `;
      return;
    }

    el.classList.remove('is-warn');
    const isDiffAlbumOrFmt = f.mismatchType === 'different_album' || f.mismatchType === 'different_format';
    const mediaLabel = [cleanFrankenField(f.media?.artist), cleanFrankenField(f.media?.title)].filter(Boolean).join(' — ') || 'Unreadable / Unknown media';
    const mediaMeta = [cleanFrankenField(f.media?.format), cleanFrankenField(f.media?.catno), cleanFrankenField(f.media?.label), cleanFrankenField(f.media?.year)].filter(Boolean).join(' · ');
    const unverifiedWarnHtml = f.mediaUnverified
      ? `<div class="alert-box alert-dup" style="margin-bottom:10px;">⚠️ <strong>Media unverified</strong> — Physical tape/disc label text was unreadable, so Discogs was NOT searched using the mismatched packaging clues. Retake a sharp close-up of the media label or explicitly tap <strong>📦 Verify Packaging Instead</strong>.</div>`
      : '';

    el.innerHTML = `
      <div class="franken-banner-title">🧟 FRANKEN-COPY DETECTED (${esc(f.mismatchType.replace(/_/g, ' '))})</div>
      <div class="franken-banner-reason">${esc(f.reason || 'Physical media and packaging do not match.')}</div>
      ${unverifiedWarnHtml}
      <div class="franken-banner-compare">
        <div class="franken-id-box">
          <strong>📼 Physical Media ${f.mode === 'media' ? '(Active)' : ''}</strong>
          <div>${esc(mediaLabel)}</div>
          ${mediaMeta ? `<div style="margin-top:2px;">${esc(mediaMeta)}</div>` : ''}
        </div>
        <div class="franken-id-box">
          <strong>📦 Packaging / Case ${f.mode === 'packaging' ? '(Active)' : ''}</strong>
          <div>${esc(packLabel)}</div>
          ${packMeta ? `<div style="margin-top:2px;">${esc(packMeta)}</div>` : ''}
        </div>
      </div>
      <div class="inline-actions" style="gap:6px;">
        ${f.mediaUnverified ? `<button type="button" class="btn btn-green btn-sm" onclick="openMediaCloseUpCamera()">📷 Take Media Close-Up</button>` : ''}
        <button type="button" class="btn ${f.mode === 'media' && !f.mediaUnverified ? 'btn-green' : 'btn-secondary'} btn-sm" onclick="switchFrankenVerifyMode('media')">📼 Verify Media (Default)</button>
        <button type="button" class="btn ${f.mode === 'packaging' ? 'btn-green' : 'btn-secondary'} btn-sm" onclick="switchFrankenVerifyMode('packaging')">📦 Verify Packaging Instead</button>
        ${isDiffAlbumOrFmt ? `<button type="button" class="btn btn-secondary btn-sm" onclick="saveOrphanPackagingLocally()">💾 Also Save Orphan Packaging Locally</button>` : ''}
      </div>
    `;
  }

  window.switchFrankenVerifyMode = async (mode) => {
    if (!frankenState || !frankenState.active) return;
    frankenState.mode = mode === 'packaging' ? 'packaging' : 'media';
    const isMediaMode = frankenState.mode === 'media';
    const ident = isMediaMode ? (frankenState.media || {}) : (frankenState.packaging || {});

    // Strictly isolate media mode from packaging evidence (NEVER fall back to packaging catno/label/year/barcode/variants!)
    applyIdentityToSearchFields(ident, null, true);
    const idTitle = cleanFrankenField(ident.title);
    const idArtist = cleanFrankenField(ident.artist);
    const idCatno = cleanFrankenField(ident.catno);
    const idLabel = cleanFrankenField(ident.label);
    const idYear = cleanFrankenField(ident.year);
    const idFmt = cleanFrankenField(ident.format);
    const idBarcode = isMediaMode
      ? String(ident.barcode || '').replace(/\D/g, '')
      : (String(ident.barcode || '').replace(/\D/g, '') || stagedUpc || String(frankenState.origBarcode || '').replace(/\D/g, ''));

    document.getElementById('fBarcode').value = idBarcode;

    if (currentExtracted) {
      currentExtracted.album_title = idTitle;
      currentExtracted.artists = idArtist ? [idArtist] : [];
      currentExtracted.raw_catalog_number = idCatno;
      currentExtracted.cleaned_catalog_variants = isMediaMode
        ? buildCatalogVariantsFromCatno(idCatno)
        : (idCatno ? buildCatalogVariantsFromCatno(idCatno) : (frankenState.origCatalogVariants || []));
      currentExtracted.label = idLabel;
      currentExtracted.year = idYear;
      currentExtracted.barcode = idBarcode;
      if (idFmt && !/^unknown$/i.test(idFmt)) {
        currentExtracted.detected_format = CC.normalizeDiscogsFormat(idFmt);
      } else if (!isMediaMode && frankenState.origDetectedFormat) {
        currentExtracted.detected_format = frankenState.origDetectedFormat;
      }
    }

    renderFrankenBanner();
    if (isMediaMode && frankenState.mediaUnverified) {
      document.getElementById('inspectorCard').classList.add('hidden');
      document.getElementById('detectiveCard').classList.add('hidden');
      document.getElementById('candidatesCard').classList.add('hidden');
      setStatus('', false);
      toast('⚠️ Media unverified — retake a close-up of the media label or tap Verify Packaging Instead', 4600);
      return;
    }
    await runDiscogsSearch(scanRunId);
  };

  window.saveOrphanPackagingLocally = async () => {
    if (!frankenState || !frankenState.packaging) return;
    const p = frankenState.packaging;
    const now = Date.now();
    const photoSlots = {
      front: stagedSlots.front?.saveWebp || '',
      back: stagedSlots.back?.saveWebp || '',
      extras: (stagedSlots.extras || []).filter(Boolean).map(x => x.saveWebp)
    };
    const derived = CC.deriveThumbsFromSlots(photoSlots, '');
    const note = `Orphan packaging / case only (no matching media inside). ${frankenState.reason || ''}`.trim();
    const rec = CC.stampStashRevision({
      sync_id: CC.generateSyncId(),
      artist: p.artist || 'Unknown Artist',
      title: p.title || 'Orphan Packaging',
      format: (p.format && !/^unknown$/i.test(p.format)) ? CC.normalizeDiscogsFormat(p.format) : (currentExtracted?.detected_format || 'Cassette'),
      catno: p.catno || '',
      label: p.label || '',
      year: p.year || '',
      country: '',
      genres: [],
      media_condition: 'Not Graded',
      sleeve_condition: 'Not Graded',
      condition_note: note,
      is_franken_copy: true,
      franken_type: frankenState.mismatchType || 'different_album',
      franken_note: frankenState.reason || '',
      needs_verification: true,
      synced_to_discogs: false,
      discogs_id: null,
      photo_slots: photoSlots,
      thumbs: derived.thumbs,
      thumb_data_url: derived.thumb_data_url,
      spine_thumb_url: stagedSpineThumbUrl || stagedSlots.spine?.saveWebp || '',
      spine_source_url: stagedSpineSourceUrl || stagedSlots.spine?.origDataUrl || '',
      spine_flipped: Boolean(stagedSpineFlipped),
      created_at: now,
      updated_at: now
    }, null);
    await CC.commitLocalMutation({ upsertStash: rec, queueOutbox: true });
    await loadStashCache();
    renderStash();
    updateCloudUI();
    scheduleGoogleAutoSync();
    toast(`💾 Saved orphan packaging "${rec.artist} — ${rec.title}" locally!`, 3800);
  };

  async function runVisionOCR(myRunId) {
    if (isDeviceOffline()) {
      toast("📡 You're offline — tap 📥 Save Now, Verify Later to queue this scan locally.", 4600);
      return false;
    }
    const keepOldGrades = Boolean(editingStashItem && !document.getElementById('chkRegradeEdit').checked);
    const shouldGradeNow = Boolean(cfg.autoGradeOnScan) && !keepOldGrades;
    frankenState = null;
    renderFrankenBanner();
    setStatus(
      shouldGradeNow
        ? `Inspecting & grading ${stagedPhotos.length} photo(s) on ${aiEngineLabel()}...`
        : `Reading ${stagedPhotos.length} photo(s) (fast OCR) on ${aiEngineLabel()}...`,
      true,
      { cancellable: true }
    );

    const upcHint = stagedUpc ? `User also scanned UPC barcode: ${stagedUpc}.` : '';
    const userMarkedSealed = Boolean(document.getElementById('scanSealedChk')?.checked || scanManualSealed);
    const userMarkedSigned = Boolean(document.getElementById('scanSignedChk')?.checked || scanManualSigned);
    const sealedHint = userMarkedSealed
      ? (userMarkedSigned
        ? 'USER MARKED THIS ITEM AS SIGNED + SHRINK-WRAPPED (RESEALED): Because it is signed, treat shrink-wrap as Signed / Resealed — do NOT auto-grade media as Mint (M).'
        : 'USER MARKED THIS ITEM AS FACTORY SEALED (shrink-wrapped / unopened): media inside cannot be photographed; inspect outer jacket/case, barcode, and hype stickers only.')
      : 'FACTORY SEALED DETECTION: Set "is_sealed": true ONLY if you clearly see intact factory shrink-wrap/cellophane or an unbroken factory seal strip covering the unopened item (otherwise false).';
    const signedHint = userMarkedSigned
      ? 'USER MARKED THIS ITEM AS SIGNED / AUTOGRAPHED: Set "is_signed": true. Note the signature placement, ink/marker color, and legibility in "condition_note". If shrink-wrap is present, treat as Signed / Resealed (NOT factory-sealed Mint).'
      : 'SIGNED / AUTOGRAPHED DETECTION: Set "is_signed": true if you see a clear handwritten artist autograph/signature on the cover, jacket, insert, booklet, disc, or label (not generic owner names/price tags). Note signature placement and legibility in "condition_note". If signed AND shrink-wrapped, treat as Signed / Resealed and do NOT grade media as Mint (M).';
    const sharedOcrInstructions = `
TRUE VISUAL FORMAT RULE (CRITICAL):
- Detect "detected_format" STRICTLY from what you physically see in the photos. NEVER guess or override based on any filter!
- Allowed values: "Cassette" | "CD" | "Vinyl" | "8-Track Cartridge" | "Reel-To-Reel" | "MiniDisc" | "DAT" | "DVD" | "VHS" | "LaserDisc" | "Blu-ray" | "Betamax" | "UMD" | "Shellac" | "SACD" | "File" | "Box Set" | "Unknown".
- Classify ALL vinyl record sizes/types (LP, 12", 7", 10", Flexi-disc, Lathe Cut) as "Vinyl".

${sealedHint}
${signedHint}

PHOTO ROLE IDENTIFICATION (DO NOT ASSUME SLOT ORDER):
- Photos are submitted as [Photo 0], [Photo 1], ... in arbitrary order. NEVER assume Photo 0 is Front or Photo 2 is Spine!
- Return "photo_roles": an array of exact length ${stagedPhotos.length}, identifying each photo's true visual role as "front" | "back" | "spine" | "label_a" | "label_b" | "disc" | "extra".
  * "label_a": Vinyl center label Side A / Side 1; "label_b": Vinyl center label Side B / Side 2; "disc": CD/DVD/MiniDisc face or bare cassette shell; "spine": narrow side edge/spine ONLY.
- If any photo shows a spine OR a flat/unfolded cassette J-card (or flat CD booklet/tray insert lying open on a table), recognize the J-card/insert as valid packaging ("has_case_or_insert": true — NEVER mark an unfolded J-card as "No Cover"!), inspect its spine panel closely for catalog #, country text, cut-out markings (hole punches, saw cuts, notched corners, promo stamps), AND return "spine_crop" tightly framing ONLY the narrow spine strip with its exact 0-based "photo_index".
- If ONLY the bare cassette shell or bare disc is shown (no case, no J-card, no cover insert), set "has_case_or_insert": false and note loose media in "physical_details".

FRANKEN-COPY DETECTOR (PACKAGING VS. PHYSICAL MEDIA MISMATCH — CRITICAL):
- Independently inspect BOTH and set "media_visible": true | false and "packaging_visible": true | false:
  1) PACKAGING (J-card / outer jacket / jewel case insert / box) -> return "packaging_identity": { "artist", "title", "catno", "format", "label", "year" }
  2) PHYSICAL MEDIA (cassette shell / CD disc face / vinyl center label) -> return "media_identity": { "artist", "title", "catno", "format", "label", "year" }
- STRICT MEDIA EVIDENCE RULE: "media_identity" MUST contain ONLY text actually read directly from the physical tape shell, CD disc face, or vinyl center label. NEVER copy J-card, jacket, or case text into "media_identity" when the physical media is hidden, turned away, inside a closed case, or unreadable (leave those fields as "" when unreadable!).
- Compare Packaging vs. Physical Media carefully!
  * Set "mismatch_type": "none" and "mismatch_reason": "" when visible media and packaging match OR when only one is visible — do NOT conflate unreadable/hidden media with a verified match.
  * If the tape/disc is a DIFFERENT ALBUM or ARTIST than the case/J-card/jacket, set "mismatch_type": "different_album".
  * If they are the same album but clearly a DIFFERENT PRESSING/REISSUE/LABEL/CAT# (e.g. 1st-press jacket with later reissue vinyl label, or club J-card with retail shell), set "mismatch_type": "different_pressing".
  * If the format/packaging doesn't match the media inside, set "mismatch_type": "different_format".
  * Whenever "mismatch_type" !== "none", write a crisp factual 1-sentence "mismatch_reason" (e.g., "J-card is Barry Manilow (Arista ATC 8601), but the cassette shell is The Doors — The Doors.").

OCR RULES:
- Ignore non-catalog manufacturing/tax/standard codes (Dolby, HX Pro, TSE, TS-2240, KTB, JASRAC, GEMA, BIEM) for "raw_catalog_number".
- Read EVERY visible song title verbatim in "visible_tracks" so we can verify Discogs listings against the actual media.
- Read exact physical shell/window/spine/pressing clues: shell color, timing window markings ("100-50-0" vs "0-50-0" vs blank vs dots), plant codes ("SR", "AR", "CR"), screws vs welded, paper label vs direct print, club stamps ("CRC", "BMG"), country/address text, copyright years, cut-out markings, True Promo vs. Designate Promo markers (white/promo labels, "Demonstration — Not for Sale", "Audition Record", "For Radio-TV Use Only", "Promotional Copy", AS/CAS/PRO/PRO-A/SPRO/MK prefixes, or cover promo stamps), Import clues (BIEM, GEMA, MAPL, JASRAC, pre-2000 Parlophone, Made in Japan/Germany/UK/Canada), and any visible case candy or inserts (posters, stickers, hype stickers, mail-in cards, lyric sleeves, booklets, Japanese obi strips).
- ANTI-HALLUCINATION CLUB RULE: NEVER guess "CRC" or "BMG" unless you quote the EXACT legible club text visibly printed in the photo inside "club_evidence". Otherwise set "club_evidence": "" and "club_edition": "None" or "Unknown".

AUTO-CROP & SPINE ORIENTATION RULES:
- Return "photo_crops": an array of exact length ${stagedPhotos.length}, where EVERY entry is a tight [ymin, xmin, ymax, xmax] box (0-1000 normalized) tightly framing the physical media/case/sleeve/spine (NEVER return null even if tightly framed!).
- Return "spine_text_direction": exact reading direction of the printed text on the spine in the original photo (DO NOT guess degrees!):
  * "left_to_right": normal horizontal text reading left -> right, right-side up
  * "right_to_left": horizontal text that is UPSIDE-DOWN (tops of letters face bottom)
  * "bottom_to_top": vertical text reading upward from bottom -> top (tops of letters face left)
  * "top_to_bottom": vertical text reading downward from top -> bottom (tops of letters face right)`;

    const prompt = shouldGradeNow
      ? `You are a meticulous physical music media OCR, Franken-Copy detector, Discogs pressing-ID, and strict Goldmine visual grading expert. Inspect ALL attached photos carefully. ${upcHint}
${sharedOcrInstructions}

${GOLDMINE_GRADING_RULES_BLOCK}
- List every flaw first in "media_defects" and "sleeve_defects" (including cut-out saw cuts, hole punches, notched spines/corners, promo stamps).
- Media Condition MUST be one of: ${JSON.stringify(MEDIA_GRADES.filter(g => g !== 'Not Graded'))}
- Sleeve Condition MUST be one of: ${JSON.stringify(SLEEVE_GRADES)}

Return ONLY valid JSON:
{
  "detected_format": "Cassette" | "CD" | "Vinyl" | "8-Track Cartridge" | "Reel-To-Reel" | "MiniDisc" | "DAT" | "DVD" | "VHS" | "LaserDisc" | "Blu-ray" | "Betamax" | "UMD" | "Shellac" | "SACD" | "File" | "Box Set" | "Unknown",
  "is_sealed": true | false,
  "is_signed": true | false,
  "has_case_or_insert": true | false,
  "media_visible": true | false,
  "packaging_visible": true | false,
  "mismatch_type": "none" | "different_album" | "different_pressing" | "different_format",
  "mismatch_reason": "concise 1-sentence factual mismatch explanation, or empty string if none",
  "media_identity": { "artist": "", "title": "", "catno": "", "format": "", "label": "", "year": "" },
  "packaging_identity": { "artist": "", "title": "", "catno": "", "format": "", "label": "", "year": "" },
  "raw_catalog_number": "exact record-label catalog code or empty string",
  "cleaned_catalog_variants": ["catalog variations stripping hyphens/spaces/price prefixes"],
  "barcode": "digits only UPC/EAN if visible, else empty string",
  "album_title": "album or release title (from physical media if Franken-Copy)",
  "artists": ["main artist name(s), or 'Various' if a compilation"],
  "label": "record label name or empty string",
  "year": "4-digit copyright/release year printed, else empty string",
  "country_clues": "country printed or 'Not visible'",
  "club_edition": "None" | "CRC" | "BMG" | "Unknown",
  "club_evidence": "exact quoted club text visible in photo, or empty string",
  "physical_details": "detailed plain-English list of EVERY visible physical pressing identifier including promo/import/obi clues",
  "photo_roles": ["front" | "back" | "spine" | "label_a" | "label_b" | "disc" | "extra" for each submitted photo in order],
  "photo_crops": [[ymin, xmin, ymax, xmax] for each submitted photo in order],
  "photo_top_edges": ["top" | "left" | "bottom" | "right" indicating which edge the TOP of each submitted photo's cover/cassette/text faces, in order],
  "spine_text_direction": "left_to_right" | "right_to_left" | "bottom_to_top" | "top_to_bottom",
  "spine_crop": null or { "photo_index": 0-based photo index containing the clearest spine or unfolded J-card spine strip, "box_2d": [ymin, xmin, ymax, xmax] },
  "media_defects": ["list every flaw on cassette/disc, or empty array if spotless"],
  "sleeve_defects": ["list every flaw on case/insert/spine including cut-out holes/saw cuts and verbatim stamps/stickers"],
  "media_condition": "exact Discogs media grade",
  "sleeve_condition": "exact Discogs sleeve grade",
  "condition_note": "blunt factual seller note listing visible flaws + verbatim stamps/stickers/handwriting + 'Visually graded only (not play-tested).' (or 'Sealed — inner media uninspected.' if sealed)",
  "visible_tracks": ["every song title clearly visible on shell/insert"]
}`
      : `You are a fast, meticulous physical music media OCR, Franken-Copy detector, and Discogs pressing-ID expert. Inspect ALL attached photos carefully. ${upcHint}
${sharedOcrInstructions}

Return ONLY valid JSON:
{
  "detected_format": "Cassette" | "CD" | "Vinyl" | "8-Track Cartridge" | "Reel-To-Reel" | "MiniDisc" | "DAT" | "DVD" | "VHS" | "LaserDisc" | "Blu-ray" | "Betamax" | "UMD" | "Shellac" | "SACD" | "File" | "Box Set" | "Unknown",
  "is_sealed": true | false,
  "is_signed": true | false,
  "has_case_or_insert": true | false,
  "media_visible": true | false,
  "packaging_visible": true | false,
  "mismatch_type": "none" | "different_album" | "different_pressing" | "different_format",
  "mismatch_reason": "concise 1-sentence factual mismatch explanation, or empty string if none",
  "media_identity": { "artist": "", "title": "", "catno": "", "format": "", "label": "", "year": "" },
  "packaging_identity": { "artist": "", "title": "", "catno": "", "format": "", "label": "", "year": "" },
  "raw_catalog_number": "exact record-label catalog code or empty string",
  "cleaned_catalog_variants": ["catalog variations stripping hyphens/spaces/price prefixes"],
  "barcode": "digits only UPC/EAN if visible, else empty string",
  "album_title": "album or release title (from physical media if Franken-Copy)",
  "artists": ["main artist name(s), or 'Various' if a compilation"],
  "label": "record label name or empty string",
  "year": "4-digit copyright/release year printed, else empty string",
  "country_clues": "country printed or 'Not visible'",
  "club_edition": "None" | "CRC" | "BMG" | "Unknown",
  "club_evidence": "exact quoted club text visible in photo, or empty string",
  "physical_details": "detailed plain-English list of EVERY visible physical pressing identifier including promo/import/obi clues",
  "photo_roles": ["front" | "back" | "spine" | "label_a" | "label_b" | "disc" | "extra" for each submitted photo in order],
  "photo_crops": [[ymin, xmin, ymax, xmax] for each submitted photo in order],
  "photo_top_edges": ["top" | "left" | "bottom" | "right" indicating which edge the TOP of each submitted photo's cover/cassette/text faces, in order],
  "spine_text_direction": "left_to_right" | "right_to_left" | "bottom_to_top" | "top_to_bottom",
  "spine_crop": null or { "photo_index": 0-based photo index containing the clearest spine or unfolded J-card spine strip, "box_2d": [ymin, xmin, ymax, xmax] },
  "visible_tracks": ["every song title clearly visible on shell/insert"]
}`;

    const slotEntries = getStagedSlotEntries();
    const parts = [{ text: prompt }];
    slotEntries.forEach((entry, idx) => {
      if (!entry.photo?.apiB64) return;
      parts.push({ text: `[Photo ${idx}]` });
      parts.push({ inline_data: { mime_type: 'image/jpeg', data: entry.photo.apiB64 } });
    });

    try {
      const ext = await CC.callAI(parts, 'MEDIUM', { retryLabel: 'Photo Vision' });
      if (myRunId !== scanRunId) return false;

      // Preserve Gemini's TRUE visual detected_format (NEVER overwrite with activeFormat!)
      const rawFmt = String(ext.detected_format || '').trim();
      ext.detected_format = (rawFmt && !/^unknown$/i.test(rawFmt)) ? CC.normalizeDiscogsFormat(rawFmt) : 'Unknown';

      // Anti-hallucination guard: never accept CRC/BMG without quoted visible evidence
      if ((ext.club_edition === 'CRC' || ext.club_edition === 'BMG') && !String(ext.club_evidence || '').trim()) {
        ext.club_edition = 'Unknown';
      }

      // Smart role auto-assignment from Gemini's detected photo_roles
      const rawRoles = Array.isArray(ext.photo_roles) ? ext.photo_roles : [];
      let anyPhotoChanged = false;
      if (rawRoles.length === slotEntries.length) {
        const rolePlan = slotEntries.map((entry, idx) => ({
          photo: entry.photo,
          role: String(rawRoles[idx] || entry.slotKey || 'extra').toLowerCase()
        }));
        if (applyDetectedRolesToStagedSlots(rolePlan)) anyPhotoChanged = true;
      }

      // Auto-crop & auto-orient ONLY photos not already manually or auto-cropped (NEVER undo user manual crops!)
      const spec = getPhotoQualitySpec();
      const rawPhotoCrops = Array.isArray(ext.photo_crops) ? ext.photo_crops : [];
      const rawTopEdges = Array.isArray(ext.photo_top_edges) ? ext.photo_top_edges : [];
      const exactSpineRot = spineTextDirectionToDeg(ext.spine_text_direction, ext.spine_rotation);

      if (cfg.autoCropPhotos) {
        for (let i = 0; i < slotEntries.length; i++) {
          const p = slotEntries[i].photo;
          if (!p || p.manualCropped || p.autoCropped || p === stagedSlots.spine) continue;
          const box = extractBox2d(rawPhotoCrops[i]);
          const rot = contentTopEdgeToDeg(rawTopEdges[i], 0);
          const origUrl = p.origDataUrl || (p.apiB64 ? `data:image/jpeg;base64,${p.apiB64}` : p.saveWebp);
          if (box && shouldApplyCropBox(box)) {
            const cropped = await cropImageByBox(origUrl, box, {
              minBoxSpan: 120,
              padFrac: 0.025,
              maxLongEdge: spec.raw ? null : spec.maxEdge,
              maxWidthOnly: false,
              rotationDeg: rot,
              quality: spec.quality
            });
            if (cropped) {
              p.saveWebp = cropped;
              p.cropBox = box;
              p.rotationDeg = rot;
              p.autoCropped = true;
              anyPhotoChanged = true;
            }
          } else if (rot !== 0) {
            const rotated = await rotateDataUrlByDeg(origUrl, rot, 'image/webp', spec.quality, spec.raw ? null : spec.maxEdge);
            if (rotated) {
              p.saveWebp = rotated;
              p.rotationDeg = rot;
              anyPhotoChanged = true;
            }
            p.autoCropped = true;
          } else {
            p.autoCropped = true;
          }
        }
      }

      ext.spine_thumb_url = stagedSpineThumbUrl || '';
      ext.spine_source_url = stagedSpineSourceUrl || '';
      ext.spine_flipped = Boolean(stagedSpineFlipped);

      const spineOrigIdx = slotEntries.findIndex(e => e.photo === stagedSlots.spine);
      const hasDedicatedSpinePhoto = Boolean(stagedSlots.spine && spineOrigIdx >= 0);
      const spineLockedOrPresent = Boolean(
        stagedSpineManual ||
        stagedSpineDismissed ||
        stagedSlots.spine?.manualCropped ||
        stagedSlots.spine?.spineCropped
      );
      if (cfg.autoCropPhotos && !spineLockedOrPresent) {
        let effectiveSpineCrop = null;
        const extSpineBox = extractBox2d(ext.spine_crop);
        const dedicatedSpineBox = spineOrigIdx >= 0 ? extractBox2d(rawPhotoCrops[spineOrigIdx]) : null;
        if (hasDedicatedSpinePhoto) {
          if (extSpineBox && Number(ext.spine_crop?.photo_index) === spineOrigIdx) {
            effectiveSpineCrop = { photo_index: spineOrigIdx, box_2d: extSpineBox };
          } else if (dedicatedSpineBox) {
            effectiveSpineCrop = { photo_index: spineOrigIdx, box_2d: dedicatedSpineBox };
          }
        } else if (cfg.autoExtractSpineFromCover && extSpineBox) {
          // Only extract spine strip from full cover/J-card photos when user explicitly enabled autoExtractSpineFromCover
          effectiveSpineCrop = { photo_index: Number(ext.spine_crop?.photo_index || 0), box_2d: extSpineBox };
        }

        if (effectiveSpineCrop) {
          const srcPhoto = slotEntries[Number(effectiveSpineCrop.photo_index)]?.photo || stagedSlots.spine;
          if (srcPhoto && !srcPhoto.manualCropped) {
            const origUrl = srcPhoto.origDataUrl || (srcPhoto.apiB64 ? `data:image/jpeg;base64,${srcPhoto.apiB64}` : srcPhoto.saveWebp);
            const angle = exactSpineRot !== null ? exactSpineRot : 0;
            const thumbUrl = await cropImageByBox(origUrl, effectiveSpineCrop.box_2d, {
              minBoxSpan: 25,
              padFrac: 0.025,
              maxLongEdge: spec.raw ? null : spec.spineMaxW,
              maxWidthOnly: !spec.raw,
              rotationDeg: angle,
              quality: spec.quality
            });
            if (thumbUrl) {
              ext.spine_thumb_url = thumbUrl;
              ext.spine_source_url = origUrl;
              ext.spine_flipped = angle === 180;
              stagedSpineThumbUrl = thumbUrl;
              stagedSpineSourceUrl = origUrl;
              stagedSpineFlipped = angle === 180;
              if (stagedSlots.spine) {
                stagedSlots.spine.saveWebp = thumbUrl;
                stagedSlots.spine.cropBox = effectiveSpineCrop.box_2d;
                stagedSlots.spine.rotationDeg = angle;
                stagedSlots.spine.spineRotation = angle;
                stagedSlots.spine.autoCropped = true;
                stagedSlots.spine.spineCropped = true;
              }
              anyPhotoChanged = true;
            }
          }
        } else if (hasDedicatedSpinePhoto && !stagedSlots.spine.manualCropped && exactSpineRot !== null) {
          const spOrig = stagedSlots.spine.origDataUrl || stagedSlots.spine.saveWebp;
          const rotThumb = exactSpineRot === 0 ? stagedSlots.spine.saveWebp : await rotateDataUrlByDeg(spOrig, exactSpineRot, 'image/webp', spec.quality, spec.raw ? null : spec.spineMaxW);
          if (rotThumb) {
            ext.spine_thumb_url = rotThumb;
            ext.spine_source_url = spOrig;
            ext.spine_flipped = exactSpineRot === 180;
            stagedSpineThumbUrl = rotThumb;
            stagedSpineSourceUrl = spOrig;
            stagedSpineFlipped = exactSpineRot === 180;
            stagedSlots.spine.saveWebp = rotThumb;
            stagedSlots.spine.rotationDeg = exactSpineRot;
            stagedSlots.spine.spineRotation = exactSpineRot;
            stagedSlots.spine.autoCropped = true;
            stagedSlots.spine.spineCropped = true;
            anyPhotoChanged = true;
          }
        }
      }
      if (anyPhotoChanged) updateStageUI();

      // Factory Sealed & Signed detection
      const isSealed = Boolean(userMarkedSealed || ext.is_sealed === true);
      const isSigned = Boolean(userMarkedSigned || ext.is_signed === true);
      ext.is_sealed = isSealed;
      ext.is_signed = isSigned;
      if (isSealed) {
        scanManualSealed = true;
        const sealedChk = document.getElementById('scanSealedChk');
        if (sealedChk) sealedChk.checked = true;
      }
      if (isSigned) {
        scanManualSigned = true;
        const signedChk = document.getElementById('scanSignedChk');
        if (signedChk) signedChk.checked = true;
      }

      // Franken-Copy detection & handling (Factory Sealed bypasses Packaging-Only blocker!)
      const mismatchType = isSealed
        ? 'none'
        : (['different_album', 'different_pressing', 'different_format'].includes(String(ext.mismatch_type || '').toLowerCase())
          ? String(ext.mismatch_type).toLowerCase()
          : 'none');
      const mismatchReason = isSealed ? '' : String(ext.mismatch_reason || '').trim();

      if (keepOldGrades && editingStashItem) {
        ext.media_condition = editingStashItem.media_condition || 'Not Graded';
        ext.sleeve_condition = editingStashItem.sleeve_condition || 'Not Graded';
        ext.condition_note = editingStashItem.condition_note || '';
        ext.graded_by_ai = false;
      } else if (!shouldGradeNow) {
        // Signed + shrink-wrapped = Signed / Resealed (NEVER auto-Mint!)
        ext.media_condition = (isSealed && !isSigned) ? 'Mint (M)' : 'Not Graded';
        ext.sleeve_condition = (ext.has_case_or_insert === false || mismatchType === 'different_album' || mismatchType === 'different_format')
          ? 'No Cover'
          : 'Not Graded';
        const baseNote = mismatchType !== 'none' && mismatchReason ? `Franken-copy: ${mismatchReason}` : '';
        const copyPrefix = (isSealed && isSigned)
          ? 'Signed / resealed.'
          : (isSigned ? 'Signed / autographed copy.' : (isSealed ? 'Factory sealed.' : ''));
        if (copyPrefix) {
          ext.condition_note = baseNote ? `${copyPrefix} ${baseNote}` : copyPrefix;
        } else {
          ext.condition_note = baseNote;
        }
        ext.graded_by_ai = false;
      } else {
        ext.graded_by_ai = true;
        const curNote = String(ext.condition_note || '').trim();
        if (isSealed && !isSigned) {
          ext.media_condition = 'Mint (M)';
          if (!/sealed/i.test(curNote)) {
            ext.condition_note = curNote ? `Factory sealed. ${curNote}` : 'Factory sealed.';
          }
        } else if (isSealed && isSigned) {
          if (!/signed|autograph|reseal/i.test(curNote)) {
            ext.condition_note = curNote ? `Signed / resealed. ${curNote}` : 'Signed / resealed.';
          }
        } else if (isSigned) {
          if (!/signed|autograph/i.test(curNote)) {
            ext.condition_note = curNote ? `Signed / autographed copy. ${curNote}` : 'Signed / autographed copy.';
          }
        }
        if (mismatchType === 'different_album' || mismatchType === 'different_format') {
          ext.sleeve_condition = 'No Cover';
        }
        if (mismatchType !== 'none' && mismatchReason && !String(ext.condition_note || '').includes(mismatchReason)) {
          ext.condition_note = ext.condition_note ? `${ext.condition_note} Franken-copy: ${mismatchReason}` : `Franken-copy: ${mismatchReason}`;
        }
      }

      const medId = ext.media_identity && typeof ext.media_identity === 'object' ? ext.media_identity : {};
      const pkgId = ext.packaging_identity && typeof ext.packaging_identity === 'object' ? ext.packaging_identity : {};
      const mediaReadable = ext.media_visible !== false && isIdentityReadable(medId);
      const pkgReadable = isIdentityReadable(pkgId);
      // Bypass Media Unverified (Packaging Only) when Factory Sealed!
      const frankenMediaUnverified = !isSealed && Boolean(pkgReadable && !mediaReadable);

      if (mismatchType !== 'none') {
        ext.is_franken_copy = true;
        ext.franken_type = mismatchType;
        ext.franken_note = mismatchReason;

        frankenState = {
          active: true,
          mode: 'media',
          mismatchType,
          reason: mismatchReason,
          media: medId,
          packaging: pkgId,
          mediaUnverified: frankenMediaUnverified,
          origBarcode: (ext.barcode || '').replace(/\D/g, ''),
          origCatalogVariants: Array.isArray(ext.cleaned_catalog_variants) ? ext.cleaned_catalog_variants.slice() : [],
          origDetectedFormat: ext.detected_format || 'Unknown'
        };

        // STRICT FRANKEN-COPY EVIDENCE ISOLATION in 'media' mode:
        // Populate search fields & cleaned_catalog_variants STRICTLY from media_identity — NEVER inherit packaging's catno/label/year/barcode!
        const mTitle = cleanFrankenField(medId.title);
        const mArtist = cleanFrankenField(medId.artist);
        const mCatno = cleanFrankenField(medId.catno);
        const mLabel = cleanFrankenField(medId.label);
        const mYear = cleanFrankenField(medId.year);
        const mFmt = cleanFrankenField(medId.format);
        const mBarcode = String(medId.barcode || '').replace(/\D/g, '');

        ext.album_title = mTitle;
        ext.artists = mArtist ? [mArtist] : [];
        ext.raw_catalog_number = mCatno;
        ext.cleaned_catalog_variants = buildCatalogVariantsFromCatno(mCatno);
        ext.label = mLabel;
        ext.year = mYear;
        ext.barcode = mBarcode;
        if (mFmt && !/^unknown$/i.test(mFmt)) {
          ext.detected_format = CC.normalizeDiscogsFormat(mFmt);
        }

        renderFrankenBanner();
        if (frankenMediaUnverified) {
          toast('⚠️ Franken-Copy: physical media unreadable — retake close-up or tap Verify Packaging Instead', 5200);
        } else {
          toast(`🧟 Franken-Copy detected (${mismatchType.replace(/_/g, ' ')}) — defaulting to physical media!`, 4600);
        }
      } else if (frankenMediaUnverified) {
        ext.is_franken_copy = false;
        ext.franken_type = '';
        ext.franken_note = '';
        const unverifiedReason = ext.media_visible === false
          ? 'Only the packaging/case is shown — the physical tape/disc was not visible in your photos. Snap a close-up of the media label to confirm it matches, or search by packaging anyway.'
          : 'Only the packaging/case text was readable — the physical tape/disc label was unreadable. Take a sharp close-up of the media label, or search by packaging anyway.';
        frankenState = {
          active: true,
          mode: 'media',
          mismatchType: 'none',
          reason: unverifiedReason,
          media: medId,
          packaging: pkgId,
          mediaUnverified: true,
          origBarcode: (ext.barcode || '').replace(/\D/g, ''),
          origCatalogVariants: Array.isArray(ext.cleaned_catalog_variants) ? ext.cleaned_catalog_variants.slice() : [],
          origDetectedFormat: ext.detected_format || 'Unknown'
        };
        renderFrankenBanner();
        toast('⚠️ Media unverified (packaging only) — take a media close-up or search by packaging anyway', 5000);
      } else {
        ext.is_franken_copy = false;
        ext.franken_type = '';
        ext.franken_note = '';
      }

      currentExtracted = ext;

      document.getElementById('fTitle').value = ext.album_title || '';
      document.getElementById('fArtist').value = Array.isArray(ext.artists) ? ext.artists.join(', ') : (ext.artists || '');
      document.getElementById('fCatno').value = ext.raw_catalog_number || '';
      // In Franken-Copy media mode, NEVER fall back to packaging's scanned UPC or packaging barcode!
      const useBarcode = (mismatchType !== 'none')
        ? String(ext.barcode || '').replace(/\D/g, '')
        : (stagedUpc || (ext.barcode || '').replace(/\D/g, ''));
      document.getElementById('fBarcode').value = useBarcode;
      if (ext.detected_format && ext.detected_format !== 'Unknown') {
        setSelectFormatValue('fFormat', ext.detected_format);
      }
      document.getElementById('fLabel').value = ext.label || '';
      document.getElementById('fYear').value = ext.year || '';

      const effFilter = getEffectiveScanFormat();
      if (effFilter !== 'Auto' && ext.detected_format !== 'Unknown' && !CC.matchesMediaFormat(ext.detected_format, effFilter)) {
        toast(`⚠️ Photo shows ${ext.detected_format}, but filter is set to ${effFilter}`, 4800);
      }

      const clues = [
        ext.is_sealed ? '🔒 Factory Sealed' : '',
        ext.is_franken_copy ? `🧟 Franken-Copy: ${ext.franken_note || ext.franken_type}` : '',
        ext.has_case_or_insert === false ? 'Loose media (no case/insert)' : '',
        ext.country_clues && ext.country_clues !== 'Not visible' ? `Country: ${ext.country_clues}` : '',
        ext.club_edition && ext.club_edition !== 'Unknown' ? `Club: ${ext.club_edition}${ext.club_evidence ? ` ("${ext.club_evidence}")` : ''}` : '',
        ext.physical_details ? `Clues: ${ext.physical_details}` : ''
      ].filter(Boolean).join(' · ');
      document.getElementById('detectedCluesLine').textContent = clues;

      if (frankenMediaUnverified) {
        setStatus('', false);
        return false;
      }

      speakText(`${ext.artists?.[0] || ''} ${ext.album_title || ''}`);
      return true;
    } catch (err) {
      setStatus('', false);
      if (err.name !== 'AbortError') toast('AI Vision error: ' + err.message, 4500);
      return false;
    }
  }

  function inferCountry(clues) {
    const c = String(clues || '').toLowerCase();
    if (!c || c === 'not visible') return '';
    if (c.includes('u.s.a') || c.includes('usa') || c.includes('united states') || c.includes('universal city') || c.includes('new york') || c.includes('los angeles')) return 'US';
    if (c.includes('canada')) return 'Canada';
    if (c.includes('uk') || c.includes('england') || c.includes('united kingdom')) return 'UK';
    if (c.includes('germany')) return 'Germany';
    if (c.includes('japan')) return 'Japan';
    if (c.includes('europe')) return 'Europe';
    if (c.includes('turkey') || c.includes('türkiye') || c.includes('istanbul')) return 'Turkey';
    return '';
  }

  function scoreDiscogsSearchCandidate(it, ctx) {
    const { artist, title, catno, barcode, year, photoCountry, prefCountry, clubDetected } = ctx || {};
    const targetStr = `${artist || ''} ${title || ''}`.trim();
    const sim = targetStr ? similarity(targetStr, it.title || '') : 0.7;
    const itemCat = norm(it.catno || '').replace(/\s+/g, '');
    const rawCat = norm(catno || '').replace(/\s+/g, '');
    const exactCatMatch = Boolean(rawCat && itemCat && itemCat === rawCat);
    const partialCatMatch = Boolean(!exactCatMatch && rawCat && itemCat && (itemCat.includes(rawCat) || rawCat.includes(itemCat)));
    const catMatch = exactCatMatch || partialCatMatch;

    // Explicit exact barcode match (handles 12-digit UPC-A <-> 13-digit EAN-13 leading-zero equivalence)
    const rawBar = String(barcode || '').replace(/\D/g, '');
    const rawBarTrim = rawBar.replace(/^0+/, '');
    const candBars = (Array.isArray(it.barcode) ? it.barcode : (it.barcode ? [it.barcode] : []))
      .map(b => String(b || '').replace(/\D/g, ''))
      .filter(Boolean);
    const exactBarcodeMatch = Boolean(rawBar.length >= 6 && candBars.some(cb =>
      cb === rawBar || (rawBarTrim.length >= 6 && cb.replace(/^0+/, '') === rawBarTrim)
    ));

    const fmtList = (Array.isArray(it.format) ? it.format : [it.format || '']).join(' ').toLowerCase();
    const isClub = fmtList.includes('club');
    const have = Number(it.community?.have || 0);
    const want = Number(it.community?.want || 0);
    const yearMatch = Boolean(year && String(it.year || '') === String(year));

    let score = sim * 0.55
      + (exactBarcodeMatch ? 0.28 : 0)
      + (exactCatMatch ? 0.26 : (partialCatMatch ? 0.16 : 0))
      + (yearMatch ? 0.06 : 0);
    if (it._tier === 'barcode' && !exactBarcodeMatch) score += 0.14;
    if (prefCountry && it.country) {
      if (norm(it.country) === norm(prefCountry)) score += (photoCountry ? 0.20 : 0.09);
      else if (photoCountry) score -= 0.18;
    }
    if (clubDetected === 'None' && isClub) score -= 0.14;
    if ((clubDetected === 'CRC' || clubDetected === 'BMG') && isClub) score += 0.18;
    score += Math.min(0.12, Math.log10(have + want + 1) * 0.04);
    return { sim, catMatch, exactCatMatch, exactBarcodeMatch, isClub, yearMatch, score };
  }
  CC.scoreDiscogsSearchCandidate = scoreDiscogsSearchCandidate;

  function filterAndSortSearchPool(pool, ctx) {
    const scored = Array.from(pool.values())
      .map(it => ({ ...it, _check: scoreDiscogsSearchCandidate(it, ctx) }))
      .filter(it => it._check.sim >= 0.25 || it._check.catMatch || it._check.exactBarcodeMatch || it._tier === 'barcode');
    const visualFmt = ctx?.visualFmt || '';
    let finalList = scored;
    if (visualFmt && visualFmt !== 'Unknown' && visualFmt !== 'Auto') {
      const fmtMatched = scored.filter(it => candidateMatchesVisualFormat(it, visualFmt));
      if (fmtMatched.length > 0) finalList = fmtMatched;
    }
    // Strictly deterministic tie-breaking: score desc -> community.have desc -> release id asc
    return finalList.sort((a, b) =>
      (b._check.score - a._check.score) ||
      (Number(b.community?.have || 0) - Number(a.community?.have || 0)) ||
      (Number(a.id || 0) - Number(b.id || 0))
    );
  }
  CC.filterAndSortSearchPool = filterAndSortSearchPool;

  window.runDiscogsSearch = async (myRunId = scanRunId) => {
    if (!cfg.discogsToken) { setStatus('', false); toast('Add your Discogs Token in Settings'); guideUserToSetting('discogs'); return; }

    const title = document.getElementById('fTitle').value.trim();
    const artist = document.getElementById('fArtist').value.trim();
    const catno = document.getElementById('fCatno').value.trim();
    const barcode = document.getElementById('fBarcode').value.replace(/\D/g, '').trim();
    const visualFmt = (currentExtracted?.detected_format && currentExtracted.detected_format !== 'Unknown')
      ? currentExtracted.detected_format
      : '';
    const effFmt = getEffectiveScanFormat();
    const manualFmt = document.getElementById('fFormat').value;
    const format = effFmt === 'Auto'
      ? (visualFmt || (stagedPhotos.length === 0 ? manualFmt : ''))
      : (effFmt === 'Other' ? '' : effFmt);
    const label = document.getElementById('fLabel').value.trim();
    const year = document.getElementById('fYear').value.trim();

    if (!title && !artist && !catno && !barcode) { toast('Add photos, UPC, or title first'); return; }

    document.getElementById('inspectorCard').classList.add('hidden');
    document.getElementById('detectiveCard').classList.add('hidden');
    document.getElementById('candidatesCard').classList.add('hidden');
    detectiveDiffs = {};
    detectivePickId = null;
    detectiveEliminatedIds = new Set();
    detectiveInspectedIds = new Set();
    detectiveInspectedCount = 0;
    priorBestVerdict = null;
    deepSearchCancelled = false;
    visibleCandidateIds = null;
    showEliminatedCandidates = false;
    broadSearchPending = false;
    setStatus('Searching Discogs by barcode & catalog #...', true);

    const pool = new Map();
    const add = (res, tier) => (res?.results || []).forEach(it => { if (!pool.has(it.id)) pool.set(it.id, { ...it, _tier: tier }); });

    const photoCountry = inferCountry(currentExtracted?.country_clues);
    const prefCountry = photoCountry || cfg.homeCountry || '';
    const clubDetected = currentExtracted?.club_edition || 'Unknown';
    const ctx = { title, artist, catno, barcode, format, label, year, visualFmt, photoCountry, prefCountry, clubDetected };
    lastSearchContext = ctx;

    try {
      // Phase 1: Tight barcode & catalog # searches first (Smart Discogs Pool Narrowing)
      const countFmtMatchesNow = () => {
        if (!pool.size) return 0;
        const scoredNow = filterAndSortSearchPool(pool, ctx);
        return visualFmt
          ? scoredNow.filter(it => candidateMatchesVisualFormat(it, visualFmt)).length
          : scoredNow.length;
      };
      if (barcode) {
        const bp = { type: 'release', barcode, per_page: 100 };
        if (format) bp.format = format;
        add(await CC.discogsFetch('/database/search', bp), 'barcode');
        if (pool.size === 0 && bp.format) add(await CC.discogsFetch('/database/search', { type: 'release', barcode, per_page: 100 }), 'barcode');
      }
      const barcodeFmtMatches = barcode ? countFmtMatchesNow() : 0;
      ctx.skippedCatnoSweep = false;
      if (catno) {
        if (barcodeFmtMatches >= 1) {
          // Skip redundant catno sweep when scanned barcode already returned >= 1 format-matching pressing
          // so foreign pressings sharing the same cat# don't pollute a clean barcode scan (still available via Broaden Search)
          ctx.skippedCatnoSweep = true;
        } else {
          const seenCatnos = new Set([norm(catno)]);
          add(await CC.discogsFetch('/database/search', { type: 'release', catno, format, per_page: 100 }), 'catno');
          // Skip variant sweeps whenever primary catno already returned >= 1 format-matching candidate; cap variants to 2
          if (countFmtMatchesNow() === 0) {
            const variants = [];
            for (const v of (currentExtracted?.cleaned_catalog_variants || [])) {
              const nv = norm(v);
              if (!nv || seenCatnos.has(nv)) continue;
              seenCatnos.add(nv);
              variants.push(String(v).trim());
              if (variants.length >= 2) break;
            }
            for (const v of variants) {
              if (countFmtMatchesNow() >= 1) break;
              add(await CC.discogsFetch('/database/search', { type: 'release', catno: v, format, label, per_page: 100 }), 'variant');
            }
          }
        }
      }

      if (myRunId !== scanRunId) return;

      const tightScored = filterAndSortSearchPool(pool, ctx);
      const tightFmtCount = visualFmt
        ? tightScored.filter(it => candidateMatchesVisualFormat(it, visualFmt)).length
        : tightScored.length;

      // Hold broad artist + title (and any skipped catno) search in reserve when tight searches already returned >= 1 format-matching candidate!
      if (tightFmtCount >= 1 && (title || artist || ctx.skippedCatnoSweep)) {
        broadSearchPending = true;
      } else if (title || artist) {
        setStatus('Sweeping Discogs by artist & title...', true);
        const q = `${artist} ${title}`.trim();
        add(await CC.discogsFetch('/database/search', { type: 'release', q, format, per_page: 100 }), 'text');
        if (pool.size === 0) add(await CC.discogsFetch('/database/search', { type: 'release', q, per_page: 100 }), 'broad');
        broadSearchPending = false;
      }

      if (myRunId !== scanRunId) return;

      const allScored = filterAndSortSearchPool(pool, ctx);
      currentCandidates = allScored;
      renderCandidates(false);

      if (allScored.length === 0) {
        setStatus('', false);
        showNotFoundOutcome('Discogs returned zero matching releases for this title, artist, barcode, or catalog #.');
        return;
      }

      if (cfg.autoDetective && CC.isAiReady()) {
        await runVariantDetective(null, myRunId, 0);
      } else {
        setStatus('', false);
        renderCandidates(true);
      }
    } catch (err) {
      setStatus('', false);
      toast('Discogs search failed: ' + err.message, 4000);
    }
  };

  function getRemainingUninspectedCount() {
    return currentCandidates.filter(c => !detectiveInspectedIds.has(c.id)).length;
  }

  function showNotFoundOutcome(reason) {
    const card = document.getElementById('detectiveCard');
    card.classList.remove('hidden');
    document.getElementById('detectiveBadge').innerHTML = `<span class="badge badge-red" style="margin:0;">🚫 Not on Discogs</span>`;
    document.getElementById('detectiveReasoning').textContent = reason;
    document.getElementById('detectiveQuestionBox').classList.add('hidden');
    const rem = getRemainingUninspectedCount();
    const deepBtnHtml = rem > 0
      ? `<button type="button" class="btn btn-purple btn-sm" onclick="runDeepDiscogsSearch()">🔎 Deep Search (${rem} Remaining${broadSearchPending ? ' + Broaden' : ''})</button>`
      : (broadSearchPending ? `<button type="button" class="btn btn-purple btn-sm" onclick="runDeepDiscogsSearch()">🔎 Broaden Search (Also check pressings without matching Cat#/UPC)</button>` : '');
    const finalistCnt = currentCandidates.filter(c => !detectiveEliminatedIds.has(c.id)).length || currentCandidates.length;
    document.getElementById('detectiveActions').innerHTML = `
      ${deepBtnHtml}
      ${priorBestVerdict ? `<button type="button" class="btn btn-green btn-sm" onclick="restorePriorMatches()">↩️ Back to Top Matches</button>` : ''}
      ${currentCandidates.length ? `<button type="button" class="btn btn-secondary btn-sm" onclick="openCandidatesPanel()">⚖️ Compare ${finalistCnt} Finalist${finalistCnt === 1 ? '' : 's'}</button>` : ''}
      <button type="button" class="btn btn-sm" onclick="inspectUnlistedItem()">🎧 Inspect &amp; Save Local Only</button>
      <button type="button" class="btn btn-secondary btn-sm" onclick="openManualModal('id')">🔗 Paste Discogs URL / Edit</button>
    `;
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  window.restorePriorMatches = async () => {
    if (priorBestVerdict) {
      const { verdict, isTiebreak } = priorBestVerdict;
      detectivePickId = verdict.best_release_id || detectivePickId;
      renderDetectiveCard(verdict, isTiebreak);
      const pickIdx = currentCandidates.findIndex(c => c.id === verdict.best_release_id);
      if ((verdict.outcome === 'exact_match' || isTiebreak) && pickIdx !== -1) {
        await inspectCandidate(pickIdx, scanRunId, { isConservativeTiebreak: isTiebreak });
      } else {
        renderCandidates(true);
      }
    } else if (currentCandidates.length) {
      visibleCandidateIds = null;
      renderCandidates(true);
      document.getElementById('candidatesCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  window.restoreAiPick = async () => {
    if (!priorBestVerdict) return;
    await restorePriorMatches();
  };

  window.toggleEliminatedCandidates = () => {
    showEliminatedCandidates = !showEliminatedCandidates;
    renderCandidates(true);
  };

  window.openCandidatesPanel = () => {
    const card = document.getElementById('candidatesCard');
    if (!card) return;
    visibleCandidateIds = null;
    card.classList.remove('hidden');
    renderCandidates(true);
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  window.toggleCandidatesPanel = () => {
    const card = document.getElementById('candidatesCard');
    if (!card) return;
    const willShow = card.classList.contains('hidden');
    if (willShow) {
      openCandidatesPanel();
    } else card.classList.add('hidden');
  };

  function updateDetectiveManualSelectionHeader(cand) {
    if (!cand) return;
    const card = document.getElementById('detectiveCard');
    if (!card) return;
    card.classList.remove('hidden');
    document.getElementById('detectiveBadge').innerHTML = `<span class="badge badge-blue" style="margin:0;">👤 Manual Selection (#${cand.id})</span>`;
    const meta = [cand.year || '?', cand.country || '?', cand.catno || 'No Cat#'].join(' · ');
    document.getElementById('detectiveReasoning').textContent = `Manually inspecting #${cand.id} (${meta}). AI verdict paused while you compare.`;
    document.getElementById('detectiveQuestionBox').classList.add('hidden');
    const rem = getRemainingUninspectedCount();
    const finalistCnt = currentCandidates.filter(c => !detectiveEliminatedIds.has(c.id)).length || currentCandidates.length;
    document.getElementById('detectiveActions').innerHTML = `
      ${(priorBestVerdict && detectivePickId) ? `<button type="button" class="btn btn-purple btn-sm" onclick="restoreAiPick()">↩️ Back to AI Pick (#${detectivePickId})</button>` : ''}
      ${rem > 0 ? `<button type="button" class="btn btn-secondary btn-sm" onclick="runDeepDiscogsSearch()">🔎 Deep Search (${rem} Remaining)</button>` : (broadSearchPending ? `<button type="button" class="btn btn-secondary btn-sm" onclick="runDeepDiscogsSearch()">🔎 Broaden Search (Also check pressings without matching Cat#/UPC)</button>` : '')}
      <button type="button" class="btn btn-secondary btn-sm" onclick="openCandidatesPanel()">⚖️ Compare ${finalistCnt} Finalist${finalistCnt === 1 ? '' : 's'}</button>
    `;
  }

  window.selectCandidateManually = async (idx) => {
    const cand = currentCandidates[idx];
    if (!cand) return;
    if (detectivePickId && Number(cand.id) !== Number(detectivePickId)) {
      updateDetectiveManualSelectionHeader(cand);
    } else if (priorBestVerdict && Number(cand.id) === Number(detectivePickId)) {
      renderDetectiveCard(priorBestVerdict.verdict, priorBestVerdict.isTiebreak);
    }
    const isAiTiebreak = Boolean(priorBestVerdict?.isTiebreak && Number(cand.id) === Number(detectivePickId));
    await inspectCandidate(idx, scanRunId, { isConservativeTiebreak: isAiTiebreak, manualSelect: true });
  };

  function renderCandidates(showPanel = false) {
    const card = document.getElementById('candidatesCard');
    const list = document.getElementById('candidatesList');
    const elimWrap = document.getElementById('candElimToggleWrap');
    if (showPanel) card.classList.remove('hidden');

    const baseList = visibleCandidateIds ? currentCandidates.filter(c => visibleCandidateIds.has(c.id)) : currentCandidates;
    const finalists = baseList.filter(c => !detectiveEliminatedIds.has(c.id));
    const eliminated = baseList.filter(c => detectiveEliminatedIds.has(c.id));
    const shown = (showEliminatedCandidates || finalists.length === 0) ? baseList : finalists;

    document.getElementById('candCount').textContent = finalists.length > 0 ? finalists.length : baseList.length;
    document.getElementById('btnManualDetective').classList.toggle('hidden', currentCandidates.length === 0);

    const rem = getRemainingUninspectedCount();
    const overflowBar = document.getElementById('candOverflowBar');
    const hasExactMatch = Boolean(priorBestVerdict?.verdict?.outcome === 'exact_match' && !priorBestVerdict?.isTiebreak);
    if ((rem > 0 && detectiveInspectedCount > 0) || broadSearchPending) {
      overflowBar.classList.remove('hidden');
      const btnText = rem > 0
        ? `🔎 Deep Search (Check ${rem} Remaining${broadSearchPending ? ' + Broaden' : ''})`
        : '🔎 Broaden Search (Check pressings without matching Cat#/UPC)';
      const btnCls = (rem === 0 && hasExactMatch) ? 'btn btn-secondary btn-sm' : 'btn btn-purple btn-sm';
      overflowBar.innerHTML = `<button type="button" class="${btnCls}" style="width:100%;" onclick="runDeepDiscogsSearch()">${btnText}</button>`;
    } else {
      overflowBar.classList.add('hidden');
      overflowBar.innerHTML = '';
    }

    list.innerHTML = shown.map(it => {
      const idx = currentCandidates.indexOf(it);
      const isPick = detectivePickId === it.id;
      const isElim = detectiveEliminatedIds.has(it.id);
      const isSel = currentInspected?.discogs_id === it.id;
      const diffTxt = detectiveDiffs[it.id] || '';
      const have = it.community?.have ?? 0;
      const want = it.community?.want ?? 0;
      const fmtText = Array.isArray(it.format) ? it.format.slice(0, 3).join(', ') : (it.format || '');
      const lblText = Array.isArray(it.label) ? it.label[0] : (it.label || '');

      return `
        <div class="candidate-card ${isSel ? 'selected' : ''} ${isPick ? 'ai-pick' : ''} ${isElim ? 'eliminated' : ''}" onclick="selectCandidateManually(${idx})">
          <img class="candidate-thumb" src="${esc(it.thumb || '')}" onerror="this.style.visibility='hidden'" />
          <div class="candidate-meta">
            <div class="candidate-title">${esc(it.title)}</div>
            <div class="candidate-sub">${esc(it.year || '?')} · ${esc(lblText)} · <strong>${esc(it.catno || 'No Cat#')}</strong> · <strong>${esc(it.country || '?')}</strong> · #${it.id}</div>
            ${diffTxt ? `<div class="candidate-diff">${esc(diffTxt)}</div>` : ''}
            <div>
              ${isPick ? `<span class="badge badge-purple">🎯 AI Pick</span>` : ''}
              ${isElim ? `<span class="badge badge-red">Eliminated</span>` : ''}
              <span class="badge badge-blue">${esc(fmtText)}</span>
              <span class="badge badge-mono">👥 ${have} have · ${want} want</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (elimWrap) {
      if (eliminated.length > 0 && finalists.length > 0) {
        elimWrap.classList.remove('hidden');
        elimWrap.innerHTML = `<button type="button" class="btn btn-secondary btn-sm" style="width:100%;" onclick="toggleEliminatedCandidates()">${showEliminatedCandidates ? `Hide ${eliminated.length} eliminated` : `Show ${eliminated.length} eliminated`}</button>`;
      } else {
        elimWrap.classList.add('hidden');
        elimWrap.innerHTML = '';
      }
    }
  }

  function candidateMatchesVisualFormat(dossierOrCand, visualFmt) {
    if (!visualFmt || visualFmt === 'Unknown' || visualFmt === 'Auto') return true;
    const rawFmt = dossierOrCand?.formats || dossierOrCand?.format || '';
    return CC.matchesMediaFormat(rawFmt, visualFmt);
  }

  // ==================== TWO-TIER ZERO-GUESSING VERIFICATION ENGINE ====================
  async function verifyCandidateBatch(batch, myRunId, opts = {}) {
    const { maxSiblings = 8, progressPrefix = '🕵️', retryLabel = 'Verification' } = opts;
    const dossiers = [];
    const batchFetchedIds = new Set();
    const refQueue = [];

    const visualFormat = (currentExtracted?.detected_format && currentExtracted.detected_format !== 'Unknown')
      ? currentExtracted.detected_format
      : '';
    const requestedFormat = getEffectiveScanFormat();
    const formatMismatch = Boolean(requestedFormat !== 'Auto' && visualFormat && !CC.matchesMediaFormat(visualFormat, requestedFormat));

    const pushReleaseDossier = (rel, fallbackCat) => {
      if (!rel || batchFetchedIds.has(rel.id)) return;
      batchFetchedIds.add(rel.id);
      const tracks = (rel.tracklist || []).filter(t => t.type_ !== 'heading').map(t => {
        const ta = cleanDiscogsArtist(t.artists);
        return ta ? `${ta} - ${t.title}` : t.title;
      });
      dossiers.push({
        id: rel.id,
        artist: cleanDiscogsArtist(rel.artists),
        title: rel.title || '',
        year: rel.year || '?',
        country: rel.country || '?',
        catno: rel.labels?.[0]?.catno || fallbackCat || '',
        label: rel.labels?.[0]?.name || '',
        formats: (rel.formats || []).map(f => [f.name, ...(f.descriptions || []), f.text || ''].filter(Boolean).join(', ')).join(' | '),
        notes: rel.notes || '',
        identifiers: (rel.identifiers || []).map(x => `${x.type}${x.description ? ` (${x.description})` : ''}: ${x.value}`),
        companies: (rel.companies || []).map(c => `${c.entity_type_name}: ${c.name}`),
        tracklist: tracks,
        have: rel.community?.have || 0,
        want: rel.community?.want || 0
      });

      extractReferencedIds(rel.notes).forEach(refId => {
        if (!batchFetchedIds.has(refId)) refQueue.push(refId);
      });
    };

    for (let i = 0; i < batch.length; i++) {
      if (myRunId !== scanRunId || deepSearchCancelled) return null;
      setStatus(`${progressPrefix} Reading pressing notes (${i + 1}/${batch.length}) · API ${CC.getRateCount()}/58...`, true, { cancellable: true });
      const rel = await CC.getReleaseCached(batch[i].id);
      if (myRunId !== scanRunId || deepSearchCancelled) return null;
      pushReleaseDossier(rel, batch[i].catno);
    }

    const uniqueRefs = Array.from(new Set(refQueue)).filter(id => !batchFetchedIds.has(id)).slice(0, maxSiblings);
    for (let i = 0; i < uniqueRefs.length; i++) {
      if (myRunId !== scanRunId || deepSearchCancelled) return null;
      setStatus(`🔗 Auto-following sibling #${uniqueRefs[i]} (${i + 1}/${uniqueRefs.length}) · API ${CC.getRateCount()}/58...`, true, { cancellable: true });
      try {
        const refRel = await CC.getReleaseCached(uniqueRefs[i]);
        if (myRunId !== scanRunId || deepSearchCancelled) return null;
        pushReleaseDossier(refRel, '');
        if (!currentCandidates.some(c => c.id === refRel.id)) {
          const art = cleanDiscogsArtist(refRel.artists);
          currentCandidates.unshift({
            id: refRel.id,
            title: art ? `${art} - ${refRel.title}` : refRel.title,
            year: refRel.year || '',
            country: refRel.country || '',
            catno: refRel.labels?.[0]?.catno || '',
            label: refRel.labels?.[0]?.name ? [refRel.labels[0].name] : [],
            format: (refRel.formats || []).flatMap(f => [f.name, ...(f.descriptions || [])]),
            thumb: refRel.thumb || '',
            community: refRel.community || { have: 0, want: 0 },
            _tier: 'sibling',
            _check: { sim: 1, catMatch: true, score: 1.5 }
          });
        }
      } catch (_) {}
    }

    // HARD FORMAT GATE (JS Pre-Guard): if photos clearly show a known format and ZERO fetched candidates match it,
    // immediately disqualify all wrong-format candidates instead of letting AI guess a wrong-format match.
    if (visualFormat && dossiers.length > 0) {
      const formatValidDossiers = dossiers.filter(d => candidateMatchesVisualFormat(d, visualFormat));
      if (formatValidDossiers.length === 0) {
        batchFetchedIds.forEach(id => {
          detectiveInspectedIds.add(id);
          detectiveEliminatedIds.add(id);
        });
        detectiveInspectedCount = detectiveInspectedIds.size;
        const mismatchHint = formatMismatch
          ? `Photos show a ${visualFormat}, not ${requestedFormat} — switch format filter to Auto or ${visualFormat} and search again.`
          : `Photos show a ${visualFormat}, but none of the ${dossiers.length} inspected Discogs listings are ${visualFormat} pressings.`;
        return {
          outcome: 'not_found',
          conservative_tiebreak: false,
          best_release_id: null,
          eliminated_ids: Array.from(batchFetchedIds),
          reasoning: mismatchHint,
          candidate_diffs: [],
          question: null
        };
      }
    }

    setStatus(`${progressPrefix} Verifying ${dossiers.length} pressing(s) on ${aiEngineLabel()}...`, true, { cancellable: true });

    const slotEntries = getStagedSlotEntries().filter(e => e.photo?.apiB64);
    const attachedSlotTags = slotEntries.map(e => e.tag);
    const hasFrontPhoto = slotEntries.some(e => e.slotKey === 'front' || e.photo?.detectedRole === 'front');
    const hasBackPhoto = slotEntries.some(e => e.slotKey === 'back' || e.photo?.detectedRole === 'back');
    const hasSpinePhoto = slotEntries.some(e => e.slotKey === 'spine' || e.photo?.detectedRole === 'spine');
    const hasLabelOrDiscPhoto = slotEntries.some(e => ['label_a', 'label_b', 'disc', 'extra'].includes(String(e.photo?.detectedRole || '').toLowerCase()) || e.slotKey === 'extra');
    const missingSlotTags = [];
    if (!hasFrontPhoto) missingSlotTags.push('[Front]');
    if (!hasBackPhoto) missingSlotTags.push('[Back]');
    if (!hasSpinePhoto) missingSlotTags.push('[Spine]');
    const slotInventoryLine = slotEntries.length
      ? `Attached photo slots: ${attachedSlotTags.join(', ')}.${missingSlotTags.length ? ` NOT photographed: ${missingSlotTags.join(', ')}.` : ' All standard slots attached.'}`
      : 'Attached photo slots: NONE (metadata/UPC search only).';

    const isSealedNow = isCurrentScanSealed();
    const isLooseMedia = Boolean(userMarkedLooseMedia || currentExtracted?.has_case_or_insert === false);
    const sealedRuleBlock = isSealedNow
      ? `FACTORY SEALED ITEM RULE (CRITICAL):
- This item is FACTORY SEALED (shrink-wrapped / unopened). The inner disc/shell/runout/matrix CANNOT be inspected!
- Verify STRICTLY from the outer jacket/case, barcode, catalog #, and hype stickers.
- NEVER ask questions about the sealed disc, cassette shell, center label, or runout/matrix inside!
- If 2+ pressings match all outer jacket/barcode/hype-sticker clues and ONLY differ internally (inside the seal), resolve via "outcome": "likely_match" AND "conservative_tiebreak": true (highest community.have count).`
      : '';
    const looseMediaRuleBlock = isLooseMedia
      ? `HARD LOOSE-MEDIA RULE (ABSOLUTE — NO PACKAGING EXISTS):
- The user ONLY has the bare physical media (cassette shell / loose disc / loose vinyl record) with NO J-card, NO case, NO jacket, NO sleeve, NO booklet, NO tray inlay, NO spine, and NO outer barcode!
- STRICTLY FORBIDDEN: NEVER ask ANY question about J-cards, cases, jackets, sleeves, booklets, tray inlays, spines, covers, or outer barcodes!
- You may ONLY return "needs_user" if 2+ surviving pressings differ on a physically checkable detail on the BARE PHYSICAL MEDIA ITSELF (cassette shell window/screws/plant code/label print, CD hub/IFPI/matrix, vinyl center label/runout).
- If surviving pressings ONLY differ on missing packaging/J-card/jacket/barcode/spine details, you MUST resolve immediately as "outcome": "likely_match" with "conservative_tiebreak": true (selecting the highest community.have pressing) and explain concisely that packaging is absent.`
      : '';
    const rule2cText = isLooseMedia
      ? `   c) "needs_user": ONLY when 2+ plausible finalists remain AND they differ on a physically checkable detail on the BARE PHYSICAL MEDIA ITSELF (cassette shell window/screws/plant code/Side B label, CD hub/IFPI/matrix, vinyl center label/runout) — NEVER ask about missing cases, J-cards, jackets, sleeves, booklets, spines, or outer barcodes!`
      : `   c) "needs_user" (STRICTLY PRECEDES conservative_tiebreak!): Whenever 2+ plausible finalists remain AND they differ on ANY physically checkable detail on the item in hand — INCLUDING an unphotographed side (Back cover/barcode, Side B, Spine, matrix/runout etchings, inner sleeve, molded shell edge) — you MUST return "needs_user" with ONE crystal-clear, jargon-free question!`;

    const prompt = `You are a STRICT, ZERO-GUESSING Discogs Verification Engine. Accuracy is everything. NEVER guess or force a contradictory match!
Compare the user's labeled photo(s), visible songs, catalog #, barcode, and physical details against ALL ${dossiers.length} complete, untruncated Discogs listings below.

PHOTO SLOT INVENTORY & ANTI-HALLUCINATION EVIDENCE GATE (ABSOLUTE):
- ${slotInventoryLine}
- STRICTLY FORBIDDEN: NEVER claim any detail from a Discogs pressing note (spine letters/codes, matrix/runout etchings, inner sleeve codes, unseen back cover, unseen Side B, or unseen disc face) as a visual match unless it is DIRECTLY LEGIBLE inside one of the attached photo slots above!
- Whenever you return "outcome": "exact_match", you MUST populate "visual_proof" with concrete, verbatim observations cited by attached slot tag (e.g., ["[Front] catalog # MCAC-5460 on top left", "[Label A] Side 1 rainbow MCA label, SR plant code"]). Do NOT cite any slot listed under NOT photographed!

RULE #0 — HARD FORMAT GATE (ABSOLUTE, NON-NEGOTIABLE):
- Visually detected physical format in the user's photos: "${visualFormat || 'Unknown'}" (User format filter: "${requestedFormat}").
- Cassette ≠ CD ≠ Vinyl. If the photos show a Cassette, EVERY CD or Vinyl listing is STRICTLY DISQUALIFIED (put its ID in "eliminated_ids"). Same for CD vs Cassette/Vinyl and Vinyl vs Cassette/CD.
- If ZERO candidates in the list below match the actual physical format shown in the photos, you MUST return "outcome": "not_found" with a blunt explanation. NEVER call a wrong-format listing an exact_match or likely_match!

RULE #0.5 — FRANKEN-COPY / PACKAGING-VS-MEDIA GUARD (CRITICAL):
- Always inspect BOTH the physical media (cassette shell / CD disc / vinyl label) AND any visible packaging (J-card / jacket / insert), unless is_sealed is true.
- If the physical media contradicts the packaging, verify strictly against the active target identity (${frankenState?.active ? (frankenState.mode === 'packaging' ? 'PACKAGING (user explicitly chose packaging)' : 'PHYSICAL MEDIA (default for Franken-Copy)') : 'PHYSICAL MEDIA & matching packaging'}).

${sealedRuleBlock}
${looseMediaRuleBlock}

STRICT PHOTO-SCOPE / LOOSE-TAPE AWARENESS:
- If NO case, J-card, jacket, or cover insert appears in the photos (or "has_case_or_insert" is false), treat this item as LOOSE MEDIA (no case/insert) and NEVER ask questions about missing cases, J-cards, spines, or back-cover barcodes.

STRICT VERIFICATION PRIORITY ORDER (ASK QUESTIONS FIRST — TIGHTER TIE-BREAKER):
1. CHECK FOR CONTRADICTIONS FIRST:
   - Disqualify any listing whose tracklist, timing window scale, plant code, shell/label color, country, club edition ("CRC"/"BMG" vs retail), or barcode contradicts directly visible photo evidence.
2. FOUR HONEST OUTCOMES (IN STRICT PRIORITY ORDER):
   a) "not_found": Every listing has clear contradictions. NEVER force a wrong listing!
   b) "exact_match": ONLY when ONE listing uniquely aligns with ALL visible evidence with ZERO contradictions, NO other plausible contender remains, AND you can cite concrete legible proof in "visual_proof" from attached slots ("conservative_tiebreak": false).
${rule2cText}
   d) "likely_match" (Conservative Tie-Breaker — LAST RESORT ONLY): Allowed ONLY when (i) has_case_or_insert === false (missing packaging), OR (ii) is_sealed === true (differences are strictly inside the factory seal), OR (iii) surviving pressings have ZERO physically checkable differences anywhere on the physical item in hand. Select the highest community.have pressing, set "conservative_tiebreak": true, and explain clearly why.

Scanned Info: ${JSON.stringify({
  title: document.getElementById('fTitle').value,
  artist: document.getElementById('fArtist').value,
  catno: document.getElementById('fCatno').value,
  barcode: document.getElementById('fBarcode').value,
  year: document.getElementById('fYear').value,
  visual_format: visualFormat || 'Unknown',
  requested_format: requestedFormat,
  is_sealed: isSealedNow,
  has_case_or_insert: isLooseMedia ? false : (currentExtracted?.has_case_or_insert ?? null),
  attached_slots: attachedSlotTags,
  missing_slots: missingSlotTags,
  country_clues: currentExtracted?.country_clues || 'Not visible',
  club_edition: currentExtracted?.club_edition || 'Unknown',
  club_evidence: currentExtracted?.club_evidence || '',
  physical_details: currentExtracted?.physical_details || 'None',
  visible_tracks: currentExtracted?.visible_tracks || []
})}

Complete Untruncated Discogs Candidates (${dossiers.length}):
${JSON.stringify(dossiers)}

Return ONLY valid JSON:
{
  "outcome": "exact_match" | "likely_match" | "needs_user" | "not_found",
  "conservative_tiebreak": true | false,
  "best_release_id": number or null,
  "eliminated_ids": [numbers disqualified by contradictions],
  "visual_proof": ["[Slot] exact visible text/feature seen in attached photo (REQUIRED for exact_match)"],
  "cited_notes_phrases": ["2 to 6 exact verbatim substrings copied straight from the winning Discogs listing's notes, identifiers, or format text that matched your photos — e.g. '100-50-0', 'SR', 'Clear shell', 'Columbia House' — or empty array if none"],
  "reasoning": "1-2 blunt, factual sentences explaining what matched, what contradicted, or what distinguishes surviving finalists.",
  "candidate_diffs": [{ "id": number, "short_diff": "plain-English 6-12 word summary of distinguishing features" }],
  "question": null or {
    "prompt": "Direct, plain-English question about a CHECKABLE detail on the physical item in hand",
    "how_to_check": "Simple 1-sentence instruction telling the user where to look",
    "options": [{ "label": "Clear everyday physical description", "matching_ids": [number] }]
  }
}`;

    const parts = [{ text: prompt }];
    slotEntries.forEach(e => {
      parts.push({ text: e.tag });
      parts.push({ inline_data: { mime_type: 'image/jpeg', data: e.photo.apiB64 } });
    });
    const verdict = await CC.callAI(parts, 'MEDIUM', { retryLabel });
    if (myRunId !== scanRunId || deepSearchCancelled) return null;

    const VALID_OUTCOMES = new Set(['exact_match', 'likely_match', 'needs_user', 'not_found']);
    const isObj = verdict && typeof verdict === 'object' && !Array.isArray(verdict);
    const outcome = isObj ? verdict.outcome : null;
    let verdictValid = isObj && VALID_OUTCOMES.has(outcome);

    // Malformed-verdict array validation BEFORE mutating detectiveInspectedIds
    if (verdictValid && verdict.candidate_diffs !== undefined && !Array.isArray(verdict.candidate_diffs)) {
      verdictValid = false;
    }
    if (verdictValid && verdict.eliminated_ids !== undefined && !Array.isArray(verdict.eliminated_ids)) {
      verdictValid = false;
    }
    if (verdictValid && outcome === 'needs_user' && verdict.question !== null && verdict.question !== undefined) {
      if (typeof verdict.question !== 'object' || Array.isArray(verdict.question)) {
        verdictValid = false;
      } else if (verdict.question.options !== undefined && !Array.isArray(verdict.question.options)) {
        verdictValid = false;
      }
    }

    if (verdictValid && (outcome === 'exact_match' || outcome === 'likely_match')) {
      const bestId = Number(verdict.best_release_id);
      const idKnown = Number.isFinite(bestId) && bestId > 0 && (
        batchFetchedIds.has(bestId) || currentCandidates.some(c => Number(c.id) === bestId)
      );
      if (!idKnown) verdictValid = false;
      else verdict.best_release_id = bestId;
    }

    if (verdictValid && outcome === 'needs_user') {
      const hasPrompt = Boolean(String(verdict.question?.prompt || '').trim());
      const hasReason = Boolean(String(verdict.reasoning || '').trim());
      if (!hasPrompt && !hasReason) verdictValid = false;
    }

    if (!verdictValid) {
      throw new Error('Empty or invalid verification verdict from Gemini — retry to re-check this batch');
    }

    // Safely normalize arrays before applying
    const safeDiffs = Array.isArray(verdict.candidate_diffs) ? verdict.candidate_diffs : [];
    const safeElim = Array.isArray(verdict.eliminated_ids) ? verdict.eliminated_ids.map(Number).filter(Number.isFinite) : [];
    if (verdict.question && Array.isArray(verdict.question.options)) {
      verdict.question.options = verdict.question.options.filter(o => o && typeof o === 'object' && o.label);
    }

    // HARD FORMAT GATE (JS Post-Guard): never allow wrong-format exact_match / likely_match
    if (visualFormat) {
      const wrongFormatIds = dossiers.filter(d => !candidateMatchesVisualFormat(d, visualFormat)).map(d => d.id);
      wrongFormatIds.forEach(id => { if (!safeElim.includes(id)) safeElim.push(id); });
      if ((verdict.outcome === 'exact_match' || verdict.outcome === 'likely_match') && verdict.best_release_id) {
        const pickedDossier = dossiers.find(d => Number(d.id) === Number(verdict.best_release_id))
          || currentCandidates.find(c => Number(c.id) === Number(verdict.best_release_id));
        if (pickedDossier && !candidateMatchesVisualFormat(pickedDossier, visualFormat)) {
          const validRemaining = dossiers.filter(d => candidateMatchesVisualFormat(d, visualFormat) && !safeElim.includes(d.id));
          verdict.best_release_id = null;
          verdict.conservative_tiebreak = false;
          verdict.outcome = validRemaining.length ? 'needs_user' : 'not_found';
          verdict.question = null;
          verdict.reasoning = validRemaining.length
            ? `Blocked wrong-format match: photos show a ${visualFormat}. Pick from the matching ${visualFormat} listings below.`
            : `Photos show a ${visualFormat}, not ${requestedFormat !== 'Auto' ? requestedFormat : 'these listings'} — switch format filter to Auto or ${visualFormat}.`;
        }
      }
    }

    // HARD LOOSE-MEDIA POST-GUARD: if user/OCR marked loose media and Gemini still asks a packaging-only
    // question (J-card, case, jacket, barcode, etc.) without referencing bare physical media, auto-resolve via
    // conservative tie-breaker (highest community.have) so the user is never trapped in a packaging loop!
    if (isLooseMedia && verdict.outcome === 'needs_user') {
      const qBlob = `${verdict.question?.prompt || ''} ${verdict.question?.how_to_check || ''}`;
      const asksPackaging = /\b(j-?card|jacket|sleeve|booklet|tray|case|insert|cover|spine|barcode)\b/i.test(qBlob);
      const asksPhysicalMedia = /\b(shell|cassette|tape|window|screw|disc|hub|ifpi|matrix|runout|label|side\s*a|side\s*b)\b/i.test(qBlob);
      if (asksPackaging && !asksPhysicalMedia) {
        const surviving = dossiers
          .filter(d => !safeElim.includes(Number(d.id)))
          .sort((a, b) => ((Number(b.have) || 0) - (Number(a.have) || 0)) || (Number(a.id) - Number(b.id)));
        const pick = surviving[0] || dossiers.slice().sort((a, b) => (Number(b.have) || 0) - (Number(a.have) || 0))[0];
        if (pick) {
          verdict.outcome = 'likely_match';
          verdict.conservative_tiebreak = true;
          verdict.best_release_id = Number(pick.id);
          verdict.question = null;
          verdict.reasoning = `Loose media (no case/insert) — surviving pressings only differ on missing packaging, so selected the most common matching pressing (#${pick.id}, ${pick.have || 0} have).`;
        }
      }
    }

    // ANTI-HALLUCINATION VISUAL EVIDENCE GATE (JS Post-Validation):
    // Downgrade exact_match -> likely_match if visual_proof is empty or cites a missing/unphotographed slot!
    if (verdict.outcome === 'exact_match' && slotEntries.length > 0) {
      const proofs = Array.isArray(verdict.visual_proof)
        ? verdict.visual_proof.map(s => String(s || '').trim()).filter(Boolean)
        : [];
      const proofBlob = `${proofs.join(' ')} ${verdict.reasoning || ''}`;
      const citesMissingSpine = !hasSpinePhoto && (/\[\s*spine\s*\]/i.test(proofBlob) || /\bspine\b/i.test(proofs.join(' ')));
      const citesMissingBack = !hasBackPhoto && (/\[\s*back\s*\]/i.test(proofBlob) || /\bback\s+(?:cover|jacket|insert|barcode)\b/i.test(proofs.join(' ')));
      const citesMissingRunout = !hasLabelOrDiscPhoto && /\b(matrix|runout|deadwax)\b/i.test(proofs.join(' ')) && !/\b(matrix|runout|deadwax)\b/i.test(String(currentExtracted?.physical_details || ''));

      if (proofs.length === 0 || citesMissingSpine || citesMissingBack || citesMissingRunout) {
        verdict.outcome = 'likely_match';
        verdict.conservative_tiebreak = true;
        const gateReason = proofs.length === 0
          ? 'No slot-cited visual proof returned'
          : (citesMissingSpine ? 'Referenced spine without a spine photo' : (citesMissingBack ? 'Referenced back cover without a back photo' : 'Referenced matrix/runout without a close-up photo'));
        verdict.reasoning = `${String(verdict.reasoning || '').trim()} (Downgraded to Likely Match: ${gateReason}.)`.trim();
      }
    }

    batchFetchedIds.forEach(id => detectiveInspectedIds.add(id));
    detectiveInspectedCount = detectiveInspectedIds.size;
    safeDiffs.forEach(d => { if (d && d.id && d.short_diff) detectiveDiffs[d.id] = d.short_diff; });
    safeElim.forEach(id => detectiveEliminatedIds.add(id));
    return verdict;
  }

  window.runVariantDetective = async (subsetIds = null, myRunId = scanRunId, offset = 0) => runButtonGuarded('btnManualDetective', '⏳ Verifying...', async () => {
    if (!CC.isAiReady() || !currentCandidates.length) return;
    deepSearchCancelled = false;

    const batch = subsetIds
      ? currentCandidates.filter(c => subsetIds.includes(c.id))
      : currentCandidates.slice(offset, offset + VERIFY_INITIAL_LIMIT);

    if (!batch.length) return;

    try {
      const verdict = await verifyCandidateBatch(batch, myRunId, {
        maxSiblings: 8,
        progressPrefix: '🕵️ Top-20 Fast Pass:',
        retryLabel: 'Verification'
      });
      if (!verdict || myRunId !== scanRunId) return;

      if (verdict.outcome === 'not_found') {
        setStatus('', false);
        renderCandidates(false);
        const rem = getRemainingUninspectedCount();
        let msg = verdict.reasoning || 'None of the top inspected Discogs listings match your photos/tracks.';
        if (rem > 0) msg += ` (${rem} more Discogs pressing(s) can be checked with Deep Search.)`;
        else if (broadSearchPending) msg += ' (Tap Broaden Search to sweep all artist + title pressings.)';
        showNotFoundOutcome(msg);
        return;
      }

      detectivePickId = verdict.best_release_id || null;
      const isTiebreak = verdict.outcome === 'likely_match' || Boolean(verdict.conservative_tiebreak);
      priorBestVerdict = { verdict, isTiebreak };
      renderDetectiveCard(verdict, isTiebreak);
      renderCandidates(verdict.outcome === 'needs_user' && (!verdict.question?.options?.length));

      const pickIdx = currentCandidates.findIndex(c => c.id === verdict.best_release_id);
      if ((verdict.outcome === 'exact_match' || isTiebreak) && pickIdx !== -1) {
        await inspectCandidate(pickIdx, myRunId, { isConservativeTiebreak: isTiebreak });
      } else {
        setStatus('', false);
        document.getElementById('detectiveCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (err) {
      setStatus('', false);
      if (err.name === 'AbortError') return;
      const card = document.getElementById('detectiveCard');
      card.classList.remove('hidden');
      document.getElementById('detectiveBadge').innerHTML = `<span class="badge badge-yellow" style="margin:0;">⚠️ Verification Stopped</span>`;
      document.getElementById('detectiveReasoning').textContent = `Could not auto-verify (${err.message}). Pick a match manually below or retry.`;
      document.getElementById('detectiveQuestionBox').classList.add('hidden');
      document.getElementById('detectiveActions').innerHTML = `
        <button type="button" class="btn btn-purple btn-sm" onclick="runVariantDetective()">🔄 Retry Verification</button>
        ${priorBestVerdict ? `<button type="button" class="btn btn-green btn-sm" onclick="restorePriorMatches()">↩️ Back to Top Matches</button>` : ''}
        <button type="button" class="btn btn-secondary btn-sm" onclick="toggleCandidatesPanel()">Pick Manually</button>
      `;
      renderCandidates(true);
    }
  });

  window.runDeepDiscogsSearch = async () => runButtonGuarded('__deepSearchGuard', '', async () => {
    if (!CC.isAiReady()) return;
    const myRunId = scanRunId;
    deepSearchCancelled = false;

    // If tight search held the catno and/or broad artist + title search in reserve, fetch them now and merge new pressings!
    if (broadSearchPending && lastSearchContext && (lastSearchContext.title || lastSearchContext.artist || lastSearchContext.skippedCatnoSweep)) {
      const ctx = lastSearchContext;
      setStatus('🔎 Broadening Discogs search (cat# + artist & title)...', true, { cancellable: true });
      try {
        const pool = new Map();
        currentCandidates.forEach(c => pool.set(c.id, c));
        const add = (res, tier) => (res?.results || []).forEach(it => { if (!pool.has(it.id)) pool.set(it.id, { ...it, _tier: tier }); });
        if (ctx.skippedCatnoSweep && ctx.catno) {
          add(await CC.discogsFetch('/database/search', { type: 'release', catno: ctx.catno, format: ctx.format, per_page: 100 }), 'catno');
          ctx.skippedCatnoSweep = false;
        }
        const q = `${ctx.artist || ''} ${ctx.title || ''}`.trim();
        if (q) {
          add(await CC.discogsFetch('/database/search', { type: 'release', q, format: ctx.format, per_page: 100 }), 'text');
          if (pool.size === currentCandidates.length && ctx.format) {
            add(await CC.discogsFetch('/database/search', { type: 'release', q, per_page: 100 }), 'broad');
          }
        }
        if (myRunId !== scanRunId || deepSearchCancelled) return;
        currentCandidates = filterAndSortSearchPool(pool, ctx);
        broadSearchPending = false;
        renderCandidates(false);
      } catch (err) {
        setStatus('', false);
        toast('Broaden search error: ' + err.message, 4000);
        return;
      }
    }

    if (!currentCandidates.length) return;
    const remainingAll = currentCandidates.filter(c => !detectiveInspectedIds.has(c.id));
    if (!remainingAll.length) {
      setStatus('', false);
      toast('All Discogs candidates have already been checked');
      return;
    }

    // Carry-Forward Finalists: always carry reigning champion + up to 5 non-eliminated contenders from earlier passes
    const buildCarryForward = () => {
      const carried = [];
      const seen = new Set();
      const champId = priorBestVerdict?.verdict?.best_release_id || detectivePickId;
      if (champId) {
        const champ = currentCandidates.find(c => Number(c.id) === Number(champId));
        if (champ) { carried.push(champ); seen.add(champ.id); }
      }
      for (const c of currentCandidates) {
        if (carried.length >= 6) break;
        if (!seen.has(c.id) && detectiveInspectedIds.has(c.id) && !detectiveEliminatedIds.has(c.id)) {
          carried.push(c);
          seen.add(c.id);
        }
      }
      return carried;
    };

    const totalBatches = Math.ceil(remainingAll.length / VERIFY_DEEP_BATCH);
    let lastReason = '';

    try {
      for (let b = 0; b < totalBatches; b++) {
        if (myRunId !== scanRunId || deepSearchCancelled) return;
        const freshSlice = remainingAll.slice(b * VERIFY_DEEP_BATCH, (b + 1) * VERIFY_DEEP_BATCH);
        const carry = buildCarryForward();
        const batchMap = new Map();
        [...carry, ...freshSlice].forEach(c => { if (c && !batchMap.has(c.id)) batchMap.set(c.id, c); });
        const batch = Array.from(batchMap.values());

        const verdict = await verifyCandidateBatch(batch, myRunId, {
          maxSiblings: 8,
          progressPrefix: `🔎 Deep Search (${b + 1}/${totalBatches}):`,
          retryLabel: `Deep Search (${b + 1}/${totalBatches})`
        });
        if (!verdict || myRunId !== scanRunId || deepSearchCancelled) return;

        if (verdict.outcome !== 'not_found') {
          detectivePickId = verdict.best_release_id || null;
          const isTiebreak = verdict.outcome === 'likely_match' || Boolean(verdict.conservative_tiebreak);
          priorBestVerdict = { verdict, isTiebreak };
          renderDetectiveCard(verdict, isTiebreak);
          renderCandidates(verdict.outcome === 'needs_user' && (!verdict.question?.options?.length));

          const pickIdx = currentCandidates.findIndex(c => c.id === verdict.best_release_id);
          if ((verdict.outcome === 'exact_match' || isTiebreak) && pickIdx !== -1) {
            await inspectCandidate(pickIdx, myRunId, { isConservativeTiebreak: isTiebreak });
          } else {
            setStatus('', false);
            document.getElementById('detectiveCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
          return;
        }
        lastReason = verdict.reasoning || lastReason;
      }

      setStatus('', false);
      renderCandidates(false);
      showNotFoundOutcome(
        (lastReason || 'Deep Search checked all remaining Discogs pressings and found no better match.') +
        (priorBestVerdict ? ' You can return to your earlier Top Matches below.' : '')
      );
    } catch (err) {
      setStatus('', false);
      if (err.name === 'AbortError' || deepSearchCancelled) {
        if (priorBestVerdict) renderDetectiveCard(priorBestVerdict.verdict, priorBestVerdict.isTiebreak);
        return;
      }
      toast('Deep Search stopped: ' + err.message, 4500);
      renderCandidates(true);
    }
  });

  function renderDetectiveCard(verdict, isTiebreak = false) {
    const card = document.getElementById('detectiveCard');
    card.classList.remove('hidden');

    const rem = getRemainingUninspectedCount();
    const isExact = verdict.outcome === 'exact_match' && !isTiebreak;
    const badgeEl = document.getElementById('detectiveBadge');
    if (isExact) {
      if (rem > 0) {
        badgeEl.innerHTML = `<span class="badge badge-green" style="margin:0;">✅ Best of Top 20 (${rem} unchecked)</span>`;
      } else {
        badgeEl.innerHTML = `<span class="badge badge-green" style="margin:0;">✅ Exact Match</span>`;
      }
    } else if (isTiebreak) {
      badgeEl.innerHTML = `<span class="badge badge-yellow" style="margin:0;">🎯 Likely Match (Most Common)</span>`;
    } else {
      badgeEl.innerHTML = `<span class="badge badge-yellow" style="margin:0;">❓ Needs Your Call</span>`;
    }
    document.getElementById('detectiveReasoning').textContent = verdict.reasoning || '';

    const plausible = currentCandidates.filter(c => !detectiveEliminatedIds.has(c.id));
    const finalistCount = plausible.length || currentCandidates.length;
    const mostCommon = plausible.slice().sort((a, b) => (b.community?.have || 0) - (a.community?.have || 0))[0] || null;
    const mostCommonIdx = mostCommon ? currentCandidates.indexOf(mostCommon) : -1;

    const qBox = document.getElementById('detectiveQuestionBox');
    if (!isExact && !isTiebreak && verdict.question?.options?.length) {
      qBox.classList.remove('hidden');
      window._detectiveOptions = verdict.question.options;
      const fmtHint = String(currentExtracted?.detected_format || getEffectiveScanFormat() || document.getElementById('fFormat')?.value || '').toLowerCase();
      const loosePkgLabel = fmtHint.includes('cassette')
        ? `🚫 I don't have the J-card / case`
        : /\bcd\b|sacd/.test(fmtHint)
          ? `🚫 Loose disc (no case/insert)`
          : /vinyl|lp|shellac/.test(fmtHint)
            ? `🚫 Loose record (no jacket)`
            : `🚫 Don't have the cover / case`;
      qBox.innerHTML = `
        <div style="font-weight:800; font-size:0.92rem;">${esc(verdict.question.prompt)}</div>
        ${verdict.question.how_to_check ? `<div class="detective-hint">👀 ${esc(verdict.question.how_to_check)}</div>` : ''}
        <div>
          ${window._detectiveOptions.map((opt, i) => `
            <button class="opt-btn" onclick="answerDetective(${i})">${esc(opt.label)}</button>
          `).join('')}
          ${!userMarkedLooseMedia ? `<button type="button" class="opt-btn fallback-opt" onclick="answerDetectiveMissingPackaging()">${loosePkgLabel}</button>` : ''}
          <button class="opt-btn fallback-opt" onclick="openCandidatesPanel()">⚖️ Compare ${finalistCount} Finalist${finalistCount === 1 ? '' : 's'}</button>
        </div>
        <div class="inline-actions" style="margin-top:8px;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="openCameraViewfinder('single')">📷 Add Missing Side</button>
          ${(mostCommon && mostCommonIdx !== -1) ? `<button type="button" class="btn btn-green btn-sm" onclick="pickConservativeCommon(${mostCommonIdx})">🎯 Pick Most Common (#${mostCommon.id} · ${mostCommon.community?.have || 0} have)</button>` : ''}
        </div>
      `;
    } else {
      qBox.classList.add('hidden');
      qBox.innerHTML = '';
    }

    const deepActionHtml = rem > 0
      ? `<button type="button" class="btn btn-purple btn-sm" onclick="runDeepDiscogsSearch()">🔎 Deep Search (${rem} Remaining)</button>`
      : (!isExact && broadSearchPending ? `<button type="button" class="btn btn-purple btn-sm" onclick="runDeepDiscogsSearch()">🔎 Broaden Search (Check pressings without matching Cat#/UPC)</button>` : '');

    document.getElementById('detectiveActions').innerHTML = `
      ${(!isExact && !isTiebreak && !(verdict.question?.options?.length) && mostCommon && mostCommonIdx !== -1) ? `<button type="button" class="btn btn-green btn-sm" onclick="pickConservativeCommon(${mostCommonIdx})">🎯 Pick Most Common (#${mostCommon.id} · ${mostCommon.community?.have || 0} have)</button>` : ''}
      ${deepActionHtml}
      <button type="button" class="btn btn-secondary btn-sm" onclick="openCandidatesPanel()">⚖️ Compare ${finalistCount} Finalist${finalistCount === 1 ? '' : 's'}</button>
      <button type="button" class="btn btn-secondary btn-sm" onclick="openCameraViewfinder('single')">📷 Add Photo</button>
      <button type="button" class="btn btn-secondary btn-sm" onclick="openManualModal('id')">🔗 Paste URL/ID</button>
    `;
  }

  window.pickConservativeCommon = async (idx) => {
    const c = currentCandidates[idx];
    if (!c) return;
    unlockAudioForAutoplay(false);
    detectivePickId = c.id;
    document.getElementById('detectiveQuestionBox').classList.add('hidden');
    document.getElementById('detectiveBadge').innerHTML = `<span class="badge badge-yellow" style="margin:0;">🎯 Likely Match (Most Common)</span>`;
    document.getElementById('detectiveReasoning').textContent = `Selected most common pressing #${c.id} (${c.community?.have || 0} have). Please confirm below before saving to Discogs.`;
    await inspectCandidate(idx, scanRunId, { isConservativeTiebreak: true });
  };

  window.answerDetective = async (optIdx) => {
    const opt = (window._detectiveOptions || [])[optIdx];
    if (!opt) return;
    unlockAudioForAutoplay(false);
    const ids = (opt.matching_ids || []).filter(id => currentCandidates.some(c => c.id === id));

    if (ids.length === 1) {
      detectivePickId = ids[0];
      document.getElementById('detectiveQuestionBox').classList.add('hidden');
      document.getElementById('detectiveBadge').innerHTML = `<span class="badge badge-green" style="margin:0;">✅ Verified by You</span>`;
      document.getElementById('detectiveReasoning').textContent = `Confirmed: ${opt.label}`;
      await inspectCandidate(currentCandidates.findIndex(c => c.id === ids[0]), scanRunId, { isConservativeTiebreak: false });
    } else if (ids.length > 1) {
      await runVariantDetective(ids, scanRunId);
    } else renderCandidates(true);
  };

  window.answerDetectiveMissingPackaging = async () => {
    userMarkedLooseMedia = true;
    if (!currentExtracted) currentExtracted = {};
    currentExtracted.has_case_or_insert = false;
    currentExtracted.sleeve_condition = 'No Cover';
    const plausibleIds = currentCandidates
      .filter(c => !detectiveEliminatedIds.has(c.id))
      .map(c => c.id);
    const targetIds = plausibleIds.length ? plausibleIds : currentCandidates.map(c => c.id);
    if (!targetIds.length) {
      renderCandidates(true);
      return;
    }
    toast('Re-verifying strictly from the physical media (no packaging)...', 2600);
    await runVariantDetective(targetIds, scanRunId);
  };

  // ==================== INSPECTOR + OTHER-PRESSING CHECK + TASTE SCORING ====================
  function normalizeNotableList(rawList, fallbackArtist) {
    if (!Array.isArray(rawList)) return [];
    return rawList.map(entry => {
      if (entry && typeof entry === 'object' && entry.title) {
        return { artist: entry.artist || fallbackArtist || '', title: entry.title, reason: entry.reason || '' };
      }
      const str = String(entry || '');
      const [head, ...rest] = str.split(/\s+[—–]\s+/);
      const reason = rest.join(' — ');
      const parts = head.split(/\s+-\s+/);
      if (parts.length >= 2) return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim(), reason };
      return { artist: fallbackArtist || '', title: head.trim(), reason };
    }).filter(x => x.title);
  }

  function findOtherPressingMatches(releaseId, masterId, artist, title) {
    const matches = [];
    const seen = new Set();
    const curRelId = Number(releaseId || 0);
    const curMasterId = Number(masterId || 0);
    const na = norm(artist);
    const nt = norm(title);
    const albumKey = (na && nt) ? `${na}|${nt}` : '';

    const addMatch = (key, label) => {
      if (seen.has(key)) return;
      seen.add(key);
      matches.push(label);
    };

    if (discogsCollectionIndex) {
      const fromMaster = curMasterId > 0 ? (discogsCollectionIndex.masterMap?.[String(curMasterId)] || []) : [];
      const fromKey = albumKey ? (discogsCollectionIndex.albumKeys?.[albumKey] || []) : [];
      [...fromMaster, ...fromKey].forEach(entry => {
        if (Number(entry.releaseId) && Number(entry.releaseId) !== curRelId) {
          const meta = [entry.format, entry.year].filter(Boolean).join(', ');
          addMatch(`dc:${entry.releaseId}`, `Discogs #${entry.releaseId}${meta ? ` (${meta})` : ''}`);
        }
      });
    }

    stashCache.forEach(s => {
      if (editingStashItem && s.id === editingStashItem.id) return;
      const sRelId = Number(s.discogs_id || 0);
      if (curRelId && sRelId && sRelId === curRelId) return; // exact pressing already handled by Local Stash dup check
      const sameMaster = curMasterId > 0 && Number(s.master_id || 0) === curMasterId;
      const sameAlbum = Boolean(albumKey && norm(s.artist) === na && norm(s.title) === nt);
      if (sameMaster || sameAlbum) {
        const meta = [s.format, s.year].filter(Boolean).join(', ');
        const tag = sRelId ? `Stash #${sRelId}` : 'Local Stash';
        addMatch(sRelId ? `dc:${sRelId}` : `st:${s.id}`, `${tag}${meta ? ` (${meta})` : ''}`);
      }
    });

    return matches;
  }

  window.inspectCandidate = async (idx, myRunId = scanRunId, opts = {}) => {
    const cand = currentCandidates[idx];
    if (!cand) return;
    const myInspectSeq = ++inspectSeq;
    setStatus('Loading Discogs price, collection status, tracklist & Taste check...', true);

    try {
      const release = await CC.getReleaseCached(cand.id);
      if (myRunId !== scanRunId || myInspectSeq !== inspectSeq) return;

      let statsOk = false;
      let stats = null;
      try {
        const sRes = await CC.discogsFetch(`/marketplace/stats/${cand.id}`);
        if (sRes && typeof sRes === 'object') {
          stats = sRes;
          statsOk = true;
        }
      } catch (_) {
        statsOk = false;
        stats = null;
      }
      if (myRunId !== scanRunId || myInspectSeq !== inspectSeq) return;

      let suggestions = null;
      if (cfg.fetchVgSuggestions === true && !CC.isVgSuggestionsBlocked()) {
        try { suggestions = await CC.discogsFetch(`/marketplace/price_suggestions/${cand.id}`); }
        catch (vgErr) {
          suggestions = null;
          if ([401, 403, 404].includes(Number(vgErr?.status || 0))) {
            CC.markVgSuggestionsBlocked();
            toast('Discogs Seller Settings needed for VG+ suggestions — skipped for this session', 4200);
          }
        }
      }

      // Live Discogs Collection Duplicate Check (Exact pressing)
      let liveDiscogsInstances = [];
      if (cfg.discogsUser && cfg.discogsToken) {
        liveDiscogsInstances = await CC.findDiscogsInstances(release.id).catch(() => []);
      }
      if (myRunId !== scanRunId || myInspectSeq !== inspectSeq) return;

      const artistName = cleanDiscogsArtist(release.artists) ||
                         (cand.title.includes(' - ') ? cand.title.split(' - ')[0] : '');
      const albumTitle = release.title || (cand.title.includes(' - ') ? cand.title.split(' - ').slice(1).join(' - ') : cand.title);
      const catno = release.labels?.[0]?.catno || cand.catno || document.getElementById('fCatno').value.trim();
      const label = release.labels?.[0]?.name || (Array.isArray(cand.label) ? cand.label[0] : '');
      const effFmt = getEffectiveScanFormat();
      const format = (Array.isArray(release.formats) && release.formats.length)
        ? CC.normalizeDiscogsFormat(release.formats)
        : (effFmt !== 'Auto' && effFmt !== 'Other' ? effFmt : document.getElementById('fFormat').value);
      const masterId = Number(release.master_id || 0) || null;

      const tracklist = (release.tracklist || [])
        .filter(t => t.type_ !== 'heading')
        .map(t => ({ pos: t.position || '', artist: cleanDiscogsArtist(t.artists), title: t.title || '' }));

      // Honest Discogs outage handling: if /marketplace/stats failed, NEVER fake 0 listed / SCARCE or stamp synced_at!
      const lowestPrice = statsOk ? (stats?.lowest_price?.value ?? release.lowest_price ?? null) : null;
      const lowestCurrency = statsOk ? (stats?.lowest_price?.currency || 'USD') : 'USD';
      const numForSale = statsOk ? (stats?.num_for_sale ?? release.num_for_sale ?? 0) : null;
      const vgPlusPrice = suggestions?.['Very Good Plus (VG+)']?.value ?? null;
      const vgPlusCurrency = suggestions?.['Very Good Plus (VG+)']?.currency || lowestCurrency || 'USD';
      const estPrice = vgPlusPrice ?? lowestPrice;
      const estCurrency = vgPlusPrice !== null ? vgPlusCurrency : lowestCurrency;
      const estUsd = toApproxUsd(estPrice, estCurrency);
      const have = release.community?.have ?? 0;
      const want = release.community?.want ?? 0;

      // Currency-aware High-Value threshold (compares in user's selected Display Currency)
      const isHighValue = CC.isHighValueAmount(estPrice, estCurrency);
      const isScarce = statsOk && numForSale === 0 && (want >= 10 || (want > have && want >= 5));

      const otherPressingMatches = findOtherPressingMatches(release.id, masterId, artistName, albumTitle);

      const notesParts = [];
      if (release.formats?.length) notesParts.push('Format: ' + release.formats.map(f => [f.name, ...(f.descriptions || []), f.text || ''].filter(Boolean).join(', ')).join(' | '));
      if (release.notes) notesParts.push('\nNotes:\n' + release.notes);
      if (release.identifiers?.length) notesParts.push('\nIdentifiers:\n' + release.identifiers.map(x => `• ${x.type}${x.description ? ` (${x.description})` : ''}: ${x.value}`).join('\n'));
      if (release.companies?.length) notesParts.push('\nCompanies:\n' + release.companies.map(c => `• ${c.entity_type_name}: ${c.name}`).join('\n'));

      const prevAlbumKey = currentInspected ? `${norm(currentInspected.artist)}|${norm(currentInspected.title)}` : '';
      const nextAlbumKey = `${norm(artistName)}|${norm(albumTitle)}`;
      if (prevAlbumKey && prevAlbumKey !== nextAlbumKey) stopHighlightAudio();

      const keepOldGrades = Boolean(editingStashItem && !document.getElementById('chkRegradeEdit').checked);
      const isSealedItem = Boolean(isCurrentScanSealed() || (editingStashItem && editingStashItem.is_sealed));
      const isSignedItem = Boolean(isCurrentScanSigned() || (editingStashItem && editingStashItem.is_signed));
      let mediaCond = keepOldGrades
        ? (editingStashItem.media_condition || 'Not Graded')
        : normalizeGrade(currentExtracted?.media_condition, MEDIA_GRADES, (isSealedItem && !isSignedItem) ? 'Mint (M)' : 'Not Graded');
      const sleeveCond = keepOldGrades
        ? (editingStashItem.sleeve_condition || 'Not Graded')
        : normalizeGrade(currentExtracted?.sleeve_condition, SLEEVE_GRADES, 'Not Graded');
      let condNote = keepOldGrades
        ? (editingStashItem.condition_note || '')
        : (currentExtracted?.condition_note || '');
      if (isSealedItem && !isSignedItem && !keepOldGrades) {
        if (!mediaCond || mediaCond === 'Not Graded') mediaCond = 'Mint (M)';
        if (!/sealed/i.test(condNote)) condNote = condNote ? `Sealed — inner media uninspected. ${condNote}` : 'Sealed — inner media uninspected.';
      } else if (isSealedItem && isSignedItem && !keepOldGrades) {
        if (!/signed|autograph|reseal/i.test(condNote)) condNote = condNote ? `Signed / resealed. ${condNote}` : 'Signed / resealed.';
      } else if (isSignedItem && !keepOldGrades) {
        if (!/signed|autograph/i.test(condNote)) condNote = condNote ? `Signed / autographed copy. ${condNote}` : 'Signed / autographed copy.';
      }
      const spineThumb = stagedSpineThumbUrl || currentExtracted?.spine_thumb_url || (editingStashItem?.spine_thumb_url || '');
      const spineSource = stagedSpineSourceUrl || currentExtracted?.spine_source_url || (editingStashItem?.spine_source_url || '');
      const spineFlipped = stagedSpineThumbUrl ? Boolean(stagedSpineFlipped) : Boolean(currentExtracted?.spine_flipped ?? editingStashItem?.spine_flipped);
      const matchedVerdict = (priorBestVerdict?.verdict && Number(priorBestVerdict.verdict.best_release_id) === Number(release.id))
        ? priorBestVerdict.verdict
        : null;
      const visualProofList = Array.isArray(matchedVerdict?.visual_proof) ? matchedVerdict.visual_proof.map(s => String(s || '').trim()).filter(Boolean) : [];
      const citedPhrasesList = Array.isArray(matchedVerdict?.cited_notes_phrases) ? matchedVerdict.cited_notes_phrases.map(s => String(s || '').trim()).filter(Boolean) : [];

      currentInspected = {
        _saveAttemptId: CC.newBatchId(),
        discogs_id: release.id, master_id: masterId, title: albumTitle, artist: artistName, catno, format,
        formats: release.formats || [],
        year: release.year || cand.year || '', label, country: release.country || cand.country || '',
        genres: [...(release.genres || []), ...(release.styles || [])],
        media_condition: mediaCond, sleeve_condition: sleeveCond, condition_note: condNote,
        playback_status: keepOldGrades ? (editingStashItem?.playback_status || 'untested') : 'untested',
        playback_issues: keepOldGrades && Array.isArray(editingStashItem?.playback_issues) ? editingStashItem.playback_issues.slice() : [],
        playback_side: keepOldGrades ? (editingStashItem?.playback_side || '') : '',
        is_sealed: isSealedItem,
        is_signed: isSignedItem,
        spine_thumb_url: spineThumb, spine_source_url: spineSource, spine_flipped: spineFlipped,
        lowest_price: lowestPrice, lowest_currency: lowestCurrency,
        vg_plus_price: vgPlusPrice, vg_plus_currency: vgPlusCurrency,
        est_price: estPrice, est_currency: estCurrency, est_usd: estUsd,
        num_for_sale: numForSale, stats_ok: statsOk, have, want, is_high_value: isHighValue, is_scarce: isScarce,
        discogs_owned_count: liveDiscogsInstances.length,
        other_pressing_matches: otherPressingMatches,
        is_conservative_tiebreak: Boolean(opts.isConservativeTiebreak),
        visual_proof: visualProofList,
        cited_notes_phrases: citedPhrasesList,
        tracklist, pressing_notes: notesParts.join('\n').trim(),
        discogs_details_synced_at: statsOk ? Date.now() : 0,
        discogs_url: release.uri || `https://www.discogs.com/release/${release.id}`,
        discogs_thumb: release.thumb || cand.thumb || '',
        taste_score: null, taste_verdict: null, taste_summary: '', context_note: '',
        notable_songs: [], litmus_track: '', litmus_artist: '',
        spotify_matches: { artistHit: false, matchedArtists: [], matchedTracks: [], details: '' }
      };

      renderCandidates(false);
      renderInspector(currentInspected, true);
      setStatus('', false);
      document.getElementById('inspectorCard').scrollIntoView({ behavior: 'smooth', block: 'start' });

      if (isHighValue || isScarce) playChime();
      await runTasteAnalysis(currentInspected, myRunId, myInspectSeq);
    } catch (err) {
      if (myRunId !== scanRunId || myInspectSeq !== inspectSeq) return;
      setStatus('', false);
      toast('Error loading release: ' + err.message, 4000);
    }
  };

  window.inspectUnlistedItem = async () => {
    const myRunId = scanRunId;
    const myInspectSeq = ++inspectSeq;
    const title = document.getElementById('fTitle').value.trim() || 'Untitled Release';
    const artist = document.getElementById('fArtist').value.trim() || 'Unknown Artist';
    const tracks = (currentExtracted?.visible_tracks || []).map((raw, i) => {
      const parts = String(raw).split(/\s+[-–—]\s+/);
      return parts.length >= 2
        ? { pos: String(i + 1), artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() }
        : { pos: String(i + 1), artist: '', title: String(raw).trim() };
    });

    stopHighlightAudio();
    unlockAudioForAutoplay(false);

    const otherPressingMatches = findOtherPressingMatches(null, null, artist, title);
    const keepOldGrades = Boolean(editingStashItem && !document.getElementById('chkRegradeEdit').checked);
    const isSealedItem = Boolean(isCurrentScanSealed() || (editingStashItem && editingStashItem.is_sealed));
    const isSignedItem = Boolean(isCurrentScanSigned() || (editingStashItem && editingStashItem.is_signed));
    let uMediaCond = keepOldGrades ? (editingStashItem.media_condition || 'Not Graded') : normalizeGrade(currentExtracted?.media_condition, MEDIA_GRADES, (isSealedItem && !isSignedItem) ? 'Mint (M)' : 'Not Graded');
    let uCondNote = keepOldGrades ? (editingStashItem.condition_note || '') : (currentExtracted?.condition_note || '');
    if (isSealedItem && !isSignedItem && !keepOldGrades) {
      if (!uMediaCond || uMediaCond === 'Not Graded') uMediaCond = 'Mint (M)';
      if (!/sealed/i.test(uCondNote)) uCondNote = uCondNote ? `Sealed — inner media uninspected. ${uCondNote}` : 'Sealed — inner media uninspected.';
    } else if (isSealedItem && isSignedItem && !keepOldGrades) {
      if (!/signed|autograph|reseal/i.test(uCondNote)) uCondNote = uCondNote ? `Signed / resealed. ${uCondNote}` : 'Signed / resealed.';
    } else if (isSignedItem && !keepOldGrades) {
      if (!/signed|autograph/i.test(uCondNote)) uCondNote = uCondNote ? `Signed / autographed copy. ${uCondNote}` : 'Signed / autographed copy.';
    }
    currentInspected = {
      _saveAttemptId: CC.newBatchId(),
      discogs_id: null, master_id: null, title, artist,
      catno: document.getElementById('fCatno').value.trim(),
      format: (() => { const ef = getEffectiveScanFormat(); return (ef !== 'Auto' && ef !== 'Other') ? ef : document.getElementById('fFormat').value; })(),
      year: document.getElementById('fYear').value.trim(),
      label: document.getElementById('fLabel').value.trim(),
      country: '', genres: [],
      media_condition: uMediaCond,
      sleeve_condition: keepOldGrades ? (editingStashItem.sleeve_condition || 'Not Graded') : normalizeGrade(currentExtracted?.sleeve_condition, SLEEVE_GRADES, 'Not Graded'),
      condition_note: uCondNote,
      playback_status: keepOldGrades ? (editingStashItem?.playback_status || 'untested') : 'untested',
      playback_issues: keepOldGrades && Array.isArray(editingStashItem?.playback_issues) ? editingStashItem.playback_issues.slice() : [],
      playback_side: keepOldGrades ? (editingStashItem?.playback_side || '') : '',
      is_sealed: isSealedItem,
      is_signed: isSignedItem,
      spine_thumb_url: stagedSpineThumbUrl || currentExtracted?.spine_thumb_url || (editingStashItem?.spine_thumb_url || ''),
      spine_source_url: stagedSpineSourceUrl || currentExtracted?.spine_source_url || (editingStashItem?.spine_source_url || ''),
      spine_flipped: stagedSpineThumbUrl ? Boolean(stagedSpineFlipped) : Boolean(currentExtracted?.spine_flipped ?? editingStashItem?.spine_flipped),
      lowest_price: null, lowest_currency: 'USD',
      vg_plus_price: null, vg_plus_currency: 'USD',
      est_price: null, est_currency: 'USD', est_usd: null, num_for_sale: null, stats_ok: true,
      have: 0, want: 0, is_high_value: false, is_scarce: false,
      discogs_owned_count: 0, other_pressing_matches: otherPressingMatches,
      is_conservative_tiebreak: false,
      tracklist: tracks, pressing_notes: '',
      discogs_url: '', discogs_thumb: '', taste_score: null, taste_verdict: null,
      taste_summary: '', context_note: '', notable_songs: [], litmus_track: '', litmus_artist: '',
      spotify_matches: { artistHit: false, matchedArtists: [], matchedTracks: [], details: '' }
    };

    renderInspector(currentInspected, false);
    document.getElementById('inspectorCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    await runTasteAnalysis(currentInspected, myRunId, myInspectSeq);
  };

  function buildTracklistHtml(tracks, matched = [], source = 'scan', defaultArtist = '', altMatched = []) {
    const exactSet = new Set((matched || []).flatMap(m => [CC.normTrackEdition(m), norm(m)]).filter(Boolean));
    const altSet = new Set((altMatched || []).flatMap(m => [CC.normTrackLoose(m), norm(m)]).filter(Boolean));
    if (!tracks.length) return `<div style="padding:12px; color:var(--muted); font-size:0.84rem;">No tracklist available.</div>`;
    const fallbackArtist = defaultArtist || (source === 'stash' ? activeStashItem?.artist : currentInspected?.artist) || '';
    return tracks.map((t, i) => {
      const fullLbl = t.artist ? `${t.artist} - ${t.title}` : t.title;
      const exactHit = exactSet.has(CC.normTrackEdition(t.title)) || exactSet.has(norm(t.title)) || (t.artist && (exactSet.has(CC.normTrackEdition(fullLbl)) || exactSet.has(norm(fullLbl))));
      const altHit = !exactHit && (altSet.has(CC.normTrackLoose(t.title)) || altSet.has(norm(t.title)) || (t.artist && (altSet.has(CC.normTrackLoose(fullLbl)) || altSet.has(norm(fullLbl)))));
      const fn = source === 'stash' ? `previewStashTrack(${i})` : `previewTrackByIndex(${i})`;
      const trackArtist = t.artist || fallbackArtist;
      const trackTitle = t.title || '';
      const playKey = normFull(`${trackArtist}|${trackTitle}`);
      const badgeHtml = exactHit
        ? '<span class="badge badge-green" style="margin:0;">Spotify</span>'
        : (altHit ? '<span class="badge badge-blue" style="margin:0;" title="You like a different version (live/acoustic/remix/edit)">Alt Version</span>' : '');
      return `<div class="track-row ${exactHit ? 'track-hit' : ''}">
        <div class="track-info">
          <div class="track-name">${esc(t.pos ? t.pos + ' · ' : '')}${esc(t.title)}</div>
          ${t.artist ? `<div class="track-sub">${esc(t.artist)}</div>` : ''}
        </div>
        ${badgeHtml}
        <button type="button" class="play-pill-btn" data-play-key="${esc(playKey)}" onclick="${fn}" title="Play 30s preview">▶</button>
      </div>`;
    }).join('');
  }

  function buildNotableHitsHtml(item, source = 'scan') {
    let html = '';
    if (item.litmus_track) {
      const lArt = resolveLitmusArtist(item);
      const showArt = lArt && norm(lArt) !== norm(item.artist) && !/^various/i.test(lArt);
      const fn = source === 'stash' ? 'previewStashLitmus()' : 'previewLitmusTrack()';
      const litmusKey = normFull(`${lArt || ''}|${item.litmus_track}`);
      html += `<div class="notable-row litmus-row">
        <div><strong>▶️ Test Song:</strong> ${showArt ? `${esc(lArt)} — ` : ''}${esc(item.litmus_track)}</div>
        <button type="button" class="play-pill-btn sm" data-play-key="${esc(litmusKey)}" onclick="${fn}" title="Play Test Song">▶</button>
      </div>`;
    }
    const list = normalizeNotableList(item.notable_songs, item.artist);
    if (list.length) {
      html += `<div style="font-weight:800; margin-bottom:4px;">⭐ Notable / Recognizable Songs (${list.length}):</div>`;
      html += list.map((s, idx) => {
        const nArt = s.artist || item.artist || '';
        const showA = s.artist && norm(s.artist) !== norm(item.artist) && !/^various/i.test(s.artist);
        const fn = source === 'stash' ? `previewStashNotable(${idx})` : `previewScanNotable(${idx})`;
        const nKey = normFull(`${nArt}|${s.title}`);
        return `<div class="notable-row">
          <div style="flex:1; min-width:0;">
            <strong>${showA ? `${esc(s.artist)} — ` : ''}${esc(s.title)}</strong>
            ${s.reason ? `<div style="font-size:0.78rem; color:var(--muted);">${esc(s.reason)}</div>` : ''}
          </div>
          <button type="button" class="play-pill-btn sm" data-play-key="${esc(nKey)}" onclick="${fn}" title="Play 30s preview">▶</button>
        </div>`;
      }).join('');
    }
    return html || `<span style="color:var(--muted);">No major mainstream hits identified.</span>`;
  }

  function getCurrentSaveLockKeys() {
    if (!currentInspected) return [];
    const keys = [];
    const primary = editingStashItem?.id ? `stash:${editingStashItem.id}` : `rel:${currentInspected.discogs_id || 'local'}`;
    keys.push(primary);
    if (currentInspected.discogs_id) {
      const rk = `rel:${currentInspected.discogs_id}`;
      if (!keys.includes(rk)) keys.push(rk);
    }
    return keys;
  }

  window.updateSaveButtonsState = () => {
    if (!currentInspected) return;
    const isLocked = getCurrentSaveLockKeys().some(k => activeDiscogsSaves.has(k));
    const hasDiscogs = Boolean(currentInspected.discogs_id);
    const hasVerifiedDiscogs = Boolean(String(cfg.discogsToken || '').trim() && String(cfg.discogsUser || '').trim() && !cfg.discogsTokenInvalid);
    const saveBtn = document.getElementById('btnSaveBoth');
    const saveLocalBtn = document.getElementById('btnSaveLocal');
    const needTiebreakConfirm = Boolean(hasDiscogs && currentInspected.is_conservative_tiebreak);
    const confirmed = document.getElementById('chkConfirmTiebreak')?.checked;
    if (saveBtn) {
      if (hasDiscogs && !hasVerifiedDiscogs) {
        // Keep clickable as a direct shortcut to Discogs Settings instead of a dead disabled button
        saveBtn.disabled = isLocked;
        saveBtn.className = 'btn btn-secondary';
        saveBtn.textContent = '🔗 Verify Discogs in Settings to Enable Save →';
      } else {
        saveBtn.className = 'btn btn-green';
        saveBtn.disabled = isLocked || !hasDiscogs || (needTiebreakConfirm && !confirmed);
      }
    }
    if (saveLocalBtn) saveLocalBtn.disabled = isLocked;
  };

  function getStashDuplicateCopyKey(it) {
    if (!it) return '';
    if (it.discogs_id && Number(it.discogs_id) > 0) return `dc:${Number(it.discogs_id)}`;
    return `loc:${norm(it.artist || '')}|${norm(it.title || '')}|${norm(it.format || '')}|${norm(it.catno || '')}`;
  }

  function computeStashCopyIndexMap(items) {
    const groups = new Map();
    (items || []).forEach(it => {
      const k = getStashDuplicateCopyKey(it);
      if (!k || k === 'loc:|||') return;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(it);
    });
    const map = new Map();
    groups.forEach(arr => {
      arr.sort((a, b) => (Number(a.created_at || 0) - Number(b.created_at || 0)) || (Number(a.id || 0) - Number(b.id || 0)));
      const total = arr.length;
      arr.forEach((it, idx) => {
        if (it.id !== undefined && it.id !== null) map.set(it.id, { copyNum: idx + 1, total });
      });
    });
    return map;
  }

  function renderInspector(item, hasDiscogs) {
    document.getElementById('inspectorCard').classList.remove('hidden');
    document.getElementById('inspTitle').textContent = `${item.artist} — ${item.title}`;
    document.getElementById('inspSub').textContent = `${item.format} · ${item.country || '?'} · ${item.year || '?'} · ${item.label || 'Unknown Label'} · ${item.catno || 'No Cat#'}`;
    const sealedBadgeHtml = item.is_sealed
      ? (item.is_signed ? `<span class="badge badge-yellow">🔒 RESEALED</span>` : `<span class="badge badge-green">🔒 SEALED</span>`)
      : '';
    const signedBadgeHtml = item.is_signed ? `<span class="badge badge-signed">✍️ SIGNED</span>` : '';
    document.getElementById('inspBadge').innerHTML = (hasDiscogs
      ? `<span class="badge ${item.is_conservative_tiebreak ? 'badge-yellow' : 'badge-blue'}">#${item.discogs_id}</span>`
      : `<span class="badge badge-yellow">Unlisted</span>`) + sealedBadgeHtml + signedBadgeHtml;

    let alerts = '';
    const effFmtFilter = getEffectiveScanFormat();
    const visFmt = (currentExtracted?.detected_format && currentExtracted.detected_format !== 'Unknown') ? currentExtracted.detected_format : '';
    if (effFmtFilter !== 'Auto' && visFmt && !CC.matchesMediaFormat(visFmt, effFmtFilter)) {
      alerts += `<div class="alert-box alert-format-warn">⚠️ Photo shows ${esc(visFmt)}, but format filter is set to ${esc(effFmtFilter)}.</div>`;
    }

    // Multiple Copies of the Exact Same Release (supports Copy #2, Copy #3, etc.)
    const curDupKey = getStashDuplicateCopyKey(item);
    const existingStashCopies = !editingStashItem && curDupKey && curDupKey !== 'loc:|||'
      ? stashCache.filter(s => getStashDuplicateCopyKey(s) === curDupKey)
      : [];
    const liveDiscogsOwned = (!editingStashItem && hasDiscogs) ? Number(item.discogs_owned_count || 0) : 0;
    const existingCopyCount = Math.max(existingStashCopies.length, liveDiscogsOwned);
    const nextCopyNum = existingCopyCount + 1;

    if (!editingStashItem && existingCopyCount >= 1) {
      const copySummaries = existingStashCopies.slice(0, 3).map(c => {
        const g = formatGridGrade(c.media_condition, c.sleeve_condition);
        const fName = c.synced_to_discogs ? getFolderNameById(c.discogs_folder_id || '1') : 'Local';
        return `${g !== '—' ? g : 'Not Graded'} · ${fName}`;
      });
      const detailStr = copySummaries.length
        ? ` (${copySummaries.join('; ')})`
        : (liveDiscogsOwned > 0 ? ` (on @${cfg.discogsUser || 'Discogs'})` : '');
      const relLbl = hasDiscogs ? `#${item.discogs_id}` : `"${item.title}"`;
      alerts += `<div class="alert-box alert-dup">📀 You already own ${existingCopyCount} cop${existingCopyCount === 1 ? 'y' : 'ies'} of ${esc(relLbl)}${esc(detailStr)} — saving will add <strong>Copy #${nextCopyNum}</strong> as a separate entry.</div>`;
    } else if (editingStashItem && hasDiscogs) {
      const isEditingSameSynced = Boolean(editingStashItem.synced_to_discogs && Number(editingStashItem.discogs_id) === Number(item.discogs_id));
      if ((item.discogs_owned_count || 0) > (isEditingSameSynced ? 1 : 0)) {
        const cnt = item.discogs_owned_count;
        alerts += `<div class="alert-box alert-dup">💿 Exact pressing already in your live Discogs Collection (${cnt} cop${cnt === 1 ? 'y' : 'ies'} owned on @${esc(cfg.discogsUser || 'Discogs')}).</div>`;
      }
    }

    if (Array.isArray(item.other_pressing_matches) && item.other_pressing_matches.length) {
      alerts += `<div class="alert-box alert-other-pressing">📀 Already own this album in ANOTHER pressing: ${esc(item.other_pressing_matches.slice(0, 4).join(' · '))}</div>`;
    }

    if (editingStashItem && editingStashItem.discogs_id && item.discogs_id && Number(editingStashItem.discogs_id) !== Number(item.discogs_id)) {
      alerts += `<div class="alert-box alert-dup">🔄 Pressing changed: #${editingStashItem.discogs_id} → #${item.discogs_id}. Syncing adds the new copy, saves fields &amp; local record FIRST, then safely removes the old copy.</div>`;
    }
    if (item.is_high_value) alerts += `<div class="alert-box alert-high-value">🔥 HIGH VALUE (${esc(formatMoneyWithUsd(item.est_price, item.est_currency))}) — SET ASIDE!</div>`;
    if (item.is_scarce) alerts += `<div class="alert-box alert-scarce">💎 SCARCE (0 for sale, ${item.want} want / ${item.have} have) — CHECK SOLD!</div>`;
    document.getElementById('inspAlerts').innerHTML = alerts;

    document.getElementById('mLowest').textContent = item.lowest_price !== null ? formatMoneyWithUsd(item.lowest_price, item.lowest_currency) : 'N/A';
    document.getElementById('mVgPlus').textContent = item.vg_plus_price !== null ? formatMoneyWithUsd(item.vg_plus_price, item.vg_plus_currency) : '—';
    document.getElementById('mForSale').textContent = (hasDiscogs && item.stats_ok === false)
      ? 'Unavailable'
      : (item.num_for_sale !== null ? `${item.num_for_sale} listed` : '—');
    document.getElementById('mHaveWant').textContent = hasDiscogs ? `${item.have} / ${item.want}` : '—';

    const ebayQ = encodeURIComponent(`${item.artist} ${item.title} ${item.format} ${item.catno}`.trim());
    let links = `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.ebay.com/sch/i.html?_nkw=${ebayQ}&LH_Sold=1&LH_Complete=1">💸 eBay Sold</a>`;
    if (hasDiscogs) {
      const safeDcUrl = CC.safeExternalUrl(item.discogs_url) || `https://www.discogs.com/release/${Number(item.discogs_id)}`;
      links = `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="${esc(safeDcUrl)}">💿 Discogs</a>` +
              `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.discogs.com/sell/history/${Number(item.discogs_id)}">📈 Sales History</a>` +
              `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.discogs.com/sell/post/${Number(item.discogs_id)}">🏷️ Sell</a>` + links;
    }
    document.getElementById('inspLinks').innerHTML = links;

    const pnDetails = document.getElementById('inspNotesDetails');
    const proofEl = document.getElementById('inspNotesVisualProof');
    const clueBadge = document.getElementById('inspNotesClueCount');
    const notesWrongBtn = document.getElementById('btnNotesWrongPressing');
    const visualProofs = Array.isArray(item.visual_proof) ? item.visual_proof.filter(Boolean) : [];
    const autoCited = [];
    const scannedBarDigits = String(stagedUpc || document.getElementById('fBarcode')?.value || currentExtracted?.barcode || '').replace(/\D/g, '');
    const scannedBarTrim = scannedBarDigits.replace(/^0+/, '');
    const rawNotesStr = String(item.pressing_notes || '');
    if (scannedBarDigits.length >= 6) {
      autoCited.push(scannedBarDigits);
      // Match spaced/hyphenated barcode forms verbatim inside Discogs Pressing Notes (e.g. "0 76732-5460-4")
      const barMatches = rawNotesStr.match(/\d[\d\s-]{5,24}\d/g) || [];
      for (const m of barMatches) {
        const d = m.replace(/\D/g, '');
        if (d === scannedBarDigits || (scannedBarTrim.length >= 6 && d.replace(/^0+/, '') === scannedBarTrim)) {
          autoCited.push(m.trim());
        }
      }
    }
    const scannedCat = String(item.catno || document.getElementById('fCatno')?.value || currentExtracted?.raw_catalog_number || '').trim();
    if (scannedCat.length >= 3 && !/^none$/i.test(scannedCat)) {
      autoCited.push(scannedCat);
    }
    const citedPhrases = Array.from(new Set([
      ...(Array.isArray(item.cited_notes_phrases) ? item.cited_notes_phrases.filter(Boolean) : []),
      ...autoCited
    ]));
    const showNotesBox = Boolean(item.pressing_notes || visualProofs.length);
    if (pnDetails) {
      pnDetails.classList.toggle('hidden', !showNotesBox);
      if (showNotesBox) {
        const hl = highlightCluesInNotesHtml(item.pressing_notes || '', citedPhrases, true);
        const notesEl = document.getElementById('inspNotes');
        if (notesEl) {
          notesEl.innerHTML = hl.html || '<span style="color:var(--muted);">No additional Discogs pressing notes listed.</span>';
        }
        if (proofEl) {
          if (visualProofs.length) {
            proofEl.classList.remove('hidden');
            proofEl.innerHTML = `<div class="insp-visual-proof-title">🕵️ AI Matched Visual Clues</div><ul>${visualProofs.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`;
          } else {
            proofEl.classList.add('hidden');
            proofEl.innerHTML = '';
          }
        }
        if (clueBadge) {
          const totalClues = hl.matchCount || visualProofs.length;
          if (totalClues > 0) {
            clueBadge.textContent = `${totalClues} clue${totalClues === 1 ? '' : 's'}`;
            clueBadge.classList.remove('hidden');
          } else {
            clueBadge.classList.add('hidden');
          }
        }
        if (notesWrongBtn) {
          notesWrongBtn.classList.toggle('hidden', !(currentCandidates.length > 1));
        }
      }
    }

    document.getElementById('gMediaCond').innerHTML = gradeOptionsHtml(MEDIA_GRADES, item.media_condition);
    document.getElementById('gSleeveCond').innerHTML = gradeOptionsHtml(SLEEVE_GRADES, item.sleeve_condition);
    document.getElementById('gNotes').value = item.condition_note || '';
    renderPlaybackChecklist('scan', item);
    const keptEdit = editingStashItem && !document.getElementById('chkRegradeEdit').checked;
    const isAiGraded = Boolean(currentExtracted?.graded_by_ai);
    const hintEl = document.getElementById('aiGradeHint');
    if (hintEl) {
      if (keptEdit) {
        hintEl.textContent = 'Kept Saved Grade';
        hintEl.className = 'badge badge-purple';
      } else if (item.is_sealed && item.is_signed && !isAiGraded) {
        hintEl.textContent = '✍️ Signed / Resealed';
        hintEl.className = 'badge badge-signed';
      } else if (item.is_sealed && !isAiGraded) {
        hintEl.textContent = '🔒 Sealed (M)';
        hintEl.className = 'badge badge-green';
      } else if (stagedPhotos.length && !isAiGraded) {
        hintEl.textContent = 'Not Graded Yet';
        hintEl.className = 'badge badge-yellow';
      } else if (stagedPhotos.length && isAiGraded) {
        hintEl.textContent = `AI Graded (${stagedPhotos.length} photo${stagedPhotos.length > 1 ? 's' : ''})`;
        hintEl.className = 'badge badge-purple';
      } else {
        hintEl.textContent = 'Manual Grade';
        hintEl.className = 'badge badge-purple';
      }
    }

    const aiGradeBtn = document.getElementById('btnAiGradeNow');
    if (aiGradeBtn) {
      if (stagedPhotos.length > 0) {
        aiGradeBtn.classList.remove('hidden');
        aiGradeBtn.disabled = false;
        aiGradeBtn.className = (!keptEdit && !isAiGraded) ? 'btn btn-green' : 'btn btn-secondary';
        aiGradeBtn.textContent = (!keptEdit && !isAiGraded) ? '✨ AI Visual Grade' : '✨ Re-Run Visual Grade';
      } else {
        aiGradeBtn.classList.add('hidden');
      }
    }

    const vBtn = document.getElementById('btnVoiceRegradeScan');
    if (vBtn) { vBtn.disabled = false; vBtn.classList.remove('listening'); vBtn.textContent = getVoiceGradeBtnLabel('scan', item); }
    setVoiceCancelVisible('scan', false);

    const btnWrong = document.getElementById('btnWrongPressing');
    if (currentCandidates.length > 1) {
      const finalistCnt = currentCandidates.filter(c => !detectiveEliminatedIds.has(c.id)).length || currentCandidates.length;
      btnWrong.classList.remove('hidden');
      btnWrong.textContent = `⚖️ Compare ${finalistCnt} Finalist${finalistCnt === 1 ? '' : 's'}`;
    } else btnWrong.classList.add('hidden');

    const dcSearchLink = document.getElementById('inspDiscogsSearchLink');
    if (dcSearchLink) {
      const dcQ = [item.artist, item.title, item.catno].filter(Boolean).join(' ').trim();
      dcSearchLink.href = `https://www.discogs.com/search/?q=${encodeURIComponent(dcQ)}&type=release`;
      dcSearchLink.classList.toggle('hidden', !dcQ);
    }

    // Conservative Tie-Breaker explicit confirmation checkbox
    const tbWrap = document.getElementById('tiebreakConfirmWrap');
    const tbChk = document.getElementById('chkConfirmTiebreak');
    if (hasDiscogs && item.is_conservative_tiebreak) {
      tbWrap.classList.remove('hidden');
      tbChk.checked = false;
      document.getElementById('tiebreakConfirmText').innerHTML = `Confirm saving as most common pressing <strong>#${item.discogs_id}</strong> (${item.have} have) — case/insert details were absent or uncheckable.`;
    } else {
      tbWrap.classList.add('hidden');
      tbChk.checked = true;
    }

    const saveBtn = document.getElementById('btnSaveBoth');
    const saveLocalBtn = document.getElementById('btnSaveLocal');
    const hasVerifiedDiscogs = Boolean(String(cfg.discogsToken || '').trim() && String(cfg.discogsUser || '').trim() && !cfg.discogsTokenInvalid);
    if (editingStashItem) {
      saveBtn.textContent = !hasDiscogs ? 'Not on Discogs (Update Local Below)'
        : (!hasVerifiedDiscogs ? '🔗 Verify Discogs in Settings to Enable Save →' : '✅ Update Stash & Sync/Swap Discogs');
      saveLocalBtn.textContent = '💾 Update Local Stash Only';
    } else if (existingCopyCount >= 1) {
      saveBtn.textContent = !hasDiscogs ? 'Not on Discogs (Use Save Local Below)'
        : (!hasVerifiedDiscogs ? '🔗 Verify Discogs in Settings to Enable Save →' : `✅ Add Copy #${nextCopyNum} to Discogs + Local Stash`);
      saveLocalBtn.textContent = `💾 Save Copy #${nextCopyNum} Locally`;
    } else {
      saveBtn.textContent = !hasDiscogs ? 'Not on Discogs (Use Save Local Only below)'
        : (!hasVerifiedDiscogs ? '🔗 Verify Discogs in Settings to Enable Save →' : '✅ Confirm & Add to Discogs + Local Stash');
      saveLocalBtn.textContent = '💾 Save Local Only';
    }
    updateSaveButtonsState();

    const localMatch = checkLocalSpotify(item);
    item.spotify_matches = localMatch;
    document.getElementById('trackCount').textContent = item.tracklist.length;
    document.getElementById('inspTracklist').innerHTML = buildTracklistHtml(item.tracklist, localMatch.matchedTracks, 'scan', item.artist, localMatch.altMatchedTracks);
    syncTrackPlayButtons();

    // Avoid duplicate setup cards when user has neither a Taste Profile nor an imported library yet
    document.getElementById('tasteLocalBadges').innerHTML = hasTasteData()
      ? buildSpotifyHowYouKnowHtml(item, localMatch, false)
      : '';
    renderInspectorPhotosToSave();

    document.getElementById('tasteScore').textContent = '...';
    document.getElementById('tasteBody').textContent = `Analyzing against your Taste Profile & Music Library on ${aiEngineLabel()}...`;
    document.getElementById('contextBox').classList.add('hidden');
    document.getElementById('tasteHits').innerHTML = '';
    updateInspectorTasteRecheckBtn();
  }

  function joinHumanList(items) {
    const arr = (items || []).filter(Boolean);
    if (!arr.length) return '';
    if (arr.length === 1) return arr[0];
    if (arr.length === 2) return `${arr[0]} and ${arr[1]}`;
    return `${arr.slice(0, -1).join(', ')}, and ${arr[arr.length - 1]}`;
  }

  function dedupeStringsCI(list) {
    const out = [];
    const seen = new Set();
    (list || []).forEach(v => {
      const s = String(v || '').trim();
      const k = norm(s);
      if (s && k && !seen.has(k)) {
        seen.add(k);
        out.push(s);
      }
    });
    return out;
  }

  function buildSpotifyHowYouKnowHtml(item, localMatch, includeSetupHint = false) {
    const wrap = (bodyHtml) => `<div class="spotify-know-card"><div class="spotify-know-title">💚 HOW YOU KNOW THEM</div><div class="spotify-know-body">${bodyHtml}</div></div>`;
    if (!spotifyProfile || !(spotifyProfile.totalArtists > 0)) {
      const hasDna = Boolean(document.getElementById('cfgTasteDna')?.value?.trim());
      if (includeSetupHint && !hasDna) {
        return wrap('Import a music library (.zip/.csv) or add a Taste Profile in Settings to see how this release connects to your library.');
      }
      return wrap('No active music library enabled — score is based on your Taste Profile, genre, and era.');
    }

    const lm = localMatch || {};
    const artistMatches = Array.isArray(lm.artistMatches) ? lm.artistMatches : [];
    const albumHits = Array.isArray(lm.albumTrackHits) ? lm.albumTrackHits : [];

    if (!artistMatches.length && !albumHits.length) {
      return wrap('Not in your enabled music libraries yet — score is based on genre, era &amp; sonic fingerprint match.');
    }

    const q = (s) => `&ldquo;${esc(s)}&rdquo;`;
    const isCompilation = Boolean(lm.isVarious || (artistMatches.length > 1 && /^various/i.test(String(item?.artist || '').trim())));

    // Helper: Priority #1 "On this release" lead sentence separating exact/remaster hits from loose alt-version hits!
    const buildOnReleaseSentence = (includeArtistPrefix) => {
      if (!albumHits.length) return '';
      const fmtHit = (h) => (includeArtistPrefix && h.artist) ? `${esc(h.artist)} &mdash; ${q(h.title)}` : q(h.title);
      const exactHits = albumHits.filter(h => h.matchQuality !== 'alt_version');
      const altHits = albumHits.filter(h => h.matchQuality === 'alt_version');

      const likedOnRel = exactHits.filter(h => h.liked);
      const topOrAlbOnRel = exactHits.filter(h => !h.liked && (h.top || h.album));
      const plOnlyOnRel = exactHits.filter(h => !h.liked && !h.top && !h.album);

      const clauses = [];
      if (likedOnRel.length) {
        const list = joinHumanList(likedOnRel.slice(0, 4).map(fmtHit));
        const more = likedOnRel.length > 4 ? ` (+${likedOnRel.length - 4} more)` : '';
        clauses.push(`You have <strong>${likedOnRel.length} liked song${likedOnRel.length === 1 ? '' : 's'}</strong> right on this media — ${list}${more}`);
      }
      if (topOrAlbOnRel.length) {
        const list = joinHumanList(topOrAlbOnRel.slice(0, 3).map(fmtHit));
        const more = topOrAlbOnRel.length > 3 ? ` (+${topOrAlbOnRel.length - 3} more)` : '';
        clauses.push(`${clauses.length ? 'plus ' : ''}${topOrAlbOnRel.length} top/saved-album track${topOrAlbOnRel.length === 1 ? '' : 's'} (${list}${more})`);
      }
      if (plOnlyOnRel.length) {
        const list = joinHumanList(plOnlyOnRel.slice(0, 3).map(fmtHit));
        const more = plOnlyOnRel.length > 3 ? ` (+${plOnlyOnRel.length - 3} more)` : '';
        clauses.push(`${clauses.length ? 'and ' : 'you have '}${plOnlyOnRel.length} playlist track${plOnlyOnRel.length === 1 ? '' : 's'} (${list}${more})`);
      }
      if (altHits.length) {
        const isLiveRel = CC.isLiveRelease(item);
        const altList = joinHumanList(altHits.slice(0, 3).map(h => {
          const base = fmtHit(h);
          const spIsLive = /\blive\b|\bunplugged\b|\bin\s+concert\b/i.test(String(h.matchedSpotifyTitle || ''));
          const hint = (isLiveRel && !spIsLive)
            ? ' (you like the studio version)'
            : (h.matchedSpotifyTitle && norm(h.matchedSpotifyTitle) !== norm(h.title)
              ? ` (you like &ldquo;${esc(h.matchedSpotifyTitle)}&rdquo;)`
              : ' (you like a live/alt version)');
          return `${base}${hint}`;
        }));
        const more = altHits.length > 3 ? ` (+${altHits.length - 3} more)` : '';
        clauses.push(`${clauses.length ? 'plus another version you like: ' : 'Another version you like: '}${altList}${more}`);
      }
      if (!clauses.length) {
        const list = joinHumanList(albumHits.slice(0, 4).map(fmtHit));
        const more = albumHits.length > 4 ? ` (+${albumHits.length - 4} more)` : '';
        clauses.push(`You already have <strong>${albumHits.length}</strong> track${albumHits.length === 1 ? '' : 's'} from this media in Spotify — ${list}${more}`);
      }
      return `⭐ <strong>On this release:</strong> ${clauses.join(', ')}.`;
    };

    // Various Artists / Compilation narrative — lead with On-Release hits, and NEVER list 0-liked artists as "liked songs"!
    if (isCompilation) {
      const sentences = [];
      const onRel = buildOnReleaseSentence(true);
      if (onRel) sentences.push(onRel);

      const likedArts = artistMatches.filter(a => (a.likedSongs || []).length > 0);
      const followedOrTopZeroLiked = artistMatches.filter(a => (a.likedSongs || []).length === 0 && (a.isFollowed || a.isTopArtist || (a.topTracks || []).length > 0 || (a.albumTracks || []).length > 0));
      const plOnlyArts = artistMatches.filter(a => !likedArts.includes(a) && !followedOrTopZeroLiked.includes(a));

      if (likedArts.length) {
        const names = likedArts.slice(0, 4).map(a => `<strong>${esc(a.name)}</strong> (${a.likedSongs.length} liked)`);
        const extra = likedArts.length > 4 ? ` and ${likedArts.length - 4} more` : '';
        sentences.push(`Featured artists you have liked songs from: ${joinHumanList(names)}${extra}.`);
      }
      if (followedOrTopZeroLiked.length) {
        const names = followedOrTopZeroLiked.slice(0, 4).map(a => {
          const tags = [];
          if (a.isFollowed) tags.push('followed');
          if (a.isTopArtist) tags.push('top artist');
          if ((a.topTracks || []).length) tags.push(`${a.topTracks.length} top`);
          if ((a.albumTracks || []).length) tags.push(`${a.albumTracks.length} saved-album`);
          return `<strong>${esc(a.name)}</strong>${tags.length ? ` (${tags.join(', ')})` : ''}`;
        });
        const extra = followedOrTopZeroLiked.length > 4 ? ` +${followedOrTopZeroLiked.length - 4} more` : '';
        sentences.push(`Followed / top artists (0 liked songs): ${joinHumanList(names)}${extra}.`);
      }
      if (plOnlyArts.length) {
        const names = plOnlyArts.slice(0, 4).map(a => esc(a.name));
        const extra = plOnlyArts.length > 4 ? ` +${plOnlyArts.length - 4} more` : '';
        sentences.push(`Playlist-only appearances (0 liked songs): ${joinHumanList(names)}${extra}.`);
      }
      return wrap(sentences.join(' '));
    }

    // Standard single/primary artist narrative — Priority #1 leads with On-Release track hits!
    const sentences = [];
    const onRel = buildOnReleaseSentence(false);
    if (onRel) sentences.push(onRel);

    const primary = artistMatches[0];
    if (primary) {
      const nameHtml = `<strong>${esc(primary.name)}</strong>`;
      const liked = primary.likedSongs || [];
      const topTrs = (primary.topTracks || []).filter(t => !liked.some(l => CC.normTrackBase(l) === CC.normTrackBase(t)));
      const albTrs = (primary.albumTracks || []).filter(t => !liked.some(l => CC.normTrackBase(l) === CC.normTrackBase(t)) && !topTrs.some(x => CC.normTrackBase(x) === CC.normTrackBase(t)));
      const pls = primary.playlists || [];
      const plMap = primary.playlistTrackMap || {};
      const followParts = [];
      if (primary.isFollowed) followParts.push('you follow them');
      if (primary.isTopArtist) followParts.push("they're one of your Top Artists");

      const extraSources = [];
      if (topTrs.length) {
        const sample = joinHumanList(topTrs.slice(0, 3).map(q));
        extraSources.push(`${topTrs.length} top track${topTrs.length === 1 ? '' : 's'} (${sample}${topTrs.length > 3 ? ` +${topTrs.length - 3} more` : ''})`);
      }
      if (albTrs.length) {
        const sample = joinHumanList(albTrs.slice(0, 3).map(q));
        extraSources.push(`${albTrs.length} saved-album track${albTrs.length === 1 ? '' : 's'} (${sample}${albTrs.length > 3 ? ` +${albTrs.length - 3} more` : ''})`);
      }

      if (liked.length >= 1 && liked.length <= 3) {
        const songList = joinHumanList(liked.map(q));
        let s = `Across Spotify, you have <strong>${liked.length}</strong> liked song${liked.length === 1 ? '' : 's'} by ${nameHtml}: ${songList}`;
        if (extraSources.length) s += `, plus ${joinHumanList(extraSources)}`;
        if (pls.length) {
          s += `, and they appear on ${joinHumanList(pls.slice(0, 3).map(p => `<em>${esc(p)}</em>`))}`;
        }
        if (followParts.length) {
          s += ` (${followParts.join(', ')})`;
        }
        sentences.push(s + '.');
      } else if (liked.length >= 4) {
        const examples = joinHumanList(liked.slice(0, 3).map(q));
        let s = `Across Spotify, you have <strong>${liked.length}</strong> liked songs by ${nameHtml} (including ${examples})`;
        if (extraSources.length) s += `, plus ${joinHumanList(extraSources)}`;
        if (followParts.length) s += ` and ${followParts.join(' — ')}`;
        if (pls.length) s += `, across ${joinHumanList(pls.slice(0, 3).map(p => `<em>${esc(p)}</em>`))}`;
        sentences.push(s + '.');
      } else {
        const plEntries = [];
        Object.entries(plMap).slice(0, 3).forEach(([plName, trs]) => {
          const uniqTrs = dedupeStringsCI(trs).slice(0, 3);
          if (uniqTrs.length) plEntries.push(`${joinHumanList(uniqTrs.map(q))} on <em>${esc(plName)}</em>`);
          else plEntries.push(`<em>${esc(plName)}</em>`);
        });
        let s = `You have <strong>0 liked songs</strong> by ${nameHtml}`;
        const qualifiers = [...extraSources];
        if (plEntries.length) {
          qualifiers.push(joinHumanList(plEntries));
        } else if (pls.length) {
          const sampleTrs = dedupeStringsCI(primary.tracks).slice(0, 3);
          qualifiers.push(sampleTrs.length
            ? `${joinHumanList(sampleTrs.map(q))} on ${joinHumanList(pls.slice(0, 3).map(p => `<em>${esc(p)}</em>`))}`
            : `appearances on ${joinHumanList(pls.slice(0, 3).map(p => `<em>${esc(p)}</em>`))}`);
        }
        if (qualifiers.length) {
          s += `, though you have ${joinHumanList(qualifiers)}`;
          if (followParts.length) s += ` (${followParts.join(', ')})`;
        } else if (followParts.length) {
          s += `, though ${joinHumanList(followParts)}`;
        } else {
          s += ` (playlist-only familiarity)`;
        }
        sentences.push(s + '.');
      }
    }

    return wrap(sentences.join(' '));
  }

  function buildSpotifyBadgesHtml(localMatch, includeSetupHint = false) {
    return buildSpotifyHowYouKnowHtml(currentInspected || activeStashItem || {}, localMatch, includeSetupHint);
  }

  const spLookupCache = new WeakMap();

  function normArtistKey(s) {
    return norm(s).replace(/^the\s+/, '').trim();
  }

  function mergeTrackSourceProv(prev, incoming) {
    if (!prev) {
      return {
        liked: Boolean(incoming?.liked),
        top: Boolean(incoming?.top),
        album: Boolean(incoming?.album),
        playlists: Array.isArray(incoming?.playlists) ? dedupeStringsCI(incoming.playlists) : []
      };
    }
    return {
      liked: Boolean(prev.liked || incoming?.liked),
      top: Boolean(prev.top || incoming?.top),
      album: Boolean(prev.album || incoming?.album),
      playlists: dedupeStringsCI([...(prev.playlists || []), ...(Array.isArray(incoming?.playlists) ? incoming.playlists : [])])
    };
  }

  function getSpotifyLookup(profile) {
    if (!profile) return null;
    if (spLookupCache.has(profile)) return spLookupCache.get(profile);

    const artistByKey = new Map();
    const editionPairSet = new Set();
    const editionSourceByPair = new Map();
    const editionTitleByPair = new Map();
    const loosePairSet = new Set();
    const looseSourceByPair = new Map();
    const looseTitleByPair = new Map();
    const hasProvenance = Boolean(profile.provenanceVersion >= 2 || profile.trackSources);

    const indexTrackPair = (na, rawTitle, src = null) => {
      if (!na || !rawTitle) return;
      const cleanTitle = String(rawTitle || '').trim();
      const edKey = CC.normTrackEdition(cleanTitle);
      const looseKey = CC.normTrackLoose(cleanTitle);

      if (edKey) {
        const pk = `${na}|${edKey}`;
        editionPairSet.add(pk);
        if (cleanTitle && !editionTitleByPair.has(pk)) editionTitleByPair.set(pk, cleanTitle);
        if (src) editionSourceByPair.set(pk, mergeTrackSourceProv(editionSourceByPair.get(pk), src));
      }
      if (looseKey) {
        const lk = `${na}|${looseKey}`;
        loosePairSet.add(lk);
        if (cleanTitle && !looseTitleByPair.has(lk)) looseTitleByPair.set(lk, cleanTitle);
        if (src) looseSourceByPair.set(lk, mergeTrackSourceProv(looseSourceByPair.get(lk), src));
      }
    };

    Object.entries(profile.allArtists || {}).forEach(([rawKey, rec]) => {
      const k1 = norm(rec?.name || rawKey);
      const k2 = normArtistKey(rec?.name || rawKey);
      if (k1 && !artistByKey.has(k1)) artistByKey.set(k1, rec);
      if (k2 && !artistByKey.has(k2)) artistByKey.set(k2, rec);
      if (Array.isArray(rec?.tracks)) {
        rec.tracks.forEach(tr => indexTrackPair(k2, tr, null));
      }
      if (hasProvenance) {
        (Array.isArray(rec?.likedTracks) ? rec.likedTracks : []).forEach(tr => indexTrackPair(k2, tr, { liked: true }));
        (Array.isArray(rec?.topTracks) ? rec.topTracks : []).forEach(tr => indexTrackPair(k2, tr, { top: true }));
        (Array.isArray(rec?.albumTracks) ? rec.albumTracks : []).forEach(tr => indexTrackPair(k2, tr, { album: true }));
      }
    });

    (profile.trackPairs || []).forEach(pair => {
      const sep = String(pair || '').indexOf('|');
      if (sep <= 0) return;
      indexTrackPair(normArtistKey(pair.slice(0, sep)), pair.slice(sep + 1), null);
    });

    if (profile.trackSources && typeof profile.trackSources === 'object') {
      Object.entries(profile.trackSources).forEach(([pair, src]) => {
        const sep = String(pair || '').indexOf('|');
        if (sep <= 0 || !src) return;
        indexTrackPair(normArtistKey(pair.slice(0, sep)), pair.slice(sep + 1), src);
      });
    }

    const lookup = {
      artistByKey,
      editionPairSet,
      editionSourceByPair,
      editionTitleByPair,
      loosePairSet,
      looseSourceByPair,
      looseTitleByPair,
      pairSet: editionPairSet,
      trackSourceByPair: editionSourceByPair,
      hasProvenance
    };
    spLookupCache.set(profile, lookup);
    return lookup;
  }

  function checkLocalSpotify(item) {
    const isItemVarious = !item?.artist || /^various(\s+artists)?$/i.test(String(item.artist).trim());
    const empty = {
      hasProvenance: false,
      isVarious: isItemVarious,
      artistHit: false,
      matchedArtists: [],
      matchedTracks: [],
      altMatchedTracks: [],
      likedTrackMatches: [],
      playlistOnlyTrackMatches: [],
      likedArtistDetails: [],
      playlistOnlyArtistDetails: [],
      artistMatches: [],
      albumTrackHits: [],
      details: ''
    };
    const lookup = getSpotifyLookup(spotifyProfile);
    if (!lookup) return empty;

    const { artistByKey, editionPairSet, editionSourceByPair, editionTitleByPair, loosePairSet, looseSourceByPair, looseTitleByPair, hasProvenance } = lookup;
    const isLiveAlbum = CC.isLiveRelease(item);
    const matchedArtists = [];
    const likedArtistDetails = [];
    const playlistOnlyArtistDetails = [];
    const artistMatches = [];
    const seenArt = new Set();

    const checkStr = (str) => {
      if (!str || /^various(\s+artists)?$/i.test(str.trim())) return;
      String(str).split(/,|&|\band\b|feat\.?/i).forEach(part => {
        const key = normArtistKey(part);
        const rec = key && (artistByKey.get(key) || artistByKey.get(norm(part)));
        if (rec && !seenArt.has(key)) {
          seenArt.add(key);
          const displayName = rec.name || part.trim();
          const trCount = Array.isArray(rec.tracks) ? rec.tracks.length : (rec.uniqueTrackCount || rec.count || 0);
          const depthTier = rec.depthTier || (
            trCount >= 10
              ? `Core Favorite: ${trCount} songs`
              : trCount >= 3
                ? `Familiar: ${trCount} songs`
                : trCount >= 1
                  ? `${trCount === 1 ? '1-off' : '2-song'} discovery`
                  : (rec.isFollowed ? 'Followed Artist' : 'Saved Album')
          );
          const pls = Array.isArray(rec.playlists) && rec.playlists.length ? rec.playlists.slice(0, 6) : [];
          const plsTag = pls.length ? ` [in: ${pls.slice(0, 3).join(', ')}]` : '';
          matchedArtists.push(`${displayName} (${depthTier}${plsTag})`);

          const likedArr = Array.isArray(rec.likedTracks) ? rec.likedTracks : [];
          const topArr = Array.isArray(rec.topTracks) ? rec.topTracks : [];
          const albArr = Array.isArray(rec.albumTracks) ? rec.albumTracks : [];
          // Keep likedSongs strictly from likedArr when provenance is present — NEVER merge topTracks or albumTracks into likedSongs!
          const likedSongs = hasProvenance
            ? dedupeStringsCI(likedArr)
            : dedupeStringsCI(rec.tracks || []);
          const topTracksClean = dedupeStringsCI(topArr);
          const albumTracksClean = dedupeStringsCI(albArr);

          artistMatches.push({
            name: displayName,
            depthTier,
            isFollowed: Boolean(rec.isFollowed),
            isTopArtist: Boolean(rec.isTopArtist),
            likedSongs,
            likedTracks: likedSongs,
            topTracks: topTracksClean,
            albumTracks: albumTracksClean,
            playlists: pls,
            playlistTrackMap: (rec.playlistTrackMap && typeof rec.playlistTrackMap === 'object') ? rec.playlistTrackMap : {},
            tracks: Array.isArray(rec.tracks) ? rec.tracks : [],
            totalCount: trCount
          });

          if (hasProvenance) {
            const likedCnt = likedArr.length;
            const topCnt = topArr.length;
            const albCnt = albArr.length;
            const isCore = Boolean(rec.isTopArtist || rec.isFollowed || likedCnt > 0 || topCnt > 0 || albCnt > 0);
            if (isCore) {
              const tags = [depthTier];
              if (rec.isTopArtist && !depthTier.startsWith('Core')) tags.push('Top Artist');
              if (rec.isFollowed && depthTier !== 'Followed Artist') tags.push('Followed');
              if (likedCnt > 0) tags.push(`${likedCnt} liked`);
              if (albCnt > 0) tags.push(`${albCnt} saved-album`);
              likedArtistDetails.push(`${displayName} (${tags.join(', ')})`);
            } else {
              playlistOnlyArtistDetails.push(`${displayName} (${depthTier}; 0 liked; playlists: ${pls.slice(0, 3).join(', ') || 'playlist only'})`);
            }
          }
        }
      });
    };

    checkStr(item.artist);
    (item.tracklist || []).forEach(t => {
      if (t.artist) checkStr(t.artist);
      else if (t.title && /\s+[-–—]\s+/.test(t.title)) {
        const splitArt = t.title.split(/\s+[-–—]\s+/)[0];
        if (splitArt) checkStr(splitArt);
      }
    });

    // Strict artist-bound track matching:
    // Pass 1: exact / normTrackEdition (matchQuality: 'exact')
    // Pass 2: normTrackLoose fallback (matchQuality: 'alt_version', recording matched Spotify track title)
    const matchedTracks = [];
    const altMatchedTracks = [];
    const likedTrackMatches = [];
    const playlistOnlyTrackMatches = [];
    const albumTrackHits = [];
    const seenTrackKey = new Set();

    (item.tracklist || []).forEach(t => {
      const rawTitle = String(t.title || '').trim();
      if (!rawTitle) return;

      const candidates = [];
      const primaryArtStr = t.artist || (isItemVarious ? '' : item.artist) || '';
      if (primaryArtStr) candidates.push({ artStr: primaryArtStr, titleStr: rawTitle });

      const dashParts = rawTitle.split(/\s+[-–—]\s+/);
      if (dashParts.length >= 2) {
        candidates.push({ artStr: dashParts[0].trim(), titleStr: dashParts.slice(1).join(' - ').trim() });
      }

      let matchedPairKeys = [];
      let matchedCand = null;
      let matchQuality = 'exact';
      let matchedSpotifyTitle = '';

      // Pass 1: Exact / Edition-only remaster match
      for (const c of candidates) {
        const edKey = CC.normTrackEdition(c.titleStr);
        if (!edKey) continue;
        const artParts = String(c.artStr).split(/,|&|\band\b|feat\.?/i).map(normArtistKey).filter(Boolean);
        const hits = [];
        for (const na of artParts) {
          const pk = `${na}|${edKey}`;
          if (editionPairSet.has(pk) && !hits.includes(pk)) hits.push(pk);
        }
        if (hits.length) {
          matchedPairKeys = hits;
          matchedCand = c;
          const spTitle = editionTitleByPair?.get(hits[0]) || '';
          if (isLiveAlbum && !/\blive\b|\bunplugged\b|\bin\s+concert\b/i.test(spTitle)) {
            matchQuality = 'alt_version';
            matchedSpotifyTitle = spTitle;
          } else {
            matchQuality = 'exact';
          }
          break;
        }
      }

      // Pass 2: Loose alt-version fallback (Live / Acoustic / Remix / Radio Edit / Single Version / Demo)
      if (!matchedPairKeys.length) {
        for (const c of candidates) {
          const looseKey = CC.normTrackLoose(c.titleStr);
          if (!looseKey) continue;
          const artParts = String(c.artStr).split(/,|&|\band\b|feat\.?/i).map(normArtistKey).filter(Boolean);
          const hits = [];
          for (const na of artParts) {
            const lk = `${na}|${looseKey}`;
            if (loosePairSet.has(lk) && !hits.includes(lk)) hits.push(lk);
          }
          if (hits.length) {
            matchedPairKeys = hits;
            matchedCand = c;
            matchQuality = 'alt_version';
            matchedSpotifyTitle = looseTitleByPair.get(hits[0]) || '';
            break;
          }
        }
      }

      if (matchedPairKeys.length) {
        const label = t.artist ? `${t.artist} - ${t.title}` : t.title;
        const dedup = CC.normTrackLoose(label) || norm(label);
        if (!seenTrackKey.has(dedup)) {
          seenTrackKey.add(dedup);
          if (matchQuality === 'exact') matchedTracks.push(label);
          else altMatchedTracks.push(label);

          let mergedSrc = null;
          const srcMap = (matchQuality === 'exact' || matchedPairKeys.some(pk => editionSourceByPair.has(pk)))
            ? editionSourceByPair
            : looseSourceByPair;
          for (const pk of matchedPairKeys) {
            const s = srcMap.get(pk) || looseSourceByPair.get(pk);
            if (s) mergedSrc = mergeTrackSourceProv(mergedSrc, s);
          }
          const src = mergedSrc;
          albumTrackHits.push({
            title: matchedCand?.titleStr || rawTitle,
            artist: t.artist || (isItemVarious ? (matchedCand?.artStr || '') : ''),
            liked: Boolean(src?.liked),
            top: Boolean(src?.top),
            album: Boolean(src?.album),
            playlists: Array.isArray(src?.playlists) ? src.playlists : [],
            matchQuality,
            matchedSpotifyTitle
          });

          if (hasProvenance) {
            const altSuffix = matchQuality === 'alt_version' ? ' · alt version' : '';
            if (src && (src.liked || src.top || src.album)) {
              const tag = src.liked ? 'Liked' : (src.top ? 'Top Track' : 'Saved Album');
              likedTrackMatches.push(`${label} (${tag}${altSuffix})`);
            } else {
              const pls = Array.isArray(src?.playlists) && src.playlists.length ? src.playlists.slice(0, 2).join(', ') : 'Playlist';
              playlistOnlyTrackMatches.push(`${label} [${pls}${altSuffix}]`);
            }
          }
        }
      }
    });

    return {
      hasProvenance,
      isVarious: isItemVarious,
      artistHit: matchedArtists.length > 0,
      matchedArtists,
      matchedTracks,
      altMatchedTracks,
      likedTrackMatches,
      playlistOnlyTrackMatches,
      likedArtistDetails,
      playlistOnlyArtistDetails,
      artistMatches,
      albumTrackHits,
      details: matchedArtists.join('; ') || 'None'
    };
  }

  function resolveLitmusArtist(item) {
    if (item.litmus_artist && !/^various(\s+artists)?$/i.test(item.litmus_artist.trim())) return item.litmus_artist;
    if (item.litmus_track && item.tracklist?.length) {
      const found = item.tracklist.find(t => similarity(t.title, item.litmus_track) >= 0.65);
      if (found?.artist) return found.artist;
    }
    return item.artist;
  }

  window.previewTrackByIndex = (idx) => {
    const t = currentInspected?.tracklist?.[idx];
    if (!t?.title) return;
    loadHighlightClip(t.artist || currentInspected.artist, t.title, currentInspected.title, scanRunId, { forceReplace: true, forcePlay: true, strictTrack: true, notifyUser: true, targetYear: currentInspected.year });
  };
  window.previewLitmusTrack = () => {
    if (!currentInspected?.litmus_track) return;
    loadHighlightClip(resolveLitmusArtist(currentInspected), currentInspected.litmus_track, currentInspected.title, scanRunId, { forceReplace: true, forcePlay: true, strictTrack: true, notifyUser: true, targetYear: currentInspected.year });
  };
  window.previewScanNotable = (idx) => {
    const s = normalizeNotableList(currentInspected?.notable_songs, currentInspected?.artist)[idx];
    if (!s?.title) return;
    loadHighlightClip(s.artist || currentInspected.artist, s.title, currentInspected.title, scanRunId, { forceReplace: true, forcePlay: true, strictTrack: true, notifyUser: true, targetYear: currentInspected.year });
  };
  window.previewStashTrack = (idx) => {
    const t = activeStashItem?.tracklist?.[idx];
    if (!t?.title) return;
    loadHighlightClip(t.artist || activeStashItem.artist, t.title, activeStashItem.title, scanRunId, { forceReplace: true, forcePlay: true, strictTrack: true, notifyUser: true, ignoreRunId: true, targetYear: activeStashItem.year });
  };
  window.previewStashLitmus = () => {
    if (!activeStashItem?.litmus_track) return;
    loadHighlightClip(resolveLitmusArtist(activeStashItem), activeStashItem.litmus_track, activeStashItem.title, scanRunId, { forceReplace: true, forcePlay: true, strictTrack: true, notifyUser: true, ignoreRunId: true, targetYear: activeStashItem.year });
  };
  window.previewStashNotable = (idx) => {
    const s = normalizeNotableList(activeStashItem?.notable_songs, activeStashItem?.artist)[idx];
    if (!s?.title) return;
    loadHighlightClip(s.artist || activeStashItem.artist, s.title, activeStashItem.title, scanRunId, { forceReplace: true, forcePlay: true, strictTrack: true, notifyUser: true, ignoreRunId: true, targetYear: activeStashItem.year });
  };

  function verdictBadgeClass(verdict) {
    if (verdict === 'KEEP') return 'badge-green';
    if (verdict === 'LISTEN') return 'badge-blue';
    return 'badge-red';
  }

  function getTasteRecheckState(item, hasTasteNow = hasTasteData(), latestTs = getLatestTasteProfileTime()) {
    if (!hasTasteNow) {
      return { disabled: true, title: 'Set up your Taste Profile or import a music library first' };
    }
    if (!item || item._tasteError || item.taste_score === null || item.taste_score === undefined) {
      return { disabled: false, title: 'Re-check taste match' };
    }
    const scoredProfileTs = Number(item.taste_profile_ts || item.taste_scored_at || 0);
    if (latestTs <= scoredProfileTs) {
      return { disabled: true, title: 'Up to date — change your music library or Taste Profile to re-check' };
    }
    return { disabled: false, title: 'Your music library or Taste Profile changed — tap to re-check' };
  }
  CC.getTasteRecheckState = getTasteRecheckState;

  function updateInspectorTasteRecheckBtn() {
    const btn = document.getElementById('btnRecheckTaste');
    if (!btn) return;
    if (btn.textContent.includes('⏳')) return;
    const st = getTasteRecheckState(currentInspected);
    btn.disabled = st.disabled;
    btn.title = st.title;
  }

  function applyTasteUI(item, res, myRunId) {
    item.taste_score = res.score;
    item.taste_verdict = res.verdict;
    item.taste_summary = res.summary;
    item.context_note = res.context_note || '';
    item.notable_songs = normalizeNotableList(res.notable_songs, item.artist);
    item.litmus_track = res.litmus_track || item.tracklist?.[0]?.title || '';
    item.litmus_artist = res.litmus_artist || '';
    item.taste_scored_at = Date.now();
    item.taste_profile_ts = getLatestTasteProfileTime();
    item._tasteError = false;

    document.getElementById('tasteScore').innerHTML = `${esc(res.score)}/10 <span class="badge ${verdictBadgeClass(res.verdict)}" style="vertical-align:middle;">${esc(res.verdict)}</span>`;
    document.getElementById('tasteBody').textContent = res.summary || '';

    const cBox = document.getElementById('contextBox');
    if (item.context_note) {
      cBox.classList.remove('hidden');
      cBox.innerHTML = `<strong>📖 Context:</strong> ${esc(item.context_note)}`;
    } else cBox.classList.add('hidden');

    document.getElementById('tasteHits').innerHTML = buildNotableHitsHtml(item, 'scan');
    syncTrackPlayButtons();
    updateInspectorTasteRecheckBtn();

    const previewArtist = resolveLitmusArtist(item);
    if (item.litmus_track) {
      loadHighlightClip(previewArtist, item.litmus_track, item.title, myRunId, { forceReplace: true, forcePlay: cfg.autoPlayHighlight, strictTrack: true, notifyUser: false, targetYear: item.year });
    } else if (item.title) {
      loadHighlightClip(previewArtist, '', item.title, myRunId, { forceReplace: true, forcePlay: cfg.autoPlayHighlight, strictTrack: false, notifyUser: false, targetYear: item.year });
    }
  }

  window.gradeCurrentPhotosOnDemand = async () => {
    if (!currentInspected) return;
    if (!stagedPhotos.length) { toast('Stage photos first to AI grade'); return; }
    if (isDeviceOffline()) {
      toast("📡 You're offline — tap 📥 Save Now, Verify Later to queue this scan locally.", 4600);
      return;
    }
    if (!CC.isAiReady()) { toast('Add your Gemini API Key in Settings first'); guideUserToSetting('gemini'); return; }

    const btn = document.getElementById('btnAiGradeNow');
    const targetItem = currentInspected;
    const myRun = scanRunId;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Grading photos...';
    }
    const labeledImgParts = await buildLabeledGradingImageParts('scan', targetItem);
    const photoCount = labeledImgParts.filter(p => p.inline_data).length || stagedPhotos.length;
    setStatus(`✨ AI grading ${photoCount} labeled photo(s) on ${aiEngineLabel()}...`, true, { cancellable: true });

    const isSealedNow = Boolean(targetItem.is_sealed || isCurrentScanSealed());
    const isSignedNow = Boolean(targetItem.is_signed || isCurrentScanSigned());
    const sealedGradeRule = isSealedNow
      ? (isSignedNow
        ? `\nSIGNED / RESEALED RULE: This item is SIGNED and has shrink-wrap — treat it as Signed / Resealed (NEVER auto-grade media or sleeve as "Mint (M)"). Note signature placement, ink/marker color, and legibility clearly in "condition_note".`
        : `\nFACTORY SEALED RULE: This item is FACTORY SEALED (shrink-wrapped / unopened). Set "media_condition": "Mint (M)" (unopened), grade the outer jacket/case/shrink-wrap HONESTLY for "sleeve_condition" (NEVER auto-assume Mint if there are corner dings, creases, split shrink, or cut-outs!), and include "Sealed — inner media uninspected." in "condition_note".`)
      : '';
    const signedGradeRule = isSignedNow
      ? `\nSIGNED / AUTOGRAPHED RULE: Set "is_signed": true. Note the signature placement, ink/marker color, and legibility in "condition_note" without penalizing the autograph as unwanted writing.`
      : `\nSIGNED / AUTOGRAPHED DETECTION: If you spot a clear handwritten artist autograph/signature on the cover, jacket, insert, booklet, disc, or label, set "is_signed": true, note its placement & legibility in "condition_note", and if also shrink-wrapped treat as Signed / Resealed (NEVER auto-grade as "Mint (M)").`;
    const playbackGradeContext = formatPlaybackContextForPrompt(targetItem);
    const prompt = `You are a strict, conservative Discogs/Goldmine visual grading expert. Inspect EVERY attached labeled photo ([Front], [Back], [Spine], [Label A], [Label B], [Disc], [Extra ...]) closely for every physical flaw on the media, case, sleeve, insert, and spine.

Item: "${targetItem.artist} - ${targetItem.title}" (${targetItem.format || 'Cassette'})
Current playback status: ${playbackGradeContext}${sealedGradeRule}${signedGradeRule}

${GOLDMINE_GRADING_RULES_BLOCK}
- PLAYBACK STATUS CONSISTENCY: If Current playback status is "Plays Clean", reflect that it plays cleanly in "condition_note" (do NOT write "not play-tested") and remember: "Plays Clean" NEVER downgrades a spotless "Near Mint (NM or M-)" disc/tape/record to "Very Good Plus (VG+)".
- List every flaw first in "media_defects" and "sleeve_defects" (including spine cut-out markings: hole punches, drill holes, saw cuts, notched corners, cracked hinges, or stamps).
- Media Condition MUST be one of: ${JSON.stringify(MEDIA_GRADES.filter(g => g !== 'Not Graded'))}
- Sleeve Condition MUST be one of: ${JSON.stringify(SLEEVE_GRADES)}
- If ONLY the bare cassette shell or bare disc is shown (no case, no J-card, no cover insert), set "sleeve_condition": "No Cover". An unfolded/flat cassette J-card IS a valid sleeve/insert — NEVER grade it as "No Cover"!

Return ONLY valid JSON:
{
  "is_signed": true | false,
  "media_defects": ["list every flaw on cassette/disc, or empty array if spotless"],
  "sleeve_defects": ["list every flaw on case/insert/spine including cut-out holes/saw cuts/hinge cracks/stamps, or empty array if spotless or no cover"],
  "media_condition": "exact Discogs media grade from list",
  "sleeve_condition": "exact Discogs sleeve grade from list",
  "condition_note": "blunt, factual, buyer-ready Discogs seller note listing visible flaws across all photos + signature placement/legibility if signed + verbatim text of any notable stamps/stickers/handwriting + 'Visually graded only (not play-tested).' (or 'Sealed — inner media uninspected.' if sealed)"
}`;

    const parts = [{ text: prompt }, ...labeledImgParts];
    try {
      const res = await CC.callAI(parts, 'MEDIUM', { retryLabel: 'AI Visual Grade' });
      if (myRun !== scanRunId || currentInspected !== targetItem) return;

      const finalSigned = Boolean(isSignedNow || res.is_signed === true);
      if (finalSigned) {
        targetItem.is_signed = true;
        scanManualSigned = true;
        const signedChk = document.getElementById('scanSignedChk');
        if (signedChk) signedChk.checked = true;
      }

      let newMedia = normalizeGrade(res.media_condition, MEDIA_GRADES, 'Not Graded');
      const newSleeve = normalizeGrade(res.sleeve_condition, SLEEVE_GRADES, 'Not Graded');
      let newNote = String(res.condition_note || '').trim();
      if (isSealedNow && !finalSigned) {
        newMedia = 'Mint (M)';
        if (!/sealed/i.test(newNote)) {
          newNote = newNote ? `Sealed — inner media uninspected. ${newNote}` : 'Sealed — inner media uninspected.';
        }
      } else if (isSealedNow && finalSigned) {
        if (!/signed|autograph|reseal/i.test(newNote)) {
          newNote = newNote ? `Signed / resealed. ${newNote}` : 'Signed / resealed.';
        }
        if (!/play-tested/i.test(newNote)) newNote = syncPlaybackNoteText(newNote, targetItem.playback_status || 'untested', targetItem.playback_issues || [], targetItem.playback_side || '');
      } else {
        if (finalSigned && !/signed|autograph/i.test(newNote)) {
          newNote = newNote ? `Signed copy. ${newNote}` : 'Signed copy.';
        }
        if (!/play-tested/i.test(newNote)) {
          newNote = syncPlaybackNoteText(newNote, targetItem.playback_status || 'untested', targetItem.playback_issues || [], targetItem.playback_side || '');
        }
      }

      if (targetItem.playback_status === 'issues') {
        const cap = computePlaybackGradeCap(targetItem.playback_issues || []);
        if (cap) newMedia = capMediaGradeByGoldmine(newMedia, cap);
      }

      document.getElementById('gMediaCond').value = newMedia;
      document.getElementById('gSleeveCond').value = newSleeve;
      document.getElementById('gNotes').value = newNote;
      renderPlaybackChecklist('scan', targetItem);

      targetItem.media_condition = newMedia;
      targetItem.sleeve_condition = newSleeve;
      targetItem.condition_note = newNote;
      targetItem._aiGraded = true;
      if (!currentExtracted) currentExtracted = {};
      currentExtracted.is_signed = finalSigned;
      currentExtracted.media_condition = newMedia;
      currentExtracted.sleeve_condition = newSleeve;
      currentExtracted.condition_note = newNote;
      currentExtracted.graded_by_ai = true;

      const hintEl = document.getElementById('aiGradeHint');
      if (hintEl) {
        hintEl.textContent = `✅ AI Graded (${stagedPhotos.length} photo${stagedPhotos.length > 1 ? 's' : ''})`;
        hintEl.className = 'badge badge-purple';
      }
      const vBtnAfter = document.getElementById('btnVoiceRegradeScan');
      if (vBtnAfter && !vBtnAfter.classList.contains('listening')) {
        vBtnAfter.textContent = getVoiceGradeBtnLabel('scan', targetItem);
      }
      setStatus('', false);
      toast(`✨ AI Graded: ${shortGrade(newMedia)} / ${shortGrade(newSleeve)}`, 3400);
    } catch (err) {
      setStatus('', false);
      if (err.name !== 'AbortError') toast('AI Grade error: ' + err.message, 4500);
    } finally {
      if (btn && myRun === scanRunId && currentInspected === targetItem) {
        const gradedNow = Boolean(currentExtracted?.graded_by_ai);
        btn.disabled = false;
        btn.className = gradedNow ? 'btn btn-secondary' : 'btn btn-green';
        btn.textContent = gradedNow ? '✨ Re-Run Visual Grade' : '✨ AI Visual Grade';
      }
    }
  };

  window.gradeStashPhotosOnDemand = async (id) => {
    const numId = Number(id);
    const it = activeStashItem && activeStashItem.id === numId
      ? activeStashItem
      : stashCache.find(x => x.id === numId);
    if (!it) return;
    if (isDeviceOffline()) {
      toast("📡 You're offline — connect to run AI Visual Grade.", 4200);
      return;
    }
    if (!CC.isAiReady()) { toast('Add your Gemini API Key in Settings first'); guideUserToSetting('gemini'); return; }

    const labeledImgParts = await buildLabeledGradingImageParts('stash', it);
    const photoCount = labeledImgParts.filter(p => p.inline_data).length;
    if (!photoCount) {
      toast('No local saved photos available on this item to grade', 3200);
      return;
    }

    const btn = document.getElementById('btnAiGradeStash');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Grading photos...';
    }
    setStatus(`✨ AI grading ${photoCount} saved photo(s) on ${aiEngineLabel()}...`, true, { cancellable: true });

    const isSealedNow = Boolean(it.is_sealed);
    const isSignedNow = Boolean(it.is_signed || document.getElementById('sdSignedChk')?.checked);
    const sealedGradeRule = isSealedNow
      ? (isSignedNow
        ? `\nSIGNED / RESEALED RULE: This item is SIGNED and has shrink-wrap — treat it as Signed / Resealed (NEVER auto-grade media or sleeve as "Mint (M)"). Note signature placement, ink/marker color, and legibility clearly in "condition_note".`
        : `\nFACTORY SEALED RULE: This item is FACTORY SEALED (shrink-wrapped / unopened). Set "media_condition": "Mint (M)" (unopened), grade the outer jacket/case/shrink-wrap HONESTLY for "sleeve_condition" (NEVER auto-assume Mint if there are corner dings, creases, split shrink, or cut-outs!), and include "Sealed — inner media uninspected." in "condition_note".`)
      : '';
    const signedGradeRule = isSignedNow
      ? `\nSIGNED / AUTOGRAPHED RULE: Set "is_signed": true. Note the signature placement, ink/marker color, and legibility in "condition_note" without penalizing the autograph as unwanted writing.`
      : `\nSIGNED / AUTOGRAPHED DETECTION: If you spot a clear handwritten artist autograph/signature on the cover, jacket, insert, booklet, disc, or label, set "is_signed": true, note its placement & legibility in "condition_note", and if also shrink-wrapped treat as Signed / Resealed (NEVER auto-grade as "Mint (M)").`;
    const playbackGradeContext = formatPlaybackContextForPrompt(it);
    const prompt = `You are a strict, conservative Discogs/Goldmine visual grading expert. Inspect EVERY attached labeled photo ([Front], [Back], [Spine], [Extra ...]) closely for every physical flaw on the media, case, sleeve, insert, and spine.

Item: "${it.artist} - ${it.title}" (${it.format || 'Cassette'})
Current playback status: ${playbackGradeContext}${sealedGradeRule}${signedGradeRule}

${GOLDMINE_GRADING_RULES_BLOCK}
- PLAYBACK STATUS CONSISTENCY: If Current playback status is "Plays Clean", reflect that it plays cleanly in "condition_note" (do NOT write "not play-tested") and remember: "Plays Clean" NEVER downgrades a spotless "Near Mint (NM or M-)" disc/tape/record to "Very Good Plus (VG+)".
- List every flaw first in "media_defects" and "sleeve_defects" (including spine cut-out markings: hole punches, drill holes, saw cuts, notched corners, cracked hinges, or stamps).
- Media Condition MUST be one of: ${JSON.stringify(MEDIA_GRADES.filter(g => g !== 'Not Graded'))}
- Sleeve Condition MUST be one of: ${JSON.stringify(SLEEVE_GRADES)}
- If ONLY the bare cassette shell or bare disc is shown (no case, no J-card, no cover insert), set "sleeve_condition": "No Cover". An unfolded/flat cassette J-card IS a valid sleeve/insert — NEVER grade it as "No Cover"!

Return ONLY valid JSON:
{
  "is_signed": true | false,
  "media_defects": ["list every flaw on cassette/disc, or empty array if spotless"],
  "sleeve_defects": ["list every flaw on case/insert/spine including cut-out holes/saw cuts/hinge cracks/stamps, or empty array if spotless or no cover"],
  "media_condition": "exact Discogs media grade from list",
  "sleeve_condition": "exact Discogs sleeve grade from list",
  "condition_note": "blunt, factual, buyer-ready Discogs seller note listing visible flaws across all photos + signature placement/legibility if signed + verbatim text of any notable stamps/stickers/handwriting"
}`;

    const parts = [{ text: prompt }, ...labeledImgParts];
    try {
      const res = await CC.callAI(parts, 'MEDIUM', { retryLabel: 'AI Visual Grade' });
      if (!activeStashItem || activeStashItem.id !== numId || document.getElementById('stashDetailModal')?.classList.contains('hidden')) {
        setStatus('', false);
        return;
      }
      let newMedia = normalizeGrade(res.media_condition, MEDIA_GRADES, it.media_condition || 'Not Graded');
      const newSleeve = normalizeGrade(res.sleeve_condition, SLEEVE_GRADES, it.sleeve_condition || 'Not Graded');
      let newNote = String(res.condition_note || '').trim();
      const finalSigned = Boolean(isSignedNow || res.is_signed === true);
      if (isSealedNow && !finalSigned) {
        newMedia = 'Mint (M)';
        if (!/sealed/i.test(newNote)) {
          newNote = newNote ? `Sealed — inner media uninspected. ${newNote}` : 'Sealed — inner media uninspected.';
        }
      } else {
        if (!/play-tested/i.test(newNote)) {
          newNote = syncPlaybackNoteText(newNote, it.playback_status || 'untested', it.playback_issues || [], it.playback_side || '');
        }
      }
      if (it.playback_status === 'issues') {
        const cap = computePlaybackGradeCap(it.playback_issues || []);
        if (cap) newMedia = capMediaGradeByGoldmine(newMedia, cap);
      }

      const mediaEl = document.getElementById('sdMediaCond');
      const sleeveEl = document.getElementById('sdSleeveCond');
      const notesEl = document.getElementById('sdNotes');
      if (mediaEl) mediaEl.value = newMedia;
      if (sleeveEl) sleeveEl.value = newSleeve;
      if (notesEl) notesEl.value = newNote;
      it.media_condition = newMedia;
      it.sleeve_condition = newSleeve;
      it.condition_note = newNote;
      it._aiGraded = true;
      renderPlaybackChecklist('stash', it);

      const vBtnAfter = document.getElementById('btnVoiceRegradeStash');
      if (vBtnAfter && !vBtnAfter.classList.contains('listening')) {
        vBtnAfter.textContent = getVoiceGradeBtnLabel('stash', it);
      }
      setStatus('', false);
      toast(`✨ AI Graded: ${shortGrade(newMedia)} / ${shortGrade(newSleeve)} — tap Save Grade to persist`, 3800);
    } catch (err) {
      setStatus('', false);
      if (err.name !== 'AbortError') toast('AI Grade error: ' + err.message, 4500);
    } finally {
      if (btn && activeStashItem?.id === numId) {
        const gradedNow = Boolean(it._aiGraded);
        btn.disabled = false;
        btn.className = gradedNow ? 'btn btn-secondary btn-sm' : 'btn btn-green btn-sm';
        btn.textContent = gradedNow ? '✨ Re-Run Visual Grade' : '✨ AI Visual Grade';
      }
    }
  };

  window.retryCurrentTaste = () => {
    if (!currentInspected) return;
    document.getElementById('tasteScore').textContent = '...';
    document.getElementById('tasteBody').textContent = 'Retrying Taste analysis...';
    runTasteAnalysis(currentInspected, scanRunId, inspectSeq);
  };

  window.recheckCurrentTaste = async () => {
    if (!currentInspected) return;
    const gate = getTasteRecheckState(currentInspected);
    if (gate.disabled) {
      updateInspectorTasteRecheckBtn();
      return;
    }
    const item = currentInspected;
    item._tasteError = false;
    const cacheKey = `${norm(item.artist)}|${norm(item.title)}|${TASTE_CACHE_VER}`;
    tasteCache.delete(cacheKey);
    const localMatch = checkLocalSpotify(item);
    item.spotify_matches = localMatch;
    const tlEl = document.getElementById('inspTracklist');
    if (tlEl) {
      tlEl.innerHTML = buildTracklistHtml(item.tracklist || [], localMatch.matchedTracks, 'scan', item.artist, localMatch.altMatchedTracks);
      syncTrackPlayButtons();
    }
    const badgeEl = document.getElementById('tasteLocalBadges');
    if (badgeEl) {
      badgeEl.innerHTML = hasTasteData() ? buildSpotifyHowYouKnowHtml(item, localMatch, false) : '';
    }
    const btn = document.getElementById('btnRecheckTaste');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Checking...'; }
    document.getElementById('tasteScore').textContent = '...';
    document.getElementById('tasteBody').textContent = 'Re-checking Taste & Context...';
    try {
      await runTasteAnalysis(item, scanRunId, inspectSeq);
    } finally {
      if (btn) btn.textContent = '🔄 Re-check';
      updateInspectorTasteRecheckBtn();
    }
  };

  // Zero-data-loss migration: folds any legacy softSpots text cleanly into unified tasteDna
  function migrateLegacySoftSpots(profile) {
    if (!profile || typeof profile !== 'object') return false;
    const legacy = String(profile.softSpots || '').trim();
    if (!legacy) return false;
    const existing = String(profile.tasteDna || '').trim();
    if (!existing) {
      profile.tasteDna = `Niche Pockets & Soft Spots:\n${legacy}`;
    } else if (!existing.toLowerCase().includes(legacy.toLowerCase())) {
      profile.tasteDna = `${existing}\n\nNiche Pockets & Soft Spots:\n${legacy}`;
    }
    profile.softSpots = '';
    profile.dnaUpdatedAt = Math.max(Number(profile.dnaUpdatedAt || 0), Date.now());
    return true;
  }
  CC.migrateLegacySoftSpots = migrateLegacySoftSpots;

  // Shared DRY Taste prompt builder used by runTasteAnalysis, recalibrateSingleStashItem, and recalibrateStashBatch
  function hasTasteData() {
    return Boolean(
      (spotifyProfile?.totalTracks > 0) ||
      (spotifyProfile?.totalArtists > 0) ||
      String(spotifyProfile?.tasteDna || '').trim()
    );
  }

  window.openTasteSettings = () => {
    guideUserToSetting('taste');
  };

  function buildTasteEvaluationPrompt(itemsOrSingle, opts = {}) {
    const isBatch = Array.isArray(itemsOrSingle);
    const rawDna = String(spotifyProfile?.tasteDna || '').trim();
    const hasImportedLib = Boolean((spotifyProfile?.totalArtists > 0) || (spotifyProfile?.totalTracks > 0));
    const dna = rawDna || (hasImportedLib
      ? 'NONE — The user has NOT written a Taste Profile yet. Refer ONLY to their imported music library (artists, tracks, genres, era, and sonic fingerprint). NEVER say "your taste profile embraces..." or invent written preferences.'
      : 'No written Taste Profile yet.');
    const fpObj = spotifyProfile?.tasteFingerprint || (spotifyProfile?.importedSources?.length ? CC.computeLibraryTasteFingerprint(spotifyProfile) : null);
    const compactFp = CC.formatTasteFingerprintForPrompt(fpObj, true);
    const fpBlock = compactFp ? `\nLibrary Statistical Fingerprint (Enabled Services):\n${compactFp}\n` : '';
    const noProfileRule = (!rawDna && hasImportedLib)
      ? `\n4. NO WRITTEN TASTE PROFILE YET: Because the user has NOT written a Taste Profile yet, base your evaluation strictly on their imported music library matches and Library Statistical Fingerprint. Refer to "your imported music library" / "your playlists" — NEVER refer to a written "Taste Profile".`
      : '';
    const hardRules = `HARD RULES:
0. PRIORITY #1 — ON-RELEASE LIKED SONGS: If 1 or more of the user's exact/remaster Liked Songs (or Top Tracks) is literally on this physical release's tracklist, treat that as the #1 highest-priority KEEP signal (strong 9–10 KEEP when it aligns with their taste/favorite artists, or solid 7–8+ KEEP even on compilations) and explicitly name the matched on-release Liked Song(s) in "summary"! (Note: alt-version matches like live/acoustic/remix are a helpful positive signal, slightly softer than exact studio matches.)
1. PROVENANCE & DEPTH WEIGHTING (LIKED SONGS & CORE FAVORITES > FAMILIAR / SAVED ALBUMS > 1-OFF / PLAYLIST-ONLY):
   - Liked Songs, Core Favorites (>=10 songs), Saved Albums, and Followed Artists are STRONG personal favorites — boost the score and NEVER dismiss them as outside the user's taste!
   - 1-off discoveries & Playlist-Only matches (0 Liked Songs / 0 Saved Albums) indicate CASUAL familiarity, NOT a core obsession. State this honestly in "summary" and judge the album fairly against the Taste Profile & Sonic/Genre/Era Fingerprint instead of inflating it to an automatic 9–10.
   - For UNFAMILIAR artists, use the Library Statistical Fingerprint (genres, niche pockets, era curve, popularity lean, sonic energy/mood/tempo) so artists matching the user's exact sonic/genre/era sweet spot score accurately!
2. NICHE POCKETS & GUILTY PLEASURES EQUAL WEIGHT: Treat ANY secondary genre, guilty pleasure, soundtrack, or niche pocket mentioned anywhere in the user's Taste Profile or Niche Genre Pockets with EQUAL first-class weight to their main genres so smaller favorite pockets are NEVER averaged out.
3. LIVE-ALBUM ACCURACY: Whenever "is_live_album" is true, NEVER refer to tracks on this live album as "studio cuts" or "studio recordings" — describe them accurately as live performances.${noProfileRule}
Verdict rules: "KEEP" if score >= 7, "LISTEN" if 5-6, "SELL / SKIP" if <= 4.`;

    if (isBatch) {
      const payload = itemsOrSingle.map(({ it, lm }, idx) => ({
        idx,
        artist: it.artist,
        title: it.title,
        year: it.year || '',
        format: it.format || '',
        is_live_album: CC.isLiveRelease(it),
        genres: (it.genres || []).slice(0, 6),
        sample_tracks: (it.tracklist || []).slice(0, 24).map(t => t.artist ? `${t.artist} - ${t.title}` : t.title),
        liked_songs_literally_on_this_release: (lm.albumTrackHits || []).filter(h => (h.liked || h.top) && h.matchQuality !== 'alt_version').map(h => h.artist ? `${h.artist} - ${h.title}` : h.title),
        alt_version_liked_songs_on_release: (lm.albumTrackHits || []).filter(h => (h.liked || h.top) && h.matchQuality === 'alt_version').map(h => h.artist ? `${h.artist} - ${h.title}` : h.title),
        liked_artists_in_library: lm.hasProvenance ? lm.likedArtistDetails : (lm.details !== 'None' ? [lm.details] : []),
        liked_tracks_in_library: lm.hasProvenance ? lm.likedTrackMatches : lm.matchedTracks,
        playlist_only_artists: lm.hasProvenance ? lm.playlistOnlyArtistDetails : [],
        playlist_only_tracks: lm.hasProvenance ? lm.playlistOnlyTrackMatches : []
      }));
      return `Batch-recalibrate personal taste scores for these ${payload.length} saved music releases based on the user's Taste Profile, statistical library fingerprint, and exact local music library matches. Speak directly to "you".

User's Taste Profile:
${dna}
${fpBlock}
${hardRules}
4. Evaluate BOTH the specific album/release (era, genre, studio vs live album vs compilation) AND the artist.
5. For each release, provide brief musical/pop-culture context ("context_note", 1 short sentence or ""), the best preview track ("litmus_track" & "litmus_artist"), and up to 4 standout/recognizable songs in "notable_songs" (or [] if none).

Releases:
${JSON.stringify(payload)}

Return ONLY valid JSON:
{
  "scores": [
    {
      "idx": number,
      "score": 1 to 10 integer,
      "verdict": "KEEP" | "LISTEN" | "SELL / SKIP",
      "summary": "1-2 punchy sentences speaking to 'you'",
      "context_note": "1 short neutral sentence of album/pop-culture context, or empty string",
      "litmus_track": "exact song title from sample_tracks (WITHOUT artist prefix) of the best preview track, or empty string",
      "litmus_artist": "performing artist of litmus_track",
      "notable_songs": [
        { "artist": "performing artist", "title": "exact song title", "reason": "short 5-10 word reason it stands out" }
      ]
    }
  ]
}`;
    }

    const item = itemsOrSingle;
    const isLiveAlbum = CC.isLiveRelease(item);
    const sm = opts.localMatch || item.spotify_matches || {};
    const tracksStr = (item.tracklist || []).map(t => t.artist ? `${t.artist} - ${t.title}` : t.title).join('; ');
    const onReleaseLiked = (sm.albumTrackHits || []).filter(h => (h.liked || h.top) && h.matchQuality !== 'alt_version').map(h => h.artist ? `${h.artist} - ${h.title}` : h.title);
    const onReleaseAlt = (sm.albumTrackHits || []).filter(h => (h.liked || h.top) && h.matchQuality === 'alt_version').map(h => h.artist ? `${h.artist} - ${h.title}` : h.title);
    const spEvidenceBlock = sm.hasProvenance
      ? `- PRIORITY #1 EXACT/REMASTER LIKED / TOP SONGS ON THIS RELEASE: ${onReleaseLiked.join(', ') || 'None'}
- ALT-VERSION LIKED / TOP SONGS ON THIS RELEASE: ${onReleaseAlt.join(', ') || 'None'}
- HIGH-WEIGHT Liked / Core / Saved-Album Artists: ${(sm.likedArtistDetails || []).join('; ') || 'None'}
- HIGH-WEIGHT Liked / Saved-Album Songs: ${(sm.likedTrackMatches || []).join(', ') || 'None'}
- CASUAL Playlist-Only Artists (0 Liked Songs): ${(sm.playlistOnlyArtistDetails || []).join('; ') || 'None'}
- CASUAL Playlist-Only Songs (0 Liked Songs): ${(sm.playlistOnlyTrackMatches || []).join(', ') || 'None'}`
      : `- Matching Artists in Library: ${sm.details || 'None'}
- Exact / Matching Songs Already in Library: ${(sm.matchedTracks || []).join(', ') || 'None'}`;

    return `Evaluate this physical music release strictly against the user's musical taste profile and provide brief musical/pop-culture context. Speak directly to "you".

Release: "${item.artist} - ${item.title}" (${item.year || '?'}, ${item.format}, is_live_album: ${isLiveAlbum}, Genres: ${(item.genres || []).join(', ') || 'unknown'}).
Full Tracklist: ${tracksStr || 'Unknown'}.
Exact Local Matches Across ALL ${spotifyProfile?.totalTracks || 0} Enabled Library Tracks / ${spotifyProfile?.totalArtists || 0} Artists:
${spEvidenceBlock}

User's Taste Profile:
${dna}
${fpBlock}
${hardRules}

Return ONLY valid JSON:
{
  "score": 1 to 10 integer,
  "verdict": "KEEP" | "LISTEN" | "SELL / SKIP",
  "summary": "1-2 punchy sentences speaking directly to 'you' explaining why you will or won't enjoy this, referencing specific on-release Liked Songs, library hits, or Taste Profile traits.",
  "context_note": "1-2 neutral sentences of useful context (plain description, no hype). Empty string if obscure/unremarkable.",
  "litmus_track": "exact song title from Full Tracklist (WITHOUT artist prefix) of the single best/most representative track to preview",
  "litmus_artist": "performing artist of litmus_track",
  "notable_songs": [
    { "artist": "performing artist", "title": "exact song title from Tracklist", "reason": "short 6-12 word reason it stands out" }
  ]
}
Include up to 6 genuinely recognizable songs in notable_songs (or empty array if none).`;
  }

  function parseValidTasteResult(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const sRaw = raw.score;
    if (sRaw === null || sRaw === undefined || typeof sRaw === 'boolean') return null;
    if (typeof sRaw === 'string' && !/^\s*\d+(?:\.\d+)?\s*$/.test(sRaw)) return null;
    const num = Number(sRaw);
    if (!Number.isFinite(num) || num < 1 || num > 10) return null;
    const score = Math.round(num);
    if (score < 1 || score > 10) return null;
    const verdict = ['KEEP', 'LISTEN', 'SELL / SKIP'].includes(raw.verdict)
      ? raw.verdict
      : (score >= 7 ? 'KEEP' : score >= 5 ? 'LISTEN' : 'SELL / SKIP');
    return {
      score,
      verdict,
      summary: typeof raw.summary === 'string' ? raw.summary.trim() : '',
      context_note: (raw.context_note !== undefined && raw.context_note !== null) ? String(raw.context_note).trim() : undefined,
      notable_songs: Array.isArray(raw.notable_songs) ? raw.notable_songs : undefined,
      litmus_track: typeof raw.litmus_track === 'string' ? raw.litmus_track.trim() : '',
      litmus_artist: (raw.litmus_artist !== undefined && raw.litmus_artist !== null) ? String(raw.litmus_artist).trim() : undefined
    };
  }

  function getPressingFingerprint(rec) {
    return {
      discogs_id: Number(rec?.discogs_id || 0),
      artist: norm(rec?.artist || ''),
      title: norm(rec?.title || ''),
      format: norm(rec?.format || '')
    };
  }

  function pressingFingerprintsMatch(a, b) {
    return Boolean(a && b &&
      a.discogs_id === b.discogs_id &&
      a.artist === b.artist &&
      a.title === b.title &&
      a.format === b.format);
  }

  async function runTasteAnalysis(item, myRunId, myInspectSeq = inspectSeq) {
    if (!CC.isAiReady()) {
      document.getElementById('tasteScore').innerHTML = `<span style="color:var(--muted);">—/10</span>`;
      document.getElementById('tasteBody').textContent = 'Add your Gemini API Key in Settings to enable Taste & Context.';
      updateInspectorTasteRecheckBtn();
      return;
    }

    // Skip fake 6/10 Taste score when user has neither a Taste Profile nor an imported music library yet (still load 30s audio preview!)
    if (!hasTasteData()) {
      document.getElementById('tasteScore').innerHTML = `<span style="color:var(--muted);">—/10</span>`;
      const localBadgesEl = document.getElementById('tasteLocalBadges');
      if (localBadgesEl) localBadgesEl.innerHTML = '';
      document.getElementById('tasteBody').innerHTML = `
        <div style="margin-bottom:8px;">Set up your Taste Profile or import your music library (.zip/.csv) in Settings to unlock personalized scores &amp; artist matches.</div>
        <button type="button" class="btn btn-secondary btn-sm" onclick="openTasteSettings()">⚙️ Set Up Taste</button>
      `;
      document.getElementById('contextBox').classList.add('hidden');
      document.getElementById('tasteHits').innerHTML = '';
      updateInspectorTasteRecheckBtn();
      const firstTrack = item.tracklist?.[0];
      const previewTrack = firstTrack?.title || '';
      const previewArtist = firstTrack?.artist || item.artist || '';
      if (previewTrack) {
        loadHighlightClip(previewArtist, previewTrack, item.title, myRunId, {
          forceReplace: true,
          forcePlay: cfg.autoPlayHighlight,
          strictTrack: true,
          notifyUser: false,
          targetYear: item.year,
          isLiveAlbum: CC.isLiveRelease(item)
        });
      } else if (item.title) {
        loadHighlightClip(item.artist, '', item.title, myRunId, {
          forceReplace: true,
          forcePlay: cfg.autoPlayHighlight,
          strictTrack: false,
          notifyUser: false,
          targetYear: item.year,
          isLiveAlbum: CC.isLiveRelease(item)
        });
      }
      return;
    }

    const cacheKey = `${norm(item.artist)}|${norm(item.title)}|${TASTE_CACHE_VER}`;
    if (tasteCache.has(cacheKey)) {
      if (myRunId !== scanRunId || myInspectSeq !== inspectSeq || currentInspected !== item) return;
      applyTasteUI(item, tasteCache.get(cacheKey), myRunId);
      return;
    }

    const prompt = buildTasteEvaluationPrompt(item, { localMatch: item.spotify_matches });

    try {
      const res = await CC.callAI([{ text: prompt }], null, {
        retryLabel: 'Taste Check',
        validate: (r) => Boolean(parseValidTasteResult(r))
      });
      const valid = parseValidTasteResult(res);
      if (!valid) throw new Error('Invalid AI taste score returned');
      const normalizedRes = { ...res, score: valid.score, verdict: valid.verdict };
      setStatus('', false);
      tasteCache.set(cacheKey, normalizedRes);
      if (myRunId !== scanRunId || myInspectSeq !== inspectSeq || currentInspected !== item) return;
      applyTasteUI(item, normalizedRes, myRunId);
    } catch (err) {
      setStatus('', false);
      if (myRunId !== scanRunId || myInspectSeq !== inspectSeq || currentInspected !== item) return;
      item._tasteError = true;
      document.getElementById('tasteScore').textContent = '⚠️';
      document.getElementById('tasteBody').innerHTML = `
        <div style="margin-bottom:8px; color:var(--yellow-text);">${esc(err.name === 'AbortError' ? 'Cancelled.' : err.message)}</div>
        <button type="button" class="btn btn-secondary btn-sm" onclick="retryCurrentTaste()">🔄 Retry Taste Check</button>
      `;
      updateInspectorTasteRecheckBtn();
    }
  }

  // ==================== MUSIC LIBRARY -> TASTE PROFILE AUTO-DRAFTER, ANTI-DOUBLE-EXPAND & AUTO-SAVE ====================
  function updateTasteExpandButtons() {
    const origin = spotifyProfile?.tasteProfileOrigin || 'manual';
    const hasSeed = Boolean(String(spotifyProfile?.tasteManualSeed || '').trim());
    const pairs = [
      { expId: 'btnExpandTaste', rawId: 'btnEditRawTaste' },
      { expId: 'obBtnExpandTaste', rawId: 'obBtnEditRawTaste' }
    ];
    for (const { expId, rawId } of pairs) {
      const expBtn = document.getElementById(expId);
      const rawBtn = document.getElementById(rawId);
      if (expBtn) {
        if (origin === 'ai_expanded') {
          expBtn.disabled = true;
          expBtn.textContent = '✅ AI-Expanded Profile';
        } else if (origin === 'ai_drafted') {
          expBtn.disabled = true;
          expBtn.textContent = '✅ Auto-Drafted from Library';
        } else {
          expBtn.disabled = false;
          expBtn.textContent = '✨ Expand with AI';
        }
      }
      if (rawBtn) {
        rawBtn.classList.toggle('hidden', !(origin === 'ai_expanded' && hasSeed));
      }
    }
  }

  function setAutoSaveIndicator(elId, text, isSaving = false) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('is-saving', Boolean(isSaving));
  }

  function getActiveLibraryDraftSig(profile) {
    const p = profile || spotifyProfile;
    if (!p || typeof p !== 'object') return '';
    const svcSettings = (p.serviceSettings && typeof p.serviceSettings === 'object') ? p.serviceSettings : {};
    const enabledSources = (Array.isArray(p.importedSources) ? p.importedSources : [])
      .filter(s => s && s.sourceId && s.enabled !== false && svcSettings[s.serviceId]?.enabled !== false)
      .map(s => `${s.sourceId}|${s.enabled !== false ? 1 : 0}|${Number(s.itemCount ?? s.items?.length ?? 0)}|${Number(s.updatedAt || 0)}`)
      .sort()
      .join(';');
    return `${Number(p.totalTracks || 0)}:${Number(p.totalArtists || 0)}:${enabledSources}`;
  }
  CC.getActiveLibraryDraftSig = getActiveLibraryDraftSig;

  function syncAutoDraftButtonsState(liveDnaOverride = null) {
    const prof = ensureLibraryProfile();
    const totalArtists = Number(prof.totalArtists || 0);
    const totalTracks = Number(prof.totalTracks || 0);
    const enabledSvcCount = Number(prof.enabledServiceCount || 0);
    const enabledBucketCount = Number(prof.enabledBucketCount || 0);
    const canDraft = Boolean(enabledBucketCount > 0 && (totalTracks > 0 || totalArtists > 0));

    let dnaText = '';
    if (typeof liveDnaOverride === 'string') {
      dnaText = liveDnaOverride.trim();
    } else {
      const obEl = document.getElementById('obTasteDna');
      const cfgEl = document.getElementById('cfgTasteDna');
      const obModalOpen = Boolean(document.getElementById('onboardingModal') && !document.getElementById('onboardingModal').classList.contains('hidden'));
      const rawDomVal = obModalOpen ? (obEl?.value ?? cfgEl?.value) : (cfgEl?.value ?? obEl?.value);
      dnaText = String(rawDomVal !== undefined && rawDomVal !== '' ? rawDomVal : (prof.tasteDna || '')).trim();
    }

    const currentSig = canDraft ? getActiveLibraryDraftSig(prof) : '';
    const draftedSig = String(prof.dnaDraftedLibrarySig || '');
    const isUpToDate = Boolean(canDraft && dnaText && draftedSig && currentSig === draftedSig);
    const isUpdatedLib = Boolean(canDraft && dnaText && draftedSig && currentSig !== draftedSig);

    const btnDraft = document.getElementById('btnAnalyzeDna');
    const btnDraftTitle = document.getElementById('btnAnalyzeDnaTitle') || btnDraft?.firstElementChild || null;
    const btnDraftSub = document.getElementById('btnAnalyzeDnaSub');
    const obDraftBtn = document.getElementById('obBtnAutoDraft');

    if (isDraftingTasteNow) {
      if (btnDraft) btnDraft.disabled = true;
      if (btnDraftTitle) btnDraftTitle.textContent = '⏳ Drafting Profile...';
      if (btnDraftSub) btnDraftSub.textContent = 'Analyzing your enabled music libraries...';
      if (obDraftBtn) {
        obDraftBtn.classList.toggle('hidden', !canDraft);
        obDraftBtn.disabled = true;
        obDraftBtn.textContent = '⏳ Drafting Profile...';
      }
      return;
    }

    if (btnDraft) {
      btnDraft.disabled = !canDraft || isUpToDate;
      btnDraft.title = isUpToDate ? 'Upload more music or toggle playlists to re-draft' : '';
    }
    if (btnDraftTitle) {
      btnDraftTitle.textContent = !canDraft
        ? '🧠 Auto-Draft Profile from Music Library'
        : isUpToDate
          ? '✅ Auto-Drafted from Music Library'
          : isUpdatedLib
            ? '🧠 Re-Draft Profile from Updated Library'
            : '🧠 Auto-Draft Profile from Music Library';
    }
    if (btnDraftSub) {
      btnDraftSub.textContent = !canDraft
        ? 'Import a .zip or .csv above to enable'
        : isUpToDate
          ? 'Up to date — upload more music or change playlists to re-draft'
          : isUpdatedLib
            ? `Drafts from ${enabledSvcCount} enabled service${enabledSvcCount === 1 ? '' : 's'} · ${totalTracks.toLocaleString()} tracks · ${totalArtists.toLocaleString()} artists`
            : `Drafts from ${enabledSvcCount} enabled service${enabledSvcCount === 1 ? '' : 's'} · ${totalTracks.toLocaleString()} tracks`;
    }

    if (obDraftBtn) {
      obDraftBtn.classList.toggle('hidden', !canDraft);
      obDraftBtn.disabled = !canDraft || isUpToDate;
      obDraftBtn.title = isUpToDate ? 'Upload more music or toggle playlists to re-draft' : '';
      obDraftBtn.textContent = !canDraft
        ? '🧠 Auto-Draft Profile from Imported Tracks'
        : isUpToDate
          ? '✅ Auto-Drafted from Library'
          : isUpdatedLib
            ? '🧠 Re-Draft Profile (Library Updated)'
            : `🧠 Auto-Draft Profile from Imported Tracks (${totalTracks.toLocaleString()} tracks)`;
    }
  }

  window.onTasteDnaInput = (source = 'settings') => {
    const srcId = source === 'onboarding' ? 'obTasteDna' : 'cfgTasteDna';
    const otherId = source === 'onboarding' ? 'cfgTasteDna' : 'obTasteDna';
    const val = (document.getElementById(srcId)?.value || '');
    const trimmed = val.trim();
    const otherEl = document.getElementById(otherId);
    if (otherEl && otherEl.value !== val) otherEl.value = val;

    if (spotifyProfile && spotifyProfile.tasteProfileOrigin && spotifyProfile.tasteProfileOrigin !== 'manual') {
      const savedAiText = String(spotifyProfile.tasteDna || '').trim();
      if (!trimmed || (trimmed.length < 350 && trimmed !== savedAiText)) {
        spotifyProfile.tasteProfileOrigin = 'manual';
        updateTasteExpandButtons();
      }
    }
    syncAutoDraftButtonsState(val);

    if (source === 'settings') {
      setAutoSaveIndicator('tasteSaveState', 'Saving...', true);
      clearTimeout(tasteAutoSaveTimer);
      tasteAutoSaveTimer = setTimeout(() => {
        flushTasteDnaAutoSave();
      }, 650);
    }
  };

  window.flushTasteDnaAutoSave = async () => {
    clearTimeout(tasteAutoSaveTimer);
    const val = (document.getElementById('cfgTasteDna')?.value || '').trim();
    const prev = String(spotifyProfile?.tasteDna || '').trim();
    if (val === prev && spotifyProfile) {
      setAutoSaveIndicator('tasteSaveState', val ? '✓ Auto-saved' : '');
      return;
    }
    await saveTasteDnaManual(true);
    setAutoSaveIndicator('tasteSaveState', val ? '✓ Auto-saved' : '');
  };

  window.restoreRawTasteNotes = async (source = 'settings') => {
    if (!spotifyProfile?.tasteManualSeed) return;
    const rawSeed = spotifyProfile.tasteManualSeed;
    const cfgDna = document.getElementById('cfgTasteDna');
    const obDna = document.getElementById('obTasteDna');
    if (cfgDna) cfgDna.value = rawSeed;
    if (obDna) obDna.value = rawSeed;
    spotifyProfile.tasteProfileOrigin = 'manual';
    spotifyProfile.tasteDna = rawSeed;
    await saveTasteDnaManual(true);
    updateTasteExpandButtons();
    setAutoSaveIndicator('tasteSaveState', '✓ Auto-saved');
    const stEl = source === 'onboarding' ? document.getElementById('obManualStatus') : null;
    if (stEl) { stEl.style.color = 'var(--muted)'; stEl.textContent = 'Restored your raw notes — edit and re-expand anytime.'; }
    toast('↩️ Restored raw notes — ready to edit or re-expand');
  };

  window.analyzeFullSpotifyDNA = async (opts = {}) => {
    const { suppressAutoSync = false } = (opts && typeof opts === 'object') ? opts : {};
    if (!CC.isAiReady()) { toast('Add your Gemini API Key in Settings first'); guideUserToSetting('gemini'); return false; }
    if (spotifyProfile) {
      spotifyProfile = CC.rebuildMusicLibraryIndex(spotifyProfile);
    }
    if (!spotifyProfile || !(spotifyProfile.totalArtists > 0)) {
      toast('Import & enable at least one music library (.zip or .csv) first');
      return false;
    }

    isDraftingTasteNow = true;
    syncAutoDraftButtonsState();

    try {
      const fp = spotifyProfile.tasteFingerprint || CC.computeLibraryTasteFingerprint(spotifyProfile);
      const fpText = CC.formatTasteFingerprintForPrompt(fp, false) || 'No extended audio metadata available.';
      const artistsList = Object.values(spotifyProfile.allArtists || {})
        .sort((a, b) => (b.uniqueTrackCount || b.count || 0) - (a.uniqueTrackCount || a.count || 0));

      const playlistsText = (spotifyProfile.playlistSummaries || [])
        .slice(0, 45)
        .map(p => `${p.name} [${p.serviceName || p.serviceId}] (${p.count})`)
        .join(', ') || 'None';

      // Token-efficient, data-backed artist summary: top 120 core/regular artists + representative niche/discovery sample
      const coreAndRegular = artistsList.slice(0, 120).map(a => {
        const sampleTr = Array.isArray(a.tracks) && a.tracks.length ? `: ${a.tracks.slice(0, 5).join(' | ')}` : '';
        const gTag = Array.isArray(a.genres) && a.genres.length ? ` {${a.genres.slice(0, 3).join(', ')}}` : '';
        return `${a.name} [${a.depthTier || `${a.uniqueTrackCount || 1} songs`}]${gTag}${sampleTr}`;
      });
      const longTailSample = artistsList.slice(120, 260).map(a => {
        const gTag = Array.isArray(a.genres) && a.genres.length ? ` (${a.genres[0]})` : '';
        return `${a.name}${gTag}`;
      });

      setStatus(`🧠 Drafting Taste Profile from ${spotifyProfile.enabledServiceCount || 1} service(s) · ${spotifyProfile.totalTracks.toLocaleString()} tracks...`, true, { cancellable: true });

      const prompt = `You are a sharp musicologist building a permanent, hyper-accurate "Taste Profile" for a physical media collector from their enabled music libraries & statistical Exportify taste fingerprint.

LIBRARY OVERVIEW: ${spotifyProfile.enabledServiceCount || 1} enabled service(s) · ${spotifyProfile.totalArtists.toLocaleString()} unique artists · ${spotifyProfile.totalTracks.toLocaleString()} unique tracks · ${spotifyProfile.totalPlaylists || 0} enabled playlists/buckets.

STATISTICAL TASTE FINGERPRINT:
${fpText}

ENABLED PLAYLISTS & BUCKETS:
${playlistsText}

TOP ARTISTS (WITH DEPTH TIERS & SAMPLE TRACKS):
${coreAndRegular.join('\n')}
${longTailSample.length ? `\nLONG-TAIL / DISCOVERY ARTISTS SAMPLE:\n${longTailSample.join(', ')}` : ''}

Write a dense, super-specific ~400-word Taste Profile dossier with these exact 4 numbered sections (plain text, no markdown asterisks or bold formatting):
1. CORE OBSESSIONS: Primary genres, sub-genres, Core Favorite artists, and exact sonic traits (incorporating energy, mood/valence, danceability, tempo, acousticness/instrumentalness, and key bias when present).
2. SECONDARY & NICHE POCKETS: Distinct niche/long-tail genres, guilty pleasures, soundtracks, and smaller playlist pockets so we NEVER underrate a release that fits an obscure corner of their taste.
3. ERA, POPULARITY & PRODUCTION SWEET SPOTS: Favorite decades/peak years, underground vs. mainstream lean, and production aesthetics.
4. CLEAR BLIND SPOTS / LIKELY SKIPS: Genres/styles noticeably absent or rare in the library (NEVER list anything present in their library or niche genres as a blind spot).`;

      const finalDna = (await CC.callAI([{ text: prompt }], 'MEDIUM', { expectJSON: false, retryLabel: 'Taste Profile Draft' })).trim();
      if (!finalDna) throw new Error('Empty Taste Profile response from Gemini');

      const draftedSig = getActiveLibraryDraftSig(spotifyProfile);
      const updRes = await CC.updateMusicProfile((prof, { now }) => {
        prof.tasteDna = finalDna;
        prof.tasteProfileOrigin = 'ai_drafted';
        prof.tasteManualSeed = '';
        prof.dnaDraftedLibrarySig = draftedSig;
        prof.softSpots = '';
        prof.dnaUpdatedAt = now;
        return prof;
      }, { rebuildLibrary: false, markLibraryPending: false, queueTasteOp: true });
      spotifyProfile = updRes.profile;
      tasteCache.clear();
      const cfgDna = document.getElementById('cfgTasteDna');
      if (cfgDna) cfgDna.value = finalDna;
      const obDna = document.getElementById('obTasteDna');
      if (obDna) obDna.value = finalDna;
      isDraftingTasteNow = false;
      setAutoSaveIndicator('tasteSaveState', '✓ Auto-saved');
      updateSpotifyUI();
      setStatus('', false);
      updateCloudUI();
      if (!suppressAutoSync) scheduleGoogleAutoSync();
      toast(`🧠 Taste Profile drafted from ${spotifyProfile.totalArtists.toLocaleString()} artists & ${spotifyProfile.totalTracks.toLocaleString()} tracks!`, 4200);
      return true;
    } catch (err) {
      isDraftingTasteNow = false;
      setStatus('', false);
      if (err.name !== 'AbortError') toast('Taste Profile error: ' + err.message, 4500);
      return false;
    } finally {
      isDraftingTasteNow = false;
      updateSpotifyUI();
    }
  };

  window.expandTasteProfileWithAI = async (source = 'settings') => {
    const isOnboarding = source === 'onboarding';
    const btnId = isOnboarding ? 'obBtnExpandTaste' : 'btnExpandTaste';
    const srcEl = document.getElementById(isOnboarding ? 'obTasteDna' : 'cfgTasteDna');
    const stEl = isOnboarding ? document.getElementById('obManualStatus') : null;

    // Anti-double-expand guard
    const curOrigin = spotifyProfile?.tasteProfileOrigin || 'manual';
    if (curOrigin === 'ai_expanded' || curOrigin === 'ai_drafted') {
      toast('Profile is already AI-generated — tap Edit Raw Notes or enter fresh short notes first.', 3600);
      updateTasteExpandButtons();
      return false;
    }

    return runButtonGuarded(btnId, '⏳ Expanding...', async () => {
      if (!CC.isAiReady()) {
        toast('Add your Gemini API Key in Settings first');
        if (!isOnboarding) guideUserToSetting('gemini');
        return false;
      }
      const rawInput = (srcEl?.value || '').trim();
      if (!rawInput) {
        if (stEl) { stEl.style.color = 'var(--red)'; stEl.textContent = '❌ Type a few favorite bands, genres, or vibes first.'; }
        toast('Type a few favorite bands, genres, or vibes first');
        return false;
      }
      if (stEl) { stEl.style.color = 'var(--muted)'; stEl.textContent = 'Expanding your Taste Profile with Gemini...'; }
      setStatus('✨ Expanding Taste Profile with Gemini...', true, { cancellable: true });
      try {
        const prompt = `You are a sharp musicologist helping a physical media collector turn brief, casual taste notes into a crisp, high-signal Taste Profile (~220–280 words, plain text, no markdown asterisks or bold formatting).

USER'S NOTES:
${rawInput}

Expand this cleanly into these exact 4 numbered sections while staying 100% faithful to what the user actually enjoys (preserve every band, genre, niche pocket, guilty pleasure, and dislike they mentioned, and infer closely adjacent sonic traits/eras without inventing unrelated genres):
1. CORE OBSESSIONS: Main genres, artists, and sonic traits they love.
2. SECONDARY & NICHE POCKETS: Smaller favorite scenes, guilty pleasures, soundtracks, or adjacent vibes worth equal excitement.
3. ERA & SOUND SWEET SPOTS: Favorite decades, production textures, and instrumentation.
4. LIKELY SKIPS: Explicit dislikes or styles clearly outside their lane.`;

        const expanded = (await CC.callAI([{ text: prompt }], null, { expectJSON: false, retryLabel: 'Expand Taste Profile' })).trim();
        if (!expanded) throw new Error('Empty response from Gemini');

        if (!spotifyProfile) spotifyProfile = CC.normalizeMusicLibraryProfile(null);
        spotifyProfile.tasteManualSeed = rawInput;
        spotifyProfile.tasteProfileOrigin = 'ai_expanded';

        const cfgDna = document.getElementById('cfgTasteDna');
        const obDna = document.getElementById('obTasteDna');
        if (cfgDna) cfgDna.value = expanded;
        if (obDna) obDna.value = expanded;
        await saveTasteDnaManual(true);
        setAutoSaveIndicator('tasteSaveState', '✓ Auto-saved');
        setStatus('', false);
        if (stEl) { stEl.style.color = 'var(--green-text)'; stEl.textContent = `✅ Expanded & auto-saved (${expanded.length} chars)!`; }
        toast('✨ Taste Profile expanded & auto-saved!', 3200);
        return true;
      } catch (err) {
        setStatus('', false);
        if (stEl) { stEl.style.color = 'var(--red)'; stEl.textContent = '❌ ' + (err?.message || 'Expand failed'); }
        if (err.name !== 'AbortError') toast('Expand failed: ' + err.message, 4200);
        return false;
      }
    }, () => updateTasteExpandButtons());
  };

  window.saveTasteDnaManual = async (silent = false) => {
    const nextDna = (document.getElementById('cfgTasteDna')?.value || '').trim();
    const curOrigin = spotifyProfile?.tasteProfileOrigin || 'manual';
    const curSeed = spotifyProfile?.tasteManualSeed || '';
    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      prof.tasteDna = nextDna;
      prof.softSpots = '';
      prof.dnaUpdatedAt = now;
      if (!nextDna) {
        prof.tasteProfileOrigin = 'manual';
        prof.tasteManualSeed = '';
      } else {
        prof.tasteProfileOrigin = curOrigin;
        prof.tasteManualSeed = curSeed;
      }
      return prof;
    }, { rebuildLibrary: false, markLibraryPending: false, queueTasteOp: true });
    spotifyProfile = updRes.profile;
    tasteCache.clear();
    updateSpotifyUI();
    updateCloudUI();
    updateInspectorTasteRecheckBtn();
    scheduleGoogleAutoSync();
    if (!silent) toast('Taste Profile saved!');
  };

  // ==================== PILE / SHELF ZOOM-PAN CONTROLLER (2-FINGER PINCH + PAN) ====================
  function createZoomPanController(viewportEl, contentEl, labelEl) {
    const state = { scale: 1, tx: 0, ty: 0 };
    const pointers = new Map();
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let pinchStartRelX = 0;
    let pinchStartRelY = 0;
    let pinchOriginTx = 0;
    let pinchOriginTy = 0;
    let panStartX = 0;
    let panStartY = 0;
    let panOriginTx = 0;
    let panOriginTy = 0;
    let dragged = false;
    let hadMultiTouch = false;
    let pinDownIdx = null;

    function clampAndApply() {
      state.scale = Math.max(1, Math.min(6, state.scale));
      if (state.scale <= 1.01) {
        state.scale = 1;
        state.tx = 0;
        state.ty = 0;
      } else {
        const vw = viewportEl.clientWidth || 300;
        const vh = viewportEl.clientHeight || 300;
        const cw = contentEl.offsetWidth || vw;
        const ch = contentEl.offsetHeight || vh;
        const maxTx = Math.max(0, (cw * state.scale - vw) / 2 + 40);
        const maxTy = Math.max(0, (ch * state.scale - vh) / 2 + 40);
        state.tx = Math.max(-maxTx, Math.min(maxTx, state.tx));
        state.ty = Math.max(-maxTy, Math.min(maxTy, state.ty));
      }
      contentEl.style.transform = `translate3d(${state.tx}px, ${state.ty}px, 0) scale(${state.scale})`;
      contentEl.style.setProperty('--zoom-scale', state.scale.toFixed(3));
      contentEl.style.setProperty('--pin-damp', Math.pow(state.scale, 0.72).toFixed(3));
      if (labelEl) labelEl.textContent = `${Math.round(state.scale * 100)}%`;
    }

    function dist(a, b) {
      return Math.hypot(a.x - b.x, a.y - b.y);
    }

    function getMidRelToViewportCenter(a, b) {
      const rect = viewportEl.getBoundingClientRect();
      const vcx = rect.left + rect.width / 2;
      const vcy = rect.top + rect.height / 2;
      return {
        rx: (a.x + b.x) / 2 - vcx,
        ry: (a.y + b.y) / 2 - vcy
      };
    }

    function beginPinchBaseline() {
      const pts = Array.from(pointers.values());
      if (pts.length < 2) return;
      pinchStartDist = Math.max(1, dist(pts[0], pts[1]));
      pinchStartScale = state.scale;
      const mid = getMidRelToViewportCenter(pts[0], pts[1]);
      pinchStartRelX = mid.rx;
      pinchStartRelY = mid.ry;
      pinchOriginTx = state.tx;
      pinchOriginTy = state.ty;
    }

    viewportEl.addEventListener('pointerdown', (e) => {
      try { viewportEl.setPointerCapture(e.pointerId); } catch (_) {}
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 1) {
        dragged = false;
        hadMultiTouch = false;
        const pinBtn = e.target.closest?.('.pile-pin');
        const rawIdx = pinBtn?.dataset?.pileIdx;
        pinDownIdx = rawIdx !== undefined && rawIdx !== '' ? Number(rawIdx) : null;
        panStartX = e.clientX;
        panStartY = e.clientY;
        panOriginTx = state.tx;
        panOriginTy = state.ty;
      } else if (pointers.size >= 2) {
        hadMultiTouch = true;
        dragged = true;
        pinDownIdx = null;
        beginPinchBaseline();
      }
    });

    viewportEl.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size >= 2) {
        hadMultiTouch = true;
        dragged = true;
        const pts = Array.from(pointers.values());
        const d = dist(pts[0], pts[1]);
        const nextScale = Math.max(1, Math.min(6, pinchStartScale * (d / pinchStartDist)));
        const scaleRatio = nextScale / Math.max(0.01, pinchStartScale);
        const curMid = getMidRelToViewportCenter(pts[0], pts[1]);

        state.scale = nextScale;
        state.tx = curMid.rx - scaleRatio * (pinchStartRelX - pinchOriginTx);
        state.ty = curMid.ry - scaleRatio * (pinchStartRelY - pinchOriginTy);
        clampAndApply();
      } else if (pointers.size === 1) {
        const dx = e.clientX - panStartX;
        const dy = e.clientY - panStartY;
        if (Math.hypot(dx, dy) >= 8) dragged = true;
        if (state.scale > 1.01) {
          state.tx = panOriginTx + dx;
          state.ty = panOriginTy + dy;
          clampAndApply();
        }
      }
    });

    const releasePtr = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size >= 2) {
        beginPinchBaseline();
      } else if (pointers.size === 1) {
        const rem = Array.from(pointers.values())[0];
        panStartX = rem.x;
        panStartY = rem.y;
        panOriginTx = state.tx;
        panOriginTy = state.ty;
      } else if (pointers.size === 0) {
        pinDownIdx = null;
        hadMultiTouch = false;
      }
    };

    viewportEl.addEventListener('pointerup', (e) => {
      const wasCleanSingleTap = pointers.size === 1 && !hadMultiTouch && !dragged;
      const tappedPinIdx = pinDownIdx;
      releasePtr(e);
      if (wasCleanSingleTap) {
        if (tappedPinIdx !== null && Number.isFinite(tappedPinIdx)) {
          selectPileItem(tappedPinIdx, true);
        } else if (activePileIdx !== null) {
          clearPileHighlight();
        }
      }
    });
    viewportEl.addEventListener('pointercancel', releasePtr);

    viewportEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.35 : -0.35;
      state.scale += delta;
      clampAndApply();
    }, { passive: false });

    return {
      step(delta) {
        state.scale += delta;
        clampAndApply();
      },
      reset() {
        state.scale = 1;
        state.tx = 0;
        state.ty = 0;
        clampAndApply();
      },
      refresh: clampAndApply
    };
  }

  window.stepPileZoom = (which, delta) => {
    const ctrl = which === 'fs' ? pileZoomFs : pileZoomInline;
    if (ctrl) ctrl.step(delta);
  };

  window.resetPileZoom = (which) => {
    const ctrl = which === 'fs' ? pileZoomFs : pileZoomInline;
    if (ctrl) ctrl.reset();
  };

  // ==================== MODERNIZED PILE / SHELF SCAN ====================
  function normalizePileGeometry(raw) {
    const scaleVal = (v, isUnit) => Math.max(0, Math.min(1000, isUnit ? v * 1000 : v));
    const centroid = (pts) => [
      pts.reduce((s, p) => s + p[0], 0) / pts.length,
      pts.reduce((s, p) => s + p[1], 0) / pts.length
    ];
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const sortClockwise = (pts) => {
      const [cy, cx] = centroid(pts);
      return pts.slice().sort((a, b) => Math.atan2(a[0] - cy, a[1] - cx) - Math.atan2(b[0] - cy, b[1] - cx));
    };
    const polyArea = (pts) => {
      let sum = 0;
      for (let i = 0; i < pts.length; i++) {
        const [y1, x1] = pts[i];
        const [y2, x2] = pts[(i + 1) % pts.length];
        sum += (x1 * y2 - x2 * y1);
      }
      return Math.abs(sum) / 2;
    };

    let point = null;
    if (Array.isArray(raw?.point) && raw.point.length >= 2) {
      const py = Number(raw.point[0]);
      const px = Number(raw.point[1]);
      if (Number.isFinite(py) && Number.isFinite(px)) {
        const isUnit = Math.max(py, px) > 0 && Math.max(py, px) <= 1.01;
        point = [scaleVal(py, isUnit), scaleVal(px, isUnit)];
      }
    }

    let poly = null;
    let polyFromBox = false;
    if (Array.isArray(raw?.poly) && raw.poly.length >= 4) {
      const flat = raw.poly.slice(0, 4).flatMap(p => (Array.isArray(p) && p.length >= 2) ? [Number(p[0]), Number(p[1])] : [NaN, NaN]);
      if (flat.every(Number.isFinite)) {
        const isUnit = Math.max(...flat) > 0 && Math.max(...flat) <= 1.01;
        poly = [];
        for (let i = 0; i < 4; i++) {
          poly.push([scaleVal(flat[i * 2], isUnit), scaleVal(flat[i * 2 + 1], isUnit)]);
        }
      }
    }

    if (!poly && Array.isArray(raw?.box_2d) && raw.box_2d.length === 4) {
      const nums = raw.box_2d.map(Number);
      if (nums.every(Number.isFinite)) {
        const isUnit = Math.max(...nums) > 0 && Math.max(...nums) <= 1.01;
        let [y1, x1, y2, x2] = nums.map(v => scaleVal(v, isUnit));
        if (y1 > y2) [y1, y2] = [y2, y1];
        if (x1 > x2) [x1, x2] = [x2, x1];
        if ((y2 - y1) >= 6 && (x2 - x1) >= 6) {
          poly = [[y1, x1], [y1, x2], [y2, x2], [y2, x1]];
          polyFromBox = true;
        }
      }
    }

    if (poly) {
      // Cross-check polygon centroid against anchor point to auto-correct [x,y] swaps or vertical (1000-y) flips!
      if (point && !polyFromBox) {
        const candidates = [
          poly,
          poly.map(([a, b]) => [b, a]),
          poly.map(([y, x]) => [1000 - y, x]),
          poly.map(([a, b]) => [1000 - b, a])
        ];
        const dists = candidates.map(c => dist(centroid(c), point));
        const baseDist = dists[0];
        let bestIdx = 0;
        for (let i = 1; i < candidates.length; i++) {
          if (dists[i] < dists[bestIdx]) bestIdx = i;
        }
        if (bestIdx !== 0 && baseDist > 60 && dists[bestIdx] < baseDist * 0.55 && dists[bestIdx] <= 115) {
          poly = candidates[bestIdx];
        }
      }

      // Always sort the 4 vertices strictly in clockwise angular order around centroid (prevents bowtie/twisted polygons)
      poly = sortClockwise(poly);

      // Reject degenerate polygons or polygons drifting >120 units from anchor point (falls back cleanly to point spotlight)
      const area = polyArea(poly);
      const drift = point ? dist(centroid(poly), point) : 0;
      if (area < 80 || (point && drift > 120)) {
        poly = null;
      }
    }

    if (!point && poly) {
      point = centroid(poly);
    }

    return { point, poly };
  }

  function renderPileShotSwitchers() {
    const bars = [
      document.getElementById('pileShotSwitcher'),
      document.getElementById('pileFsShotSwitcher')
    ];
    const addBtn = document.getElementById('btnAddPileShot');
    if (addBtn) addBtn.classList.toggle('hidden', pilePhotos.length >= MAX_PILE_PHOTOS);

    if (pilePhotos.length <= 1) {
      bars.forEach(b => { if (b) { b.classList.add('hidden'); b.innerHTML = ''; } });
      return;
    }

    const html = pilePhotos.map((_, i) => {
      const cnt = pileResults.filter(r => (r.photoIdx ?? 0) === i).length;
      const suffix = pileResults.length ? ` (${cnt})` : '';
      return `<button type="button" class="pile-shot-pill ${i === activePilePhotoIdx ? 'active' : ''}" onclick="selectPilePhoto(${i})">📷 Shot ${i + 1}${suffix}</button>`;
    }).join('');
    bars.forEach(b => {
      if (!b) return;
      b.innerHTML = html;
      b.classList.remove('hidden');
    });
  }

  window.selectPilePhoto = (idx) => {
    if (!pilePhotos.length) return;
    const clamped = Math.max(0, Math.min(pilePhotos.length - 1, Number(idx) || 0));
    if (clamped === activePilePhotoIdx && document.getElementById('pilePreviewImg').src) {
      renderPileShotSwitchers();
      return;
    }
    activePilePhotoIdx = clamped;
    const src = pilePhotos[activePilePhotoIdx]?.saveWebp || '';
    document.getElementById('pilePreviewImg').src = src;
    document.getElementById('pileFsImg').src = src;
    if (pileZoomInline) pileZoomInline.reset();
    if (pileZoomFs) pileZoomFs.reset();
    renderPileUI();
  };

  function applyLoadedPilePhotos(photosArr, autoAnalyze = true) {
    pileRunId++;
    pileBatchPriceRunning = false;
    pilePhotos = Array.isArray(photosArr) ? photosArr.slice(0, MAX_PILE_PHOTOS) : [];
    activePilePhotoIdx = 0;
    pileResults = [];
    activePileIdx = null;

    if (!pilePhotos.length) {
      document.getElementById('pilePreviewWrap').classList.add('hidden');
      document.getElementById('pileResultsCard').classList.add('hidden');
      return;
    }

    document.getElementById('pilePreviewImg').src = pilePhotos[0].saveWebp;
    document.getElementById('pileFsImg').src = pilePhotos[0].saveWebp;
    document.getElementById('pileSvg').innerHTML = '';
    document.getElementById('pilePins').innerHTML = '';
    document.getElementById('pileFsSvg').innerHTML = '';
    document.getElementById('pileFsPins').innerHTML = '';
    document.getElementById('pileHighlightBar').classList.add('hidden');
    document.getElementById('pileFsHighlightBar').classList.add('hidden');
    document.getElementById('pilePhotoHint').textContent = 'Pinch + drag with 2 fingers to zoom & pan · Tap pins to spotlight';
    document.getElementById('pilePreviewWrap').classList.remove('hidden');
    document.getElementById('pileResultsCard').classList.add('hidden');
    renderPileShotSwitchers();
    if (pileZoomInline) pileZoomInline.reset();
    if (pileZoomFs) pileZoomFs.reset();

    if (autoAnalyze) runPileScan();
  }

  async function handlePilePhotos(fileList, appendMode = false) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const baseList = appendMode ? pilePhotos.slice() : [];
    const remainingSlots = Math.max(0, MAX_PILE_PHOTOS - baseList.length);
    if (!remainingSlots) {
      toast(`Max ${MAX_PILE_PHOTOS} pile photos reached — clear or analyze current shots`);
      return;
    }
    const toDecode = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) toast(`Using first ${remainingSlots} photo(s) (max ${MAX_PILE_PHOTOS} per pile scan)`);

    setStatus(`Decoding ${toDecode.length} high-res pile photo(s) (3072px AI / 2048px zoom)...`, true);
    try {
      const decoded = [];
      for (const file of toDecode) {
        const pair = await decodeBlobToPhotoPair(file, { aiMaxDim: 3072, aiQuality: 0.92, saveMaxDim: 2048, saveQuality: 0.82 });
        decoded.push(pair);
      }
      setStatus('', false);
      applyLoadedPilePhotos([...baseList, ...decoded], true);
    } catch (err) {
      setStatus('', false);
      toast('Photo error: ' + (err?.message || 'Could not decode image'), 5500);
    }
  }

  window.openPileFullscreen = () => {
    const activeShot = pilePhotos[activePilePhotoIdx] || pilePhotos[0];
    if (!activeShot?.saveWebp) return;
    document.getElementById('pileFsImg').src = activeShot.saveWebp;
    document.getElementById('pileFullscreenModal').classList.remove('hidden');
    renderPileUI();
    if (pileZoomFs) pileZoomFs.reset();
    try { history.pushState({ view: currentView, modal: 'pileFs' }, ''); } catch (_) {}
  };

  window.closePileFullscreen = () => {
    hidePileFsUI();
    if (history.state?.modal === 'pileFs') {
      try { history.back(); } catch (_) {}
    }
  };

  window.resetPileScan = () => {
    pileRunId++;
    pileBatchPriceRunning = false;
    pilePhotos = [];
    activePilePhotoIdx = 0;
    pileResults = [];
    activePileIdx = null;
    hidePileFsUI();
    document.getElementById('pileSvg').innerHTML = '';
    document.getElementById('pilePins').innerHTML = '';
    document.getElementById('pileFsSvg').innerHTML = '';
    document.getElementById('pileFsPins').innerHTML = '';
    document.getElementById('pileHighlightBar').classList.add('hidden');
    document.getElementById('pileFsHighlightBar').classList.add('hidden');
    document.getElementById('pilePreviewWrap').classList.add('hidden');
    document.getElementById('pileResultsCard').classList.add('hidden');
    document.getElementById('pileGalleryInput').value = '';
    document.getElementById('pileCamInput').value = '';
    renderPileShotSwitchers();
    if (pileZoomInline) pileZoomInline.reset();
    if (pileZoomFs) pileZoomFs.reset();
  };

  window.clearPileHighlight = () => {
    activePileIdx = null;
    renderPileUI();
  };

  function formatPilePriceSummary(r) {
    if (r.priceStatus === 'loading') return '⏳ Checking rough Discogs price...';
    if (r.priceStatus === 'error') return '⚠️ Price unavailable · Tap to retry';
    const parts = [];
    if (r.roughAskVal !== null) parts.push(`~Ask: ${formatMoneyWithUsd(r.roughAskVal, r.roughAskCur)}`);
    if (r.roughVgVal !== null) parts.push(`~VG+: ${formatMoneyWithUsd(r.roughVgVal, r.roughVgCur)}`);
    if (parts.length) return parts.join(' · ');
    if (r.priceStatus === 'done') return '0 listed on Discogs';
    if (r.priceStatus === 'none') return 'No Discogs match found';
    return '';
  }

  function updatePilePriceBtn() {
    const btn = document.getElementById('btnPileCheckPrices');
    if (!btn) return;
    if (!cfg.discogsToken) {
      btn.textContent = '💰 Add Discogs Token';
      btn.disabled = true;
      return;
    }
    btn.disabled = false;
    const total = pileResults.length;
    const done = pileResults.filter(r => ['done', 'none'].includes(r.priceStatus)).length;
    if (pileBatchPriceRunning) {
      btn.textContent = `⏹️ Pricing ${done}/${total}...`;
    } else if (total > 0 && done >= total) {
      btn.textContent = '✅ Prices Checked';
    } else {
      btn.textContent = done > 0 ? `💰 Check Rest (${total - done})` : '💰 Check Prices';
    }
  }

  window.retryPileItemPrice = (idx, ev) => {
    if (ev) ev.stopPropagation();
    const r = pileResults[idx];
    if (!r) return;
    r.priceStatus = 'idle';
    fetchPileItemPrice(r, pileRunId);
  };

  const pilePriceInFlight = new Map();

  function pileRowPriceKey(r) {
    return `${norm(r?.artist || '')}|${norm(r?.title || '')}|${norm(r?.format || '')}`;
  }

  function copyPilePriceFields(src, dst) {
    if (!src || !dst) return;
    dst.roughId = src.roughId ?? null;
    dst.roughHave = src.roughHave ?? 0;
    dst.roughWant = src.roughWant ?? 0;
    dst.roughForSale = src.roughForSale ?? null;
    dst.roughAskVal = src.roughAskVal ?? null;
    dst.roughAskCur = src.roughAskCur || 'USD';
    dst.roughVgVal = src.roughVgVal ?? null;
    dst.roughVgCur = src.roughVgCur || 'USD';
    dst.roughVal = src.roughVal ?? null;
    dst.roughCur = src.roughCur || 'USD';
    dst.highVal = Boolean(src.highVal);
    dst.priceStatus = src.priceStatus;
  }

  async function fetchPileItemPrice(r, myPileRunId) {
    if (!r || !cfg.discogsToken) return;
    if (r.priceStatus === 'loading' || r.priceStatus === 'done' || r.priceStatus === 'none') return;

    // Duplicate-row sharing: if an identical (artist, title, format) in this pile already fetched price, reuse it (0 API calls!)
    const rowKey = pileRowPriceKey(r);
    if (rowKey !== '||') {
      const existingDone = pileResults.find(other =>
        other !== r &&
        (other.priceStatus === 'done' || other.priceStatus === 'none') &&
        pileRowPriceKey(other) === rowKey
      );
      if (existingDone) {
        copyPilePriceFields(existingDone, r);
        renderPileUI();
        updatePilePriceBtn();
        return;
      }
      const inFlightKey = `${myPileRunId}:${rowKey}`;
      if (pilePriceInFlight.has(inFlightKey)) {
        r.priceStatus = 'loading';
        renderPileUI();
        updatePilePriceBtn();
        const sharedSrc = await pilePriceInFlight.get(inFlightKey).catch(() => null);
        if (myPileRunId !== pileRunId) return;
        if (sharedSrc && (sharedSrc.priceStatus === 'done' || sharedSrc.priceStatus === 'none')) {
          copyPilePriceFields(sharedSrc, r);
        } else {
          r.priceStatus = 'error';
        }
        renderPileUI();
        updatePilePriceBtn();
        return;
      }
    }

    r.priceStatus = 'loading';
    renderPileUI();
    updatePilePriceBtn();

    const inFlightKey = rowKey !== '||' ? `${myPileRunId}:${rowKey}` : '';
    const work = (async () => {
      try {
        const q = `${r.artist || ''} ${r.title || ''}`.trim();
        const searchParams = { type: 'release', q, per_page: 25 };
        if (r.format) searchParams.format = r.format;
        const sr = await CC.discogsFetch('/database/search', searchParams);
        if (myPileRunId !== pileRunId) return null;

        const results = sr.results || [];
        const prefCountry = norm(cfg.homeCountry || '');
        const top = results.slice().sort((a, b) => {
          const aHome = prefCountry && norm(a.country || '') === prefCountry ? 1 : 0;
          const bHome = prefCountry && norm(b.country || '') === prefCountry ? 1 : 0;
          if (bHome !== aHome) return bHome - aHome;
          return (b.community?.have || 0) - (a.community?.have || 0);
        })[0];

        if (!top) {
          r.priceStatus = 'none';
          return r;
        }

        r.roughId = top.id;
        r.roughHave = top.community?.have || 0;
        r.roughWant = top.community?.want || 0;

        // Lean Pile Sweep: skip /marketplace/price_suggestions (cached /marketplace/stats only = 2 calls max per unique row!)
        const st = await CC.discogsFetch(`/marketplace/stats/${top.id}`);
        if (myPileRunId !== pileRunId) return null;
        r.roughForSale = st?.num_for_sale ?? 0;
        r.roughAskVal = st?.lowest_price?.value ?? null;
        r.roughAskCur = st?.lowest_price?.currency || 'USD';
        r.roughVgVal = null;
        r.roughVgCur = r.roughAskCur;

        r.roughVal = r.roughAskVal;
        r.roughCur = r.roughAskCur;
        r.highVal = CC.isHighValueAmount(r.roughVal, r.roughCur);
        r.priceStatus = 'done';
        return r;
      } catch (_) {
        if (myPileRunId !== pileRunId) return null;
        r.priceStatus = 'error';
        return r;
      }
    })();

    if (inFlightKey) pilePriceInFlight.set(inFlightKey, work);
    try {
      await work;
    } finally {
      if (inFlightKey && pilePriceInFlight.get(inFlightKey) === work) {
        pilePriceInFlight.delete(inFlightKey);
      }
    }

    if (myPileRunId === pileRunId) {
      // Also propagate to any duplicate idle rows with the same (artist, title, format) right away
      if (rowKey !== '||' && (r.priceStatus === 'done' || r.priceStatus === 'none')) {
        pileResults.forEach(other => {
          if (other !== r && other.priceStatus === 'idle' && pileRowPriceKey(other) === rowKey) {
            copyPilePriceFields(r, other);
          }
        });
      }
      renderPileUI();
      updatePilePriceBtn();
    }
  }

  window.fetchAllPilePrices = async () => {
    if (!cfg.discogsToken) { toast('Add your Discogs Token in Settings first'); return; }
    if (!pileResults.length) return;
    if (pileBatchPriceRunning) {
      pileBatchPriceRunning = false;
      updatePilePriceBtn();
      toast('Paused background price check');
      return;
    }

    const myPileRunId = pileRunId;
    pileBatchPriceRunning = true;
    updatePilePriceBtn();

    // Snapshot targets so mid-sweep Taste re-sorting never skips or misassigns any tape
    const targets = pileResults.slice();
    for (const r of targets) {
      if (!pileBatchPriceRunning || myPileRunId !== pileRunId) break;
      if (r.priceStatus === 'idle' || r.priceStatus === 'error') {
        await fetchPileItemPrice(r, myPileRunId);
      }
    }

    if (myPileRunId === pileRunId) {
      pileBatchPriceRunning = false;
      updatePilePriceBtn();
    }
  };

  window.selectPileItem = (idx, fromOverlay = false, ev = null) => {
    if (ev) ev.stopPropagation();
    if (idx < 0 || idx >= pileResults.length) return;
    activePileIdx = (activePileIdx === idx && !fromOverlay) ? null : idx;

    if (activePileIdx !== null) {
      const sel = pileResults[activePileIdx];
      const itemPhotoIdx = sel.photoIdx ?? 0;
      if (itemPhotoIdx !== activePilePhotoIdx && pilePhotos[itemPhotoIdx]) {
        activePilePhotoIdx = itemPhotoIdx;
        const src = pilePhotos[activePilePhotoIdx].saveWebp;
        document.getElementById('pilePreviewImg').src = src;
        document.getElementById('pileFsImg').src = src;
        if (pileZoomInline) pileZoomInline.reset();
        if (pileZoomFs) pileZoomFs.reset();
      }
      renderPileUI();

      if (cfg.discogsToken && (sel.priceStatus === 'idle' || sel.priceStatus === 'error')) {
        fetchPileItemPrice(sel, pileRunId);
      }
      const fsOpen = !document.getElementById('pileFullscreenModal').classList.contains('hidden');
      if (!fsOpen) {
        if (fromOverlay) {
          const card = document.getElementById(`pileCard-${activePileIdx}`);
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          document.getElementById('pilePreviewWrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else {
      renderPileUI();
    }
  };

  function checkPileOwnedMatch(artist, title) {
    const na = norm(artist);
    const nt = norm(title);
    if (!na || !nt) return '';
    const key = `${na}|${nt}`;
    const inDiscogs = Boolean(discogsCollectionIndex?.albumKeys?.[key]?.length);
    const inStash = stashCache.some(s => norm(s.artist) === na && norm(s.title) === nt);
    if (inDiscogs && inStash) return 'Discogs + Stash';
    if (inDiscogs) return 'Discogs';
    if (inStash) return 'Stash';
    return '';
  }

  function updatePileRetryTasteBtn() {
    const btn = document.getElementById('btnPileRetryTaste');
    if (!btn) return;
    const hasErr = pileResults.some(r => r.tasteStatus === 'error');
    btn.classList.toggle('hidden', !hasErr);
  }

  function renderPileOverlayInto(svgEl, pinsEl, maskId) {
    if (!svgEl || !pinsEl) return;
    // Lock SVG & pins container strictly 1:1 to rendered <img> bounds (zero offset drift inline & fullscreen)
    const host = svgEl.parentElement;
    const imgEl = host?.querySelector?.('img');
    if (imgEl && imgEl.offsetWidth > 0 && imgEl.offsetHeight > 0) {
      const wPx = `${imgEl.offsetWidth}px`;
      const hPx = `${imgEl.offsetHeight}px`;
      svgEl.style.width = wPx;
      svgEl.style.height = hPx;
      pinsEl.style.width = wPx;
      pinsEl.style.height = hPx;
    } else {
      svgEl.style.width = '100%';
      svgEl.style.height = '100%';
      pinsEl.style.width = '100%';
      pinsEl.style.height = '100%';
    }
    const sel = (activePileIdx !== null && pileResults[activePileIdx]) ? pileResults[activePileIdx] : null;
    const selOnActiveShot = Boolean(sel && (sel.photoIdx ?? 0) === activePilePhotoIdx);
    const hasFocus = Boolean(selOnActiveShot && (sel.poly || sel.point));

    if (hasFocus) {
      const strokeColor = sel.highVal ? '#fbbf24' : '#22c55e';
      let cutout = '';
      let outline = '';
      if (sel.poly && sel.poly.length >= 4) {
        const ptsAttr = sel.poly.map(([y, x]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
        cutout = `<polygon points="${ptsAttr}" fill="black" />`;
        outline = `<polygon class="pile-spotlight-stroke" vector-effect="non-scaling-stroke" points="${ptsAttr}" fill="none" stroke="${strokeColor}" stroke-linejoin="round" />`;
      } else if (sel.point) {
        const [py, px] = sel.point;
        cutout = `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="48" fill="black" />`;
        outline = `<circle class="pile-spotlight-stroke" vector-effect="non-scaling-stroke" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="48" fill="none" stroke="${strokeColor}" />`;
      }
      svgEl.innerHTML = `
        <defs>
          <mask id="${maskId}">
            <rect x="0" y="0" width="1000" height="1000" fill="white" />
            ${cutout}
          </mask>
        </defs>
        <rect x="0" y="0" width="1000" height="1000" fill="rgba(0,0,0,0.68)" mask="url(#${maskId})" />
        ${outline}
      `;
    } else {
      svgEl.innerHTML = '';
    }

    pinsEl.classList.toggle('has-focus', hasFocus);
    pinsEl.innerHTML = pileResults.map((r, i) => {
      if ((r.photoIdx ?? 0) !== activePilePhotoIdx || !r.point) return '';
      const [py, px] = r.point;
      const cls = [
        'pile-pin',
        r.highVal ? 'hot' : (r.taste_score !== null && r.taste_score >= 7 ? 'good' : (r.ownedMatch ? 'owned' : '')),
        activePileIdx === i ? 'active' : ''
      ].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" data-pile-idx="${i}" style="left:${(px / 10).toFixed(2)}%; top:${(py / 10).toFixed(2)}%;" title="#${i + 1}: ${esc(r.artist || '')} - ${esc(r.title || '')}">${i + 1}</button>`;
    }).join('');
  }

  function buildHighlightBarHtml(r, idx) {
    const priceSummary = formatPilePriceSummary(r);
    const tasteSummary = r.tasteStatus === 'loading'
      ? '⏳ Scoring taste...'
      : r.tasteStatus === 'error'
        ? '⚠️ Taste unavailable'
        : `🎧 ${r.taste_score}/10`;
    const isPartial = Boolean(r.partial === true || !String(r.artist || '').trim() || !String(r.title || '').trim());
    const dispArtist = String(r.artist || '').trim() || '(Artist unreadable)';
    const dispTitle = String(r.title || '').trim() || '(Title unreadable)';
    return `
      <div>
        <div style="font-weight:800; font-size:0.9rem; color:var(--text);">#${idx + 1}: ${esc(dispArtist)} — ${esc(dispTitle)}${isPartial ? ' <span class="badge badge-mono" style="margin:0 0 0 4px;">Partial read</span>' : ''}</div>
        <div style="font-size:0.78rem; color:var(--text-soft); margin-top:2px;">
          ${tasteSummary}${r.ownedMatch ? ` · 📀 Owned (${esc(r.ownedMatch)})` : ''}${priceSummary ? ` · ${esc(priceSummary)}` : ''}${r.taste_reason ? ` · ${esc(r.taste_reason)}` : ''}${(!r.point && !r.poly) ? ' · (position not detected)' : ''}
        </div>
      </div>
      <div class="inline-actions" style="gap:6px;">
        <button type="button" class="btn btn-green btn-sm" style="flex:1;" onclick="jumpFromPileToSingle(${idx})">🔍 Verify This Tape</button>
        ${r.priceStatus === 'error' ? `<button type="button" class="btn btn-secondary btn-sm" onclick="retryPileItemPrice(${idx}, event)">🔄 Retry Price</button>` : ''}
        ${r.roughId ? `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.discogs.com/sell/history/${r.roughId}">📈 Sales History</a>` : ''}
        <button type="button" class="btn btn-secondary btn-sm" onclick="clearPileHighlight()">✕ Clear</button>
      </div>
    `;
  }

  function renderPileUI() {
    renderPileShotSwitchers();
    renderPileOverlayInto(document.getElementById('pileSvg'), document.getElementById('pilePins'), 'pileMaskInline');
    renderPileOverlayInto(document.getElementById('pileFsSvg'), document.getElementById('pileFsPins'), 'pileMaskFs');
    updatePileRetryTasteBtn();

    const bar = document.getElementById('pileHighlightBar');
    const fsBar = document.getElementById('pileFsHighlightBar');
    if (activePileIdx !== null && pileResults[activePileIdx]) {
      const html = buildHighlightBarHtml(pileResults[activePileIdx], activePileIdx);
      bar.innerHTML = html;
      bar.classList.remove('hidden');
      fsBar.innerHTML = html;
      fsBar.classList.remove('hidden');
    } else {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      fsBar.classList.add('hidden');
      fsBar.innerHTML = '';
    }

    const list = document.getElementById('pileResultsList');
    list.innerHTML = pileResults.map((r, i) => {
      const tasteBadge = r.tasteStatus === 'loading'
        ? `<span class="badge badge-mono" style="color:var(--yellow-text);">⏳ Scoring...</span>`
        : r.tasteStatus === 'error'
          ? `<span class="badge badge-red">⚠️ Taste failed</span>`
          : `<span class="badge ${r.taste_score >= 7 ? 'badge-green' : r.taste_score >= 5 ? 'badge-blue' : 'badge-red'}">🎧 ${r.taste_score}/10</span>`;
      const ownedBadge = r.ownedMatch ? `<span class="badge badge-purple">📀 Owned</span>` : '';
      const askBadge = r.roughAskVal !== null
        ? `<span class="badge ${r.highVal && r.roughVgVal === null ? 'badge-yellow' : 'badge-blue'}">~Ask: ${esc(formatMoneyWithUsd(r.roughAskVal, r.roughAskCur))}</span>`
        : '';
      const vgBadge = r.roughVgVal !== null
        ? `<span class="badge ${r.highVal ? 'badge-yellow' : 'badge-purple'}">~VG+: ${esc(formatMoneyWithUsd(r.roughVgVal, r.roughVgCur))}</span>`
        : '';
      const statusBadge = r.priceStatus === 'loading'
        ? `<span class="badge badge-mono" style="color:var(--yellow-text);">⏳ Pricing...</span>`
        : r.priceStatus === 'error'
          ? `<button type="button" class="badge badge-red" style="border:none; cursor:pointer;" onclick="retryPileItemPrice(${i}, event)">⚠️ Price unavailable · Tap to retry</button>`
          : (r.priceStatus === 'done' && r.roughAskVal === null && r.roughVgVal === null)
            ? `<span class="badge badge-mono">0 listed</span>`
            : (r.priceStatus === 'none')
              ? `<span class="badge badge-mono">No Discogs hit</span>`
              : '';
      const histLink = r.roughId
        ? `<a class="badge badge-blue" style="text-decoration:none;" target="_blank" rel="noopener" onclick="event.stopPropagation();" href="https://www.discogs.com/sell/history/${r.roughId}">📈 Sales ↗</a>`
        : '';

      const isPartial = Boolean(r.partial === true || !String(r.artist || '').trim() || !String(r.title || '').trim());
      const dispArtist = String(r.artist || '').trim() || '(Artist unreadable)';
      const dispTitle = String(r.title || '').trim() || '(Title unreadable)';
      const partialBadge = isPartial ? `<span class="badge badge-mono">Partial read</span>` : '';

      return `
        <div id="pileCard-${i}" class="pile-item ${activePileIdx === i ? 'active' : ''}" onclick="selectPileItem(${i}, false)">
          <div style="flex:1; min-width:0;">
            <div class="candidate-title"><span style="color:var(--accent);">#${i + 1}</span> ${esc(dispArtist)} — ${esc(dispTitle)}</div>
            <div class="candidate-sub">${esc(r.format || 'Cassette')}${r.catno ? ` · ${esc(r.catno)}` : ''}${r.taste_reason ? ` · ${esc(r.taste_reason)}` : ''}</div>
            <div>
              ${tasteBadge}
              ${partialBadge}
              ${ownedBadge}
              ${r.localArtistHit ? `<span class="badge badge-green">In Library</span>` : ''}
              ${askBadge}${vgBadge}${statusBadge}${histLink}
              ${(r.roughWant > r.roughHave && r.roughWant >= 15) ? `<span class="badge badge-purple">💎 High Want (${r.roughWant})</span>` : ''}
              ${pilePhotos.length > 1 ? `<span class="badge badge-mono" style="color:var(--purple-text);">📷 #${(r.photoIdx ?? 0) + 1}</span>` : ''}
              ${(r.point || r.poly) ? `<span class="badge badge-mono" style="color:var(--accent);">📍 #${i + 1}</span>` : ''}
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" style="min-height:34px; padding:5px 9px; flex:0 0 auto;" onclick="jumpFromPileToSingle(${i}); event.stopPropagation();">Verify ›</button>
        </div>
      `;
    }).join('');
  }

  async function runPileTasteBatch(myPileRunId) {
    if (!pileResults.length || !CC.isAiReady()) return;

    pileResults.forEach(r => { r.tasteStatus = 'loading'; });
    renderPileUI();

    const dna = String(spotifyProfile?.tasteDna || '').trim() || 'No written Taste Profile yet.';

    const enrichedForPrompt = pileResults.map((x, i) => ({
      idx: i,
      artist: x.artist,
      title: x.title,
      format: x.format,
      partial: Boolean(x.partial === true || !String(x.artist || '').trim() || !String(x.title || '').trim()),
      artist_in_music_library: Boolean(x.localArtistHit),
      owned_in_collection: Boolean(x.ownedMatch)
    }));

    const tastePrompt = `Batch-score these ${pileResults.length} music releases for a collector based on their Taste Profile and local music library.

User's Taste Profile:
${dna}

CRITICAL SCORING RULES:
1. EVALUATE BOTH THE SPECIFIC ALBUM/RELEASE AND THE ARTIST: Do NOT lazily give an automatic 8–10 just because an artist appears once in their library! Consider the specific album's era, genre/sound, whether it is an essential studio album vs a weak late-era album, budget compilation, greatest hits, holiday, or novelty release, and how closely THAT specific release matches the user's Taste Profile.
2. Still fairly credit genuine library matches ("artist_in_music_library": true) and NEVER dismiss a library artist as "outside your taste" — just distinguish classic/prime releases (8–10) from weaker/mismatching releases by that artist (5–7).
3. Treat ANY niche pocket, secondary genre, or guilty pleasure mentioned in the Taste Profile with equal first-class weight.
4. PARTIAL READS ("partial": true, where only artist OR only album title was legible on a shelf spine): Still evaluate them against the user's Music Library and Taste Profile! If a partial artist-only read matches an artist in their library ("artist_in_music_library": true) or fits a strong taste pocket, score it generously (7–9) with a short note like "Library artist spotted — pull to check album" so the collector knows to pull it and inspect in person.

Items:
${JSON.stringify(enrichedForPrompt)}

Return ONLY valid JSON:
{
  "scores": [
    { "idx": number, "score": 1 to 10 integer, "reason": "short 6-12 word reason referencing both album and fit" }
  ]
}`;

    try {
      const tasteBatch = await CC.callAI([{ text: tastePrompt }], null, {
        retryLabel: 'Pile Taste',
        maxOutputTokens: 8192,
        validate: (r) => Array.isArray(r?.scores)
      });
      if (myPileRunId !== pileRunId) return;

      const selectedObj = activePileIdx !== null ? pileResults[activePileIdx] : null;
      const scoreMap = new Map((tasteBatch.scores || []).map(s => [s.idx, s]));

      pileResults.forEach((r, i) => {
        const sc = scoreMap.get(i) || { score: 5, reason: '' };
        r.taste_score = sc.score;
        r.taste_reason = sc.reason;
        r.tasteStatus = 'done';
      });

      pileResults.sort((a, b) => ((b.taste_score || 0) - (a.taste_score || 0)) || (Number(b.localArtistHit) - Number(a.localArtistHit)));
      if (selectedObj) {
        const nextIdx = pileResults.indexOf(selectedObj);
        activePileIdx = nextIdx !== -1 ? nextIdx : null;
      }

      setStatus('', false);
      renderPileUI();
      updatePilePriceBtn();
    } catch (err) {
      if (myPileRunId !== pileRunId) return;
      setStatus('', false);
      pileResults.forEach(r => { if (r.tasteStatus === 'loading') r.tasteStatus = 'error'; });
      renderPileUI();
      if (err.name !== 'AbortError') toast('Taste scoring paused (' + err.message + ') — shelf pins & prices still ready!', 4500);
    }
  }

  window.retryPileTasteScoring = () => {
    if (!pileResults.length) return;
    runPileTasteBatch(pileRunId);
  };

  function pileGeomQualityScore(it, geom) {
    let q = 0;
    if (geom.poly && geom.poly.length >= 4) q += 40;
    if (geom.point) {
      const [py, px] = geom.point;
      const edgeClearance = Math.min(py, 1000 - py, px, 1000 - px);
      q += Math.min(100, edgeClearance / 3);
    }
    if (it.catno && String(it.catno).trim()) q += 20;
    q += Math.min(25, String(it.title || '').trim().length * 0.6 + String(it.artist || '').trim().length * 0.4);
    return q;
  }

  window.runPileScan = async () => runButtonGuarded('btnRunPileScan', '⏳ Analyzing...', async () => {
    if (!pilePhotos.length) return;
    if (isDeviceOffline()) {
      toast("📡 You're offline — tap 📥 Save Now, Verify Later to queue this scan locally.", 4600);
      return;
    }
    if (!CC.isAiReady()) { toast('Add your Gemini API Key in Settings first'); guideUserToSetting('gemini'); return; }

    pileRunId++;
    const myPileRunId = pileRunId;
    pileBatchPriceRunning = false;

    document.getElementById('pileResultsCard').classList.add('hidden');
    activePileIdx = null;
    const effFmt = getEffectiveScanFormat();
    const fmtLabel = effFmt === 'Auto' ? 'all formats' : (effFmt === 'Other' ? 'other media formats' : `${effFmt} only`);
    const shotCount = pilePhotos.length;

    const formatRule = effFmt === 'Auto'
      ? '- Extract legible physical media (Cassettes, CDs, Vinyl, 8-Tracks, VHS, DVD, LaserDisc, Blu-ray, MiniDisc, Reel-To-Reel, etc.) — from BOTH spines AND visible front covers/faces. Classify all vinyl sizes (7"/10"/12"/LP) as "Vinyl".'
      : effFmt === 'Other'
        ? '- FORMAT FILTER ACTIVE: Extract ONLY non-standard / Other physical media (8-Track Cartridge, Reel-To-Reel, MiniDisc, DAT, DVD, VHS, LaserDisc, Blu-ray, Betamax, UMD, Shellac, SACD, Box Set) and IGNORE standard Cassettes, CDs, and Vinyl.'
        : `- FORMAT FILTER ACTIVE: The user selected "${effFmt}". ONLY extract ${effFmt} items and strictly IGNORE all other formats in the photo. Read both spines AND visible front covers/faces of ${effFmt} items.`;

    const ocrPrompt = `You are inspecting a high-resolution photo of a crate, shelf, box, or stack of physical music/video media (cassettes, CDs, vinyl, 8-tracks, VHS, DVDs, LaserDiscs, MiniDiscs, etc.).

SYSTEMATIC COVERAGE & PRACTICAL CRATE-FINDER RULES:
- Dense shelves can contain 60–100+ items. Scan systematically ROW-BY-ROW and STACK-BY-STACK (top-to-bottom, left-to-right) so you do not skip legible items.
${formatRule}
- This is a crate-digging finder scan — extract EVERY spine or visible cover where at least the **artist OR album title** is reasonably legible (even if the other half is small, worn, or partially cut off).
- If only the artist is readable, return "artist": "...", "title": "", "partial": true (or vice versa if only the title is readable, return "artist": "", "title": "...", "partial": true) instead of skipping the item!
- Only count completely unreadable/blurred/blank spines in "unreadable_count". Never fabricate an unrelated title or artist from pure blur.
- For EACH extracted item, return BOTH:
  1. "point": [y, x] — the exact center point of that spine or cover on a 0–1000 normalized scale (0 = top/left, 1000 = bottom/right).
  2. "poly": [[y1, x1], [y2, x2], [y3, x3], [y4, x4]] — a tight 4-corner clockwise rotated polygon hugging that exact tilted/angled spine or cover (0–1000 normalized).

Return ONLY valid JSON:
{
  "unreadable_count": number,
  "items": [
    {
      "artist": "artist name (or empty string if only title is readable)",
      "title": "album/release title (or empty string if only artist is readable)",
      "partial": true | false,
      "format": "Cassette" | "CD" | "Vinyl" | "8-Track Cartridge" | "Reel-To-Reel" | "MiniDisc" | "DAT" | "DVD" | "VHS" | "LaserDisc" | "Blu-ray" | "Betamax" | "UMD" | "Shellac" | "SACD" | "File" | "Box Set",
      "catno": "catalog # if readable else empty string",
      "point": [y, x],
      "poly": [[y1, x1], [y2, x2], [y3, x3], [y4, x4]]
    }
  ]
}`;

    try {
      const deduped = [];
      const dedupMap = new Map();
      let totalUnreadable = 0;
      let mergedDupCount = 0;

      for (let pIdx = 0; pIdx < shotCount; pIdx++) {
        if (myPileRunId !== pileRunId) return;
        setStatus(
          shotCount > 1
            ? `📚 Scanning section ${pIdx + 1}/${shotCount} (${fmtLabel}, ultra-high detail)...`
            : `📚 Reading & locating ${fmtLabel} (ultra-high detail)...`,
          true,
          { cancellable: true }
        );

        const ocr = await CC.callAI(
          [{ text: ocrPrompt }, { inline_data: { mime_type: 'image/jpeg', data: pilePhotos[pIdx].apiB64 } }],
          'MEDIUM',
          {
            retryLabel: shotCount > 1 ? `Pile OCR (${pIdx + 1}/${shotCount})` : 'Pile OCR',
            maxOutputTokens: 16384,
            mediaResolution: 'MEDIA_RESOLUTION_ULTRA_HIGH',
            validate: (r) => Array.isArray(r?.items)
          }
        );
        if (myPileRunId !== pileRunId) return;

        totalUnreadable += Number(ocr.unreadable_count || 0);
        let sectionItems = Array.isArray(ocr.items) ? ocr.items.filter(x => x.title || x.artist) : [];
        sectionItems = sectionItems.map(x => ({ ...x, format: x.format ? CC.normalizeDiscogsFormat(x.format) : '' }));
        if (effFmt !== 'Auto') {
          sectionItems = sectionItems.filter(x => !x.format || CC.matchesMediaFormat(x.format, effFmt));
        }

        for (const it of sectionItems) {
          const geom = normalizePileGeometry(it);
          const qScore = pileGeomQualityScore(it, geom);
          const na = norm(it.artist || '');
          const nt = norm(it.title || '');
          const nf = norm(it.format || '');
          const dedupKey = (na && nt) ? `${na}|${nt}|${nf}` : '';
          const inCatNorm = norm(it.catno || '').replace(/\s+/g, '');

          let mergedIntoExisting = false;
          if (dedupKey && dedupMap.has(dedupKey)) {
            const bucket = dedupMap.get(dedupKey);
            for (const existing of bucket) {
              if (existing.photoIdx === pIdx) continue;
              const exCatNorm = norm(existing.catno || '').replace(/\s+/g, '');
              // NEVER merge two items if both have non-empty normalized catalog numbers that differ
              if (exCatNorm && inCatNorm && exCatNorm !== inCatNorm) continue;

              mergedDupCount++;
              const inCat = String(it.catno || '').trim();
              const exCat = String(existing.catno || '').trim();
              if (inCat.length > exCat.length) existing.catno = inCat;
              if (String(it.title || '').trim().length > String(existing.title || '').trim().length) existing.title = it.title;
              if (String(it.artist || '').trim().length > String(existing.artist || '').trim().length) existing.artist = it.artist;
              existing.partial = Boolean(!String(existing.artist || '').trim() || !String(existing.title || '').trim());
              if (qScore > existing._qScore) {
                existing.photoIdx = pIdx;
                existing.point = geom.point;
                existing.poly = geom.poly;
                existing._qScore = qScore;
              }
              mergedIntoExisting = true;
              break;
            }
          }
          if (mergedIntoExisting) continue;

          const entry = {
            ...it,
            partial: Boolean(it.partial === true || !String(it.artist || '').trim() || !String(it.title || '').trim()),
            photoIdx: pIdx,
            point: geom.point,
            poly: geom.poly,
            _qScore: qScore
          };
          deduped.push(entry);
          if (dedupKey) {
            if (!dedupMap.has(dedupKey)) dedupMap.set(dedupKey, []);
            dedupMap.get(dedupKey).push(entry);
          }
        }
      }

      if (!deduped.length) {
        setStatus('', false);
        toast(`Could not read any legible ${activeFormat === 'Auto' ? 'items' : activeFormat + 's'} — try brighter light or zoom closer`, 4200);
        return;
      }

      // PROGRESSIVE RENDERING: Show all pins, owned badges & Pull List IMMEDIATELY after OCR!
      const spLookup = getSpotifyLookup(spotifyProfile);
      pileResults = deduped.map(it => {
        const artParts = String(it.artist || '').split(/,|&|\band\b|feat\.?/i).map(normArtistKey).filter(Boolean);
        const localArtistHit = Boolean(spLookup && artParts.some(k => spLookup.artistByKey.has(k)));
        const ownedMatch = checkPileOwnedMatch(it.artist, it.title);
        return {
          ...it,
          tasteStatus: 'loading',
          taste_score: null,
          taste_reason: '',
          localArtistHit,
          ownedMatch,
          priceStatus: 'idle',
          roughId: null,
          roughHave: 0,
          roughWant: 0,
          roughForSale: null,
          roughAskVal: null,
          roughAskCur: 'USD',
          roughVgVal: null,
          roughVgCur: 'USD',
          roughVal: null,
          roughCur: 'USD',
          highVal: false
        };
      });

      activePilePhotoIdx = 0;
      document.getElementById('pilePreviewImg').src = pilePhotos[0].saveWebp;
      document.getElementById('pileFsImg').src = pilePhotos[0].saveWebp;
      setStatus('', false);
      document.getElementById('pileCount').textContent = pileResults.length;
      document.getElementById('pilePhotoHint').textContent = 'Pinch + drag with 2 fingers to zoom & pan · Tap any numbered pin to spotlight';

      const noteParts = [];
      if (mergedDupCount > 0) noteParts.push(`Merged ${mergedDupCount} overlapping item(s) across ${shotCount} shots.`);
      if (totalUnreadable > 0) noteParts.push(`Skipped ${totalUnreadable} blurry/unreadable item(s).`);
      noteParts.push('Tap any pin or card to spotlight & check rough Discogs pricing, or tap 💰 Check Prices.');
      document.getElementById('pileSkippedNote').textContent = noteParts.join(' ');

      renderPileUI();
      updatePilePriceBtn();
      document.getElementById('pileResultsCard').classList.remove('hidden');
      document.getElementById('pileResultsCard').scrollIntoView({ behavior: 'smooth', block: 'start' });

      // Kick off Step 2 (Taste scoring) non-blockingly while pins & prices are already interactive
      runPileTasteBatch(myPileRunId);
    } catch (err) {
      setStatus('', false);
      if (err.name !== 'AbortError') toast('Pile scan error: ' + err.message, 4500);
    }
  });

  window.jumpFromPileToSingle = (idx) => {
    if (!pileResults[idx]) return;
    hidePileFsUI();
    if (history.state?.modal === 'pileFs') {
      try { history.replaceState({ view: currentView, modal: null }, ''); } catch (_) {}
    }
    setScanMode('single');
    resetScanner(); // Clean slate: ZERO prefilled/guessed metadata; Pile tab state remains intact
    openCameraViewfinder('single');
  };

  // ==================== DURABLE DISCOGS RECOVERY LEDGER & SAFE SWAPS ====================
  function loadPendingDiscogsLedger() {
    try { return JSON.parse(localStorage.getItem(PENDING_DISCOGS_KEY) || '{}') || {}; }
    catch (_) { return {}; }
  }

  function savePendingDiscogsLedger(ledger) {
    try { localStorage.setItem(PENDING_DISCOGS_KEY, JSON.stringify(ledger || {})); } catch (_) {}
  }

  function getPendingDiscogsOp(key) {
    const ledger = loadPendingDiscogsLedger();
    return ledger[key] || null;
  }

  function setPendingDiscogsOp(key, op) {
    const ledger = loadPendingDiscogsLedger();
    ledger[key] = op;
    savePendingDiscogsLedger(ledger);
  }

  function clearPendingDiscogsOp(key) {
    const ledger = loadPendingDiscogsLedger();
    if (key in ledger) {
      delete ledger[key];
      savePendingDiscogsLedger(ledger);
    }
  }

  function findMatchingPendingDiscogsOp(keys, releaseId, opts = {}) {
    const { requireCreated = false } = opts;
    const targetId = Number(releaseId || 0);
    if (!targetId || !cfg.discogsUser) return null;
    const uniqueKeys = Array.from(new Set((keys || []).filter(Boolean)));
    for (const k of uniqueKeys) {
      const op = getPendingDiscogsOp(k);
      if (!op || Number(op.discogs_id) !== targetId || op.username !== cfg.discogsUser) continue;
      if (requireCreated && !(op.status === 'created' && op.instanceId)) continue;
      return { key: k, op };
    }
    return null;
  }

  async function ensureDiscogsInstanceDurable(ledgerKey, releaseId, defaultFolderId, fallbackKeys = []) {
    const searchKeys = Array.from(new Set([ledgerKey, ...(fallbackKeys || [])].filter(Boolean)));

    // Case 1: Already received instanceId in a prior attempt whose local IDB save failed
    const createdMatch = findMatchingPendingDiscogsOp(searchKeys, releaseId, { requireCreated: true });
    if (createdMatch?.op?.instanceId) {
      const existing = createdMatch.op;
      const fId = existing.folderId || defaultFolderId;
      if (createdMatch.key !== ledgerKey) {
        setPendingDiscogsOp(ledgerKey, { ...existing, folderId: fId });
      }
      return { instanceId: existing.instanceId, folderId: fId, reused: true };
    }

    // Case 2: Prior POST started but browser closed / network dropped before response arrived -> reconcile first!
    let postingMatch = null;
    for (const k of searchKeys) {
      const op = getPendingDiscogsOp(k);
      if (op && Number(op.discogs_id) === Number(releaseId) && op.username === cfg.discogsUser && op.status === 'posting') {
        postingMatch = { key: k, op };
        break;
      }
    }
    let reusableRemote = null;
    if (postingMatch) {
      const existing = postingMatch.op;
      setStatus(`Checking Discogs to avoid duplicate copy of #${releaseId}...`, true);
      const remoteNow = await CC.findDiscogsInstances(releaseId, { throwOnError: true });
      reusableRemote = remoteNow;
      const prevIds = new Set((existing.preExistingInstanceIds || []).map(Number));
      const allNew = remoteNow.filter(r => !prevIds.has(Number(r.instance_id)));
      const expectedFolder = String(existing.folderId || defaultFolderId || '1');
      const newlyCreated = allNew.filter(r => String(r.folder_id || '1') === expectedFolder);
      const wrongFolderCreated = allNew.filter(r => String(r.folder_id || '1') !== expectedFolder);

      if (newlyCreated.length > 1) {
        const idsList = newlyCreated.map(r => `#${r.instance_id}`).join(', ');
        throw new Error(`Multiple new Discogs copies found for #${releaseId} in folder ${expectedFolder} (${idsList}) — please clean up duplicates on Discogs before syncing grades so the wrong copy isn't updated.`);
      }
      if (newlyCreated.length === 1 && newlyCreated[0]?.instance_id) {
        const created = newlyCreated[0];
        const fId = String(created.folder_id || expectedFolder);
        const updatedOp = { ...existing, status: 'created', instanceId: created.instance_id, folderId: fId };
        setPendingDiscogsOp(ledgerKey, updatedOp);
        if (postingMatch.key !== ledgerKey) setPendingDiscogsOp(postingMatch.key, updatedOp);
        return { instanceId: created.instance_id, folderId: fId, reused: true };
      }
      if (wrongFolderCreated.length > 0) {
        const desc = wrongFolderCreated.map(r => `#${r.instance_id} (folder ${r.folder_id ?? '?'})`).join(', ');
        throw new Error(`Found unseen Discogs copy for #${releaseId} in an unexpected folder (expected folder ${expectedFolder}): ${desc}. Please verify on Discogs before retrying.`);
      }
    }

    // Case 3: Fresh durable POST — reuse remoteNow if already fetched above (no back-to-back duplicate GET!)
    const preRemote = reusableRemote || await CC.findDiscogsInstances(releaseId, { throwOnError: true });
    const preExistingInstanceIds = preRemote.map(r => Number(r.instance_id)).filter(Boolean);
    const folderId = defaultFolderId || '1';
    const op = {
      discogs_id: Number(releaseId),
      folderId,
      username: cfg.discogsUser,
      status: 'posting',
      preExistingInstanceIds,
      instanceId: null,
      createdAt: Date.now()
    };
    setPendingDiscogsOp(ledgerKey, op);

    setStatus(`Adding verified pressing #${releaseId} to Discogs...`, true);
    const addRes = await CC.discogsFetch(
      `/users/${encodeURIComponent(cfg.discogsUser)}/collection/folders/${encodeURIComponent(folderId)}/releases/${releaseId}`,
      {},
      'POST'
    );
    const newInstanceId = addRes?.instance_id || null;
    if (!newInstanceId) {
      throw new Error('Discogs did not return a new instance_id — old copy kept untouched');
    }

    setPendingDiscogsOp(ledgerKey, { ...op, status: 'created', instanceId: newInstanceId });
    return { instanceId: newInstanceId, folderId, reused: false };
  }

  async function attemptDeleteOldCopy(record) {
    const oldInfo = record?.pending_delete_old;
    if (!oldInfo || !oldInfo.releaseId || !cfg.discogsUser) return { ok: true, warning: '' };

    const expectedAccount = String(cfg.discogsUser || '').trim().toLowerCase();
    const oldAccount = String(oldInfo.account || '').trim();
    const oldInstNum = Number(oldInfo.instanceId);
    const hasValidInst = Number.isInteger(oldInstNum) && oldInstNum > 0;

    if (!oldAccount || !hasValidInst) {
      const amb = { ...oldInfo, ambiguous: true };
      record.pending_delete_old = amb;
      await CC.mutateStashItemIfAlive(record.id, record.sync_id, (live) => ({ ...live, pending_delete_old: amb }), ['pending_delete_old']);
      return {
        ok: false,
        warning: `Pending removal for old pressing #${oldInfo.releaseId} lacks a verified Discogs account or exact instance ID — kept untouched on Discogs so the wrong copy isn't removed.`
      };
    }
    if (oldAccount.toLowerCase() !== expectedAccount) {
      return {
        ok: false,
        warning: `Old pressing #${oldInfo.releaseId} belongs to Discogs @${oldAccount}, not @${cfg.discogsUser} — switch Discogs accounts before removing it.`
      };
    }

    try {
      let oldFolder = String(oldInfo.folderId || '1');

      // Always verify live copies on Discogs (throwOnError: true so network outages never wipe pending_delete_old)
      const insts = await CC.findDiscogsInstances(oldInfo.releaseId, { throwOnError: true });
      const exact = insts.find(r => Number(r.instance_id) === oldInstNum);
      if (!exact) {
        // That exact instance is already gone — NEVER guess another copy
        record.pending_delete_old = null;
        await CC.mutateStashItemIfAlive(record.id, record.sync_id, (live) => ({ ...live, pending_delete_old: null }), ['pending_delete_old']);
        return { ok: true, warning: '' };
      }
      oldFolder = String(exact.folder_id || oldFolder);

      // Fresh Discogs account ownership re-check IMMEDIATELY before calling DELETE!
      const liveAccountNow = String(cfg.discogsUser || '').trim().toLowerCase();
      if (!liveAccountNow || liveAccountNow !== expectedAccount || oldAccount.toLowerCase() !== liveAccountNow) {
        return {
          ok: false,
          warning: `Discogs account changed while verifying old copy #${oldInfo.releaseId} — aborted remote delete safely.`
        };
      }

      await CC.deleteDiscogsInstance(oldFolder, oldInfo.releaseId, oldInstNum);
      record.pending_delete_old = null;
      await CC.mutateStashItemIfAlive(record.id, record.sync_id, (live) => ({ ...live, pending_delete_old: null }), ['pending_delete_old']);
      return { ok: true, warning: '' };
    } catch (delErr) {
      return {
        ok: false,
        warning: `New pressing saved, but removing old #${oldInfo.releaseId} failed (${delErr.message}). You can retry safely from Stash Detail.`
      };
    }
  }

  window.saveCurrentItem = async (syncToDiscogs) => {
    if (!currentInspected) return;

    const tiebreakChecked = Boolean(document.getElementById('chkConfirmTiebreak')?.checked);
    if (syncToDiscogs && currentInspected.is_conservative_tiebreak && !tiebreakChecked) {
      toast('Please check the confirmation box for this conservative tie-breaker pick first', 3800);
      return;
    }

    if (!currentInspected._saveAttemptId) {
      currentInspected._saveAttemptId = CC.newBatchId();
    }

    // Capture an immutable snapshot at tap-time so starting another scan mid-save
    // can NEVER cross-pair release IDs, instance IDs, photos, or wipe the new scan.
    const snap = {
      syncToDiscogs: Boolean(syncToDiscogs),
      inspected: JSON.parse(JSON.stringify(currentInspected)),
      editingItem: editingStashItem ? JSON.parse(JSON.stringify(editingStashItem)) : null,
      // Named slot snapshot: Spine is dedicated strictly to spine_thumb_url and NEVER duplicated into cover/extra slots
      stagedSlotSnap: {
        front: stagedSlots.front?.saveWebp || '',
        back: stagedSlots.back?.saveWebp || '',
        spine: stagedSlots.spine?.saveWebp || '',
        extras: (stagedSlots.extras || []).filter(Boolean).map(p => p.saveWebp)
      },
      mediaCond: document.getElementById('gMediaCond').value || 'Not Graded',
      sleeveCond: document.getElementById('gSleeveCond').value || 'Not Graded',
      condNote: document.getElementById('gNotes').value.trim(),
      playbackStatus: ['untested', 'clean', 'issues'].includes(currentInspected?.playback_status) ? currentInspected.playback_status : 'untested',
      playbackIssues: Array.isArray(currentInspected?.playback_issues) ? currentInspected.playback_issues.slice() : [],
      playbackSide: String(currentInspected?.playback_side || ''),
      tiebreakChecked,
      scanRunIdAtTap: scanRunId,
      defaultFolderId: CC.resolveTargetDiscogsFolderId(currentInspected || ''),
      frankenSnap: (frankenState?.active && frankenState.mismatchType && frankenState.mismatchType !== 'none')
        ? { is_franken_copy: true, franken_type: frankenState.mismatchType || '', franken_note: frankenState.reason || '' }
        : { is_franken_copy: Boolean(currentInspected?.is_franken_copy || currentExtracted?.is_franken_copy), franken_type: currentInspected?.franken_type || currentExtracted?.franken_type || '', franken_note: currentInspected?.franken_note || currentExtracted?.franken_note || '' },
      isSealed: Boolean(currentInspected?.is_sealed || isCurrentScanSealed() || (editingStashItem && editingStashItem.is_sealed)),
      isSigned: Boolean(currentInspected?.is_signed || isCurrentScanSigned() || (editingStashItem && editingStashItem.is_signed))
    };
    snap.inspected.media_condition = snap.mediaCond;
    snap.inspected.sleeve_condition = snap.sleeveCond;
    snap.inspected.condition_note = snap.condNote;
    snap.inspected.is_sealed = snap.isSealed;
    snap.inspected.is_signed = snap.isSigned;

    const isEditing = Boolean(snap.editingItem);
    const oldItem = snap.editingItem;
    const attemptId = snap.inspected._saveAttemptId || CC.newBatchId();
    const ledgerKey = isEditing && oldItem?.id
      ? `stash:${oldItem.id}`
      : `rel:${snap.inspected.discogs_id || 'local'}:attempt:${attemptId}`;
    const relKey = snap.inspected.discogs_id ? `rel:${snap.inspected.discogs_id}` : '';
    const lockKeys = Array.from(new Set([ledgerKey, relKey].filter(Boolean)));

    if (lockKeys.some(k => activeDiscogsSaves.has(k))) return;

    if (snap.syncToDiscogs && (!cfg.discogsToken || !cfg.discogsUser || cfg.discogsTokenInvalid)) {
      toast('Verify your Discogs account in Settings to enable saving to Discogs', 3400);
      guideUserToSetting('discogs');
      return;
    }
    if (snap.syncToDiscogs && !snap.inspected.discogs_id) {
      toast('This item is not linked to a Discogs release — use Save Local Only', 3400);
      return;
    }

    lockKeys.forEach(k => activeDiscogsSaves.add(k));
    const saveBothBtn = document.getElementById('btnSaveBoth');
    const saveLocalBtn = document.getElementById('btnSaveLocal');
    if (saveBothBtn) saveBothBtn.disabled = true;
    if (saveLocalBtn) saveLocalBtn.disabled = true;

    try {
      const changedRelease = isEditing && Number(oldItem.discogs_id || 0) !== Number(snap.inspected.discogs_id || 0);
      const sameRelease = isEditing && oldItem.synced_to_discogs && Number(oldItem.discogs_id) === Number(snap.inspected.discogs_id);
      const swappedRelease = isEditing && oldItem.synced_to_discogs && oldItem.discogs_id && Number(oldItem.discogs_id) !== Number(snap.inspected.discogs_id);

      let synced = isEditing ? Boolean(oldItem.synced_to_discogs) : false;
      let folderId = isEditing ? (oldItem.discogs_folder_id || snap.defaultFolderId) : snap.defaultFolderId;
      let instanceId = isEditing ? (oldItem.discogs_instance_id || null) : null;
      let pendingDiscogsSync = isEditing ? Boolean(oldItem.pending_discogs_sync) : false;
      let pendingDeleteOld = isEditing ? (oldItem.pending_delete_old || null) : null;
      let pendingFieldSync = isEditing ? Boolean(oldItem.pending_field_sync) : false;
      let attachedFromLedger = false;
      let verifiedOnDiscogsNow = false;

      let fieldRes = { okCount: 0, failedCount: 0, errors: [] };
      let sameReleaseSkippedRemote = false;
      let sameReleaseRemoteCopies = 0;

      // Per-slot merge during Edit/Re-Check so untouched Front / Back / Extras / Spine slots survive
      const baseSlots = isEditing ? CC.normalizePhotoSlots(oldItem) : { front: '', back: '', extras: [] };
      const mergedExtras = snap.stagedSlotSnap.extras.length
        ? Array.from(new Set([...(baseSlots.extras || []), ...snap.stagedSlotSnap.extras]))
        : (baseSlots.extras || []).slice();
      const finalPhotoSlots = {
        front: snap.stagedSlotSnap.front || baseSlots.front || '',
        back: snap.stagedSlotSnap.back || baseSlots.back || '',
        extras: mergedExtras
      };
      const derivedThumbs = CC.deriveThumbsFromSlots(finalPhotoSlots, snap.inspected.discogs_thumb || '');

      const buildRecord = () => {
        const cleanInspected = { ...snap.inspected };
        delete cleanInspected._pendingDiscogsAdd;
        delete cleanInspected._saveAttemptId;
        const now = Date.now();
        const resolvedAccount = synced
          ? ((verifiedOnDiscogsNow || attachedFromLedger) ? (cfg.discogsUser || oldItem?.discogs_account || '') : (oldItem?.discogs_account || ''))
          : (changedRelease ? '' : (oldItem?.discogs_account || ''));
        const resolvedFolderVerifiedAt = synced
          ? ((verifiedOnDiscogsNow || attachedFromLedger) ? now : (oldItem?.discogs_folder_verified_at || 0))
          : (changedRelease ? 0 : (oldItem?.discogs_folder_verified_at || 0));
        const rawRec = {
          ...cleanInspected,
          sync_id: (isEditing && oldItem.sync_id) ? oldItem.sync_id : CC.generateSyncId(),
          playback_status: snap.playbackStatus || 'untested',
          playback_issues: Array.isArray(snap.playbackIssues) ? snap.playbackIssues : [],
          playback_side: snap.playbackSide || '',
          is_sealed: Boolean(snap.isSealed),
          is_signed: Boolean(snap.isSigned),
          is_conservative_tiebreak: Boolean(snap.inspected.is_conservative_tiebreak),
          tiebreak_confirmed: Boolean(!snap.inspected.is_conservative_tiebreak || snap.tiebreakChecked),
          synced_to_discogs: synced,
          discogs_account: resolvedAccount,
          discogs_removed: synced ? false : Boolean(oldItem?.discogs_removed),
          discogs_removed_at: synced ? null : (oldItem?.discogs_removed_at || null),
          intended_discogs_folder_id: synced ? null : (oldItem?.intended_discogs_folder_id || snap.defaultFolderId || '1'),
          pending_discogs_sync: pendingDiscogsSync,
          pending_field_sync: pendingFieldSync,
          pending_delete_old: pendingDeleteOld,
          discogs_folder_id: synced ? String(folderId || '1') : null,
          discogs_folder_verified_at: resolvedFolderVerifiedAt,
          discogs_instance_id: synced ? instanceId : null,
          photo_slots: finalPhotoSlots,
          thumbs: derivedThumbs.thumbs,
          thumb_data_url: derivedThumbs.thumb_data_url,
          spine_thumb_url: snap.inspected.spine_thumb_url || snap.stagedSlotSnap.spine || (isEditing ? (oldItem.spine_thumb_url || '') : ''),
          spine_source_url: snap.inspected.spine_source_url || snap.stagedSlotSnap.spine || (isEditing ? (oldItem.spine_source_url || '') : ''),
          spine_flipped: Boolean(snap.inspected.spine_flipped ?? (isEditing ? oldItem.spine_flipped : false)),
          is_franken_copy: Boolean(snap.frankenSnap?.is_franken_copy || (isEditing && oldItem.is_franken_copy)),
          franken_type: snap.frankenSnap?.franken_type || (isEditing ? (oldItem.franken_type || '') : ''),
          franken_note: snap.frankenSnap?.franken_note || (isEditing ? (oldItem.franken_note || '') : ''),
          needs_verification: false,
          created_at: isEditing ? (oldItem.created_at || now) : now,
          updated_at: now
        };
        if (isEditing) rawRec.id = oldItem.id;
        return CC.stampStashRevision(rawRec, isEditing ? oldItem : null);
      };

      if (snap.syncToDiscogs) {
        try {
          if (sameRelease) {
            if (!isOwnedByActiveDiscogsAccount(oldItem)) {
              setStatus('', false);
              toast(`⚠️ Cannot update Discogs — this copy belongs to @${oldItem.discogs_account}, not @${cfg.discogsUser}. Use Save Local instead.`, 5200);
              return;
            }
            setStatus('Updating grades & notes on your existing Discogs item...', true);
            if (!instanceId) {
              const insts = await CC.findDiscogsInstances(oldItem.discogs_id, { throwOnError: true });
              if (insts.length === 1) {
                instanceId = insts[0].instance_id;
                folderId = String(insts[0].folder_id || folderId);
                verifiedOnDiscogsNow = true;
              } else {
                sameReleaseSkippedRemote = true;
                sameReleaseRemoteCopies = insts.length;
              }
            }
            if (instanceId) {
              fieldRes = await CC.syncDiscogsInstanceFields(folderId, snap.inspected.discogs_id, instanceId, snap.mediaCond, snap.sleeveCond, snap.condNote);
              pendingFieldSync = fieldRes.failedCount > 0;
              verifiedOnDiscogsNow = true;
            }
            synced = true;
            pendingDiscogsSync = false;
          } else {
            // 0. If any Smart Auto-Folder mode is active (Format / Artist / Decade / Genre / Custom AI Rule), resolve & auto-create folder on Discogs!
            let targetFolderId = snap.defaultFolderId;
            if (CC.isAutoDiscogsFolderMode(cfg.discogsFolderId)) {
              const ensured = await CC.ensureDiscogsTargetFolder(snap.inspected);
              targetFolderId = ensured.folderId || targetFolderId;
              if (ensured.created) {
                populateFolders();
                toast(`📁 Created Discogs folder "${ensured.folderName}"`, 3000);
              }
            }
            // 1. Durable Add-First with unified cross-path ledger + folder-safe reconciliation
            // When adding a new copy (not editing), pass only ledgerKey so Copy #2/#3 always POSTs a brand new Discogs instance!
            const altLedgerKeys = isEditing && relKey ? [relKey] : [];
            const added = await ensureDiscogsInstanceDurable(ledgerKey, snap.inspected.discogs_id, targetFolderId, altLedgerKeys);
            folderId = added.folderId;
            instanceId = added.instanceId;
            verifiedOnDiscogsNow = true;

            // 2. Sync Media/Sleeve/Notes fields on the new instance
            setStatus('Saving Media/Sleeve grade & notes to Discogs...', true);
            fieldRes = await CC.syncDiscogsInstanceFields(folderId, snap.inspected.discogs_id, instanceId, snap.mediaCond, snap.sleeveCond, snap.condNote);

            synced = true;
            pendingDiscogsSync = false;
            pendingFieldSync = fieldRes.failedCount > 0;

            if (swappedRelease) {
              pendingDeleteOld = {
                releaseId: oldItem.discogs_id,
                folderId: oldItem.discogs_folder_id || '1',
                instanceId: oldItem.discogs_instance_id || null,
                account: oldItem.discogs_account || cfg.discogsUser || ''
              };
            }
          }
        } catch (err) {
          setStatus('', false);
          toast('Discogs sync failed (old copy untouched): ' + err.message, 5200);
          return;
        }
      } else {
        if (changedRelease) {
          if (oldItem.synced_to_discogs && oldItem.discogs_id) {
            pendingDeleteOld = {
              releaseId: oldItem.discogs_id,
              folderId: oldItem.discogs_folder_id || '1',
              instanceId: oldItem.discogs_instance_id || null,
              account: oldItem.discogs_account || cfg.discogsUser || ''
            };
          }
          instanceId = null;
          folderId = null;
          synced = false;
          pendingDiscogsSync = true;
          pendingFieldSync = false;
        }

        // Cross-path recovery: if a prior Sync attempt already created a Discogs instance before IDB failed,
        // attach that instanceId now so a subsequent "Push to Discogs" never creates a duplicate copy.
        if (snap.inspected.discogs_id) {
          const recoveryKeys = isEditing && relKey ? [ledgerKey, relKey] : [ledgerKey];
          const priorCreated = findMatchingPendingDiscogsOp(recoveryKeys, snap.inspected.discogs_id, { requireCreated: true });
          if (priorCreated?.op?.instanceId) {
            instanceId = priorCreated.op.instanceId;
            folderId = priorCreated.op.folderId || snap.defaultFolderId;
            synced = true;
            pendingDiscogsSync = false;
            pendingFieldSync = true;
            attachedFromLedger = true;
          }
        }
      }

      // 3. IMMEDIATELY persist updated Stash record + outbox entry atomically to IndexedDB BEFORE deleting any old Discogs copy
      const record = buildRecord();
      try {
        const commitRes = await CC.commitLocalMutation({ upsertStash: record, queueOutbox: true });
        if (!record.id && commitRes.assignedId) record.id = commitRes.assignedId;
        if (snap.syncToDiscogs || attachedFromLedger) {
          clearPendingDiscogsOp(ledgerKey);
          if (isEditing && relKey && relKey !== ledgerKey) clearPendingDiscogsOp(relKey);
        }
      } catch (err) {
        setStatus('', false);
        toast('Local save failed — tap Save again to retry safely without duplicating on Discogs: ' + err.message, 5600);
        return;
      }

      // 4. Only delete old copy when ALL requested field writes succeeded (fieldRes.failedCount === 0)
      let oldDeleteWarning = '';
      if (snap.syncToDiscogs && record.pending_delete_old) {
        if (fieldRes.failedCount > 0) {
          oldDeleteWarning = `${fieldRes.failedCount} grade/note field(s) failed to sync (${fieldRes.errors[0] || ''}) — old copy #${record.pending_delete_old.releaseId} was kept safely on Discogs. Retry from Stash Detail.`;
        } else {
          setStatus(`Removing old pressing #${record.pending_delete_old.releaseId} from Discogs...`, true);
          const delRes = await attemptDeleteOldCopy(record);
          if (!delRes.ok) oldDeleteWarning = delRes.warning;
        }
      }

      await loadStashCache();
      setStatus('', false);
      updateCloudUI();
      scheduleGoogleAutoSync();

      if (oldDeleteWarning) {
        toast(`⚠️ ${oldDeleteWarning}`, 6000);
      } else if (sameReleaseSkippedRemote) {
        toast(`💾 Saved locally — found ${sameReleaseRemoteCopies} Discogs cop${sameReleaseRemoteCopies === 1 ? 'y' : 'ies'}, so remote grades were not overwritten.`, 5200);
      } else if (fieldRes.failedCount > 0) {
        toast(`⚠️ Saved to Discogs, but ${fieldRes.failedCount} field(s) failed: ${fieldRes.errors[0] || ''}`, 5200);
      } else if (attachedFromLedger) {
        toast('💾 Saved locally & linked existing Discogs copy (sync grades from Stash Detail).', 4800);
      } else if (isEditing) {
        toast(snap.syncToDiscogs
          ? '✅ Stash & Discogs updated cleanly!'
          : (pendingDiscogsSync ? '💾 Updated locally (marked Pending Discogs Sync)' : '💾 Stash updated!'));
      } else {
        toast(synced ? `✅ Saved to Discogs${fieldRes.okCount ? ' (with grades!)' : ''} & Stash!` : '💾 Saved to Local Stash!');
      }

      // Only clear editing state and reset the scanner if the user hasn't started a new scan mid-save
      if (scanRunId === snap.scanRunIdAtTap) {
        editingStashItem = null;
        document.getElementById('editModeBanner').classList.add('hidden');
        resetScanner();
      }
    } finally {
      lockKeys.forEach(k => activeDiscogsSaves.delete(k));
      if (currentInspected) {
        updateSaveButtonsState();
      } else {
        const bBoth = document.getElementById('btnSaveBoth');
        const bLocal = document.getElementById('btnSaveLocal');
        if (bBoth) bBoth.disabled = false;
        if (bLocal) bLocal.disabled = false;
      }
    }
  };

  // Offline Thrift Queue: "📥 Save Now, Verify Later" — 100% offline, ZERO Gemini/Discogs calls!
  window.saveUnverifiedOffline = async () => runButtonGuarded('btnSaveOffline', '⏳ Saving...', async () => {
    // C11: Guard against creating a duplicate unverified row while editing an existing Stash item
    if (editingStashItem) {
      toast('Finish or cancel editing the current Stash item before queuing a new offline scan.', 4200);
      return;
    }
    const titleVal = document.getElementById('fTitle').value.trim();
    const artistVal = document.getElementById('fArtist').value.trim();
    const catnoVal = document.getElementById('fCatno').value.trim();
    const barcodeVal = (stagedUpc || document.getElementById('fBarcode').value || '').replace(/\D/g, '').trim();
    const hasAnything = stagedPhotos.length > 0 || Boolean(barcodeVal) || Boolean(titleVal || artistVal || catnoVal);
    if (!hasAnything) {
      toast('Stage at least 1 photo, UPC, or title/artist first');
      return;
    }

    const now = Date.now();
    const dateTag = new Date(now).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const effFmt = getEffectiveScanFormat();
    const fmt = (effFmt !== 'Auto' && effFmt !== 'Other')
      ? effFmt
      : (document.getElementById('fFormat').value || 'Cassette');

    const photoSlots = {
      front: stagedSlots.front?.saveWebp || '',
      back: stagedSlots.back?.saveWebp || '',
      extras: (stagedSlots.extras || []).filter(Boolean).map(p => p.saveWebp)
    };
    const derived = CC.deriveThumbsFromSlots(photoSlots, '');
    const spineThumb = stagedSpineThumbUrl || stagedSlots.spine?.saveWebp || '';
    const spineSource = stagedSpineSourceUrl || stagedSlots.spine?.origDataUrl || spineThumb;
    const isSealedNow = isCurrentScanSealed();
    const isSignedNow = isCurrentScanSigned();
    const copyPrefix = (isSealedNow && isSignedNow)
      ? 'Signed / resealed. '
      : (isSignedNow ? 'Signed copy. ' : (isSealedNow ? 'Factory sealed. ' : ''));

    const rec = CC.stampStashRevision({
      sync_id: CC.generateSyncId(),
      artist: artistVal || 'Unverified Scan',
      title: titleVal || (barcodeVal ? `UPC ${barcodeVal}` : dateTag),
      format: fmt,
      catno: catnoVal,
      barcode: barcodeVal,
      label: document.getElementById('fLabel').value.trim(),
      year: document.getElementById('fYear').value.trim(),
      country: '',
      genres: [],
      media_condition: (isSealedNow && !isSignedNow) ? 'Mint (M)' : 'Not Graded',
      sleeve_condition: 'Not Graded',
      condition_note: `${copyPrefix}${barcodeVal ? `Queued offline (UPC: ${barcodeVal})` : 'Queued offline — ready to verify at home.'}`,
      is_sealed: isSealedNow,
      is_signed: isSignedNow,
      needs_verification: true,
      is_franken_copy: false,
      franken_type: '',
      franken_note: '',
      synced_to_discogs: false,
      discogs_id: null,
      intended_discogs_folder_id: CC.resolveTargetDiscogsFolderId(fmt),
      photo_slots: photoSlots,
      thumbs: derived.thumbs,
      thumb_data_url: derived.thumb_data_url,
      spine_thumb_url: spineThumb,
      spine_source_url: spineSource,
      spine_flipped: Boolean(stagedSpineFlipped),
      created_at: now,
      updated_at: now
    }, null);

    await CC.commitLocalMutation({ upsertStash: rec, queueOutbox: true });
    await loadStashCache();
    renderStash();
    updateCloudUI();
    scheduleGoogleAutoSync();
    resetScanner();
    toast('📥 Saved to Offline Queue (⏳ To Verify) — ready for next scan!', 3400);
  });

  async function hydratePhotoPairFromSavedDataUrl(dataUrl, isSpine = false, markAutoCropped = true) {
    const s = String(dataUrl || '').trim();
    if (!s || isUnresolvedDriveRef(s) || !s.startsWith('data:image/')) return null;
    const apiB64 = await renderDataUrlToCompactJpegB64(s, 2048, 0.90);
    if (!apiB64) return null;
    return { apiB64, saveWebp: s, origDataUrl: s, autoCropped: Boolean(markAutoCropped), spineCropped: Boolean(isSpine), cropBox: null, rotationDeg: 0 };
  }

  window.startEditStashItem = async (id, opts = {}) => {
    const { preloadPhotos = false } = opts || {};
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    closeStashDetail();
    setScanMode('single');
    switchView('scan');
    resetScanner();
    // C11: Capture stageSeq after resetScanner so concurrent photo staging or another edit aborts cleanly!
    const myStageSeq = ++stageSeq;

    editingStashItem = { ...it };
    const isQueued = Boolean(it.needs_verification);
    document.getElementById('editModeTitle').textContent = isQueued
      ? `⏳ Verifying Queued Scan: ${it.artist} — ${it.title}`
      : `${it.artist} — ${it.title} (${it.discogs_id ? '#' + it.discogs_id : 'Local Only'} · Saved Grade: ${shortGrade(it.media_condition || 'Not Graded')}/${shortGrade(it.sleeve_condition || 'Not Graded')})`;
    document.getElementById('chkRegradeEdit').checked = isQueued ? Boolean(cfg.autoGradeOnScan) : false;
    document.getElementById('editModeBanner').classList.remove('hidden');

    document.getElementById('fTitle').value = (isQueued && it.artist === 'Unverified Scan') ? '' : (it.title || '');
    document.getElementById('fArtist').value = (isQueued && it.artist === 'Unverified Scan') ? '' : (it.artist || '');
    document.getElementById('fCatno').value = it.catno || '';
    document.getElementById('fLabel').value = it.label || '';
    document.getElementById('fYear').value = it.year || '';
    if (it.barcode) {
      stagedUpc = String(it.barcode).replace(/\D/g, '');
      document.getElementById('fBarcode').value = stagedUpc;
    }
    if (it.format) setSelectFormatValue('fFormat', it.format);
    scanManualSealed = Boolean(it.is_sealed);
    const editSealedChk = document.getElementById('scanSealedChk');
    if (editSealedChk) editSealedChk.checked = scanManualSealed;
    scanManualSigned = Boolean(it.is_signed);
    const editSignedChk = document.getElementById('scanSignedChk');
    if (editSignedChk) editSignedChk.checked = scanManualSigned;

    if (preloadPhotos || isQueued) {
      setStatus('Loading saved photos into scanner...', true);
      try {
        const slots = getStashPhotoSlots(it);
        const frontPair = slots.front ? await hydratePhotoPairFromSavedDataUrl(slots.front, false, !isQueued) : null;
        if (stageSeq !== myStageSeq) return;
        if (frontPair) stagedSlots.front = frontPair;

        const backPair = slots.back ? await hydratePhotoPairFromSavedDataUrl(slots.back, false, !isQueued) : null;
        if (stageSeq !== myStageSeq) return;
        if (backPair) stagedSlots.back = backPair;

        if (it.spine_thumb_url) {
          const spPair = await hydratePhotoPairFromSavedDataUrl(it.spine_thumb_url, !isQueued, !isQueued);
          if (stageSeq !== myStageSeq) return;
          if (spPair) {
            spPair.detectedRole = 'spine';
            stagedSlots.spine = spPair;
            stagedSpineThumbUrl = it.spine_thumb_url;
            stagedSpineSourceUrl = it.spine_source_url || it.spine_thumb_url;
            stagedSpineFlipped = Boolean(it.spine_flipped);
          }
        }
        const maxExtras = Math.max(0, MAX_SCAN_PHOTOS - (stagedSlots.front ? 1 : 0) - (stagedSlots.back ? 1 : 0) - (stagedSlots.spine ? 1 : 0));
        for (const ex of (slots.extras || []).slice(0, maxExtras)) {
          const pair = await hydratePhotoPairFromSavedDataUrl(ex, false, !isQueued);
          if (stageSeq !== myStageSeq) return;
          if (pair) stagedSlots.extras.push(pair);
        }
        syncStagedPhotosCompat();
      } finally {
        if (stageSeq === myStageSeq) setStatus('', false);
      }
    }

    if (stageSeq !== myStageSeq) return;
    updateStageUI();
    toast(preloadPhotos || isQueued
      ? '🔍 Photos & UPC loaded — tap Search & Verify!'
      : 'Take new photos (or tap Search & Verify) to re-check this item!', 3600);
  };

  window.verifyQueuedStashItem = (id) => startEditStashItem(id, { preloadPhotos: true });

  window.cancelEditMode = () => {
    editingStashItem = null;
    document.getElementById('editModeBanner').classList.add('hidden');
    resetScanner();
  };

  window.resetScanner = () => {
    scanRunId++;
    stageSeq++;
    inspectSeq++;
    batchAutoCropCancelled = true;
    deepSearchCancelled = true;
    frankenState = null;
    renderFrankenBanner();
    CC.cancelAI();
    stopHighlightAudio();
    setStatus('', false);
    pendingVoiceRetry = null;
    stagedSlots = { front: null, back: null, spine: null, extras: [] };
    syncStagedPhotosCompat();
    stagedSpineThumbUrl = '';
    stagedSpineSourceUrl = '';
    stagedSpineFlipped = false;
    stagedSpineManual = false;
    stagedSpineDismissed = false;
    stagedUpc = '';
    camIgnoredUpc = '';
    camIgnoredUpcMisses = 0;
    currentExtracted = null;
    currentCandidates = [];
    visibleCandidateIds = null;
    broadSearchPending = false;
    lastSearchContext = null;
    showEliminatedCandidates = false;
    scanManualSealed = false;
    const sealedResetChk = document.getElementById('scanSealedChk');
    if (sealedResetChk) sealedResetChk.checked = false;
    scanManualSigned = false;
    userMarkedLooseMedia = false;
    const signedResetChk = document.getElementById('scanSignedChk');
    if (signedResetChk) signedResetChk.checked = false;
    detectiveDiffs = {};
    detectivePickId = null;
    detectiveEliminatedIds = new Set();
    detectiveInspectedIds = new Set();
    detectiveInspectedCount = 0;
    priorBestVerdict = null;
    currentInspected = null;

    document.getElementById('galleryInput').value = '';
    document.getElementById('nativeCamInput').value = '';
    document.getElementById('detectiveCard').classList.add('hidden');
    document.getElementById('candidatesCard').classList.add('hidden');
    document.getElementById('inspectorCard').classList.add('hidden');
    document.getElementById('detectedCluesLine').textContent = '';
    ['fTitle', 'fArtist', 'fCatno', 'fBarcode', 'fLabel', 'fYear', 'fDirectId', 'gNotes'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    updateStageUI();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ==================== LOCAL STASH LIST, TASTE RECALIBRATION & DETAIL VIEW ====================
  function getLatestTasteProfileTime() {
    return Math.max(
      Number(spotifyProfile?.dnaUpdatedAt || 0),
      Number(spotifyProfile?.libraryUpdatedAt || 0),
      Number(spotifyProfile?.syncedAt || 0)
    );
  }

  function isStashTasteStale(it) {
    const latest = getLatestTasteProfileTime();
    if (!latest) return false;
    const scoredRef = Number(it?.taste_profile_ts || it?.taste_scored_at || 0);
    return !scoredRef || scoredRef < latest;
  }

  async function loadStashCache() {
    const raw = await CC.idbGetAll('stash');
    for (const it of raw) {
      if (!it.sync_id) {
        it.sync_id = CC.generateSyncId();
        await CC.idbPut('stash', it);
      }
    }
    stashCache = raw.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
    document.getElementById('navStashLabel').textContent = `Stash (${stashCache.length})`;
    updateSettingsPills();
  }

  window.setStashViewMode = (mode) => {
    activeStashView = mode === 'spines' ? 'spines' : 'list';
    document.querySelectorAll('#stashViewToggle .sv-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.sview === activeStashView);
    });
    renderStash();
  };

  function updateRecalibrateStashBtn() {
    const stashPriceBtn = document.getElementById('btnStashRefreshPrices');
    if (stashPriceBtn) {
      const hasLinked = stashCache.some(x => Number(x?.discogs_id || 0) > 0);
      stashPriceBtn.classList.toggle('hidden', !hasLinked);
    }
    const recalBtn = document.getElementById('btnRecalibrateStash');
    if (!recalBtn) return;
    if (recalibratingStash) {
      recalBtn.classList.remove('hidden');
      recalBtn.disabled = true;
      recalBtn.textContent = recalibrateProgressText || '⏳ Recalibrating...';
      return;
    }
    const staleCount = stashCache.filter(isStashTasteStale).length;
    if (staleCount === 0) {
      recalBtn.classList.add('hidden');
      return;
    }
    recalBtn.classList.remove('hidden');
    recalBtn.disabled = false;
    recalBtn.textContent = `🔄 Recalibrate All (${staleCount})`;
  }

  function getDiscogsFoldersList() {
    const raw = Array.isArray(cfg.discogsFolders) && cfg.discogsFolders.length
      ? cfg.discogsFolders
      : [{ id: 1, name: 'Uncategorized', count: 0 }];
    const out = raw.filter(f => Number(f.id) !== 0).map(f => ({
      id: Number(f.id),
      name: String(f.name || `Folder ${f.id}`),
      count: Number(f.count || 0)
    }));
    if (!out.some(f => f.id === 1)) out.unshift({ id: 1, name: 'Uncategorized', count: 0 });
    return out;
  }

  function getFolderNameById(folderId) {
    if (folderId === null || folderId === undefined || folderId === '') return 'Local Only';
    const found = getDiscogsFoldersList().find(f => String(f.id) === String(folderId));
    return found ? found.name : (String(folderId) === '1' ? 'Uncategorized' : `Folder ${folderId}`);
  }

  window.selectStashFolderFilter = (folderId) => {
    const next = (folderId === null || folderId === '' || String(activeDiscogsFolderFilter) === String(folderId))
      ? null
      : String(folderId);
    activeDiscogsFolderFilter = next;
    if (next !== null && activeStashFilter === 'localonly') {
      activeStashFilter = 'all';
      document.querySelectorAll('#stashFilters .chip').forEach(c => c.classList.toggle('active', c.dataset.filter === 'all'));
    }
    renderStash();
  };

  function renderStashFolderChips() {
    const row = document.getElementById('stashFolderRow');
    if (!row) return;
    const folders = getDiscogsFoldersList();
    const hasLinkedOrFolders = Boolean(cfg.discogsUser || stashCache.some(it => it.synced_to_discogs) || folders.length > 1);
    if (!hasLinkedOrFolders) {
      row.classList.add('hidden');
      row.innerHTML = '';
      return;
    }

    const countsByFolder = {};
    let localOnlyCount = 0;
    stashCache.forEach(it => {
      if (it.synced_to_discogs && !it.discogs_removed) {
        const fid = String(it.discogs_folder_id || '1');
        countsByFolder[fid] = (countsByFolder[fid] || 0) + 1;
      } else {
        localOnlyCount++;
      }
    });

    row.classList.remove('hidden');
    const chips = folders.map(f => {
      const fid = String(f.id);
      const localCnt = countsByFolder[fid] || 0;
      const isActive = activeDiscogsFolderFilter === fid;
      return `<button type="button" class="chip ${isActive ? 'active' : ''}" data-folder-id="${esc(fid)}" onclick="selectStashFolderFilter(this.dataset.folderId)">📁 ${esc(f.name)} (${localCnt})</button>`;
    });
    const localChipActive = activeStashFilter === 'localonly' && activeDiscogsFolderFilter === null;
    chips.push(`<button type="button" class="chip ${localChipActive ? 'active' : ''}" onclick="selectLocalOnlyQuickFilter()">💾 Local Only (${localOnlyCount})</button>`);
    row.innerHTML = chips.join('');
  }

  window.selectLocalOnlyQuickFilter = () => {
    activeDiscogsFolderFilter = null;
    activeStashFilter = activeStashFilter === 'localonly' ? 'all' : 'localonly';
    document.querySelectorAll('#stashFilters .chip').forEach(c => c.classList.toggle('active', c.dataset.filter === activeStashFilter));
    renderStash();
  };

  const ALPHA_RAIL_LETTERS = ['#', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
  let alphaRailBound = false;

  function sortKeyIgnoreThe(str) {
    return CC.foldText(String(str || '')).trim().toLowerCase().replace(/^the\s+/, '').trim();
  }

  function alphaBucketForText(str) {
    const k = sortKeyIgnoreThe(str);
    const ch = k.charAt(0).toUpperCase();
    return /^[A-Z]$/.test(ch) ? ch : '#';
  }

  function getItemApproxUsd(it) {
    if (it.est_usd != null && Number.isFinite(Number(it.est_usd))) return Number(it.est_usd);
    if (it.est_price == null) return null;
    const u = toApproxUsd(it.est_price, it.est_currency || 'USD');
    return u !== null ? u : (Number.isFinite(Number(it.est_price)) ? Number(it.est_price) : null);
  }

  window.onStashSortChange = (val) => {
    activeStashSort = val || 'newest';
    try { localStorage.setItem(STASH_SORT_KEY, activeStashSort); } catch (_) {}
    renderStash();
  };

  function scrollToStashAlphaLetter(letter) {
    const target = document.querySelector(`#stashList [data-alpha-anchor="${CSS.escape(letter)}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.querySelectorAll('#stashAlphaRail .stash-alpha-letter').forEach(b => {
        b.classList.toggle('active', b.dataset.letter === letter);
      });
    }
  }

  function initStashAlphaRailEvents() {
    if (alphaRailBound) return;
    const rail = document.getElementById('stashAlphaRail');
    if (!rail) return;
    alphaRailBound = true;
    let dragging = false;
    let lastLetter = '';

    const handlePoint = (clientX, clientY) => {
      const el = document.elementFromPoint(clientX, clientY);
      const btn = el?.closest?.('.stash-alpha-letter');
      if (btn && !btn.classList.contains('dim') && btn.dataset.letter && btn.dataset.letter !== lastLetter) {
        lastLetter = btn.dataset.letter;
        scrollToStashAlphaLetter(lastLetter);
      }
    };

    rail.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastLetter = '';
      try { rail.setPointerCapture(e.pointerId); } catch (_) {}
      handlePoint(e.clientX, e.clientY);
    });
    rail.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      handlePoint(e.clientX, e.clientY);
    });
    const endDrag = () => { dragging = false; lastLetter = ''; };
    rail.addEventListener('pointerup', endDrag);
    rail.addEventListener('pointercancel', endDrag);
  }

  function renderStashAlphaRail(populatedLetters, showRail) {
    const rail = document.getElementById('stashAlphaRail');
    const list = document.getElementById('stashList');
    if (!rail) return;
    if (!showRail || !populatedLetters || populatedLetters.size === 0 || currentView !== 'stash') {
      rail.classList.add('hidden');
      rail.innerHTML = '';
      if (list) list.classList.remove('stash-list-has-rail');
      return;
    }
    initStashAlphaRailEvents();
    rail.classList.remove('hidden');
    if (list) list.classList.add('stash-list-has-rail');
    rail.innerHTML = ALPHA_RAIL_LETTERS.map(ch => {
      const has = populatedLetters.has(ch);
      return `<button type="button" class="stash-alpha-letter ${has ? '' : 'dim'}" data-letter="${ch}" ${has ? '' : 'disabled tabindex="-1"'}>${ch}</button>`;
    }).join('');
  }

  window.renderStash = () => {
    renderStashFolderChips();

    const toVerifyCount = stashCache.filter(it => Boolean(it.needs_verification)).length;
    const chipTv = document.getElementById('chipToVerify');
    if (chipTv) {
      chipTv.textContent = toVerifyCount > 0 ? `⏳ To Verify (${toVerifyCount})` : '⏳ To Verify';
      chipTv.classList.toggle('hidden', toVerifyCount === 0 && activeStashFilter !== 'toverify');
    }

    const sortEl = document.getElementById('stashSort');
    if (sortEl && sortEl.value !== activeStashSort) sortEl.value = activeStashSort;

    const syncLine = document.getElementById('stashDiscogsSyncLine');
    if (syncLine) {
      if (cfg.discogsUser) {
        const lastTxt = cfg.discogsLastSyncAt ? `Last synced ${new Date(cfg.discogsLastSyncAt).toLocaleString()}` : 'Not synced yet';
        syncLine.textContent = `Discogs @${cfg.discogsUser} · ${lastTxt}`;
      } else {
        syncLine.textContent = 'Connect Discogs in Settings to mirror your collection copies & folders.';
      }
    }

    const q = norm(document.getElementById('stashSearch').value);
    const filtered = stashCache.filter(it => {
      if (activeStashFilter === 'toverify' && !it.needs_verification) return false;
      if (['Cassette', 'CD', 'Vinyl'].includes(activeStashFilter) && norm(it.format) !== norm(activeStashFilter)) return false;
      if (activeStashFilter === 'other') {
        if (CC.isPrimaryMediaFormat(it.format)) return false;
        if (activeStashOtherFormat && norm(it.format) !== norm(activeStashOtherFormat)) return false;
      }
      if (activeStashFilter === 'highvalue' && !it.is_high_value && !it.is_scarce) return false;
      if (activeStashFilter === 'keep' && (it.taste_score || 0) < 7) return false;
      if (activeStashFilter === 'lowconf' && !(it.discogs_id && (it.have ?? 0) < 15)) return false;
      if (activeStashFilter === 'localonly' && (it.synced_to_discogs && !it.discogs_removed)) return false;
      if (activeDiscogsFolderFilter !== null) {
        if (!it.synced_to_discogs || it.discogs_removed) return false;
        if (String(it.discogs_folder_id || '1') !== String(activeDiscogsFolderFilter)) return false;
      }
      if (!q) return true;
      return norm(`${it.artist} ${it.title} ${it.catno} ${it.label} ${it.condition_note} ${getFolderNameById(it.discogs_folder_id)} ${(it.tracklist || []).map(t => `${t.artist || ''} ${t.title}`).join(' ')}`).includes(q);
    });

    // Apply selected Stash Sort order
    filtered.sort((a, b) => {
      switch (activeStashSort) {
        case 'artist_az': {
          const ka = sortKeyIgnoreThe(a.artist || '');
          const kb = sortKeyIgnoreThe(b.artist || '');
          const c = ka.localeCompare(kb);
          if (c !== 0) return c;
          return sortKeyIgnoreThe(a.title || '').localeCompare(sortKeyIgnoreThe(b.title || ''));
        }
        case 'title_az': {
          const c = sortKeyIgnoreThe(a.title || '').localeCompare(sortKeyIgnoreThe(b.title || ''));
          if (c !== 0) return c;
          return sortKeyIgnoreThe(a.artist || '').localeCompare(sortKeyIgnoreThe(b.artist || ''));
        }
        case 'value_desc': {
          const va = getItemApproxUsd(a);
          const vb = getItemApproxUsd(b);
          if (va === null && vb === null) return (b.created_at || 0) - (a.created_at || 0);
          if (va === null) return 1;
          if (vb === null) return -1;
          return vb - va;
        }
        case 'value_asc': {
          const va = getItemApproxUsd(a);
          const vb = getItemApproxUsd(b);
          if (va === null && vb === null) return (b.created_at || 0) - (a.created_at || 0);
          if (va === null) return 1;
          if (vb === null) return -1;
          return va - vb;
        }
        case 'taste_desc': {
          const ta = Number(a.taste_score || 0);
          const tb = Number(b.taste_score || 0);
          if (tb !== ta) return tb - ta;
          return (b.created_at || 0) - (a.created_at || 0);
        }
        case 'year_desc': {
          const ya = Number(String(a.year || '').match(/\d{4}/)?.[0] || 0);
          const yb = Number(String(b.year || '').match(/\d{4}/)?.[0] || 0);
          if (yb !== ya) return yb - ya;
          return (b.created_at || 0) - (a.created_at || 0);
        }
        case 'year_asc': {
          const ya = Number(String(a.year || '').match(/\d{4}/)?.[0] || 9999);
          const yb = Number(String(b.year || '').match(/\d{4}/)?.[0] || 9999);
          if (ya !== yb) return ya - yb;
          return (b.created_at || 0) - (a.created_at || 0);
        }
        default:
          return (b.created_at || 0) - (a.created_at || 0);
      }
    });

    updateRecalibrateStashBtn();

    const totalValUsd = filtered.reduce((s, it) => {
      const u = getItemApproxUsd(it);
      return s + (u !== null ? u : 0);
    }, 0);
    const dispCur = CC.getDisplayCurrency();
    const dispTotal = CC.convertCurrency(totalValUsd, 'USD', dispCur);
    const dispSym = CC.getCurrencySymbol(dispCur);
    document.getElementById('stashStats').textContent = `${filtered.length} items · ~${dispSym}${Math.round(dispTotal ?? totalValUsd)}`;

    const list = document.getElementById('stashList');
    if (!filtered.length) {
      renderStashAlphaRail(null, false);
      const hasDriveCfg = Boolean(CC.isGoogleSignedIn() || cfg.googleBoundEmail || cfg.googleEmail || cfg.googleLastSyncAt || cfg.googleLastLoadAt);
      const emptyAction = hasDriveCfg
        ? `<button type="button" class="btn btn-green btn-sm" style="margin-top:8px;" onclick="syncStashWithCloudUI()">☁️ Sync with Cloud</button>`
        : `<button type="button" class="btn btn-secondary btn-sm" style="margin-top:8px;" onclick="switchView('settings')">⚙️ Connect Google Cloud or Discogs</button>`;
      const emptyMsg = activeDiscogsFolderFilter !== null
        ? `No copies in folder "${esc(getFolderNameById(activeDiscogsFolderFilter))}" yet.`
        : (stashCache.length ? 'No matching items in this filter.' : 'Your Stash is empty. Scan an item, connect Google Cloud Sync, or pull your Discogs collection in Settings.');
      list.innerHTML = `<div class="card"><p>${emptyMsg}</p>${!stashCache.length ? emptyAction : ''}</div>`;
      return;
    }

    const isAlphaSort = activeStashSort === 'artist_az' || activeStashSort === 'title_az';

    if (activeStashView === 'spines') {
      const spineLetters = new Set();
      const seenAnchors = new Set();
      list.innerHTML = `<div class="spine-shelf">${filtered.map(it => {
        const tasteTxt = it.taste_score ? `${it.taste_score}/10` : '';
        const priceTxt = it.est_price != null ? formatMoney(it.est_price, it.est_currency || 'USD') : '';
        let anchorAttr = '';
        if (isAlphaSort) {
          const ch = alphaBucketForText(activeStashSort === 'artist_az' ? it.artist : it.title);
          spineLetters.add(ch);
          if (!seenAnchors.has(ch)) { seenAnchors.add(ch); anchorAttr = ` data-alpha-anchor="${ch}"`; }
        }
        if (it.spine_thumb_url) {
          return `
            <div class="spine-row"${anchorAttr} onclick="openStashDetail(${it.id})">
              <div class="spine-img-wrap">
                ${renderPhotoImgOrPlaceholder(it.spine_thumb_url, 'spine-img', `alt="${esc(it.artist)} — ${esc(it.title)}"`)}
                ${(tasteTxt || priceTxt) ? `<div class="spine-img-tag">${priceTxt ? `<span>${esc(priceTxt)}</span>` : ''}${tasteTxt ? `<span style="color:var(--spotify);">${esc(tasteTxt)}</span>` : ''}</div>` : ''}
              </div>
            </div>
          `;
        }
        const accentCls = it.is_high_value ? 's-val' : ((it.taste_score || 0) >= 7 ? 's-keep' : '');
        const metaParts = [it.catno || '', it.format || '', tasteTxt].filter(Boolean).join(' · ');
        return `
          <div class="spine-row"${anchorAttr} onclick="openStashDetail(${it.id})">
            <div class="spine-typo ${accentCls}">
              <span class="spine-typo-title">${esc(it.artist || '?')} — ${esc(it.title || '?')}</span>
              <span class="spine-typo-meta">${esc(metaParts || '—')}</span>
            </div>
          </div>
        `;
      }).join('')}</div>`;
      renderStashAlphaRail(spineLetters, isAlphaSort);
      return;
    }

    const copyIndexMap = computeStashCopyIndexMap(stashCache);

    const renderStashCard = (it) => {
      const priceText = it.est_price != null ? formatMoney(it.est_price, it.est_currency || 'USD') : '—';
      const priceCls = it.est_price == null ? 'c-muted' : (it.is_high_value ? 'c-yellow' : '');
      const tasteText = it.taste_score ? `${it.taste_score}/10` : '—';
      const tasteCls = !it.taste_score ? 'c-muted' : (it.taste_score >= 7 ? 'c-green' : it.taste_score >= 5 ? 'c-blue' : 'c-red');
      const gradeText = formatGridGrade(it.media_condition, it.sleeve_condition);
      const gradeCls = gradeText === '—' ? 'c-muted' : '';

      let syncText = 'LOCAL';
      let syncCls = 'c-muted';
      if (it.needs_verification) {
        syncText = 'TO VERIFY'; syncCls = 'c-yellow';
      } else if (it.discogs_removed) {
        syncText = 'REMOVED'; syncCls = 'c-yellow';
      } else if (it.synced_to_discogs) {
        if (it.pending_delete_old) { syncText = 'OLD COPY'; syncCls = 'c-yellow'; }
        else { syncText = getFolderNameById(it.discogs_folder_id || '1').toUpperCase(); syncCls = 'c-green'; }
      } else if (it.pending_discogs_sync) {
        syncText = 'PENDING'; syncCls = 'c-red';
      }

      const copyInfo = copyIndexMap.get(it.id);
      const flags = [
        it.is_sealed ? (it.is_signed ? `<span class="badge badge-yellow">🔒 RESEALED</span>` : `<span class="badge badge-green">🔒 SEALED</span>`) : '',
        it.is_signed ? `<span class="badge badge-signed">✍️ SIGNED</span>` : '',
        (copyInfo && copyInfo.total > 1) ? `<span class="badge badge-blue">COPY ${copyInfo.copyNum}/${copyInfo.total}</span>` : '',
        it.needs_verification ? `<span class="badge badge-yellow">⏳ TO VERIFY</span>` : '',
        it.is_franken_copy ? `<span class="badge badge-red">🧟 FRANKEN</span>` : '',
        it.is_high_value ? `<span class="badge badge-yellow">🔥 VALUE</span>` : '',
        it.is_scarce ? `<span class="badge badge-purple">💎 SCARCE</span>` : '',
        it.discogs_removed ? `<span class="badge badge-yellow">Removed from Discogs</span>` : '',
        it.discogs_link_ambiguous ? `<span class="badge badge-yellow">⚠️ Link Copy</span>` : '',
        (Array.isArray(it.conflicts) && it.conflicts.length) ? `<span class="badge badge-purple">⚠️ Sync Conflict</span>` : '',
        isStashTasteStale(it) ? `<button type="button" class="badge badge-purple" style="border:none; cursor:pointer;" onclick="event.stopPropagation(); recalibrateSingleStashItem(${it.id});" title="Recalibrate taste for this item only">🔄 TASTE</button>` : '',
        it.spine_thumb_url ? `<span class="badge badge-mono">SPINE</span>` : ''
      ].filter(Boolean).join('');

      return `
        <div class="stash-item" onclick="openStashDetail(${it.id})">
          <div class="stash-top">
            ${renderPhotoImgOrPlaceholder(it.thumb_data_url || '', 'stash-thumb', `onerror="this.style.visibility='hidden'"`)}
            <div class="stash-body">
              <div class="candidate-title">${esc(it.artist)} — ${esc(it.title)}</div>
              <div class="stash-sub">${esc(it.format)} · ${esc(it.country || '?')} · ${esc(it.year || '?')} · ${esc(it.catno || 'No Cat#')}</div>
              ${flags ? `<div class="stash-flags">${flags}</div>` : ''}
            </div>
            <span class="stash-chev">›</span>
          </div>
          <div class="stash-grid">
            <div class="stash-grid-cell ${priceCls}">${esc(priceText)}</div>
            <div class="stash-grid-cell ${tasteCls}">${esc(tasteText)}</div>
            <div class="stash-grid-cell ${gradeCls}">${esc(gradeText)}</div>
            <div class="stash-grid-cell ${syncCls}">${esc(syncText)}</div>
          </div>
        </div>
      `;
    };

    if (activeStashSort === 'artist_az') {
      const groups = [];
      const groupMap = new Map();
      const populatedLetters = new Set();
      filtered.forEach(it => {
        const displayArtist = String(it.artist || 'Unknown Artist').trim();
        const key = sortKeyIgnoreThe(displayArtist) || 'unknown artist';
        const letter = alphaBucketForText(displayArtist);
        populatedLetters.add(letter);
        if (!groupMap.has(key)) {
          const g = { label: displayArtist, letter, items: [] };
          groupMap.set(key, g);
          groups.push(g);
        }
        groupMap.get(key).items.push(it);
      });
      const seenLetters = new Set();
      list.innerHTML = groups.map(g => {
        const anchor = !seenLetters.has(g.letter) ? ` data-alpha-anchor="${g.letter}"` : '';
        seenLetters.add(g.letter);
        return `<div class="stash-group-hdr"${anchor}><strong>${esc(g.label)}</strong><span>${g.items.length}</span></div>` +
          g.items.map(renderStashCard).join('');
      }).join('');
      renderStashAlphaRail(populatedLetters, true);
      return;
    }

    if (activeStashSort === 'title_az') {
      const groups = [];
      const groupMap = new Map();
      const populatedLetters = new Set();
      filtered.forEach(it => {
        const letter = alphaBucketForText(it.title || '');
        populatedLetters.add(letter);
        if (!groupMap.has(letter)) {
          const g = { letter, items: [] };
          groupMap.set(letter, g);
          groups.push(g);
        }
        groupMap.get(letter).items.push(it);
      });
      list.innerHTML = groups.map(g =>
        `<div class="stash-group-hdr" data-alpha-anchor="${g.letter}"><strong>${g.letter}</strong><span>${g.items.length}</span></div>` +
        g.items.map(renderStashCard).join('')
      ).join('');
      renderStashAlphaRail(populatedLetters, true);
      return;
    }

    renderStashAlphaRail(null, false);
    list.innerHTML = filtered.map(renderStashCard).join('');
  };

  const TASTE_FIELDS = [
    'taste_score', 'taste_verdict', 'taste_summary', 'context_note',
    'notable_songs', 'litmus_track', 'litmus_artist', 'taste_scored_at', 'taste_profile_ts'
  ];

  window.recalibrateSingleStashItem = async (id) => runButtonGuarded('sdBtnRecheckTaste', '⏳ Checking...', async () => {
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    if (getTasteRecheckState(it).disabled) return;
    if (!CC.isAiReady()) { toast('Add your Gemini API Key in Settings first'); guideUserToSetting('gemini'); return; }
    if (rescoringStashItemId === id) return;

    rescoringStashItemId = id;
    const targetSyncId = it.sync_id || null;
    const origArtist = it.artist || '';
    const origTitle = it.title || '';
    const fallbackTrack = it.tracklist?.[0]?.title || it.litmus_track || '';
    const capturedFp = getPressingFingerprint(it);
    const startProfileTs = getLatestTasteProfileTime();

    const localMatch = checkLocalSpotify(it);
    it.spotify_matches = localMatch;
    const prompt = buildTasteEvaluationPrompt(it, { localMatch });

    setStatus(`🔄 Re-scoring "${origArtist} — ${origTitle}"...`, true, { cancellable: true });
    try {
      const res = await CC.callAI([{ text: prompt }], null, {
        retryLabel: 'Stash Re-Score',
        validate: (r) => Boolean(parseValidTasteResult(r))
      });
      const parsed = parseValidTasteResult(res);
      if (!parsed) throw new Error('Invalid AI taste score returned');

      const tastePatch = {
        taste_score: parsed.score,
        taste_verdict: parsed.verdict,
        taste_summary: parsed.summary || '',
        context_note: parsed.context_note !== undefined ? parsed.context_note : '',
        notable_songs: normalizeNotableList(parsed.notable_songs, origArtist),
        litmus_track: parsed.litmus_track || fallbackTrack,
        litmus_artist: parsed.litmus_artist !== undefined ? parsed.litmus_artist : '',
        taste_scored_at: Date.now(),
        taste_profile_ts: startProfileTs
      };

      const mutRes = await CC.mutateStashItemIfAlive(
        id,
        targetSyncId,
        (live) => {
          if (getLatestTasteProfileTime() !== startProfileTs) return null;
          if (!pressingFingerprintsMatch(getPressingFingerprint(live), capturedFp)) return null;
          return { ...live, ...tastePatch };
        },
        TASTE_FIELDS
      );

      tasteCache.delete(`${norm(origArtist)}|${norm(origTitle)}|${TASTE_CACHE_VER}`);
      await loadStashCache();
      renderStash();
      setStatus('', false);
      rescoringStashItemId = null;

      if (mutRes.aborted) {
        toast(
          mutRes.reason === 'noop'
            ? 'Pressing or Taste Profile changed while re-scoring — stale score discarded'
            : 'Item was deleted while re-scoring — taste update discarded',
          4000
        );
        return;
      }

      updateCloudUI();
      scheduleGoogleAutoSync();
      if (activeStashItem?.id === id) openStashDetail(id, true);
      toast(`✅ Re-scored: ${tastePatch.taste_score}/10 (${tastePatch.taste_verdict})`, 3200);
    } catch (err) {
      setStatus('', false);
      if (err.name !== 'AbortError') toast('Re-score failed: ' + err.message, 4500);
    } finally {
      if (rescoringStashItemId === id) rescoringStashItemId = null;
    }
  });

  window.recalibrateStashBatch = async (opts = {}) => runButtonGuarded('btnRecalibrateStash', '⏳ Recalibrating...', async () => {
    const { silentConfirm = false, skipConfirm = false, scope = null, suppressAutoSync = false } = (opts && typeof opts === 'object') ? opts : {};
    const noPrompt = Boolean(silentConfirm || skipConfirm);
    if (!CC.isAiReady()) { if (!noPrompt) { toast('Add your Gemini API Key in Settings first'); guideUserToSetting('gemini'); } return { updated: 0, failed: 0, skipped: true }; }
    if (!stashCache.length) { if (!noPrompt) toast('Your Stash is empty'); return { updated: 0, failed: 0, skipped: true }; }
    if (recalibratingStash) { if (!noPrompt) toast('Recalibration already running'); return { updated: 0, failed: 0, skipped: true }; }

    const staleItems = stashCache.filter(isStashTasteStale);
    let targets = scope === 'all' ? stashCache.slice() : (scope === 'stale' ? staleItems : staleItems);
    if (!noPrompt) {
      if (staleItems.length > 0 && staleItems.length < stashCache.length) {
        if (!confirm(`Recalibrate ${staleItems.length} stale Stash item(s) whose Taste Profile / music library changed?`)) return { updated: 0, failed: 0, cancelled: true };
      } else if (staleItems.length === 0) {
        if (!confirm(`All ${stashCache.length} Stash items are up to date. Re-score ALL ${stashCache.length} items anyway?`)) return { updated: 0, failed: 0, cancelled: true };
        targets = stashCache.slice();
      } else {
        if (!confirm(`Recalibrate all ${targets.length} Stash item(s) against your latest Taste Profile?`)) return { updated: 0, failed: 0, cancelled: true };
      }
    }
    if (!targets.length) return { updated: 0, failed: 0, skipped: true };

    const BATCH_SIZE = 12;
    const startProfileTs = getLatestTasteProfileTime();
    recalibratingStash = true;
    recalibrateProgressText = `⏳ Recalibrating 1–${Math.min(BATCH_SIZE, targets.length)} of ${targets.length}...`;
    updateRecalibrateStashBtn();

    let updatedTotal = 0;
    let failedTotal = 0;
    let skippedDeletedTotal = 0;

    const buildTastePatchForLive = (liveRow, parsed, nowTs) => {
      const next = {
        ...liveRow,
        taste_score: parsed.score,
        taste_verdict: parsed.verdict,
        taste_scored_at: nowTs,
        taste_profile_ts: startProfileTs
      };
      if (parsed.summary) next.taste_summary = parsed.summary;
      if (parsed.context_note !== undefined) next.context_note = parsed.context_note;
      if (Array.isArray(parsed.notable_songs)) {
        next.notable_songs = normalizeNotableList(parsed.notable_songs, liveRow.artist).slice(0, 4);
      }
      if (parsed.litmus_track) next.litmus_track = parsed.litmus_track;
      else if (!liveRow.litmus_track && liveRow.tracklist?.[0]?.title) next.litmus_track = liveRow.tracklist[0].title;
      if (parsed.litmus_artist !== undefined) next.litmus_artist = parsed.litmus_artist;
      return next;
    };

    try {
      for (let start = 0; start < targets.length; start += BATCH_SIZE) {
        if (!recalibratingStash) break;
        if (getLatestTasteProfileTime() !== startProfileTs) {
          toast('Taste Profile changed mid-recalibration — stopping to avoid writing stale scores', 4600);
          break;
        }
        const chunk = targets.slice(start, start + BATCH_SIZE);
        const endNum = start + chunk.length;
        recalibrateProgressText = `⏳ Recalibrating ${start + 1}–${endNum} of ${targets.length}...`;
        updateRecalibrateStashBtn();
        setStatus(`🔄 Recalibrating ${start + 1}–${endNum} of ${targets.length}...`, true, { cancellable: true });

        const chunkWithMatches = chunk.map(it => {
          const lm = checkLocalSpotify(it);
          return { it, lm, fp: getPressingFingerprint(it) };
        });

        const chunkUpdates = [];
        let batchParseFailed = false;
        try {
          const prompt = buildTasteEvaluationPrompt(chunkWithMatches);
          const batchRes = await CC.callAI([{ text: prompt }], null, {
            retryLabel: `Recalibrate ${start + 1}-${endNum}`,
            maxOutputTokens: 8192,
            validate: (r) => Array.isArray(r?.scores) && r.scores.length > 0 &&
              r.scores.every(s => s && typeof s === 'object' && Number.isInteger(Number(s.idx)) && Boolean(parseValidTasteResult(s)))
          });
          if (!recalibratingStash) break;

          const validEntries = (batchRes?.scores || []).filter(s => s && typeof s === 'object' && Number.isInteger(Number(s.idx)));
          const scoreMap = new Map(validEntries.map(s => [Number(s.idx), s]));
          const now = Date.now();
          for (let i = 0; i < chunkWithMatches.length; i++) {
            const sc = scoreMap.get(i);
            const parsed = parseValidTasteResult(sc);
            if (!parsed) { failedTotal++; continue; }
            const { it: targetItem, fp: capturedFp } = chunkWithMatches[i];
            chunkUpdates.push({
              id: targetItem.id,
              sync_id: targetItem.sync_id || null,
              patchFn: (liveRow) => {
                if (getLatestTasteProfileTime() !== startProfileTs) return null;
                if (!pressingFingerprintsMatch(getPressingFingerprint(liveRow), capturedFp)) return null;
                return buildTastePatchForLive(liveRow, parsed, now);
              }
            });
          }
        } catch (chunkErr) {
          if (chunkErr?.name === 'AbortError' || !recalibratingStash) throw chunkErr;
          if (chunkErr?.code !== 'AI_JSON_PARSE') throw chunkErr;
          batchParseFailed = true;
        }

        // Resilient 6+6 split fallback first (saves up to 10 Gemini calls vs immediate 1-by-1!) before 1-by-1 fallback
        if (batchParseFailed) {
          const mid = Math.ceil(chunkWithMatches.length / 2);
          const subBatches = chunkWithMatches.length > 2
            ? [
                { items: chunkWithMatches.slice(0, mid), offset: 0 },
                { items: chunkWithMatches.slice(mid), offset: mid }
              ].filter(sb => sb.items.length > 0)
            : [{ items: chunkWithMatches, offset: 0 }];

          for (let sbIdx = 0; sbIdx < subBatches.length; sbIdx++) {
            if (!recalibratingStash || getLatestTasteProfileTime() !== startProfileTs) break;
            const { items: subItems, offset: subOff } = subBatches[sbIdx];
            const subStartNum = start + subOff + 1;
            const subEndNum = start + subOff + subItems.length;
            let subFailed = subItems.length <= 1;

            if (subItems.length > 1) {
              recalibrateProgressText = `⏳ Split retry ${subStartNum}–${subEndNum} of ${targets.length}...`;
              updateRecalibrateStashBtn();
              setStatus(`🔄 Recalibrating ${subStartNum}–${subEndNum} of ${targets.length} (split batch)...`, true, { cancellable: true });
              try {
                const subPrompt = buildTasteEvaluationPrompt(subItems);
                const subRes = await CC.callAI([{ text: subPrompt }], null, {
                  retryLabel: `Recalibrate split ${subStartNum}-${subEndNum}`,
                  maxOutputTokens: 6144,
                  validate: (r) => Array.isArray(r?.scores) && r.scores.length > 0 &&
                    r.scores.every(s => s && typeof s === 'object' && Number.isInteger(Number(s.idx)) && Boolean(parseValidTasteResult(s)))
                });
                if (!recalibratingStash) break;
                const subEntries = (subRes?.scores || []).filter(s => s && typeof s === 'object' && Number.isInteger(Number(s.idx)));
                const subMap = new Map(subEntries.map(s => [Number(s.idx), s]));
                const nowSub = Date.now();
                for (let j = 0; j < subItems.length; j++) {
                  const sc = subMap.get(j);
                  const parsedSub = parseValidTasteResult(sc);
                  if (!parsedSub) { failedTotal++; continue; }
                  const { it: targetItem, fp: capturedFp } = subItems[j];
                  chunkUpdates.push({
                    id: targetItem.id,
                    sync_id: targetItem.sync_id || null,
                    patchFn: (liveRow) => {
                      if (getLatestTasteProfileTime() !== startProfileTs) return null;
                      if (!pressingFingerprintsMatch(getPressingFingerprint(liveRow), capturedFp)) return null;
                      return buildTastePatchForLive(liveRow, parsedSub, nowSub);
                    }
                  });
                }
              } catch (subErr) {
                if (subErr?.name === 'AbortError' || !recalibratingStash) throw subErr;
                if (subErr?.code !== 'AI_JSON_PARSE') throw subErr;
                subFailed = true;
              }
            }

            if (subFailed) {
              for (let j = 0; j < subItems.length; j++) {
                if (!recalibratingStash || getLatestTasteProfileTime() !== startProfileTs) break;
                const { it, lm, fp: capturedFp } = subItems[j];
                const itemNum = start + subOff + j + 1;
                recalibrateProgressText = `⏳ Fallback ${itemNum}/${targets.length}...`;
                updateRecalibrateStashBtn();
                setStatus(`🔄 Recalibrating item ${itemNum}/${targets.length} (1-by-1 fallback)...`, true, { cancellable: true });
                try {
                  const singlePrompt = buildTasteEvaluationPrompt(it, { localMatch: lm });
                  const singleRes = await CC.callAI([{ text: singlePrompt }], null, {
                    retryLabel: `Recalibrate ${itemNum}/${targets.length}`,
                    maxOutputTokens: 2048,
                    validate: (r) => Boolean(parseValidTasteResult(r))
                  });
                  if (!recalibratingStash) break;
                  const parsedSingle = parseValidTasteResult(singleRes);
                  if (!parsedSingle) { failedTotal++; continue; }
                  const nowSingle = Date.now();
                  chunkUpdates.push({
                    id: it.id,
                    sync_id: it.sync_id || null,
                    patchFn: (liveRow) => {
                      if (getLatestTasteProfileTime() !== startProfileTs) return null;
                      if (!pressingFingerprintsMatch(getPressingFingerprint(liveRow), capturedFp)) return null;
                      return buildTastePatchForLive(liveRow, parsedSingle, nowSingle);
                    }
                  });
                } catch (singleErr) {
                  if (singleErr?.name === 'AbortError' || !recalibratingStash) throw singleErr;
                  failedTotal++;
                }
              }
            }

            if (sbIdx + 1 < subBatches.length && recalibratingStash) {
              await CC.sleep(1500);
            }
          }
        }

        if (chunkUpdates.length > 0) {
          const commitRes = await CC.mutateBatchStashItemsIfAlive(chunkUpdates, TASTE_FIELDS, true);
          updatedTotal += Number(commitRes?.updatedCount || 0);
          skippedDeletedTotal += Number(commitRes?.skippedDeletedCount || 0);
        }

        await loadStashCache();
        renderStash();
        if (start + BATCH_SIZE < targets.length && recalibratingStash) {
          await CC.sleep(1500);
        }
      }

      tasteCache.clear();
      setStatus('', false);
      if (updatedTotal > 0) {
        updateCloudUI();
        if (!suppressAutoSync) scheduleGoogleAutoSync();
      }
      if (failedTotal > 0) {
        toast(`⚠️ Recalibrated ${updatedTotal} item(s), ${failedTotal} failed`, 4600);
      } else if (updatedTotal > 0) {
        const delNote = skippedDeletedTotal > 0 ? ` (${skippedDeletedTotal} deleted skipped)` : '';
        toast(`✅ Recalibrated ${updatedTotal} Stash item(s)!${delNote}`, 3600);
      }
      return { updated: updatedTotal, failed: failedTotal, skippedDeleted: skippedDeletedTotal, total: targets.length, cancelled: !recalibratingStash };
    } catch (err) {
      setStatus('', false);
      if (err.name !== 'AbortError') toast(`Recalibration stopped after ${updatedTotal} item(s): ${err.message}`, 4800);
      return { updated: updatedTotal, failed: failedTotal + Math.max(0, targets.length - updatedTotal - failedTotal - skippedDeletedTotal), skippedDeleted: skippedDeletedTotal, total: targets.length, error: err?.message || 'Failed', cancelled: err?.name === 'AbortError' };
    } finally {
      recalibratingStash = false;
      recalibrateProgressText = '';
      updateRecalibrateStashBtn();
    }
  });

  function getStashPhotoSlots(it) {
    return CC.normalizePhotoSlots(it);
  }

  function getStashCoverSlotTiles(it) {
    if (!it) return [];
    const slots = getStashPhotoSlots(it);
    const tiles = [];
    if (slots.front) tiles.push({ slotKey: 'front', extraIdx: -1, label: 'FRONT', src: slots.front });
    if (slots.back) tiles.push({ slotKey: 'back', extraIdx: -1, label: 'BACK', src: slots.back });
    (slots.extras || []).forEach((src, i) => {
      if (src) tiles.push({ slotKey: 'extra', extraIdx: i, label: i === 0 ? 'EXTRA' : `EXTRA ${i + 1}`, src });
    });
    return tiles;
  }

  function getStashCoverPhotos(it) {
    if (!it) return [];
    const tiles = getStashCoverSlotTiles(it);
    if (tiles.length) return tiles.map(t => t.src);
    return it.thumb_data_url ? [it.thumb_data_url] : [];
  }

  window.openStashLightbox = (idx) => {
    if (!activeStashItem) return;
    const photos = getStashCoverPhotos(activeStashItem);
    const target = photos[idx];
    if (isUnresolvedDriveRef(target)) {
      toast('☁️ Photo is still in Google Cloud — tap Sync with Cloud to download it first', 3600);
      return;
    }
    const resolved = photos.filter(p => p && !isUnresolvedDriveRef(p));
    const adjIdx = Math.max(0, resolved.indexOf(target));
    if (!resolved.length) return;
    openLightbox(resolved, adjIdx);
  };

  window.openStashSpineLightbox = () => {
    if (!activeStashItem?.spine_thumb_url) return;
    if (isUnresolvedDriveRef(activeStashItem.spine_thumb_url)) {
      toast('☁️ Spine photo is still in Google Cloud — tap Sync with Cloud to download it first', 3600);
      return;
    }
    openLightbox([activeStashItem.spine_thumb_url], 0);
  };

  let stashReplaceTarget = null;

  window.toggleStashPhotoManager = (id) => {
    stashPhotoManagerOpen = !stashPhotoManagerOpen;
    stashAddPhotoMenuOpen = false;
    if (activeStashItem?.id === id) openStashDetail(id, true);
  };

  window.toggleStashAddPhotoMenu = (ev) => {
    if (ev) ev.stopPropagation();
    stashAddPhotoMenuOpen = !stashAddPhotoMenuOpen;
    const m = document.getElementById('sdAddSlotMenu');
    if (m) m.classList.toggle('hidden', !stashAddPhotoMenuOpen);
  };

  window.triggerStashPhotoAdd = (slot, ev) => {
    if (ev) ev.stopPropagation();
    stashAddPhotoMenuOpen = false;
    const m = document.getElementById('sdAddSlotMenu');
    if (m) m.classList.add('hidden');
    stashReplaceTarget = null;
    const map = { front: 'sdPhotoFront', back: 'sdPhotoBack', spine: 'sdPhotoSpine', extra: 'sdPhotoExtra' };
    document.getElementById(map[slot])?.click();
  };

  window.triggerStashPhotoReplace = (slotKey, extraIdx = -1, ev = null) => {
    if (ev) ev.stopPropagation();
    stashAddPhotoMenuOpen = false;
    const m = document.getElementById('sdAddSlotMenu');
    if (m) m.classList.add('hidden');
    stashReplaceTarget = { slotKey, extraIdx: Number(extraIdx) };
    if (slotKey === 'front') document.getElementById('sdPhotoFront')?.click();
    else if (slotKey === 'back') document.getElementById('sdPhotoBack')?.click();
    else document.getElementById('sdPhotoReplaceExtra')?.click();
  };

  // Direct Stash Detail photo add/replace/remove — uses stable named photo_slots & atomic live-row mutation
  // (never resurrects a deleted item; saves strictly at cfg.photoQuality; zero Discogs writes, zero grade changes).
  window.handleStashPhotoFiles = async (id, slot, fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    const targetSyncId = it.sync_id || '';

    const spec = getPhotoQualitySpec();
    const replaceTarget = stashReplaceTarget;
    stashReplaceTarget = null;

    const handleAborted = async () => {
      await loadStashCache();
      renderStash();
      if (activeStashItem?.id === id) closeStashDetail();
      toast('Item was deleted while editing — photo change discarded', 3800);
    };

    const commitCoverWebp = async (webpDataUrl) => {
      const res = await CC.mutateStashItemIfAlive(id, targetSyncId, (liveRow) => {
        const slots = CC.normalizePhotoSlots(liveRow);
        if (slot === 'replace_idx' && replaceTarget) {
          if (replaceTarget.slotKey === 'front') slots.front = webpDataUrl;
          else if (replaceTarget.slotKey === 'back') slots.back = webpDataUrl;
          else if (replaceTarget.slotKey === 'extra' && replaceTarget.extraIdx >= 0 && replaceTarget.extraIdx < slots.extras.length) {
            slots.extras[replaceTarget.extraIdx] = webpDataUrl;
          } else {
            slots.extras.push(webpDataUrl);
          }
        } else if (slot === 'front') {
          slots.front = webpDataUrl;
        } else if (slot === 'back') {
          slots.back = webpDataUrl;
        } else {
          slots.extras.push(webpDataUrl);
        }
        const derived = CC.deriveThumbsFromSlots(slots, liveRow.discogs_thumb || '');
        return {
          ...liveRow,
          photo_slots: slots,
          thumbs: derived.thumbs,
          thumb_data_url: derived.thumb_data_url
        };
      }, ['photo_slots', 'thumbs', 'thumb_data_url']);

      if (res.aborted) { await handleAborted(); return; }
      await loadStashCache();
      renderStash();
      updateCloudUI();
      scheduleGoogleAutoSync();
      if (activeStashItem?.id === id) openStashDetail(id, true);
      toast('📷 Photo saved to Stash!');
    };

    // Single-file Front / Back / Spine / single Extra / Replace -> immediate auto-crop (if enabled) + interactive #cropModal preview!
    if (slot === 'spine' || files.length === 1) {
      const isSpine = slot === 'spine';
      const slotTitle = isSpine ? 'Spine' : (
        slot === 'front' ? 'Front' : (
          slot === 'back' ? 'Back' : (
            slot === 'replace_idx' && replaceTarget
              ? (replaceTarget.slotKey === 'front' ? 'Front' : (replaceTarget.slotKey === 'back' ? 'Back' : `Extra ${replaceTarget.extraIdx + 1}`))
              : 'Extra'
          )
        )
      );
      setStatus(`Loading ${slotTitle.toLowerCase()} photo...`, true);
      try {
        const pair = await decodeBlobToPhotoPair(files[0], {
          aiMaxDim: 2048,
          aiQuality: 0.90,
          saveMaxDim: spec.maxEdge || 2400,
          saveQuality: spec.quality,
          rawSave: spec.raw,
          keepOrigDataUrl: true,
          squarePreview: false
        });
        const fullSrc = pair.origDataUrl || pair.saveWebp;
        let initialRect = isSpine ? defaultCropRectForMode('spine') : { x: 0, y: 0, w: 1, h: 1 };
        let initialRotation = 0;

        if (cfg.autoCropPhotos && CC.isAiReady()) {
          setStatus(`✂️ Auto-cropping ${slotTitle}...`, true, { cancellable: true });
          const ac = await autoCropImageWithGemini(fullSrc, isSpine ? 'spine' : 'cover');
          let box = ac.box_2d;
          const acRot = isSpine ? (ac.spine_rotation || 0) : (ac.content_rotation || 0);
          if (acRot) {
            initialRotation = acRot;
            if (box) box = rotateBox2dClockwise(box, initialRotation);
          }
          const detRect = box ? box2dToNormRect(box, 0.025, isSpine ? 25 : 150) : null;
          if (detRect) initialRect = detRect;
        }

        setStatus('', false);
        openCropModal({
          dataUrl: fullSrc,
          title: `✂️ Crop & Rotate ${slotTitle}`,
          mode: isSpine ? 'spine' : 'cover',
          initialRect,
          initialRotation,
          onApply: async (croppedWebp, workingSourceWebp, appliedRect, wasRotated) => {
            if (isSpine) {
              const res = await CC.mutateStashItemIfAlive(id, targetSyncId, (liveRow) => ({
                ...liveRow,
                spine_source_url: workingSourceWebp || fullSrc,
                spine_thumb_url: croppedWebp,
                spine_flipped: false
              }), ['spine_source_url', 'spine_thumb_url', 'spine_flipped']);
              if (res.aborted) { await handleAborted(); return; }
              await loadStashCache();
              renderStash();
              updateCloudUI();
              scheduleGoogleAutoSync();
              if (activeStashItem?.id === id) openStashDetail(id, true);
              toast('✂️ Spine cropped & saved to Stash!');
            } else {
              // In raw mode when user kept Full Frame with zero rotation, store untouched original data URL!
              const r = appliedRect || {};
              const isUntouchedFullFrame = spec.raw && !wasRotated &&
                Number(r.x) === 0 && Number(r.y) === 0 && Number(r.w) >= 0.999 && Number(r.h) >= 0.999;
              await commitCoverWebp(isUntouchedFullFrame ? fullSrc : croppedWebp);
            }
          }
        });
      } catch (err) {
        setStatus('', false);
        if (err?.name === 'AbortError') return;
        toast('Photo error: ' + (err?.message || 'Failed'), 4200);
      }
      return;
    }

    // Multi-file Extra upload (2+ files at once): decode at cfg.photoQuality, batch auto-crop if enabled, and save atomically
    batchAutoCropCancelled = false;
    const processedExtras = [];
    setStatus(`Processing ${files.length} photo(s) (${spec.label})...`, true, { cancellable: true });
    try {
      for (let i = 0; i < files.length; i++) {
        if (batchAutoCropCancelled) { setStatus('', false); return; }
        const file = files[i];
        const pair = await decodeBlobToPhotoPair(file, {
          aiMaxDim: 2048,
          aiQuality: 0.90,
          saveMaxDim: spec.maxEdge || 2400,
          saveQuality: spec.quality,
          rawSave: spec.raw,
          keepOrigDataUrl: true,
          squarePreview: false
        });
        let finalWebp = pair.saveWebp;
        if (cfg.autoCropPhotos && CC.isAiReady()) {
          if (batchAutoCropCancelled) { setStatus('', false); return; }
          setStatus(`✂️ Auto-cropping Extra ${i + 1}/${files.length}...`, true, { cancellable: true });
          const ac = await autoCropImageWithGemini(pair.origDataUrl || pair.saveWebp, 'cover');
          if (batchAutoCropCancelled) { setStatus('', false); return; }
          const acRot = ac.content_rotation || 0;
          if (ac.box_2d) {
            const cropped = await cropImageByBox(pair.origDataUrl || pair.saveWebp, ac.box_2d, {
              minBoxSpan: 150,
              padFrac: 0.025,
              maxLongEdge: spec.raw ? null : spec.maxEdge,
              maxWidthOnly: false,
              rotationDeg: acRot,
              quality: spec.quality
            });
            if (cropped) finalWebp = cropped;
          } else if (acRot !== 0) {
            const rotated = await rotateDataUrlByDeg(pair.origDataUrl || pair.saveWebp, acRot, 'image/webp', spec.quality, spec.raw ? null : spec.maxEdge);
            if (rotated) finalWebp = rotated;
          }
        }
        processedExtras.push(finalWebp);
      }

      const res = await CC.mutateStashItemIfAlive(id, targetSyncId, (liveRow) => {
        const slots = CC.normalizePhotoSlots(liveRow);
        slots.extras.push(...processedExtras);
        const derived = CC.deriveThumbsFromSlots(slots, liveRow.discogs_thumb || '');
        return {
          ...liveRow,
          photo_slots: slots,
          thumbs: derived.thumbs,
          thumb_data_url: derived.thumb_data_url
        };
      }, ['photo_slots', 'thumbs', 'thumb_data_url']);

      setStatus('', false);
      if (res.aborted) { await handleAborted(); return; }
      await loadStashCache();
      renderStash();
      updateCloudUI();
      scheduleGoogleAutoSync();
      if (activeStashItem?.id === id) openStashDetail(id, true);
      toast(`📷 ${processedExtras.length} photos saved to Stash!`);
    } catch (err) {
      setStatus('', false);
      if (err?.name === 'AbortError' || batchAutoCropCancelled) return;
      toast('Photo error: ' + (err?.message || 'Failed'), 4200);
    }
  };

  window.openStashPhotoCrop = (id, slotKey, extraIdx = -1, ev = null) => {
    if (ev) ev.stopPropagation();
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    const targetSyncId = it.sync_id || '';
    if (slotKey === 'spine') {
      const src = it.spine_source_url || it.spine_thumb_url || '';
      if (!src) return;
      if (isUnresolvedDriveRef(src)) {
        toast('☁️ Spine photo is still in Google Cloud — tap Sync with Cloud first', 3600);
        return;
      }
      openCropModal({
        dataUrl: src,
        title: '✂️ Crop & Rotate Spine',
        mode: 'spine',
        onApply: async (croppedWebp, workingSourceWebp) => {
          const res = await CC.mutateStashItemIfAlive(id, targetSyncId, (liveRow) => ({
            ...liveRow,
            spine_source_url: workingSourceWebp || src,
            spine_thumb_url: croppedWebp,
            spine_flipped: false
          }), ['spine_source_url', 'spine_thumb_url', 'spine_flipped']);
          await loadStashCache();
          renderStash();
          if (res.aborted) {
            if (activeStashItem?.id === id) closeStashDetail();
            toast('Item was deleted while editing — spine crop discarded', 3800);
            return;
          }
          updateCloudUI();
          scheduleGoogleAutoSync();
          if (activeStashItem?.id === id) openStashDetail(id, true);
          toast('✂️ Spine crop saved!');
        }
      });
      return;
    }

    const slots = getStashPhotoSlots(it);
    let src = '';
    let slotTitle = 'Photo';
    if (slotKey === 'front') { src = slots.front; slotTitle = 'Front'; }
    else if (slotKey === 'back') { src = slots.back; slotTitle = 'Back'; }
    else if (slotKey === 'extra') { src = (slots.extras || [])[extraIdx] || ''; slotTitle = extraIdx === 0 ? 'Extra' : `Extra ${extraIdx + 1}`; }
    if (!src) return;
    if (isUnresolvedDriveRef(src)) {
      toast('☁️ Photo is still in Google Cloud — tap Sync with Cloud first', 3600);
      return;
    }
    openCropModal({
      dataUrl: src,
      title: `✂️ Crop & Rotate ${slotTitle}`,
      mode: 'cover',
      onApply: async (croppedWebp) => {
        const res = await CC.mutateStashItemIfAlive(id, targetSyncId, (liveRow) => {
          const liveSlots = CC.normalizePhotoSlots(liveRow);
          if (slotKey === 'front') liveSlots.front = croppedWebp;
          else if (slotKey === 'back') liveSlots.back = croppedWebp;
          else if (slotKey === 'extra' && extraIdx >= 0 && extraIdx < liveSlots.extras.length) liveSlots.extras[extraIdx] = croppedWebp;
          else return null;
          const derived = CC.deriveThumbsFromSlots(liveSlots, liveRow.discogs_thumb || '');
          return {
            ...liveRow,
            photo_slots: liveSlots,
            thumbs: derived.thumbs,
            thumb_data_url: derived.thumb_data_url
          };
        }, ['photo_slots', 'thumbs', 'thumb_data_url']);
        await loadStashCache();
        renderStash();
        if (res.aborted) {
          if (activeStashItem?.id === id) closeStashDetail();
          toast('Item was deleted while editing — crop discarded', 3800);
          return;
        }
        updateCloudUI();
        scheduleGoogleAutoSync();
        if (activeStashItem?.id === id) openStashDetail(id, true);
        toast(`✂️ ${slotTitle} crop saved!`);
      }
    });
  };

  window.removeStashPhotoSlot = async (id, slotKey, extraIdx = -1, ev = null) => {
    if (ev) ev.stopPropagation();
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    if (!confirm('Remove this photo from this Stash item?')) return;
    const res = await CC.mutateStashItemIfAlive(id, it.sync_id || '', (liveRow) => {
      const slots = CC.normalizePhotoSlots(liveRow);
      if (slotKey === 'front') slots.front = '';
      else if (slotKey === 'back') slots.back = '';
      else if (slotKey === 'extra' && extraIdx >= 0 && extraIdx < slots.extras.length) slots.extras.splice(extraIdx, 1);
      const derived = CC.deriveThumbsFromSlots(slots, liveRow.discogs_thumb || '');
      return {
        ...liveRow,
        photo_slots: slots,
        thumbs: derived.thumbs,
        thumb_data_url: derived.thumb_data_url
      };
    }, ['photo_slots', 'thumbs', 'thumb_data_url']);
    await loadStashCache();
    renderStash();
    if (res.aborted) {
      if (activeStashItem?.id === id) closeStashDetail();
      return;
    }
    updateCloudUI();
    scheduleGoogleAutoSync();
    if (activeStashItem?.id === id) openStashDetail(id, true);
    toast('Photo removed');
  };

  window.removeStashSpine = async (id, ev) => {
    if (ev) ev.stopPropagation();
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    if (!confirm('Remove spine photo from this item?')) return;
    const res = await CC.mutateStashItemIfAlive(id, it.sync_id || '', (liveRow) => ({
      ...liveRow,
      spine_thumb_url: '',
      spine_source_url: '',
      spine_flipped: false
    }), ['spine_thumb_url', 'spine_source_url', 'spine_flipped']);
    await loadStashCache();
    renderStash();
    if (res.aborted) {
      if (activeStashItem?.id === id) closeStashDetail();
      return;
    }
    updateCloudUI();
    scheduleGoogleAutoSync();
    if (activeStashItem?.id === id) openStashDetail(id, true);
    toast('Spine removed');
  };

  async function rotateStashSpineByDeg(id, deg, ev) {
    if (ev) ev.stopPropagation();
    const it = stashCache.find(x => x.id === id);
    if (!it || !it.spine_thumb_url) return;
    if (isUnresolvedDriveRef(it.spine_thumb_url)) {
      toast('☁️ Spine photo is still in Google Cloud — tap Sync with Cloud first', 3600);
      return;
    }
    const spec = getPhotoQualitySpec();
    const sourceUrl = it.spine_source_url || it.spine_thumb_url;
    const rotated = await rotateDataUrlByDeg(it.spine_thumb_url, deg, 'image/webp', spec.quality, spec.raw ? null : spec.spineMaxW);
    const res = await CC.mutateStashItemIfAlive(id, it.sync_id || '', (liveRow) => ({
      ...liveRow,
      spine_source_url: liveRow.spine_source_url || sourceUrl,
      spine_thumb_url: rotated,
      spine_flipped: !Boolean(liveRow.spine_flipped)
    }), ['spine_source_url', 'spine_thumb_url', 'spine_flipped']);
    await loadStashCache();
    renderStash();
    if (res.aborted) {
      if (activeStashItem?.id === id) closeStashDetail();
      toast('Item was deleted while rotating spine', 3400);
      return;
    }
    updateCloudUI();
    scheduleGoogleAutoSync();
    if (activeStashItem?.id === id) openStashDetail(id, true);
    toast(`↻ Spine rotated ${deg}° & saved!`, 1800);
  }
  window.rotateStashSpine90 = (id, ev) => rotateStashSpineByDeg(id, 90, ev);
  window.flipStashSpine180 = (id, ev) => rotateStashSpineByDeg(id, 180, ev);

  window.rotateStashPhoto90 = async (id, slotKey, extraIdx = -1, ev = null) => {
    if (typeof extraIdx === 'object' && extraIdx !== null && ev === null) { ev = extraIdx; extraIdx = -1; }
    if (ev) ev.stopPropagation();
    const numId = Number(id);
    const it = stashCache.find(x => x.id === numId);
    if (!it) return;
    if (slotKey === 'spine') {
      await rotateStashSpine90(numId, ev);
      return;
    }
    const slots = getStashPhotoSlots(it);
    const curSrc = slotKey === 'front'
      ? slots.front
      : (slotKey === 'back' ? slots.back : (slotKey === 'extra' ? (slots.extras?.[extraIdx] || '') : ''));
    if (!curSrc || isUnresolvedDriveRef(curSrc) || !String(curSrc).startsWith('data:image/')) {
      toast('Wait for cloud photo to load before rotating', 2400);
      return;
    }
    const spec = getPhotoQualitySpec();
    const rotated = await rotateDataUrlByDeg(curSrc, 90, 'image/webp', spec.quality, spec.raw ? null : spec.maxEdge);
    if (!rotated) return;
    const res = await CC.mutateStashItemIfAlive(numId, it.sync_id || '', (liveRow) => {
      const nextSlots = CC.normalizePhotoSlots(liveRow);
      if (slotKey === 'front') nextSlots.front = rotated;
      else if (slotKey === 'back') nextSlots.back = rotated;
      else if (slotKey === 'extra' && extraIdx >= 0 && extraIdx < nextSlots.extras.length) {
        nextSlots.extras[extraIdx] = rotated;
      }
      const derived = CC.deriveThumbsFromSlots(nextSlots, liveRow.discogs_thumb || '');
      return {
        ...liveRow,
        photo_slots: nextSlots,
        thumbs: derived.thumbs,
        thumb_data_url: derived.thumb_data_url
      };
    }, ['photo_slots', 'thumbs', 'thumb_data_url']);
    if (res.aborted) return;
    await loadStashCache();
    renderStash();
    updateCloudUI();
    scheduleGoogleAutoSync();
    if (activeStashItem?.id === numId) openStashDetail(numId, true);
    toast('↻ Photo rotated 90°', 1500);
  };

  window.updateLocalIntendedFolder = async (id, folderId) => {
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    const prev = { ...it };
    const updated = { ...it, intended_discogs_folder_id: String(folderId || '1') };
    const stamped = CC.stampStashRevision(updated, prev, ['intended_discogs_folder_id']);
    await CC.commitLocalMutation({ upsertStash: stamped, queueOutbox: true });
    await loadStashCache();
    updateCloudUI();
    scheduleGoogleAutoSync();
    toast(`Target Discogs folder set to "${getFolderNameById(folderId)}" (saved locally)`);
  };

  window.moveStashItemFolder = async (id, opts = {}) => {
    const { force = false, explicitTarget = null } = opts || {};
    const it = stashCache.find(x => x.id === id);
    if (!it || !it.synced_to_discogs || !it.discogs_id || !it.discogs_instance_id) {
      toast('Only Discogs-linked copies can be moved on Discogs');
      return;
    }
    if (!cfg.discogsToken || !cfg.discogsUser) {
      toast('Verify your Discogs account in Settings first');
      return;
    }
    if (!isOwnedByActiveDiscogsAccount(it)) {
      toast(`⚠️ Cannot move on Discogs — this copy belongs to @${it.discogs_account}, not @${cfg.discogsUser}.`, 4800);
      return;
    }
    const sel = document.getElementById('sdMoveFolderSel');
    const targetFolderId = String(explicitTarget ?? sel?.value ?? '1');
    if (targetFolderId === '0') { toast('Cannot move into virtual "All" folder'); return; }

    const expectedSource = it.pending_folder_move?.fromFolderId || it.discogs_folder_id || '1';
    const moveBtn = document.getElementById('sdBtnMoveFolder');
    if (moveBtn) moveBtn.disabled = true;

    // Persist pending move intent BEFORE network call so uncertain timeouts can retry safely
    const prevBeforeMove = { ...it };
    const pendingRec = CC.stampStashRevision({
      ...it,
      pending_folder_move: {
        fromFolderId: String(expectedSource),
        targetFolderId,
        startedAt: Date.now()
      }
    }, prevBeforeMove, ['pending_folder_move']);
    await CC.commitLocalMutation({ upsertStash: pendingRec, queueOutbox: false });
    await loadStashCache();

    setStatus(`📁 Moving copy #${it.discogs_instance_id} to "${getFolderNameById(targetFolderId)}" on Discogs...`, true);
    try {
      const res = await CC.moveDiscogsInstanceFolder(it.discogs_id, it.discogs_instance_id, targetFolderId, {
        expectedSourceFolderId: force ? '' : String(expectedSource),
        force
      });

      if (res.status === 'conflict_third_folder') {
        activeFolderMoveConflict = {
          stashId: id,
          actualFolderId: res.actualFolderId,
          targetFolderId: res.targetFolderId,
          expectedSourceFolderId: res.expectedSourceFolderId
        };
        setStatus('', false);
        if (activeStashItem?.id === id) openStashDetail(id, true);
        toast(`⚠️ Copy was moved to "${getFolderNameById(res.actualFolderId)}" on Discogs — choose how to proceed`, 4600);
        return;
      }

      activeFolderMoveConflict = null;
      const latest = stashCache.find(x => x.id === id) || pendingRec;
      const now = Date.now();
      const finalRec = CC.stampStashRevision({
        ...latest,
        discogs_folder_id: String(res.folderId),
        discogs_folder_verified_at: now,
        rating: Number(res.rating ?? latest.rating ?? 0),
        pending_folder_move: null
      }, latest, ['discogs_folder_id', 'discogs_folder_verified_at', 'rating', 'pending_folder_move']);

      await CC.commitLocalMutation({ upsertStash: finalRec, queueOutbox: true });
      await loadStashCache();
      renderStash();
      updateCloudUI();
      scheduleGoogleAutoSync();
      setStatus('', false);
      if (activeStashItem?.id === id) openStashDetail(id, true);
      toast(res.status === 'already_in_target'
        ? `✅ Already in "${getFolderNameById(res.folderId)}" on Discogs`
        : `✅ Moved to "${getFolderNameById(res.folderId)}" on Discogs!`);
    } catch (err) {
      setStatus('', false);
      if (activeStashItem?.id === id) openStashDetail(id, true);
      toast('Folder move failed: ' + (err?.message || 'Network error — tap Retry Move safely'), 5200);
    } finally {
      const b = document.getElementById('sdBtnMoveFolder');
      if (b) b.disabled = false;
    }
  };

  window.resolveFolderMoveConflict = async (id, choice) => {
    const conf = activeFolderMoveConflict;
    if (!conf || conf.stashId !== id) return;
    if (choice === 'force_move') {
      await moveStashItemFolder(id, { force: true, explicitTarget: conf.targetFolderId });
      return;
    }
    // Keep Discogs' actual folder locally
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    const now = Date.now();
    const updated = CC.stampStashRevision({
      ...it,
      discogs_folder_id: String(conf.actualFolderId),
      discogs_folder_verified_at: now,
      pending_folder_move: null
    }, it, ['discogs_folder_id', 'discogs_folder_verified_at', 'pending_folder_move']);
    activeFolderMoveConflict = null;
    await CC.commitLocalMutation({ upsertStash: updated, queueOutbox: true });
    await loadStashCache();
    renderStash();
    updateCloudUI();
    scheduleGoogleAutoSync();
    if (activeStashItem?.id === id) openStashDetail(id, true);
    toast(`✅ Kept Discogs folder "${getFolderNameById(conf.actualFolderId)}"`);
  };

  window.resolveAmbiguousDiscogsLink = async (id, instanceId, folderId) => {
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    const now = Date.now();
    const updated = CC.stampStashRevision({
      ...it,
      discogs_instance_id: Number(instanceId),
      discogs_folder_id: String(folderId || '1'),
      discogs_folder_verified_at: now,
      discogs_link_ambiguous: false,
      discogs_ambiguous_candidates: null,
      synced_to_discogs: true,
      discogs_removed: false,
      discogs_removed_at: null
    }, it, ['discogs_instance_id', 'discogs_folder_id', 'discogs_folder_verified_at', 'discogs_link_ambiguous', 'synced_to_discogs', 'discogs_removed', 'discogs_removed_at']);
    await CC.commitLocalMutation({ upsertStash: updated, queueOutbox: true });
    await loadStashCache();
    renderStash();
    updateCloudUI();
    scheduleGoogleAutoSync();
    if (activeStashItem?.id === id) openStashDetail(id, true);
    toast(`✅ Linked to Discogs copy #${instanceId} (${getFolderNameById(folderId)})`);
  };

  window.resolveStashConflict = async (stashId, conflictId, applyRetained) => {
    const it = stashCache.find(x => x.id === stashId);
    if (!it || !Array.isArray(it.conflicts)) return;
    const c = it.conflicts.find(x => x.id === conflictId);
    const remaining = it.conflicts.filter(x => x.id !== conflictId);
    const prev = { ...it };
    const next = { ...it, conflicts: remaining };
    const changed = [];
    if (applyRetained && c && c.field) {
      next[c.field] = c.retainedVal;
      changed.push(c.field);
    }
    const stamped = CC.stampStashRevision(next, prev, changed);
    await CC.commitLocalMutation({ upsertStash: stamped, queueOutbox: true });
    // Also clean from cloud_sync_meta_v2
    const meta = await CC.getCloudSyncMeta();
    meta.conflicts = (meta.conflicts || []).filter(x => x.id !== conflictId);
    await CC.idbPut('meta', { key: 'cloud_sync_meta_v2', value: meta });
    await loadStashCache();
    renderStash();
    updateCloudUI();
    scheduleGoogleAutoSync();
    if (activeStashItem?.id === stashId) openStashDetail(stashId, true);
    toast(applyRetained ? `✅ Restored alternate "${c?.field}" value` : 'Conflict dismissed');
  };

  function formatConflictValue(val) {
    if (val === null || val === undefined || val === '') return '(empty)';
    if (Array.isArray(val)) {
      if (!val.length) return '(empty)';
      const preview = val.slice(0, 3).map(v => {
        if (v && typeof v === 'object') return v.title || v.name || JSON.stringify(v);
        return String(v);
      }).join(', ');
      return `${val.length} item${val.length === 1 ? '' : 's'}${preview ? ` (${preview}${val.length > 3 ? ', …' : ''})` : ''}`;
    }
    if (typeof val === 'object') {
      try { return JSON.stringify(val).slice(0, 120); } catch (_) { return '(object)'; }
    }
    const str = String(val);
    return str.length > 140 ? `${str.slice(0, 137)}…` : str;
  }

  window.openStashDetail = (id, fromPop = false) => {
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    if (activeStashItem?.id !== id) {
      stashPhotoManagerOpen = false;
      stashAddPhotoMenuOpen = false;
      if (activeFolderMoveConflict?.stashId !== id) activeFolderMoveConflict = null;
    }
    activeStashItem = it;
    pendingVoiceRetry = null;

    if (!fromPop) {
      try {
        if (history.state?.modal === 'stashDetail') history.replaceState({ view: 'stash', modal: 'stashDetail', itemId: id }, '');
        else history.pushState({ view: 'stash', modal: 'stashDetail', itemId: id }, '');
      } catch (_) {}
    }

    document.getElementById('sdHeaderTitle').textContent = `${it.artist} — ${it.title}`;
    const photos = getStashCoverPhotos(it);
    const localMatch = checkLocalSpotify(it);
    const hasDiscogs = Boolean(it.discogs_id);
    const foldersList = getDiscogsFoldersList();

    const ebayQ = encodeURIComponent(`${it.artist} ${it.title} ${it.format} ${it.catno}`.trim());
    let links = `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.ebay.com/sch/i.html?_nkw=${ebayQ}&LH_Sold=1&LH_Complete=1">💸 eBay Sold</a>`;
    if (hasDiscogs) {
      const isHydratingNow = hydratingStashIds.has(it.id);
      const safeDcUrl = CC.safeExternalUrl(it.discogs_url) || `https://www.discogs.com/release/${Number(it.discogs_id)}`;
      links = `<button id="sdBtnRefreshDiscogs" type="button" class="btn btn-secondary btn-sm" ${isHydratingNow ? 'disabled' : ''} onclick="refreshSingleStashDiscogsData(${Number(it.id)}, false)">${isHydratingNow ? '⏳ Loading Discogs...' : '🔄 Refresh Discogs'}</button>` +
              `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="${esc(safeDcUrl)}">💿 Discogs</a>` +
              `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.discogs.com/sell/history/${Number(it.discogs_id)}">📈 Sales History</a>` +
              `<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.discogs.com/sell/post/${Number(it.discogs_id)}">🏷️ Sell</a>` + links;
    }
    links = (it.needs_verification
      ? `<button type="button" class="btn btn-green btn-sm" onclick="verifyQueuedStashItem(${it.id})">🔍 Verify &amp; Price Now</button>`
      : `<button type="button" class="btn btn-purple btn-sm" onclick="startEditStashItem(${it.id})">🔄 Edit / Re-Check</button>`) + links;

    let alerts = '';
    if (it.needs_verification) {
      alerts += `<div class="alert-box alert-dup">⏳ <strong>Queued Offline (Not Verified Yet)</strong> — tap <strong>🔍 Verify &amp; Price Now</strong> to load these saved photos &amp; UPC straight into the scanner and verify on Discogs.</div>`;
    }
    if (it.is_franken_copy) {
      alerts += `<div class="alert-box alert-format-warn">🧟 <strong>FRANKEN-COPY (${esc((it.franken_type || 'mismatch').replace(/_/g, ' '))})</strong>${it.franken_note ? ` — ${esc(it.franken_note)}` : ' — Physical media does not match packaging.'}</div>`;
    }
    if (it.discogs_removed) {
      alerts += `<div class="alert-box alert-dup">⚠️ <strong>Removed from Discogs</strong> — this copy is no longer in your Discogs collection. Your local record, photos, spine, grades, and notes are safely preserved under <strong>Local Only</strong>.${hasDiscogs ? ' You can push it back to Discogs below if desired.' : ''}</div>`;
    }
    if (it.discogs_link_ambiguous && Array.isArray(it.discogs_ambiguous_candidates) && it.discogs_ambiguous_candidates.length) {
      alerts += `<div class="alert-box alert-dup">
        <div>⚠️ <strong>Multiple Discogs copies found for #${Number(it.discogs_id)}</strong> — pick which exact copy this Stash item represents:</div>
        <div class="inline-actions" style="margin-top:8px;">
          ${it.discogs_ambiguous_candidates.map(c => `<button type="button" class="btn btn-green btn-sm" data-stash-id="${Number(it.id)}" data-instance-id="${Number(c.instance_id)}" data-folder-id="${esc(c.folder_id)}" onclick="resolveAmbiguousDiscogsLink(Number(this.dataset.stashId), Number(this.dataset.instanceId), this.dataset.folderId)">Link Copy #${Number(c.instance_id)} (${esc(getFolderNameById(c.folder_id))})</button>`).join('')}
        </div>
      </div>`;
    }
    if (Array.isArray(it.conflicts) && it.conflicts.length) {
      alerts += it.conflicts.map(c => `
        <div class="alert-box alert-other-pressing">
          <div>⚠️ <strong>Sync Conflict on "${esc(c.field)}"</strong></div>
          <div style="font-size:0.78rem; margin-top:4px;">Current: <code>${esc(formatConflictValue(c.keptVal))}</code> · Competing edit: <code>${esc(formatConflictValue(c.retainedVal))}</code></div>
          <div class="inline-actions" style="margin-top:8px;">
            <button type="button" class="btn btn-secondary btn-sm" data-stash-id="${Number(it.id)}" data-conflict-id="${esc(c.id)}" onclick="resolveStashConflict(Number(this.dataset.stashId), this.dataset.conflictId, false)">Keep Current</button>
            <button type="button" class="btn btn-purple btn-sm" data-stash-id="${Number(it.id)}" data-conflict-id="${esc(c.id)}" onclick="resolveStashConflict(Number(this.dataset.stashId), this.dataset.conflictId, true)">Use Competing Edit</button>
          </div>
        </div>
      `).join('');
    }
    if (it.pending_discogs_sync) {
      alerts += `<div class="alert-box alert-dup">⏳ Pressing was changed locally and is not synced to Discogs yet.${it.pending_delete_old ? ` Pushing will add #${it.discogs_id} first and then remove old #${it.pending_delete_old.releaseId}.` : ''} Tap <strong>Push to Discogs</strong> below.</div>`;
    } else if (it.synced_to_discogs && it.pending_delete_old) {
      const oldId = it.pending_delete_old.releaseId;
      const retryLabel = it.pending_field_sync ? `🧹 Sync Grades &amp; Remove Old #${oldId}` : `🧹 Retry Removing Old #${oldId}`;
      alerts += `<div class="alert-box alert-dup">
        <div>⚠️ Old pressing #${oldId} was kept on Discogs (${it.pending_delete_old.ambiguous ? `multiple copies found — remove manually on Discogs` : (it.pending_field_sync ? `new copy grades failed to sync first` : `removal pending`)}).</div>
        <div class="inline-actions" style="margin-top:8px;">
          ${!it.pending_delete_old.ambiguous ? `<button type="button" class="btn btn-sm" onclick="retryRemoveOldDiscogsCopy(${it.id})">${retryLabel}</button>` : ''}
          <a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="https://www.discogs.com/release/${oldId}">Open #${oldId} ↗</a>
          <button type="button" class="btn btn-secondary btn-sm" onclick="dismissPendingDeleteOld(${it.id})">Dismiss</button>
        </div>
      </div>`;
    } else if (it.synced_to_discogs && it.pending_field_sync) {
      alerts += `<div class="alert-box alert-dup">⚠️ Some Media/Sleeve/Notes fields failed to sync to Discogs. Tap <strong>💾 Save Grade &amp; Sync Discogs</strong> below to retry.</div>`;
    }
    if (it.is_high_value) alerts += `<div class="alert-box alert-high-value">🔥 HIGH VALUE (${esc(formatMoneyWithUsd(it.est_price, it.est_currency || 'USD'))}) — SET ASIDE!</div>`;
    if (it.is_scarce) alerts += `<div class="alert-box alert-scarce">💎 SCARCE (0 for sale, ${it.want} want / ${it.have} have) — CHECK SOLD!</div>`;

    const needsStashTiebreakConfirm = Boolean(!it.synced_to_discogs && it.discogs_id && it.is_conservative_tiebreak && !it.tiebreak_confirmed);

    const staleBadgeHtml = isStashTasteStale(it) ? `<div style="margin-bottom:6px;"><span class="badge badge-purple">🔄 Taste updated</span></div>` : '';
    const localBadges = `${staleBadgeHtml}${hasTasteData() ? buildSpotifyHowYouKnowHtml(it, localMatch, false) : ''}`;

    const contextTxt = it.context_note || it.cultural_reason || '';

    // Build responsive Stash Detail Photo Gallery using stable named photo_slots + unresolved Drive ref placeholders
    const coverTiles = getStashCoverSlotTiles(it);
    let galleryHtml = '<div class="photo-gallery" style="margin-bottom:12px;">';
    galleryHtml += `
      <input id="sdPhotoFront" class="hidden-file" type="file" accept="image/*" onchange="handleStashPhotoFiles(${it.id}, 'front', this.files); this.value='';" />
      <input id="sdPhotoBack" class="hidden-file" type="file" accept="image/*" onchange="handleStashPhotoFiles(${it.id}, 'back', this.files); this.value='';" />
      <input id="sdPhotoSpine" class="hidden-file" type="file" accept="image/*" onchange="handleStashPhotoFiles(${it.id}, 'spine', this.files); this.value='';" />
      <input id="sdPhotoExtra" class="hidden-file" type="file" accept="image/*" multiple onchange="handleStashPhotoFiles(${it.id}, 'extra', this.files); this.value='';" />
      <input id="sdPhotoReplaceExtra" class="hidden-file" type="file" accept="image/*" onchange="handleStashPhotoFiles(${it.id}, 'replace_idx', this.files); this.value='';" />
    `;
    if (coverTiles.length) {
      const singleCls = coverTiles.length === 1 ? 'single-cover' : '';
      galleryHtml += `<div class="photo-gallery-covers ${singleCls}">${coverTiles.map((tile, i) => `
        <div class="photo-tile" onclick="openStashLightbox(${i})" title="Tap to zoom fullscreen">
          ${renderPhotoImgOrPlaceholder(tile.src, '', 'alt=""')}
          <span class="photo-tile-label">${tile.label}</span>
          ${(!isUnresolvedDriveRef(tile.src) && String(tile.src || '').startsWith('data:image/')) ? `<button type="button" class="photo-tile-rotate" onclick="rotateStashPhoto90(${it.id}, '${tile.slotKey}', ${tile.extraIdx}, event)" title="Rotate ${tile.label} 90° CW" aria-label="Rotate ${tile.label} 90 degrees clockwise">↻</button>` : ''}
          ${stashPhotoManagerOpen ? `<div class="photo-tile-actions"><button type="button" class="photo-tile-btn" onclick="triggerStashPhotoReplace('${tile.slotKey}', ${tile.extraIdx}, event)" title="Replace photo">🔄</button><button type="button" class="photo-tile-btn" onclick="openStashPhotoCrop(${it.id}, '${tile.slotKey}', ${tile.extraIdx}, event)" title="Crop or rotate photo">✂️</button><button type="button" class="photo-tile-btn danger" onclick="removeStashPhotoSlot(${it.id}, '${tile.slotKey}', ${tile.extraIdx}, event)" title="Delete photo">✕</button></div>` : ''}
        </div>
      `).join('')}</div>`;
    } else if (it.thumb_data_url) {
      galleryHtml += `<div class="photo-gallery-covers single-cover">
        <div class="photo-tile" onclick="openStashLightbox(0)" title="Tap to zoom fullscreen">
          ${renderPhotoImgOrPlaceholder(it.thumb_data_url, '', 'alt=""')}
          <span class="photo-tile-label">DISCOGS</span>
        </div>
      </div>`;
    }
    if (it.spine_thumb_url) {
      galleryHtml += `
        <div class="photo-gallery-spine">
          <div class="photo-gallery-spine-bar">
            <span style="font-size:0.7rem; font-weight:800; letter-spacing:0.06em; color:var(--muted);">SPINE</span>
            ${stashPhotoManagerOpen ? `
              <div class="inline-actions" style="gap:4px;">
                <button type="button" class="photo-tile-btn" onclick="triggerStashPhotoAdd('spine', event)" title="Replace spine photo">🔄</button>
                <button type="button" class="photo-tile-btn" onclick="openStashPhotoCrop(${it.id}, 'spine', -1, event)" title="Crop & rotate spine">✂️</button>
                <button type="button" class="photo-tile-btn" onclick="rotateStashSpine90(${it.id}, event)" title="Rotate spine 90°">↻ 90°</button>
                <button type="button" class="photo-tile-btn" onclick="flipStashSpine180(${it.id}, event)" title="Flip spine 180° (fix upside-down)">↻ 180°</button>
                <button type="button" class="photo-tile-btn danger" onclick="removeStashSpine(${it.id}, event)" title="Delete spine photo">✕</button>
              </div>
            ` : ''}
          </div>
          <div class="photo-gallery-spine-imgwrap" onclick="openStashSpineLightbox()" title="Tap to zoom spine">
            ${renderPhotoImgOrPlaceholder(it.spine_thumb_url, '', 'alt=""')}
          </div>
        </div>
      `;
    }
    galleryHtml += `
      <div class="sd-photo-header-bar">
        <span style="font-size:0.72rem; color:var(--muted);">${stashPhotoManagerOpen ? 'Tap 🔄 Replace, ✂️ Crop, ↻ Rotate, or ✕ Delete' : ((photos.length || it.spine_thumb_url) ? 'Tap any photo to zoom fullscreen' : 'No photos saved yet')}</span>
        ${stashPhotoManagerOpen ? `
          <div class="inline-actions" style="gap:6px;">
            <div class="sd-add-slot-wrap">
              <button type="button" class="btn btn-green btn-sm" style="min-height:30px; padding:3px 10px; font-size:0.74rem;" onclick="toggleStashAddPhotoMenu(event)">➕ Add Photo</button>
              <div id="sdAddSlotMenu" class="sd-add-slot-menu ${stashAddPhotoMenuOpen ? '' : 'hidden'}">
                <button type="button" class="sd-add-slot-item" onclick="triggerStashPhotoAdd('front', event)">Front</button>
                <button type="button" class="sd-add-slot-item" onclick="triggerStashPhotoAdd('back', event)">Back</button>
                <button type="button" class="sd-add-slot-item" onclick="triggerStashPhotoAdd('spine', event)">Spine</button>
                <button type="button" class="sd-add-slot-item" onclick="triggerStashPhotoAdd('extra', event)">Extra</button>
              </div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" style="min-height:30px; padding:3px 10px; font-size:0.74rem;" onclick="toggleStashPhotoManager(${it.id})">✓ Done</button>
          </div>
        ` : `
          <button type="button" class="btn btn-secondary btn-sm" style="min-height:30px; padding:3px 10px; font-size:0.74rem;" onclick="toggleStashPhotoManager(${it.id})">📷 Manage Photos</button>
        `}
      </div>
    `;
    galleryHtml += '</div>';

    // Build Discogs Folder / Move to Folder panel
    let folderBoxHtml = '';
    if (it.synced_to_discogs && !it.discogs_removed && it.discogs_id && it.discogs_instance_id) {
      const curFid = String(it.discogs_folder_id || '1');
      const conf = (activeFolderMoveConflict && activeFolderMoveConflict.stashId === it.id) ? activeFolderMoveConflict : null;
      const pendingMove = it.pending_folder_move || null;
      folderBoxHtml = `
        <div class="sd-folder-box">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <strong style="font-size:0.86rem;">📁 Discogs Folder</strong>
            <span class="badge badge-green" style="margin:0;">${esc(getFolderNameById(curFid))} · Copy #${Number(it.discogs_instance_id)}</span>
          </div>
          ${conf ? `
            <div class="alert-box alert-dup" style="margin-bottom:8px;">
              <div>⚠️ On Discogs, this copy is now in <strong>${esc(getFolderNameById(conf.actualFolderId))}</strong> (expected ${esc(getFolderNameById(conf.expectedSourceFolderId))}).</div>
              <div class="inline-actions" style="margin-top:8px;">
                <button type="button" class="btn btn-secondary btn-sm" onclick="resolveFolderMoveConflict(${it.id}, 'keep_discogs')">Keep "${esc(getFolderNameById(conf.actualFolderId))}"</button>
                <button type="button" class="btn btn-green btn-sm" onclick="resolveFolderMoveConflict(${it.id}, 'force_move')">Move to "${esc(getFolderNameById(conf.targetFolderId))}"</button>
              </div>
            </div>
          ` : ''}
          ${pendingMove && !conf ? `
            <div class="alert-box alert-dup" style="margin-bottom:8px;">
              ⏳ Previous move to <strong>${esc(getFolderNameById(pendingMove.targetFolderId))}</strong> did not finish confirming. Tap Move to Folder again to verify live state and retry safely.
            </div>
          ` : ''}
          <div style="display:flex; gap:8px; align-items:center;">
            <select id="sdMoveFolderSel" style="flex:1;">
              ${foldersList.map(f => `<option value="${f.id}" ${String(f.id) === (pendingMove ? String(pendingMove.targetFolderId) : curFid) ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}
            </select>
            <button id="sdBtnMoveFolder" type="button" class="btn btn-green btn-sm" style="flex:0 0 auto;" onclick="moveStashItemFolder(${it.id})">📁 Move to Folder</button>
          </div>
        </div>
      `;
    } else {
      const intendedFid = String(it.intended_discogs_folder_id || cfg.discogsFolderId || '1');
      folderBoxHtml = `
        <div class="sd-folder-box">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
            <strong style="font-size:0.86rem;">📁 Target Discogs Folder (Local Only)</strong>
            <span class="badge badge-mono" style="margin:0;">Local Only</span>
          </div>
          <div style="font-size:0.74rem; color:var(--muted); margin-bottom:6px;">Stored locally for when you push this copy to Discogs (no remote write yet).</div>
          <select id="sdIntendedFolderSel" onchange="updateLocalIntendedFolder(${it.id}, this.value)">
            ${foldersList.map(f => `<option value="${f.id}" ${String(f.id) === intendedFid ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}
          </select>
        </div>
      `;
    }

    const sdCopyMap = computeStashCopyIndexMap(stashCache);
    const sdCopyInfo = sdCopyMap.get(it.id);
    const sdRightBadges = [
      it.is_sealed ? (it.is_signed ? `<span class="badge badge-yellow">🔒 RESEALED</span>` : `<span class="badge badge-green">🔒 SEALED</span>`) : '',
      it.is_signed ? `<span class="badge badge-signed">✍️ SIGNED</span>` : '',
      (sdCopyInfo && sdCopyInfo.total > 1) ? `<span class="badge badge-blue">COPY ${sdCopyInfo.copyNum}/${sdCopyInfo.total}</span>` : '',
      hasDiscogs ? `<span class="badge ${it.is_conservative_tiebreak ? 'badge-yellow' : 'badge-blue'}">#${Number(it.discogs_id)}</span>` : `<span class="badge badge-yellow">Unlisted</span>`
    ].filter(Boolean).join('');

    const body = document.getElementById('sdBody');
    body.innerHTML = `
      ${galleryHtml}

      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
        <div>
          <h2 style="margin:0 0 2px;">${esc(it.artist)} — ${esc(it.title)}</h2>
          <div style="font-size:0.84rem; color:var(--muted);">${esc(it.format)} · ${esc(it.country || '?')} · ${esc(it.year || '?')} · ${esc(it.label || 'Unknown Label')} · ${esc(it.catno || 'No Cat#')}</div>
        </div>
        <div style="display:flex; flex-wrap:wrap; justify-content:flex-end; gap:4px;">${sdRightBadges}</div>
      </div>

      ${alerts}
      ${folderBoxHtml}

      <div class="metrics-grid">
        <div class="metric-box"><div class="metric-label">Lowest Listed</div><div class="metric-val">${it.lowest_price != null ? esc(formatMoneyWithUsd(it.lowest_price, it.lowest_currency || 'USD')) : 'N/A'}</div></div>
        <div class="metric-box"><div class="metric-label">VG+ Est. Value</div><div class="metric-val">${it.vg_plus_price != null ? esc(formatMoneyWithUsd(it.vg_plus_price, it.vg_plus_currency || 'USD')) : '—'}</div></div>
        <div class="metric-box"><div class="metric-label">For Sale</div><div class="metric-val">${it.num_for_sale != null ? `${it.num_for_sale} listed` : '—'}</div></div>
        <div class="metric-box"><div class="metric-label">Have / Want</div><div class="metric-val">${hasDiscogs ? `${it.have ?? 0} / ${it.want ?? 0}` : '—'}</div></div>
      </div>

      <div class="link-row">${links}</div>

      <div class="taste-box">
        <div class="taste-header">
          <strong style="font-size:0.92rem;">🎧 Taste &amp; Context</strong>
          <div class="taste-hdr-right">
            ${(() => {
              const gate = getTasteRecheckState(it);
              const isBusy = rescoringStashItemId === it.id;
              return `<button id="sdBtnRecheckTaste" type="button" class="btn btn-secondary btn-recheck-mini" title="${esc(gate.title)}" ${(isBusy || gate.disabled) ? 'disabled' : ''} onclick="recalibrateSingleStashItem(${it.id})">${isBusy ? '⏳ Checking...' : '🔄 Re-check'}</button>`;
            })()}
            <span class="taste-score">${it.taste_score ? `${esc(it.taste_score)}/10` : `<span style="color:var(--muted);">—/10</span>`} ${it.taste_verdict ? `<span class="badge ${verdictBadgeClass(it.taste_verdict)}" style="vertical-align:middle;">${esc(it.taste_verdict)}</span>` : ''}</span>
          </div>
        </div>
        ${localBadges ? `<div style="margin-bottom:6px;">${localBadges}</div>` : ''}
        <div style="font-size:0.87rem; color:var(--text-body);">${hasTasteData()
          ? esc(it.taste_summary || 'No taste summary saved.')
          : `<div style="margin-bottom:8px;">Set up your Taste Profile or import your music library in Settings to unlock personalized scores.</div><button type="button" class="btn btn-secondary btn-sm" onclick="closeStashDetail(); openTasteSettings()">⚙️ Set Up Taste</button>`}</div>
        ${contextTxt ? `<div class="context-box"><strong>📖 Context:</strong> ${esc(contextTxt)}</div>` : ''}
        <div style="margin-top:10px; font-size:0.84rem; color:var(--text-soft);">${buildNotableHitsHtml(it, 'stash')}</div>
      </div>

      <div class="section-block">
        <div class="section-heading">🎵 Tracklist (${(it.tracklist || []).length})</div>
        <div class="tracklist-open">${(it.tracklist || []).length ? buildTracklistHtml(it.tracklist, localMatch.matchedTracks, 'stash', it.artist, localMatch.altMatchedTracks) : (hydratingStashIds.has(it.id) ? `<div style="padding:12px; color:var(--muted); font-size:0.84rem;">⏳ Loading tracklist &amp; values from Discogs...</div>` : buildTracklistHtml([], localMatch.matchedTracks, 'stash', it.artist, localMatch.altMatchedTracks))}</div>
      </div>

      ${it.pressing_notes ? `
        <div class="section-block">
          <div class="section-heading">🔎 Pressing Notes &amp; Identifiers</div>
          <div class="notes-box">${formatPressingNotesHtml(it.pressing_notes, false)}</div>
        </div>
      ` : ''}

      <div class="grade-box">
        <strong style="display:block; font-size:0.92rem; margin-bottom:10px;">🏷️ Discogs Grading &amp; Notes</strong>
        <div id="sdPlaybackWrap" class="playback-box"></div>
        <div class="field-grid" style="margin-bottom:8px;">
          <div>
            <label class="field-label">Media Condition</label>
            <select id="sdMediaCond">${gradeOptionsHtml(MEDIA_GRADES, it.media_condition || 'Not Graded')}</select>
          </div>
          <div>
            <label class="field-label">Sleeve / Case Condition</label>
            <select id="sdSleeveCond">${gradeOptionsHtml(SLEEVE_GRADES, it.sleeve_condition || 'Not Graded')}</select>
          </div>
        </div>
        <label class="inline-toggle-row" style="margin-bottom:8px; background:var(--well); padding:8px 10px;">
          <input id="sdSignedChk" type="checkbox" ${it.is_signed ? 'checked' : ''} data-stash-id="${Number(it.id)}" onchange="toggleStashItemSigned(Number(this.dataset.stashId), this.checked)" />
          <span>✍️ Signed / Autographed Copy</span>
        </label>
        <div style="margin-bottom:6px;">
          <label class="field-label">Condition / Listing Report</label>
          <textarea id="sdNotes" class="tall-textarea" rows="5" placeholder="Describe visible wear, stamps, or playback notes here — or use AI Visual / Voice grading below...">${esc(it.condition_note || '')}</textarea>
        </div>
        <div class="grade-manual-hint">Grade manually above &amp; type your own notes, or use AI Visual / Voice grading below.</div>
        <div class="grade-ai-actions" style="margin-bottom:10px;">
          ${(() => {
            const slots = getStashPhotoSlots(it);
            const hasLocalPhoto = [slots.front, slots.back, ...(slots.extras || []), it.spine_thumb_url, it.spine_source_url]
              .some(u => typeof u === 'string' && u.startsWith('data:image/'));
            if (!hasLocalPhoto) return '';
            const gradedNow = Boolean(it._aiGraded || (it.media_condition && it.media_condition !== 'Not Graded'));
            return `<button id="btnAiGradeStash" type="button" class="btn ${gradedNow ? 'btn-secondary' : 'btn-green'} btn-sm" style="width:100%; min-height:38px;" onclick="gradeStashPhotosOnDemand(${Number(it.id)})">${gradedNow ? '✨ Re-Run Visual Grade' : '✨ AI Visual Grade'}</button>`;
          })()}
          <div class="voice-row" style="margin-bottom:0;">
            <button id="btnVoiceRegradeStash" type="button" class="btn btn-purple btn-sm dictate-btn" style="flex:1;" onclick="voiceRegrade('stash', 'btnVoiceRegradeStash')">
              ${getVoiceGradeBtnLabel('stash', it)}
            </button>
            <button id="btnVoiceCancelStash" type="button" class="btn btn-secondary btn-sm hidden" onclick="cancelVoiceRegrade()">
              ✕ Cancel
            </button>
          </div>
          <div class="voice-guide-line" style="margin:0;">Tap mic, speak visual or playback flaws aloud (e.g., &ldquo;light hairlines on Side A, small corner ding&rdquo;), then tap Done.</div>
          <div id="voiceLiveStash" class="voice-live hidden"></div>
        </div>
        ${needsStashTiebreakConfirm ? `
          <div class="confirm-tiebreak-box" style="margin-bottom:10px;">
            <label style="display:flex; align-items:flex-start; gap:10px; cursor:pointer; font-size:0.84rem; color:var(--yellow-text);">
              <input id="sdChkConfirmTiebreak" type="checkbox" style="width:20px; height:20px; margin-top:2px; flex:0 0 auto;" onchange="updateStashPushBtnState()" />
              <span>Confirm pushing as most common pressing <strong>#${it.discogs_id}</strong> (${it.have ?? 0} have) — case/insert details were absent or uncheckable.</span>
            </label>
          </div>
        ` : ''}
        <div class="inline-actions">
          <button class="btn btn-sm" onclick="saveStashEdits(${it.id})">💾 Save Grade &amp; Sync Discogs</button>
          ${(!it.synced_to_discogs && it.discogs_id) ? `<button id="sdBtnPushDiscogs" class="btn btn-green btn-sm" ${needsStashTiebreakConfirm ? 'disabled' : ''} onclick="pushStashToDiscogs(${it.id})">✅ Push to Discogs</button>` : ''}
          ${(() => {
            const isSyncedCopy = Boolean(it.synced_to_discogs && !it.discogs_removed && it.discogs_id);
            const curAcct = (cfg.discogsUser || '').trim().toLowerCase();
            const itemAcct = String(it.discogs_account || '').trim().toLowerCase();
            const acctMatches = !itemAcct || !curAcct || itemAcct === curAcct;
            if (isSyncedCopy && acctMatches) {
              return `<button id="sdBtnDelete" class="btn btn-danger btn-sm" onclick="deleteStashItem(${it.id}, true)">🗑️ Delete from Discogs &amp; Stash</button>`;
            }
            if (isSyncedCopy && !acctMatches) {
              return `<button id="sdBtnDelete" class="btn btn-danger btn-sm" onclick="deleteStashItem(${it.id}, false)">🗑️ Delete from Stash (Local Only)</button>`;
            }
            return `<button id="sdBtnDelete" class="btn btn-danger btn-sm" onclick="deleteStashItem(${it.id}, false)">🗑️ Delete from Stash</button>`;
          })()}
        </div>
      </div>
    `;

    document.getElementById('stashDetailModal').classList.remove('hidden');
    body.scrollTop = 0;
    renderPlaybackChecklist('stash', it);
    syncTrackPlayButtons();
    updateStashPushBtnState();

    // Auto-hydrate missing Discogs details once per session when opening an unhydrated Discogs-linked item
    if (
      hasDiscogs &&
      cfg.discogsToken &&
      !Number(it.discogs_details_synced_at || 0) &&
      !autoHydrateAttemptedIds.has(it.id) &&
      !hydratingStashIds.has(it.id)
    ) {
      refreshSingleStashDiscogsData(it.id, true);
    }
  };

  window.refreshSingleStashDiscogsData = async (id, silent = false) => {
    const it = stashCache.find(x => x.id === id);
    if (!it || !it.discogs_id) return;
    if (!cfg.discogsToken) {
      if (!silent) toast('Add your Discogs Token in Settings first');
      return;
    }
    if (hydratingStashIds.has(id)) return;
    if (silent) autoHydrateAttemptedIds.add(id);
    else autoHydrateAttemptedIds.delete(id);

    hydratingStashIds.add(id);
    const btn = document.getElementById('sdBtnRefreshDiscogs');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Loading Discogs...'; }
    let didUpdate = false;
    try {
      const res = await CC.enrichSyncedDiscogsStashItems({
        stashIds: [id],
        forceRefresh: !silent,
        quiet: silent,
        bulkMode: false
      });
      didUpdate = Number(res.updatedRows || 0) > 0;
      await loadStashCache();
      renderStash();
      updateCloudUI();
      if (didUpdate) scheduleGoogleAutoSync();
      if (!silent) {
        setStatus('', false);
        if (res.vgBlockedNotice) {
          toast('Discogs Seller Settings needed for VG+ suggestions — skipped for this session', 4200);
        } else if (didUpdate && res.statsFailedReleases > 0) {
          toast('⚠️ Updated details, but Discogs market prices were unavailable — kept last known price', 4600);
        } else if (didUpdate) {
          toast('✅ Updated tracklist & Discogs values!', 3200);
        } else {
          toast('Discogs details could not be fetched', 3200);
        }
      }
    } catch (err) {
      if (!silent) {
        setStatus('', false);
        toast('Discogs refresh failed: ' + (err?.message || 'Error'), 4200);
      }
    } finally {
      hydratingStashIds.delete(id);
      if (activeStashItem?.id === id) {
        if (didUpdate || !silent) {
          openStashDetail(id, true);
        } else {
          const b = document.getElementById('sdBtnRefreshDiscogs');
          if (b) { b.disabled = false; b.textContent = '🔄 Refresh Discogs'; }
        }
      }
    }
  };

  window.updateStashPushBtnState = () => {
    const btn = document.getElementById('sdBtnPushDiscogs');
    if (!btn) return;
    const isLocked = Boolean(
      activeStashItem &&
      (activeDiscogsSaves.has(`stash:${activeStashItem.id}`) ||
       (activeStashItem.discogs_id && activeDiscogsSaves.has(`rel:${activeStashItem.discogs_id}`)))
    );
    const chk = document.getElementById('sdChkConfirmTiebreak');
    btn.disabled = isLocked || Boolean(chk && !chk.checked);
  };

  window.closeStashDetail = () => {
    hideStashDetailUI();
    if (history.state?.modal === 'stashDetail') {
      try { history.back(); } catch (_) {}
    }
  };

  window.retryRemoveOldDiscogsCopy = async (id) => {
    const it = stashCache.find(x => x.id === id);
    if (!it || !it.pending_delete_old) return;

    // Finish failed field writes on the NEW pressing FIRST before deleting the old copy
    if (it.pending_field_sync && it.discogs_id && it.discogs_instance_id) {
      if (!isOwnedByActiveDiscogsAccount(it)) {
        toast(`⚠️ Cannot sync grades to Discogs — this copy belongs to @${it.discogs_account}, not @${cfg.discogsUser || '(none)'}.`, 5200);
        return;
      }
      setStatus(`Retrying grade & notes sync on new pressing #${it.discogs_id}...`, true);
      const fId = it.discogs_folder_id || cfg.discogsFolderId || '1';
      const fieldRes = await CC.syncDiscogsInstanceFields(fId, it.discogs_id, it.discogs_instance_id, it.media_condition, it.sleeve_condition, it.condition_note);
      it.pending_field_sync = fieldRes.failedCount > 0;
      await CC.mutateStashItemIfAlive(it.id, it.sync_id, (live) => ({ ...live, pending_field_sync: it.pending_field_sync }), ['pending_field_sync']);

      if (fieldRes.failedCount > 0) {
        await loadStashCache();
        renderStash();
        setStatus('', false);
        if (activeStashItem?.id === id) openStashDetail(id, true);
        toast(`⚠️ New pressing still had ${fieldRes.failedCount} field sync error(s) (${fieldRes.errors[0] || ''}) — old copy #${it.pending_delete_old.releaseId} kept safely on Discogs.`, 5600);
        return;
      }
    }

    setStatus(`Removing old pressing #${it.pending_delete_old.releaseId} from Discogs...`, true);
    const delRes = await attemptDeleteOldCopy(it);
    await loadStashCache();
    renderStash();
    setStatus('', false);
    if (activeStashItem?.id === id) openStashDetail(id, true);
    toast(delRes.ok ? '✅ Grades synced & old pressing removed from Discogs!' : `⚠️ ${delRes.warning}`, 5000);
  };

  window.dismissPendingDeleteOld = async (id) => {
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    await CC.mutateStashItemIfAlive(it.id, it.sync_id, (live) => ({ ...live, pending_delete_old: null }), ['pending_delete_old']);
    await loadStashCache();
    renderStash();
    if (activeStashItem?.id === id) openStashDetail(id, true);
    toast('Dismissed old-copy reminder');
  };

  window.saveStashEdits = async (id) => {
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    const prev = { ...it };
    const nextMedia = document.getElementById('sdMediaCond').value;
    const nextSleeve = document.getElementById('sdSleeveCond').value;
    const nextNote = document.getElementById('sdNotes').value.trim();
    const nextPlaybackStatus = ['untested', 'clean', 'issues'].includes(activeStashItem?.playback_status) ? activeStashItem.playback_status : (it.playback_status || 'untested');
    const nextPlaybackIssues = Array.isArray(activeStashItem?.playback_issues) ? activeStashItem.playback_issues.slice() : (Array.isArray(it.playback_issues) ? it.playback_issues : []);
    const nextPlaybackSide = String(activeStashItem?.playback_side ?? it.playback_side ?? '');
    const updated = {
      ...it,
      media_condition: nextMedia,
      sleeve_condition: nextSleeve,
      condition_note: nextNote,
      playback_status: nextPlaybackStatus,
      playback_issues: nextPlaybackIssues,
      playback_side: nextPlaybackSide
    };
    const changedFields = ['media_condition', 'sleeve_condition', 'condition_note', 'playback_status', 'playback_issues', 'playback_side'];

    let remoteOutcome = 'local_only'; // 'local_only' | 'wrong_account' | 'synced' | 'partial_fields' | 'ambiguous_copies' | 'remote_error'
    let remoteMsg = '';

    if (updated.synced_to_discogs && updated.discogs_id && cfg.discogsUser) {
      if (!isOwnedByActiveDiscogsAccount(updated)) {
        remoteOutcome = 'wrong_account';
        remoteMsg = `💾 Saved locally only — this copy belongs to @${updated.discogs_account}, not @${cfg.discogsUser}.`;
      } else {
        try {
          let instId = updated.discogs_instance_id;
          let fId = updated.discogs_folder_id || cfg.discogsFolderId || '1';
          let remoteCopies = 0;
          if (!instId) {
            const insts = await CC.findDiscogsInstances(updated.discogs_id, { throwOnError: true });
            remoteCopies = insts.length;
            if (insts.length === 1) {
              instId = insts[0].instance_id;
              fId = String(insts[0].folder_id || fId);
              updated.discogs_instance_id = instId;
              updated.discogs_folder_id = fId;
              updated.discogs_account = cfg.discogsUser;
              updated.discogs_folder_verified_at = Date.now();
              changedFields.push('discogs_instance_id', 'discogs_folder_id', 'discogs_account', 'discogs_folder_verified_at');
            }
          }
          if (instId) {
            const fieldRes = await CC.syncDiscogsInstanceFields(fId, updated.discogs_id, instId, updated.media_condition, updated.sleeve_condition, updated.condition_note);
            updated.pending_field_sync = fieldRes.failedCount > 0;
            changedFields.push('pending_field_sync');
            if (fieldRes.failedCount > 0) {
              remoteOutcome = 'partial_fields';
              remoteMsg = `⚠️ Saved locally, but ${fieldRes.failedCount} Discogs field(s) failed: ${fieldRes.errors[0] || ''}`;
            } else {
              remoteOutcome = 'synced';
              remoteMsg = '✅ Updated Stash & Discogs grades!';
            }
          } else {
            remoteOutcome = 'ambiguous_copies';
            remoteMsg = `💾 Saved locally — found ${remoteCopies} Discogs cop${remoteCopies === 1 ? 'y' : 'ies'}, so remote grades were not overwritten.`;
          }
        } catch (err) {
          updated.pending_field_sync = true;
          changedFields.push('pending_field_sync');
          remoteOutcome = 'remote_error';
          remoteMsg = `⚠️ Saved locally, but Discogs update failed (${err?.message || 'Error'})`;
        }
      }
    }

    // Persist locally via mutateStashItemIfAlive so if the item was deleted while waiting on Discogs,
    // it aborts cleanly instead of resurrecting the deleted row!
    try {
      const patch = {};
      changedFields.forEach(f => { patch[f] = updated[f]; });
      const mutRes = await CC.mutateStashItemIfAlive(id, it.sync_id || '', (liveRow) => ({
        ...liveRow,
        ...patch
      }), changedFields);
      await loadStashCache();
      renderStash();
      if (mutRes.aborted) {
        if (activeStashItem?.id === id) closeStashDetail();
        toast('Item was deleted while saving — local grade change discarded', 3800);
        return;
      }
      updateCloudUI();
      scheduleGoogleAutoSync();
      if (activeStashItem?.id === id) openStashDetail(id, true);
      if (remoteMsg) toast(remoteMsg, remoteOutcome === 'synced' ? 3000 : 5200);
      else toast('💾 Grade & notes saved!');
    } catch (localErr) {
      if (remoteOutcome === 'synced') {
        toast(`⚠️ Discogs updated, but local Stash save failed: ${localErr?.message || 'Storage error'}`, 5600);
      } else {
        toast(`Save failed: ${localErr?.message || 'Storage error'}`, 5200);
      }
    }
  };

  window.pushStashToDiscogs = async (id) => {
    const it = stashCache.find(x => x.id === id);
    if (!it || !it.discogs_id || !cfg.discogsUser) { toast('Verify Discogs in Settings first'); return; }

    if (it.is_conservative_tiebreak && !it.tiebreak_confirmed) {
      const chk = document.getElementById('sdChkConfirmTiebreak');
      if (!chk?.checked) {
        toast('Please check the confirmation box for this conservative tie-breaker pick before pushing to Discogs', 4200);
        return;
      }
    }

    const ledgerKey = `stash:${it.id}`;
    const relKey = `rel:${it.discogs_id}`;
    const lockKeys = [ledgerKey, relKey];
    if (lockKeys.some(k => activeDiscogsSaves.has(k))) return;

    lockKeys.forEach(k => activeDiscogsSaves.add(k));
    const pushBtn = document.getElementById('sdBtnPushDiscogs');
    if (pushBtn) pushBtn.disabled = true;

    const prev = { ...it };
    const updated = { ...it };
    if (activeStashItem?.id === id) {
      updated.media_condition = document.getElementById('sdMediaCond')?.value || updated.media_condition;
      updated.sleeve_condition = document.getElementById('sdSleeveCond')?.value || updated.sleeve_condition;
      updated.condition_note = document.getElementById('sdNotes')?.value.trim() ?? updated.condition_note;
    }
    let targetFolder = CC.resolveTargetDiscogsFolderId(updated, updated.intended_discogs_folder_id || null);

    try {
      if (CC.isAutoDiscogsFolderMode(cfg.discogsFolderId) && !updated.intended_discogs_folder_id) {
        const ensured = await CC.ensureDiscogsTargetFolder(updated, null);
        targetFolder = ensured.folderId || targetFolder;
        if (ensured.created) {
          populateFolders();
          toast(`📁 Created Discogs folder "${ensured.folderName}"`, 3000);
        }
      }
      const added = await ensureDiscogsInstanceDurable(ledgerKey, updated.discogs_id, targetFolder, [relKey]);
      const folderId = String(added.folderId || targetFolder);
      const newInstId = added.instanceId;
      const now = Date.now();

      updated.synced_to_discogs = true;
      updated.discogs_account = cfg.discogsUser;
      updated.discogs_removed = false;
      updated.discogs_removed_at = null;
      updated.intended_discogs_folder_id = null;
      updated.pending_discogs_sync = false;
      updated.tiebreak_confirmed = true;
      updated.discogs_folder_id = folderId;
      updated.discogs_folder_verified_at = now;
      updated.discogs_instance_id = newInstId;

      setStatus('Syncing grades & notes to Discogs...', true);
      const fieldRes = await CC.syncDiscogsInstanceFields(folderId, updated.discogs_id, newInstId, updated.media_condition, updated.sleeve_condition, updated.condition_note);
      updated.pending_field_sync = fieldRes.failedCount > 0;

      // Persist immediately & atomically BEFORE removing any old swapped pressing; clear both ledger keys only after IDB succeeds
      const stamped = CC.stampStashRevision(updated, prev);
      await CC.commitLocalMutation({ upsertStash: stamped, queueOutbox: true });
      clearPendingDiscogsOp(ledgerKey);
      clearPendingDiscogsOp(relKey);

      let oldWarn = '';
      if (stamped.pending_delete_old) {
        if (fieldRes.failedCount > 0) {
          oldWarn = `${fieldRes.failedCount} grade/note field(s) failed (${fieldRes.errors[0] || ''}) — old pressing #${stamped.pending_delete_old.releaseId} kept safely on Discogs.`;
        } else {
          setStatus(`Removing old pressing #${stamped.pending_delete_old.releaseId}...`, true);
          const delRes = await attemptDeleteOldCopy(stamped);
          if (!delRes.ok) oldWarn = delRes.warning;
        }
      }

      await loadStashCache();
      renderStash();
      setStatus('', false);
      updateCloudUI();
      scheduleGoogleAutoSync();
      if (activeStashItem?.id === id) openStashDetail(id, true);

      if (oldWarn) {
        toast(`⚠️ ${oldWarn}`, 5600);
      } else if (fieldRes.failedCount > 0) {
        toast(`⚠️ Added to Discogs, but ${fieldRes.failedCount} field(s) failed: ${fieldRes.errors[0] || ''}`, 5000);
      } else {
        toast(`✅ Added to Discogs (${getFolderNameById(folderId)}) with grades!`);
      }
    } catch (e) {
      setStatus('', false);
      toast('Failed: ' + e.message, 4500);
    } finally {
      lockKeys.forEach(k => activeDiscogsSaves.delete(k));
      updateStashPushBtnState();
    }
  };

  window.deleteStashItem = async (id, deleteRemote = false) => {
    const it = stashCache.find(x => x.id === id);
    if (!it) return;
    const isSynced = Boolean(it.synced_to_discogs && !it.discogs_removed && it.discogs_id);
    const willDeleteRemote = Boolean(deleteRemote && isSynced);

    const promptMsg = willDeleteRemote
      ? `Delete "${it.artist} — ${it.title}" from BOTH Discogs and Local Stash?\n\nThis removes copy #${it.discogs_instance_id || it.discogs_id} from your Discogs collection so it will not reappear on future syncs.`
      : `Remove "${it.artist} — ${it.title}" from Local Stash?`;
    if (!confirm(promptMsg)) return;

    const delBtn = document.getElementById('sdBtnDelete');
    if (delBtn) delBtn.disabled = true;
    if (willDeleteRemote) setStatus(`🗑️ Deleting copy #${it.discogs_instance_id || it.discogs_id} from Discogs & Stash...`, true);

    try {
      const res = await CC.deleteDiscogsAndStashCopy(it, { deleteRemote: willDeleteRemote });
      setStatus('', false);
      closeStashDetail();
      const idxRec = await CC.idbGet('meta', 'discogs_collection_index');
      if (idxRec?.value) discogsCollectionIndex = idxRec.value;
      updateDiscogsCollectionUI();
      await loadStashCache();
      renderStash();
      updateCloudUI();
      scheduleGoogleAutoSync();
      if (res.remoteStatus === 'deleted_remote') {
        toast('🗑️ Deleted from Discogs & Local Stash');
      } else if (res.remoteStatus === 'already_absent') {
        toast('🗑️ Already absent on Discogs — removed from Local Stash');
      } else {
        toast('🗑️ Deleted from Local Stash');
      }
    } catch (err) {
      setStatus('', false);
      if (delBtn) delBtn.disabled = false;
      toast('Delete failed (local item kept): ' + (err?.message || 'Error'), 5200);
    }
  };

  // ==================== EXPORT / BACKUP ====================
  function dl(content, filename, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  window.toggleStashItemSigned = async (id, checked) => {
    const numId = Number(id);
    const it = stashCache.find(x => x.id === numId);
    if (!it) return;
    const nextSigned = Boolean(checked);
    const mutRes = await CC.mutateStashItemIfAlive(
      numId,
      it.sync_id || null,
      (live) => ({ ...live, is_signed: nextSigned }),
      ['is_signed']
    );
    if (mutRes.aborted) return;
    await loadStashCache();
    renderStash();
    updateCloudUI();
    scheduleGoogleAutoSync();
    if (activeStashItem?.id === numId) openStashDetail(numId, true);
    toast(nextSigned ? '✍️ Marked as Signed / Autographed' : 'Cleared Signed flag', 2200);
  };

  window.exportCSV = () => {
    if (!stashCache.length) { toast('Nothing to export'); return; }
    const cols = ['artist', 'title', 'format', 'country', 'catno', 'label', 'year', 'is_sealed', 'is_signed', 'media_condition', 'sleeve_condition', 'condition_note', 'est_price', 'est_currency', 'lowest_price', 'num_for_sale', 'have', 'want', 'is_high_value', 'is_scarce', 'taste_score', 'taste_verdict', 'synced_to_discogs', 'discogs_url'];
    // C12: Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) before CSV quoting
    const sanitizeCsvCell = (v) => {
      let s = String(v ?? '');
      if (/^[\t\r\n ]*[=+\-@]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    dl([cols.join(','), ...stashCache.map(it => cols.map(k => sanitizeCsvCell(it[k])).join(','))].join('\n'), `softspot-stash-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv');
  };

  function countUnresolvedDrivePhotoRefs(items) {
    let n = 0;
    const seen = new Set();
    const check = (v) => {
      if (isUnresolvedDriveRef(v) && !seen.has(v)) { seen.add(v); n++; }
    };
    (items || []).forEach(it => {
      check(it?.thumb_data_url);
      check(it?.spine_thumb_url);
      check(it?.spine_source_url);
      (it?.thumbs || []).forEach(check);
      if (it?.photo_slots) {
        check(it.photo_slots.front);
        check(it.photo_slots.back);
        (it.photo_slots.extras || []).forEach(check);
      }
    });
    return n;
  }

  window.exportJSON = async () => {
    try {
      let unresolvedCount = countUnresolvedDrivePhotoRefs(stashCache);
      if (unresolvedCount > 0 && CC.isGoogleSignedIn()) {
        setStatus(`☁️ Downloading ${unresolvedCount} Google Cloud photo(s) for self-contained export...`, true);
        try {
          await CC.pullFromGoogleDrive({ quiet: true });
          await loadStashCache();
        } catch (_) {}
        setStatus('', false);
        unresolvedCount = countUnresolvedDrivePhotoRefs(stashCache);
      }

      const deletedRec = await CC.idbGet('meta', 'deleted_sync_ids');
      const aliasesRec = await CC.idbGet('meta', 'sync_id_aliases_v1');
      const payload = {
        version: 11,
        deviceId: CC.getDeviceId(),
        exportedAt: new Date().toISOString(),
        unresolvedDrivePhotos: unresolvedCount,
        stash: stashCache,
        deleted_sync_ids: deletedRec?.value || {},
        sync_id_aliases: aliasesRec?.value || {},
        spotifyProfile
      };
      dl(JSON.stringify(payload), `softspot-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
      if (unresolvedCount > 0) {
        toast(`⚠️ JSON backup downloaded (${unresolvedCount} unresolved cloud photo ref${unresolvedCount === 1 ? '' : 's'} — sync Google Cloud first for 100% offline photos)`, 5600);
      } else {
        toast('✅ Self-contained JSON backup downloaded!');
      }
    } catch (e) {
      setStatus('', false);
      toast('Export failed: ' + (e?.message || 'Error'), 4500);
    }
  };

  window.importJSON = async (file) => {
    if (!file) return;
    let data = null;
    // 1. Parse & validate JSON/schema strictly before touching IndexedDB
    try {
      const text = await file.text();
      data = JSON.parse(text);
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('Root backup value must be a JSON object');
      }
      if (data.stash !== undefined && !Array.isArray(data.stash)) {
        throw new Error('"stash" field must be an array');
      }
      if (data.spotifyProfile !== undefined && data.spotifyProfile !== null && typeof data.spotifyProfile !== 'object') {
        throw new Error('"spotifyProfile" field must be an object');
      }
      if (data.deleted_sync_ids !== undefined && (typeof data.deleted_sync_ids !== 'object' || Array.isArray(data.deleted_sync_ids))) {
        throw new Error('"deleted_sync_ids" field must be an object');
      }
      if (data.sync_id_aliases !== undefined && (typeof data.sync_id_aliases !== 'object' || Array.isArray(data.sync_id_aliases))) {
        throw new Error('"sync_id_aliases" field must be an object');
      }
    } catch (e) {
      toast('Invalid JSON: ' + (e?.message || 'Parse error'), 4800);
      return;
    }

    // 2. Atomic idempotent merge inside ONE readwrite IndexedDB transaction (no partial commits on failure)
    try {
      const res = await CC.importJsonBackupAtomic(data);
      if (res.spotifyProfile) {
        spotifyProfile = res.spotifyProfile;
        if (migrateLegacySoftSpots(spotifyProfile)) {
          await CC.commitLocalMutation({
            metaPuts: [{ key: 'spotify_profile', value: spotifyProfile }],
            extraOps: [{ type: 'taste_profile', tasteDna: spotifyProfile.tasteDna, softSpots: '', dnaUpdatedAt: spotifyProfile.dnaUpdatedAt }],
            queueOutbox: true
          });
        }
        const dnaEl = document.getElementById('cfgTasteDna');
        if (dnaEl) dnaEl.value = spotifyProfile.tasteDna || '';
        updateSpotifyUI();
      }
      await loadStashCache();
      renderStash();
      updateCloudUI();
      scheduleGoogleAutoSync();
      toast(`✅ Backup restored atomically (${res.totalStashCount} item${res.totalStashCount === 1 ? '' : 's'})!`);
    } catch (e) {
      toast('Restore failed (storage/write error — no partial changes committed): ' + (e?.message || 'Error'), 5600);
    }
  };

  // ==================== GOOGLE DRIVE V2 CLOUD SYNC UI ====================
  function updateCloudUI(customLabel = '') {
    const hPill = document.getElementById('cloudPill');
    const aPill = document.getElementById('pillCloud');
    const sum = document.getElementById('googleSyncSummary');
    const mismatchBox = document.getElementById('googleAccountMismatchBox');
    const conflictsBox = document.getElementById('googleConflictsBox');
    const secBanner = document.getElementById('googleRemoteSecretsBanner');
    const btnIn = document.getElementById('btnGoogleSignIn');
    const signedInRow = document.getElementById('googleSignedInRow');
    const btnSync = document.getElementById('btnGoogleSyncNow');
    const btnOut = document.getElementById('btnGoogleSignOut');

    const signedIn = CC.isGoogleSignedIn();
    const hasClient = Boolean(CC.getGoogleClientId());
    const pendingBatches = CC.getPendingCloudChanges();
    const secretsNeedUpload = Boolean(cfg.googleSyncSecrets && cfg.secretsDirty);
    const libraryNeedsUpload = Boolean(cfg.libraryDirty);
    const pendingTotal = pendingBatches + (libraryNeedsUpload ? 1 : 0) + (secretsNeedUpload ? 1 : 0);
    const lastLoadStr = cfg.googleLastLoadAt ? new Date(cfg.googleLastLoadAt).toLocaleString() : 'Never';
    const lastSyncStr = cfg.googleLastSyncAt ? new Date(cfg.googleLastSyncAt).toLocaleString() : 'Never';
    const activeEmail = cfg.googleEmail || cfg.googleBoundEmail || '';

    if (secBanner) {
      const bothKeysLocal = Boolean(CC.isAiReady() && String(cfg.discogsToken || '').trim());
      const showSecBanner = Boolean(signedIn && !cloudAccountMismatch && cfg.googleSyncSecrets === false && hasRemoteCloudSecrets && !bothKeysLocal);
      secBanner.classList.toggle('hidden', !showSecBanner);
    }

    // Account mismatch warning box (3 explicit safe choices: Switch Cleanly, Reconnect Previous, or Copy Local Profile)
    if (mismatchBox) {
      if (cloudAccountMismatch) {
        mismatchBox.classList.remove('hidden');
        mismatchBox.innerHTML = `
          <div>⚠️ <strong>Different Google Account Detected</strong> — local browser data belongs to <strong>${esc(cloudAccountMismatch.previousEmail)}</strong>, but you signed in as <strong>${esc(cloudAccountMismatch.currentEmail)}</strong>. Automatic uploads are paused so accounts never mix.</div>
          <div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
            <button type="button" class="btn btn-green btn-sm" style="width:100%;" onclick="googleSwitchCleanlyToNewAccount(false)">🔄 Switch Cleanly to ${esc(cloudAccountMismatch.currentEmail)} (Clear Local Cache)</button>
            <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" onclick="googleReconnectPreviousAccount()">↩️ Reconnect ${esc(cloudAccountMismatch.previousEmail)}</button>
            <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" onclick="googleImportLocalToNewAccount()">📦 Copy Local Profile into ${esc(cloudAccountMismatch.currentEmail)}</button>
          </div>
          <div style="font-size:0.72rem; color:var(--muted); margin-top:6px;">
            <strong>Switch Cleanly</strong> clears only this browser's local cache and loads ${esc(cloudAccountMismatch.currentEmail)}'s cloud backup fresh — ${esc(cloudAccountMismatch.previousEmail)}'s cloud backup is NEVER touched.
          </div>
        `;
      } else {
        mismatchBox.classList.add('hidden');
        mismatchBox.innerHTML = '';
      }
    }

    // Active sync conflicts summary in Settings
    if (conflictsBox) {
      const itemsWithConflicts = stashCache.filter(it => Array.isArray(it.conflicts) && it.conflicts.length > 0);
      if (itemsWithConflicts.length > 0) {
        const totalC = itemsWithConflicts.reduce((s, it) => s + it.conflicts.length, 0);
        conflictsBox.classList.remove('hidden');
        conflictsBox.innerHTML = `
          <div>⚠️ <strong>${totalC} competing edit conflict(s) retained for review</strong> across ${itemsWithConflicts.length} Stash item(s). Open an item to compare or restore the competing value:</div>
          <div class="inline-actions" style="margin-top:6px;">
            ${itemsWithConflicts.slice(0, 4).map(it => `<button type="button" class="btn btn-secondary btn-sm" onclick="switchView('stash'); openStashDetail(${it.id})">${esc(it.artist)} — ${esc(it.title)}</button>`).join('')}
          </div>
        `;
      } else {
        conflictsBox.classList.add('hidden');
        conflictsBox.innerHTML = '';
      }
    }

    if (customLabel) {
      if (hPill) {
        hPill.textContent = customLabel;
        hPill.className = 'pill warn pill-syncing';
        hPill.title = 'Google Cloud Sync in progress...';
      }
      if (aPill) { aPill.textContent = 'Syncing'; aPill.className = 'pill warn'; }
      return;
    }

    if (signedIn) {
      if (cloudAccountMismatch) {
        if (hPill) { hPill.textContent = '☁️ Account Check'; hPill.className = 'pill warn'; hPill.title = 'Google account mismatch — open Settings #1'; }
        if (aPill) { aPill.textContent = 'Paused'; aPill.className = 'pill warn'; }
        if (sum) sum.textContent = `⚠️ Signed in as ${cfg.googleEmail || 'new account'} · Paused until you reconnect ${cloudAccountMismatch.previousEmail} or import your local profile.`;
      } else {
        if (hPill) {
          hPill.textContent = pendingTotal > 0 ? `☁️ Pending (${pendingTotal})` : '☁️ Synced';
          hPill.className = pendingTotal > 0 ? 'pill warn' : 'pill ok';
          hPill.title = pendingTotal > 0
            ? `${pendingTotal} queued change(s) awaiting Google Cloud Sync · Tap to Force Resync`
            : `Google Cloud Synced · Last synced: ${lastSyncStr} · Tap to Force Resync`;
        }
        if (aPill) {
          aPill.textContent = pendingTotal > 0 ? `${pendingTotal} pending` : 'Synced';
          aPill.className = pendingTotal > 0 ? 'pill warn' : 'pill ok';
        }
        if (sum) {
          sum.textContent = `✅ Connected as ${activeEmail || 'Google'} · Pending: ${pendingTotal} · Last load: ${lastLoadStr} · Last sync: ${lastSyncStr}`;
        }
      }
      if (btnIn) btnIn.classList.add('hidden');
      if (signedInRow) signedInRow.classList.remove('hidden');
      if (btnSync) {
        btnSync.classList.remove('hidden');
        btnSync.disabled = Boolean(googleSyncInFlight || cloudAccountMismatch);
      }
      if (btnOut) btnOut.classList.remove('hidden');
    } else if (hasClient) {
      const wasConnected = Boolean(cfg.googleBoundEmail || cfg.googleLastSyncAt || cfg.googleLastLoadAt);
      if (btnIn) {
        btnIn.textContent = wasConnected ? '🔄 Reconnect Google Cloud' : '☁️ Connect Google Cloud';
        btnIn.classList.remove('hidden');
      }
      if (signedInRow) signedInRow.classList.add('hidden');
      if (btnSync) btnSync.classList.add('hidden');
      if (btnOut) btnOut.classList.add('hidden');

      if (pendingTotal > 0 && wasConnected) {
        if (hPill) { hPill.textContent = '☁️ Reconnect'; hPill.className = 'pill warn'; hPill.title = `Session expired · ${pendingTotal} local change(s) queued — tap to reconnect`; }
        if (aPill) { aPill.textContent = `Reconnect (${pendingTotal})`; aPill.className = 'pill warn'; }
        if (sum) sum.textContent = `Session expired${activeEmail ? ` (${activeEmail})` : ''} · ${pendingTotal} local change(s) queued safely offline · Last sync: ${lastSyncStr}. Tap Reconnect Google Cloud.`;
      } else if (wasConnected) {
        if (hPill) { hPill.textContent = '☁️ Reconnect'; hPill.className = 'pill warn'; hPill.title = 'Google token expired — tap to 1-tap refresh'; }
        if (aPill) { aPill.textContent = 'Reconnect'; aPill.className = 'pill warn'; }
        if (sum) sum.textContent = `Session expired${activeEmail ? ` (${activeEmail})` : ''} · Last load: ${lastLoadStr} · Last sync: ${lastSyncStr}. Tap Reconnect Google Cloud to resume.`;
      } else {
        if (hPill) { hPill.textContent = '☁️ Off'; hPill.className = 'pill'; hPill.title = 'Google Cloud Sync not connected'; }
        if (aPill) { aPill.textContent = 'Connect'; aPill.className = 'pill'; }
        if (sum) sum.textContent = 'Not connected. Tap Connect Google Cloud to sign in and immediately load your cloud profile.';
      }
    } else {
      if (hPill) { hPill.textContent = '☁️ Off'; hPill.className = 'pill'; hPill.title = 'Google Cloud Sync not connected'; }
      if (aPill) { aPill.textContent = 'Off'; aPill.className = 'pill'; }
      if (sum) sum.textContent = 'Not connected. Open Advanced below to set a Google OAuth Client ID.';
      if (btnIn) btnIn.classList.remove('hidden');
      if (signedInRow) signedInRow.classList.add('hidden');
      if (btnSync) btnSync.classList.add('hidden');
      if (btnOut) btnOut.classList.add('hidden');
    }

    // Google Cloud Sync storage breakdown readout (total MB + photos vs catalog/music data + photo save quality)
    const storageEl = document.getElementById('googleStorageBreakdown');
    if (storageEl) {
      const st = cfg.googleStorageStats;
      if (st && typeof st === 'object' && (signedIn || cfg.googleBoundEmail)) {
        const fmtSize = (bytes) => {
          const b = Math.max(0, Number(bytes) || 0);
          if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
          if (b >= 1024) return `${Math.round(b / 1024)} KB`;
          return `${b} B`;
        };
        const spec = getPhotoQualitySpec();
        const photoCnt = Number(st.photoCount || 0);
        storageEl.textContent = `☁️ Cloud Storage: ${fmtSize(st.totalBytes)} total (${photoCnt} photo${photoCnt === 1 ? '' : 's'}: ${fmtSize(st.photoBytes)} · Catalog & music data: ${fmtSize(st.dataBytes)}) · Photo save: ${spec.label}`;
        storageEl.classList.remove('hidden');
      } else {
        storageEl.classList.add('hidden');
        storageEl.textContent = '';
      }
    }
  }

  function applySyncedSettingsToUI() {
    applyThemeToDom(cfg.theme || 'dark');
    const gSyncSecEl = document.getElementById('cfgGoogleSyncSecrets');
    if (gSyncSecEl) gSyncSecEl.checked = cfg.googleSyncSecrets !== false;
    document.getElementById('cfgGeminiKey').value = cfg.geminiKey || '';
    document.getElementById('cfgGeminiModel').value = cfg.geminiModel || 'gemini-3.5-flash-lite';
    const paidEl = document.getElementById('cfgGeminiPaidTier');
    if (paidEl) paidEl.checked = Boolean(cfg.geminiPaidTier);
    document.getElementById('cfgAutoPlay').checked = cfg.autoPlayHighlight !== false;
    document.getElementById('cfgAutoDetective').checked = cfg.autoDetective !== false;
    document.getElementById('cfgAutoGradeOnScan').checked = Boolean(cfg.autoGradeOnScan);
    document.getElementById('scanAutoGradeChk').checked = Boolean(cfg.autoGradeOnScan);
    const acEl = document.getElementById('cfgAutoCropPhotos');
    if (acEl) acEl.checked = cfg.autoCropPhotos !== false;
    const scanAcEl = document.getElementById('scanAutoCropChk');
    if (scanAcEl) scanAcEl.checked = cfg.autoCropPhotos !== false;
    const spCovEl = document.getElementById('cfgAutoExtractSpineFromCover');
    if (spCovEl) spCovEl.checked = Boolean(cfg.autoExtractSpineFromCover);
    const pqEl = document.getElementById('cfgPhotoQuality');
    if (pqEl) pqEl.value = cfg.photoQuality || 'medium';
    document.getElementById('cfgDiscogsToken').value = cfg.discogsToken || '';
    const customRuleInitEl = document.getElementById('cfgDiscogsCustomFolderRule');
    if (customRuleInitEl) customRuleInitEl.value = cfg.discogsCustomFolderRule || '';
    const curEl = document.getElementById('cfgDisplayCurrency');
    if (curEl) curEl.value = CC.getDisplayCurrency();
    updateThresholdCurrencyLabel();
    updateVgSellerUI();
    document.getElementById('cfgThreshold').value = cfg.threshold ?? 20;
    document.getElementById('cfgVoice').checked = Boolean(cfg.voice);
    const openInMap = [
      ['cfgShowSpotify', cfg.showSpotify !== false],
      ['cfgShowApple', cfg.showApple !== false],
      ['cfgShowTidal', Boolean(cfg.showTidal)],
      ['cfgShowYoutubeMusic', Boolean(cfg.showYoutubeMusic)],
      ['cfgShowAmazonMusic', Boolean(cfg.showAmazonMusic)],
      ['cfgShowDeezer', cfg.showDeezer !== false],
      ['cfgShowSoundCloud', Boolean(cfg.showSoundCloud)],
      ['cfgShowQobuz', Boolean(cfg.showQobuz)],
      ['cfgShowPandora', Boolean(cfg.showPandora)],
      ['cfgShowLastFm', Boolean(cfg.showLastFm)],
      ['cfgShowYoutube', cfg.showYoutube !== false]
    ];
    openInMap.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.checked = val;
    });
    const cfgDna = document.getElementById('cfgTasteDna');
    if (cfgDna) cfgDna.value = spotifyProfile?.tasteDna || '';
    const obDna = document.getElementById('obTasteDna');
    if (obDna) obDna.value = spotifyProfile?.tasteDna || '';
    const customRuleEl = document.getElementById('cfgDiscogsCustomFolderRule');
    if (customRuleEl) customRuleEl.value = cfg.discogsCustomFolderRule || '';
    populateFolders();
    updateDiscogsCollectionUI();
    updateSpotifyUI();
    updateAiPillUI();
    updateRatePill();
    syncGeminiStatusBadgeFromCfg();
    refreshNotice();
  }

  window.handleCloudPillClick = () => {
    if (CC.isGoogleSignedIn() && !cloudAccountMismatch) {
      syncGoogleDriveNow();
      return;
    }
    const wasConnected = Boolean(cfg.googleBoundEmail || cfg.googleEmail || cfg.googleLastSyncAt || cfg.googleLastLoadAt);
    if (wasConnected && !cloudAccountMismatch) {
      googleConnectAndLoad();
      return;
    }
    switchView('settings');
    const acc = document.getElementById('accCloud');
    if (acc) acc.open = true;
  };

  window.syncStashWithCloudUI = async () => {
    if (CC.isGoogleSignedIn() && !cloudAccountMismatch) {
      await syncGoogleDriveNow();
      return;
    }
    const driveConfigured = Boolean(cfg.googleBoundEmail || cfg.googleEmail || cfg.googleLastSyncAt || cfg.googleLastLoadAt);
    if (driveConfigured && !cloudAccountMismatch) {
      await googleConnectAndLoad();
      // If reconnect succeeded cleanly and local pending changes are waiting, automatically finish pushing them in one tap!
      if (CC.isGoogleSignedIn() && !cloudAccountMismatch && CC.getPendingCloudChanges() > 0) {
        await syncGoogleDriveNow();
      }
      return;
    }
    switchView('settings');
    const acc = document.getElementById('accCloud');
    if (acc) acc.open = true;
    toast(cloudAccountMismatch
      ? 'Review your Google account mismatch in Settings before syncing.'
      : 'Connect Google Cloud Sync in Settings to sync your Stash across devices.', 4200);
  };

  function setCloudButtonsDisabled(disabled) {
    ['btnGoogleSignIn', 'btnGoogleSyncNow', 'btnGoogleSwitchAccount'].forEach(id => {
      const b = document.getElementById(id);
      if (b) b.disabled = disabled;
    });
  }

  async function refreshAllAfterCloudPull(res) {
    if (res?.spotifyProfile) spotifyProfile = CC.normalizeMusicLibraryProfile(res.spotifyProfile);
    else {
      const spRec = await CC.idbGet('meta', 'spotify_profile');
      if (spRec?.value) spotifyProfile = CC.normalizeMusicLibraryProfile(spRec.value);
    }
    if (spotifyProfile && migrateLegacySoftSpots(spotifyProfile)) {
      await CC.commitLocalMutation({
        metaPuts: [{ key: 'spotify_profile', value: spotifyProfile }],
        extraOps: [{
          type: 'taste_profile',
          tasteDna: spotifyProfile.tasteDna,
          tasteProfileOrigin: spotifyProfile.tasteProfileOrigin || 'manual',
          tasteManualSeed: spotifyProfile.tasteManualSeed || '',
          softSpots: '',
          dnaUpdatedAt: spotifyProfile.dnaUpdatedAt
        }],
        queueOutbox: true
      }).catch(() => {});
    }
    if (res?.discogsCollectionIndex) discogsCollectionIndex = res.discogsCollectionIndex;
    else {
      const dcRec = await CC.idbGet('meta', 'discogs_collection_index');
      if (dcRec?.value) discogsCollectionIndex = dcRec.value;
    }
    const q = await CC.getCloudOutbox();
    CC.setPendingCloudChanges(q.length);
    await loadStashCache();
    renderStash();
    applySyncedSettingsToUI();
    if (activeStashItem?.id) openStashDetail(activeStashItem.id, true);
  }

  // Serialized in-tab cloud runner: awaits active in-flight promise instead of returning null (prevents race failures!)
  async function runCloudSerialized(label, fn) {
    if (googleSyncInFlight && googleSyncPromise) {
      cloudFollowupNeeded = true;
      return await googleSyncPromise;
    }
    googleSyncInFlight = true;
    cloudFollowupNeeded = false;
    setCloudButtonsDisabled(true);
    updateCloudUI(label);
    const activePromise = (async () => {
      try {
        return await fn();
      } finally {
        googleSyncInFlight = false;
        googleSyncPromise = null;
        setCloudButtonsDisabled(false);
        updateCloudUI();
        if (cloudFollowupNeeded) {
          cloudFollowupNeeded = false;
          scheduleGoogleAutoSync();
        }
      }
    })();
    googleSyncPromise = activePromise;
    return await activePromise;
  }

  // Single shared pull helper used by BOTH "Connect Google Cloud" and "Load from Cloud" (ZERO cloud writes!)
  async function performSharedGooglePull({ quiet = false } = {}) {
    return runCloudSerialized('☁️ Syncing...', async () => {
      try {
        const res = await CC.pullFromGoogleDrive({ quiet });
        if (res.status === 'account_mismatch') {
          cloudAccountMismatch = { previousEmail: res.previousEmail, currentEmail: res.currentEmail };
          cloudEmptyAwaitingPublish = false;
          if (!quiet) {
            setStatus('', false);
            toast(`⚠️ Signed in as ${res.currentEmail}, but local data belongs to ${res.previousEmail}. Review options in Settings.`, 5200);
          }
          return res;
        }

        cloudAccountMismatch = null;
        cloudEmptyAwaitingPublish = false;
        hasRemoteCloudSecrets = Boolean(res.hasRemoteSecrets);
        if (res.emptyCloud) {
          await refreshAllAfterCloudPull(res);
          if (!quiet) {
            setStatus('', false);
            toast(`☁️ Connected (${res.email}) — Google Cloud Sync ready.`, 3600);
          }
          return res;
        }

        await refreshAllAfterCloudPull(res);
        if (!quiet) {
          setStatus('', false);
          if (res.repairSummary) {
            toast(`🧹 ${res.repairSummary}`, 5200);
          } else {
            const photoNote = res.downloadedPhotos ? ` · ↓${res.downloadedPhotos} photo(s)` : '';
            const confNote = res.conflicts?.length ? ` · ⚠️ ${res.conflicts.length} conflict(s) saved for review` : '';
            const errNote = res.partialErrors?.length ? ` · ⚠️ ${res.partialErrors.length} warning(s)` : '';
            toast(`⬇️ Loaded ${res.stashCount} Stash item(s) from ${res.email}${photoNote}${confNote}${errNote}`, 4200);
          }
        }
        return res;
      } catch (err) {
        if (!quiet) {
          setStatus('', false);
          toast('Load from Google Cloud failed: ' + (err?.message || 'Error'), 4800);
        }
        return null;
      }
    });
  }

  // One-tap load of saved API keys from Google Cloud Sync (guarded against spam & immediately hides banner once loaded)
  window.loadRemoteSecretsFromUI = async (silentToast = false) => runButtonGuarded('btnLoadCloudSecrets', '⏳ Loading Keys...', async () => {
    setStatus('🔑 Loading saved API keys from Google Cloud...', true);
    try {
      const res = await CC.loadRemoteSecretsNow();
      setStatus('', false);
      if (res?.ok && res.loadedKeys?.length) {
        const chk = document.getElementById('cfgGoogleSyncSecrets');
        if (chk) chk.checked = true;
        hasRemoteCloudSecrets = false;
        const secBanner = document.getElementById('googleRemoteSecretsBanner');
        if (secBanner) secBanner.classList.add('hidden');
        applySyncedSettingsToUI();
        updateCloudUI();
        if (!silentToast) toast(`🔑 Loaded ${res.loadedKeys.length} saved credential(s) from Google Cloud!`, 4200);
        return res;
      }
      hasRemoteCloudSecrets = false;
      const secBanner = document.getElementById('googleRemoteSecretsBanner');
      if (secBanner) secBanner.classList.add('hidden');
      if (!silentToast) toast('No saved API keys found in Google Cloud', 3200);
      return res || { ok: false, found: false, loadedKeys: [] };
    } catch (err) {
      setStatus('', false);
      if (!silentToast) toast('Could not load saved keys: ' + (err?.message || 'Error'), 4500);
      return null;
    }
  });

  // 1. Connect Google Cloud: always show Google account picker -> identify account -> immediately await initial pull
  window.googleConnectAndLoad = async () => runButtonGuarded('btnGoogleSignIn', '⏳ Connecting...', async () => {
    saveSettings(true, 'cloud');
    try {
      await CC.requestGoogleAccessToken('select_account', '');
      updateCloudUI();
      return await performSharedGooglePull({ quiet: false });
    } catch (err) {
      toast('Connect Google Cloud: ' + (err?.message || 'Cancelled'), 4500);
      updateCloudUI();
      return null;
    }
  }, () => updateCloudUI());

  // Switch Google Account (always forces Google account picker with NO email hint)
  window.googleSwitchAccount = async () => runButtonGuarded('btnGoogleSwitchAccount', '⏳ Switching...', async () => {
    saveSettings(true, 'cloud');
    try {
      await CC.requestGoogleAccessToken('select_account', '');
      updateCloudUI();
      return await performSharedGooglePull({ quiet: false });
    } catch (err) {
      toast('Switch Google Account: ' + (err?.message || 'Cancelled'), 4200);
      updateCloudUI();
      return null;
    }
  }, () => updateCloudUI());

  // Alias for any legacy callers
  window.googleSignInAndSync = window.googleConnectAndLoad;

  // 2. Load from Google Cloud: read-only pull & merge (ZERO cloud writes!)
  window.loadFromGoogleDriveUI = async () => {
    saveSettings(true, 'cloud');
    if (!CC.isGoogleSignedIn()) {
      await googleConnectAndLoad();
      return;
    }
    await performSharedGooglePull({ quiet: false });
  };

  // 3. Sync Now: pull, merge, and upload pending batches & missing photos
  async function runGoogleSyncFlow({ interactive = false, quiet = false, publishInitialLocal = false } = {}) {
    return runCloudSerialized('☁️ Syncing...', async () => {
      try {
        const res = await CC.syncNowWithGoogleDrive({ interactive, quiet, publishInitialLocal });
        if (res.status === 'account_mismatch') {
          cloudAccountMismatch = { previousEmail: res.previousEmail, currentEmail: res.currentEmail };
          if (!quiet) {
            setStatus('', false);
            toast(`⚠️ Account mismatch: local profile belongs to ${res.previousEmail}.`, 5000);
          }
          return res;
        }
        cloudAccountMismatch = null;
        cloudEmptyAwaitingPublish = false;
        hasRemoteCloudSecrets = Boolean(res.hasRemoteSecrets);
        await refreshAllAfterCloudPull(res);
        if (res.remainingPending > 0) cloudFollowupNeeded = true;
        if (!quiet) {
          setStatus('', false);
          if (res.repairSummary) {
            toast(`☁️ ${res.repairSummary}`, 5200);
          } else {
            const photoNote = (res.uploadedPhotos || res.downloadedPhotos)
              ? ` · ↑${res.uploadedPhotos} ↓${res.downloadedPhotos} photos`
              : '';
            const compactNote = res.compactedBatches ? ` · 🗜️ compacted ${res.compactedBatches}` : '';
            const warnNote = res.partialErrors?.length
              ? ` · ⚠️ ${res.partialErrors.length} warning(s)`
              : '';
            const confNote = res.conflicts?.length ? ` · ⚠️ ${res.conflicts.length} conflict(s)` : '';
            toast(`☁️ Synced ${res.stashCount} Stash item(s) (↑${res.uploadedBatches} batch${res.uploadedBatches === 1 ? '' : 'es'})${photoNote}${compactNote}${confNote}${warnNote}`, 4200);
          }
        }
        return res;
      } catch (err) {
        if (!quiet) {
          setStatus('', false);
          toast('Google Cloud Sync: ' + (err?.message || 'Failed'), 4800);
        }
        return null;
      }
    });
  }

  window.syncGoogleDriveNow = async () => runButtonGuarded('btnGoogleSyncNow', '⏳ Syncing...', async () => {
    saveSettings(true, 'cloud');
    return await runGoogleSyncFlow({ interactive: true, quiet: false, publishInitialLocal: true });
  }, () => updateCloudUI());

  window.googleSwitchCleanlyToNewAccount = async (fromOnboarding = false) => {
    const targetEmail = String(cloudAccountMismatch?.currentEmail || cfg.googleEmail || '').trim();
    const prevEmail = String(cloudAccountMismatch?.previousEmail || cfg.googleBoundEmail || '').trim();
    if (!targetEmail) return;
    if (!confirm(`Switch cleanly to ${targetEmail}?\n\nThis clears ONLY local browser data (Stash cache, local keys, settings) and loads ${targetEmail}'s cloud profile fresh.\n\n${prevEmail ? `${prevEmail}'s cloud backup is NEVER modified or deleted.` : 'Your previous cloud backup is NEVER modified or deleted.'}`)) {
      return;
    }
    setStatus(`🔄 Switching cleanly to ${targetEmail}...`, true);
    try {
      await CC.wipeLocalForAccountSwitch(targetEmail);
      stashCache = [];
      spotifyProfile = CC.normalizeMusicLibraryProfile(null);
      discogsCollectionIndex = null;
      tasteCache.clear();
      cloudAccountMismatch = null;
      cloudEmptyAwaitingPublish = false;
      hasRemoteCloudSecrets = false;
      obGeminiVerified = false;
      obDiscogsVerified = false;
      currentInspected = null;
      editingStashItem = null;
      activeStashItem = null;

      const obMismatch = document.getElementById('obAccountMismatchBox');
      if (obMismatch) { obMismatch.classList.add('hidden'); obMismatch.innerHTML = ''; }

      const res = await performSharedGooglePull({ quiet: false });
      await loadStashCache();
      renderStash();
      applySyncedSettingsToUI();
      updateCloudUI();
      refreshNotice();

      if (fromOnboarding || !document.getElementById('onboardingModal')?.classList.contains('hidden')) {
        await liveVerifyPulledOnboardingKeys();
        const obSt = document.getElementById('obDriveStatus');
        if (obSt) {
          obSt.style.color = 'var(--green-text)';
          obSt.textContent = `✅ Switched cleanly to ${res?.email || targetEmail}`;
        }
        renderObWelcomeBackCard(Number(res?.stashCount ?? stashCache.length));
        updateOnboardingNavState();
      }
      setStatus('', false);
      toast(`✅ Switched cleanly to ${targetEmail}`, 3600);
    } catch (err) {
      setStatus('', false);
      toast('Clean switch failed: ' + (err?.message || 'Error'), 4800);
      updateCloudUI();
    }
  };

  window.googleReconnectPreviousAccount = async () => {
    const prevEmail = cloudAccountMismatch?.previousEmail || cfg.googleBoundEmail || '';
    try {
      await CC.requestGoogleAccessToken('select_account', prevEmail);
      const res = await performSharedGooglePull({ quiet: false });
      if (res?.status !== 'account_mismatch') {
        const obMismatch = document.getElementById('obAccountMismatchBox');
        if (obMismatch) { obMismatch.classList.add('hidden'); obMismatch.innerHTML = ''; }
      }
    } catch (err) {
      toast('Reconnect cancelled: ' + (err?.message || ''), 4000);
      updateCloudUI();
    }
  };

  window.googleImportLocalToNewAccount = async () => {
    if (!cloudAccountMismatch?.currentEmail) return;
    const targetEmail = cloudAccountMismatch.currentEmail;
    const prevEmail = cloudAccountMismatch.previousEmail || 'your previous account';
    if (!confirm(`⚠️ Copy your local browser data (${stashCache.length} Stash items, local settings & Taste Profile from ${prevEmail}) into ${targetEmail}'s cloud account?\n\nOnly choose this if you intentionally want to merge/copy this browser's data into ${targetEmail}. Otherwise cancel and choose "Switch Cleanly" instead.`)) return;
    cloudAccountMismatch = null;
    cloudEmptyAwaitingPublish = false;
    await CC.queueFullLocalProfileToOutbox(targetEmail);
    updateCloudUI();
    await runGoogleSyncFlow({ interactive: true, quiet: false, publishInitialLocal: true });
  };

  window.googleSignOut = () => {
    CC.signOutGoogle();
    cloudAccountMismatch = null;
    cloudEmptyAwaitingPublish = false;
    updateCloudUI();
    toast('Signed out of Google Cloud Sync');
  };

  function scheduleGoogleAutoSync() {
    if (!cfg.googleAutoSync || !CC.isGoogleSignedIn()) return;
    if (cloudAccountMismatch || cloudEmptyAwaitingPublish) return;
    if (!cfg.googleBoundEmail || (cfg.googleEmail && cfg.googleBoundEmail !== cfg.googleEmail)) return;
    if (googleSyncInFlight) {
      cloudFollowupNeeded = true;
      return;
    }
    clearTimeout(googleAutoSyncTimer);
    googleAutoSyncTimer = setTimeout(() => {
      if (cfg.googleAutoSync && CC.isGoogleSignedIn() && !cloudAccountMismatch && !cloudEmptyAwaitingPublish) {
        runGoogleSyncFlow({ interactive: false, quiet: true, publishInitialLocal: false });
      }
    }, 1200);
  }

  // ==================== SETTINGS, DISCOGS COLLECTION SYNC & RESUMABLE SPOTIFY ====================
  function buildUnifiedSetupMissingText(needAi, needDiscogs) {
    const missing = [];
    if (needAi) missing.push(cfg.geminiKeyInvalid ? 'Valid Gemini API Key' : 'Gemini API Key');
    if (needDiscogs) {
      missing.push(
        cfg.discogsTokenInvalid
          ? 'Valid Discogs Token'
          : (String(cfg.discogsToken || '').trim() ? 'Verified Discogs Account' : 'Discogs Token')
      );
    }
    return `Missing: ${missing.join(' & ')}. Tap below to set up in a few minutes.`;
  }

  function formatGeminiVerifiedStatus() {
    const model = (cfg.geminiModel || 'gemini-3.5-flash-lite').trim();
    const k = String(cfg.geminiKey || '').trim();
    const suffix = k.length >= 4 ? ` (…${k.slice(-4)})` : '';
    return `✅ Verified · ${model}${suffix}`;
  }

  function syncGeminiStatusBadgeFromCfg() {
    const badge = document.getElementById('aiStatusBadge');
    if (!badge) return;
    if (CC.isAiReady() && cfg.geminiKeyVerified && !cfg.geminiKeyInvalid) {
      badge.style.color = 'var(--green-text)';
      badge.textContent = formatGeminiVerifiedStatus();
    } else if (cfg.geminiKeyInvalid) {
      badge.style.color = 'var(--red-text)';
      badge.textContent = '❌ Invalid Gemini API key — paste a valid key from Google AI Studio';
    } else if (!String(cfg.geminiKey || '').trim()) {
      badge.textContent = '';
    }
  }

  function isSetupGeminiReady() {
    return Boolean(CC.isAiReady() && cfg.geminiKeyVerified !== false && !cfg.geminiKeyInvalid);
  }

  function isSetupDiscogsReady() {
    return Boolean(String(cfg.discogsToken || '').trim() && String(cfg.discogsUser || '').trim() && !cfg.discogsTokenInvalid);
  }

  window.openSetupWizardAtMissingStep = () => {
    const gemOk = isSetupGeminiReady();
    const dcOk = isSetupDiscogsReady();
    if (!gemOk && !dcOk) openOnboardingWizard(0);
    else if (!gemOk) openOnboardingWizard(2);
    else if (!dcOk) openOnboardingWizard(3);
    else openOnboardingWizard(0);
  };

  function refreshNotice() {
    const needAi = !isSetupGeminiReady();
    const needDiscogs = !isSetupDiscogsReady();
    const allReady = !needAi && !needDiscogs;

    const setBanner = document.getElementById('settingsSetupBanner');
    if (setBanner) setBanner.classList.toggle('hidden', allReady);

    if (!allReady) {
      const msg = buildUnifiedSetupMissingText(needAi, needDiscogs);
      const setMissingEl = document.getElementById('settingsSetupMissing');
      if (setMissingEl) setMissingEl.textContent = msg;
    }

    // Lock / gray out scanner capture, upload, manual, pile & option checkboxes while setup is incomplete
    const lockIds = [
      'btnScanTakePhotos', 'btnScanUploadPhotos', 'btnScanManual',
      'btnPileSnap', 'btnPileUpload',
      'scanAutoGradeChk', 'scanAutoCropChk', 'scanSealedChk', 'scanSignedChk'
    ];
    lockIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.disabled = !allReady;
    });
    ['lblScanAutoGrade', 'lblScanAutoCrop', 'lblScanSealed', 'lblScanSigned'].forEach(id => {
      const lbl = document.getElementById(id);
      if (lbl) lbl.classList.toggle('is-disabled', !allReady);
    });

    updateSettingsPills();
  }

  function updateDiscogsCollectionUI() {
    const el = document.getElementById('discogsCollectionSummary');
    if (!el) return;
    if (discogsCollectionIndex && discogsCollectionIndex.totalItems !== undefined) {
      const uniqueAlbums = Object.keys(discogsCollectionIndex.albumKeys || {}).length;
      const folderCnt = getDiscogsFoldersList().length;
      const dt = new Date(discogsCollectionIndex.syncedAt || cfg.discogsLastSyncAt || Date.now()).toLocaleString();
      el.textContent = `✅ Synced ${discogsCollectionIndex.totalItems} cop${discogsCollectionIndex.totalItems === 1 ? 'y' : 'ies'} (${uniqueAlbums} unique albums) · ${folderCnt} folder(s) for @${discogsCollectionIndex.username} · ${dt}`;
    } else {
      el.textContent = 'Not synced yet — updates owned copies, mirrors your Discogs folders in Stash, and enables duplicate alerts.';
    }
  }

  // Single-flight per account Discogs collection & folder reconciliation (explicit user-triggered only; Drive-first gated!)
  window.syncWithDiscogsUI = async (manual = true, quiet = false, opts = {}) => {
    const runImpl = async () => {
      const { skipDriveGate = false, suppressAutoSync = false } = (opts && typeof opts === 'object') ? opts : {};
      if (manual && !suppressAutoSync) saveSettings(true, 'discogs');
      const account = (cfg.discogsUser || '').trim();
      if (!cfg.discogsToken || !account) {
        if (manual) toast('Verify your Discogs account in Settings first');
        return null;
      }
      if (activeDiscogsRefreshPromise && activeDiscogsRefreshAccount === account) {
        return activeDiscogsRefreshPromise;
      }

    // Cloud-Before-Discogs Safety Gate (skipped when called inside Rebuild Workflow, where Cloud runs explicitly):
    // 1) If Google Cloud Sync is connected & signed in -> sync Cloud FIRST so photos, spines & grades load before checking Discogs.
    // 2) If Google Cloud Sync was previously configured but signed out/expired -> block Discogs sync with a clear prompt.
    // 3) If Google Cloud Sync was never configured (local-only user) -> proceed normally.
    if (!skipDriveGate) {
      const driveConfigured = Boolean(cfg.googleBoundEmail || cfg.googleEmail || cfg.googleLastSyncAt || cfg.googleLastLoadAt);
      if (CC.isGoogleSignedIn() && !cloudAccountMismatch) {
        if (!quiet) setStatus('☁️ Syncing Google Cloud before Discogs...', true);
        const driveRes = await runGoogleSyncFlow({ interactive: false, quiet: true, publishInitialLocal: false });
        const driveIncomplete = Boolean(
          !driveRes ||
          !driveRes.ok ||
          driveRes.status === 'account_mismatch' ||
          driveRes.status === 'partial' ||
          (Array.isArray(driveRes.partialErrors) && driveRes.partialErrors.length > 0)
        );
        if (driveIncomplete) {
          if (!quiet) {
            setStatus('', false);
            toast(driveRes?.status === 'partial' || driveRes?.partialErrors?.length
              ? '⚠️ Google Cloud pull was incomplete (some cloud files failed to load) — Discogs sync cancelled to protect photos and grades.'
              : '⚠️ Google Cloud Sync failed or needs attention — Discogs sync cancelled so photos and grades stay protected.', 5400);
          }
          return null;
        }
      } else if (driveConfigured) {
        if (!quiet) {
          setStatus('', false);
          toast('Sync Google Cloud first so photos and grades load before checking Discogs.', 5200);
        }
        return null;
      }
    }

    const btns = [document.getElementById('btnSyncDiscogsIndex')].filter(Boolean);
    btns.forEach(b => { b.disabled = true; });

    const run = (async () => {
      try {
        const fullRes = await CC.syncDiscogsCollectionFull({ quiet });
        if ((cfg.discogsUser || '').trim() !== account) {
          throw new Error('Discogs account switched mid-sync — aborted safely');
        }
        const recRes = await CC.reconcileDiscogsCollectionIntoStash(fullRes, { confirmMissingOnline: true });
        discogsCollectionIndex = recRes.collectionIndex;
        populateFolders();
        updateDiscogsCollectionUI();
        await loadStashCache();
        autoHydrateAttemptedIds.clear();
        renderStash();
        if (activeStashItem?.id) openStashDetail(activeStashItem.id, true);
        updateCloudUI();
        if (!suppressAutoSync) scheduleGoogleAutoSync();

        // Automatically hydrate tracklists, pressing notes & market values for any Discogs copies not yet hydrated
        const missingDetailCount = stashCache.filter(x => Number(x.discogs_id || 0) > 0 && !Number(x.discogs_details_synced_at || 0)).length;
        let enrichRes = null;
        if (missingDetailCount > 0 && cfg.discogsToken) {
          enrichRes = await CC.enrichSyncedDiscogsStashItems({
            quiet,
            onItemUpdated: async () => {
              await loadStashCache();
              renderStash();
              if (activeStashItem?.id) openStashDetail(activeStashItem.id, true);
            }
          });
          if (enrichRes?.updatedRows > 0) {
            await loadStashCache();
            renderStash();
            if (activeStashItem?.id) openStashDetail(activeStashItem.id, true);
            updateCloudUI();
            if (!suppressAutoSync) scheduleGoogleAutoSync();
          }
        }

        if (!quiet) {
          setStatus('', false);
          if (recRes.repairSummary) {
            const hydNote = enrichRes?.hydratedReleases ? ` · ${enrichRes.hydratedReleases} tracklist(s) loaded` : '';
            toast(`📀 ${recRes.repairSummary}${hydNote}`, 5200);
          } else {
            const parts = [];
            if (recRes.addedCount) parts.push(`+${recRes.addedCount} added`);
            if (recRes.movedCount) parts.push(`${recRes.movedCount} moved`);
            if (recRes.removedCount) parts.push(`${recRes.removedCount} removed`);
            if (recRes.ambiguousCount) parts.push(`⚠️ ${recRes.ambiguousCount} link check`);
            if (enrichRes?.hydratedReleases) parts.push(`🎵 ${enrichRes.hydratedReleases} hydrated`);
            const summary = parts.length ? parts.join(' · ') : 'all copies & folders up to date';
            toast(`📀 Discogs synced (${recRes.totalCopies} copies · ${recRes.folders.length} folders): ${summary}`, 4400);
          }
        }
        return recRes;
      } catch (err) {
        if (!quiet) {
          setStatus('', false);
          toast('Sync with Discogs failed: ' + (err?.message || 'Error'), 4800);
        }
        return null;
      } finally {
        if (activeDiscogsRefreshAccount === account) {
          activeDiscogsRefreshPromise = null;
          activeDiscogsRefreshAccount = '';
        }
        btns.forEach(b => { b.disabled = false; });
      }
    })();

      activeDiscogsRefreshAccount = account;
      activeDiscogsRefreshPromise = run;
      return run;
    };
    return manual ? runButtonGuarded('btnSyncDiscogsIndex', '⏳ Syncing...', runImpl) : runImpl();
  };

  window.syncDiscogsCollectionUI = () => syncWithDiscogsUI(true, false);

  window.autoSavePreference = (scope = 'all') => {
    saveSettings(true, scope);
    toast('Saved', 1200);
  };

  window.updateSettingsDirtyButtons = () => {
    // Auto-save replaces manual save buttons in v2.5.5; keep expand/raw buttons in sync
    updateTasteExpandButtons();
  };

  window.scheduleAutoSaveField = (scope) => {
    const indId = scope === 'gemini' ? 'geminiSaveState' : (scope === 'discogs' ? 'discogsSaveState' : '');
    if (indId) setAutoSaveIndicator(indId, 'Saving...', true);
    clearTimeout(autoSaveFieldTimers[scope]);
    autoSaveFieldTimers[scope] = setTimeout(() => {
      flushAutoSaveField(scope);
    }, 500);
  };

  window.flushAutoSaveField = (scope) => {
    clearTimeout(autoSaveFieldTimers[scope]);
    saveSettings(true, scope);
    if (scope === 'gemini') {
      const hasVal = Boolean(String(cfg.geminiKey || '').trim());
      setAutoSaveIndicator('geminiSaveState', hasVal ? '✓ Auto-saved' : '');
    } else if (scope === 'discogs') {
      const hasVal = Boolean(String(cfg.discogsToken || '').trim());
      setAutoSaveIndicator('discogsSaveState', hasVal ? '✓ Auto-saved' : '');
    }
  };

  window.onToggleGoogleSyncSecrets = (checked) => {
    cfg.googleSyncSecretsUserSet = true;
    cfg.googleSyncSecrets = Boolean(checked);
    saveSettings(true, 'cloud');
  };

  window.saveSettings = (silent = false, scope = 'all') => {
    const sc = scope || 'all';
    const prefKeys = CC.PREF_KEYS || [
      'theme', 'geminiModel', 'geminiPaidTier', 'autoPlayHighlight', 'autoDetective', 'autoGradeOnScan',
      'autoCropPhotos', 'photoQuality', 'homeCountry', 'displayCurrency', 'fetchVgSuggestions',
      'threshold', 'voice',
      'showSpotify', 'showApple', 'showTidal', 'showYoutubeMusic', 'showAmazonMusic',
      'showDeezer', 'showSoundCloud', 'showQobuz', 'showPandora', 'showLastFm', 'showYoutube'
    ];
    const secretKeys = CC.SECRET_KEYS || [
      'geminiKey', 'discogsToken', 'discogsUser', 'discogsFolderId',
      'discogsFolders', 'discogsFields'
    ];
    const prevSyncSecrets = Boolean(cfg.googleSyncSecrets);
    const prevGeminiKey = String(cfg.geminiKey || '').trim();
    const prevDiscogsToken = String(cfg.discogsToken || '').trim();
    const prevVals = {};
    prefKeys.forEach(k => { prevVals[k] = JSON.stringify(cfg[k]); });
    secretKeys.forEach(k => { prevVals[k] = JSON.stringify(cfg[k]); });

    if (sc === 'all' || sc === 'cloud') {
      cfg.googleAutoSync = document.getElementById('cfgGoogleAutoSync')?.checked !== false;
      const secChk = document.getElementById('cfgGoogleSyncSecrets');
      if (secChk) cfg.googleSyncSecrets = Boolean(secChk.checked);
    }
    if (sc === 'all' || sc === 'gemini') {
      const nextGeminiKey = (document.getElementById('cfgGeminiKey')?.value || '').trim();
      cfg.geminiKey = nextGeminiKey;
      if (nextGeminiKey !== prevGeminiKey) {
        cfg.geminiKeyInvalid = false;
        cfg.geminiKeyVerified = false;
        const badge = document.getElementById('aiStatusBadge');
        if (badge && !nextGeminiKey) badge.textContent = '';
      }
      cfg.geminiModel = document.getElementById('cfgGeminiModel')?.value || cfg.geminiModel;
      const paidEl = document.getElementById('cfgGeminiPaidTier');
      if (paidEl) cfg.geminiPaidTier = Boolean(paidEl.checked);
      cfg.autoPlayHighlight = document.getElementById('cfgAutoPlay')?.checked !== false;
      cfg.autoDetective = document.getElementById('cfgAutoDetective')?.checked !== false;
      cfg.autoGradeOnScan = Boolean(document.getElementById('cfgAutoGradeOnScan')?.checked);
      const scanChk = document.getElementById('scanAutoGradeChk');
      if (scanChk) scanChk.checked = cfg.autoGradeOnScan;
      const acEl = document.getElementById('cfgAutoCropPhotos');
      if (acEl) cfg.autoCropPhotos = Boolean(acEl.checked);
      const scanAcEl = document.getElementById('scanAutoCropChk');
      if (scanAcEl) scanAcEl.checked = Boolean(cfg.autoCropPhotos);
      const spCovEl = document.getElementById('cfgAutoExtractSpineFromCover');
      if (spCovEl) cfg.autoExtractSpineFromCover = Boolean(spCovEl.checked);
      const pqEl = document.getElementById('cfgPhotoQuality');
      if (pqEl) cfg.photoQuality = pqEl.value || 'medium';
    }
    let discogsTokenReset = false;
    if (sc === 'all' || sc === 'discogs') {
      const nextDiscogsToken = (document.getElementById('cfgDiscogsToken')?.value || '').trim();
      cfg.discogsToken = nextDiscogsToken;
      // C11: Reset Discogs account identity & folders whenever token changes so stale credentials never mix!
      if (nextDiscogsToken !== prevDiscogsToken) {
        cfg.discogsTokenInvalid = false;
        cfg.discogsSellerEnabled = null;
        cfg.discogsUser = '';
        cfg.discogsFolders = [{ id: 1, name: 'Uncategorized' }];
        if (!CC.isAutoDiscogsFolderMode(cfg.discogsFolderId)) cfg.discogsFolderId = '1';
        activeDiscogsFolderFilter = null;
        discogsTokenReset = true;
      } else {
        cfg.discogsFolderId = document.getElementById('cfgDiscogsFolder')?.value || '1';
      }
      const ruleEl = document.getElementById('cfgDiscogsCustomFolderRule');
      if (ruleEl) cfg.discogsCustomFolderRule = ruleEl.value.trim();
      cfg.homeCountry = '';
      const curEl = document.getElementById('cfgDisplayCurrency');
      if (curEl) cfg.displayCurrency = curEl.value || 'USD';
      updateThresholdCurrencyLabel();
      const vgChecked = cfg.discogsSellerEnabled === false ? false : (document.getElementById('cfgFetchVg')?.checked === true);
      cfg.fetchVgSuggestions = vgChecked;
      const vgGenEl = document.getElementById('cfgFetchVgGeneral');
      if (vgGenEl) vgGenEl.checked = vgChecked;
      cfg.threshold = Number(document.getElementById('cfgThreshold')?.value) || 20;
      cfg.voice = Boolean(document.getElementById('cfgVoice')?.checked);
    }
    if (sc === 'all' || sc === 'music') {
      const readChk = (id, def) => {
        const el = document.getElementById(id);
        return el ? Boolean(el.checked) : def;
      };
      cfg.showSpotify = readChk('cfgShowSpotify', true);
      cfg.showApple = readChk('cfgShowApple', true);
      cfg.showTidal = readChk('cfgShowTidal', false);
      cfg.showYoutubeMusic = readChk('cfgShowYoutubeMusic', false);
      cfg.showAmazonMusic = readChk('cfgShowAmazonMusic', false);
      cfg.showDeezer = readChk('cfgShowDeezer', true);
      cfg.showSoundCloud = readChk('cfgShowSoundCloud', false);
      cfg.showQobuz = readChk('cfgShowQobuz', false);
      cfg.showPandora = readChk('cfgShowPandora', false);
      cfg.showLastFm = readChk('cfgShowLastFm', false);
      cfg.showYoutube = readChk('cfgShowYoutube', true);
    }

    const prefsChanged = prefKeys.some(k => JSON.stringify(cfg[k]) !== prevVals[k]);
    // NEVER upload unverified/invalid API keys! Only mark secretsDirty when a key is explicitly cleared ("")
    // or when verified Discogs metadata (folder/fields) changed or Sync Secrets was just enabled with verified keys.
    const geminiExplicitlyCleared = Boolean(prevGeminiKey && !String(cfg.geminiKey || '').trim());
    const discogsExplicitlyCleared = Boolean(prevDiscogsToken && !String(cfg.discogsToken || '').trim());
    const verifiedDiscogsMetaChanged = Boolean(
      String(cfg.discogsUser || '').trim() && !cfg.discogsTokenInvalid &&
      ['discogsFolderId', 'discogsFolders', 'discogsFields'].some(k => JSON.stringify(cfg[k]) !== prevVals[k])
    );
    const syncSecretsJustEnabled = !prevSyncSecrets && Boolean(cfg.googleSyncSecrets);
    const safeUploadCheck = CC.buildSafeSecretsForUpload();
    const shouldMarkSecretsDirty = Boolean(
      geminiExplicitlyCleared ||
      discogsExplicitlyCleared ||
      verifiedDiscogsMetaChanged ||
      (syncSecretsJustEnabled && safeUploadCheck.hasAnyVerifiedSecret)
    );
    if (shouldMarkSecretsDirty) {
      CC.touchSecretsUpdatedAt();
      cfg.secretsDirty = true;
    } else if (String(cfg.geminiKey || '').trim() !== prevGeminiKey || String(cfg.discogsToken || '').trim() !== prevDiscogsToken) {
      // Locally edited to a new unverified value: bump secretsUpdatedAt so pull doesn't clobber local edit,
      // while keeping secretsDirty false until verified!
      CC.touchSecretsUpdatedAt();
    }
    const secretsChanged = Boolean(cfg.googleSyncSecrets) && shouldMarkSecretsDirty;
    const syncedSettingChanged = prefsChanged || secretsChanged;

    CC.persistCfg(syncedSettingChanged);
    if (discogsTokenReset) {
      populateFolders();
      updateDiscogsCollectionUI();
      if (currentView === 'stash') renderStash();
    }
    updateVgSellerUI();
    updateAiPillUI();
    updateRatePill();
    syncGeminiStatusBadgeFromCfg();
    refreshNotice();
    updateStageUI();
    updateCloudUI();

    if (prefsChanged) {
      const outPrefs = { cfgUpdatedAt: Number(cfg.cfgUpdatedAt || Date.now()) };
      prefKeys.forEach(k => { outPrefs[k] = cfg[k]; });
      CC.commitLocalMutation({ extraOps: [{ type: 'prefs', prefs: outPrefs }], queueOutbox: true }).then(() => {
        updateCloudUI();
        scheduleGoogleAutoSync();
      }).catch(() => {});
    } else if (secretsChanged) {
      scheduleGoogleAutoSync();
    }
    if (!silent) {
      toast('Settings saved!');
    }
  };

  window.testAiConnection = async () => runButtonGuarded('btnTestGemini', '⏳ Testing...', async () => {
    saveSettings(true, 'gemini');
    const badge = document.getElementById('aiStatusBadge');
    if (!CC.isAiReady()) {
      badge.style.color = 'var(--red-text)';
      badge.textContent = '❌ Paste API key';
      return false;
    }
    if (isDeviceOffline()) {
      badge.style.color = 'var(--yellow-text)';
      badge.textContent = '📡 Offline — connect to test Gemini';
      return false;
    }
    badge.style.color = 'var(--muted)';
    badge.textContent = 'Testing Gemini...';
    setStatus(`Testing ${aiEngineLabel()}...`, true, { cancellable: true });
    try {
      await CC.callAI([{ text: 'Return ONLY valid JSON: {"ok": true}' }], null, { retryLabel: 'Gemini Test' });
      cfg.geminiKeyInvalid = false;
      cfg.geminiKeyVerified = true;
      CC.touchSecretsUpdatedAt();
      if (cfg.googleSyncSecrets) cfg.secretsDirty = true;
      CC.persistCfg();
      badge.style.color = 'var(--green-text)';
      badge.textContent = formatGeminiVerifiedStatus();
      refreshNotice();
      updateCloudUI();
      scheduleGoogleAutoSync();
      setStatus('', false);
      toast(`✅ Connected to ${aiEngineLabel()}!`);
      return true;
    } catch (err) {
      setStatus('', false);
      cfg.geminiKeyVerified = false;
      badge.style.color = 'var(--red-text)';
      badge.textContent = err?.code === 'GEMINI_KEY_INVALID'
        ? '❌ Invalid Gemini API key — paste a valid key from Google AI Studio'
        : `❌ ${err?.message || 'Error'}`;
      refreshNotice();
      if (err.name !== 'AbortError') toast('Gemini test failed: ' + err.message, 5200);
      return false;
    }
  });

  window.verifyDiscogsAccount = async () => runButtonGuarded('btnVerifyDiscogs', '⏳ Verifying...', async () => {
    saveSettings(true, 'discogs');
    const badge = document.getElementById('discogsUserBadge');
    const tok = String(cfg.discogsToken || '').trim();
    if (!tok) { toast('Paste your Discogs Token first'); return false; }
    if (tok.length < 10 || /\s/.test(tok)) {
      cfg.discogsUser = '';
      cfg.discogsFolders = [{ id: 1, name: 'Uncategorized' }];
      cfg.discogsTokenInvalid = true;
      cfg.discogsSellerEnabled = null;
      CC.persistCfg();
      populateFolders();
      updateVgSellerUI();
      if (badge) {
        badge.style.color = 'var(--red-text)';
        badge.textContent = '❌ Invalid or revoked token — generate a new Personal Access Token';
      }
      refreshNotice();
      toast('Invalid or revoked Discogs token — paste a valid Personal Access Token.', 4400);
      return false;
    }
    if (isDeviceOffline()) {
      if (badge) {
        badge.style.color = 'var(--yellow-text)';
        badge.textContent = '📡 Offline — connect to verify Discogs';
      }
      toast('Could not reach Discogs — you appear to be offline.', 3600);
      return false;
    }
    setStatus('Verifying Discogs, folders & grading fields...', true);
    try {
      const id = await CC.discogsFetch('/oauth/identity');
      const prevUser = cfg.discogsUser || '';
      cfg.discogsUser = id.username;
      cfg.discogsTokenInvalid = false;
      const fRes = await CC.discogsFetch(`/users/${encodeURIComponent(id.username)}/collection/folders`);
      cfg.discogsFolders = (fRes.folders || []).filter(f => Number(f.id) !== 0);
      if (!cfg.discogsFolders.length) cfg.discogsFolders = [{ id: 1, name: 'Uncategorized' }];

      const fieldsRes = await CC.discogsFetch(`/users/${encodeURIComponent(id.username)}/collection/fields`).catch(() => null);
      if (fieldsRes?.fields?.length) {
        const findId = (rx, def) => (fieldsRes.fields.find(x => rx.test(x.name || ''))?.id) || def;
        cfg.discogsFields = { media: findId(/media/i, 1), sleeve: findId(/sleeve/i, 2), notes: findId(/note/i, 3) };
      }

      if (prevUser && prevUser !== id.username) {
        activeDiscogsFolderFilter = null;
      }

      // Auto-detect free Discogs Seller Settings (unlocks or locks VG+ Price Suggestions accurately)
      await CC.probeDiscogsSellerSettings().catch(() => null);

      CC.touchSecretsUpdatedAt();
      if (cfg.googleSyncSecrets) cfg.secretsDirty = true;
      CC.persistCfg();
      populateFolders();
      updateVgSellerUI();
      refreshNotice();
      updateCloudUI();
      scheduleGoogleAutoSync();
      setStatus('', false);
      toast(`✅ Connected as @${id.username} — tap Sync with Discogs when ready to pull your collection.`, 4200);
      return true;
    } catch (err) {
      setStatus('', false);
      const isBadTok = err?.code === 'DISCOGS_TOKEN_INVALID' || Number(err?.status) === 401;
      if (isBadTok) {
        cfg.discogsUser = '';
        cfg.discogsFolders = [{ id: 1, name: 'Uncategorized' }];
        cfg.discogsTokenInvalid = true;
        cfg.discogsSellerEnabled = null;
        CC.persistCfg();
      }
      populateFolders();
      updateVgSellerUI();
      if (badge) {
        badge.style.color = 'var(--red-text)';
        badge.textContent = isBadTok
          ? '❌ Invalid or revoked token — generate a new Personal Access Token'
          : `❌ ${err?.message || 'Verification failed'}`;
      }
      refreshNotice();
      toast('Discogs verify failed: ' + (err?.message || 'Error'), 4400);
      return false;
    }
  });

  window.onDiscogsFolderSelectChange = () => {
    const sel = document.getElementById('cfgDiscogsFolder');
    const wrap = document.getElementById('cfgCustomFolderRuleWrap');
    if (wrap && sel) wrap.classList.toggle('hidden', sel.value !== 'auto_custom');
    autoSavePreference('discogs');
  };

  function populateFolders() {
    const sel = document.getElementById('cfgDiscogsFolder');
    if (!sel) return;
    const folders = getDiscogsFoldersList();
    sel.innerHTML =
      `<option value="auto">✨ Auto-Match by Format</option>` +
      `<option value="auto_artist">✨ Auto-Match by Artist</option>` +
      `<option value="auto_decade">✨ Auto-Match by Decade</option>` +
      `<option value="auto_genre">✨ Auto-Match by Primary Genre</option>` +
      `<option value="auto_custom">✨ Custom Rule (AI Folder Router)</option>` +
      folders.map(f => `<option value="${f.id}">${esc(f.name)} (${f.count ?? 0})</option>`).join('');
    const desired = String(cfg.discogsFolderId || '1');
    sel.value = desired;
    if (sel.value !== desired) {
      sel.value = CC.isAutoDiscogsFolderMode(desired) ? desired : (sel.querySelector('option[value="1"]') ? '1' : (sel.options[0]?.value || 'auto'));
    }
    const ruleWrap = document.getElementById('cfgCustomFolderRuleWrap');
    if (ruleWrap) ruleWrap.classList.toggle('hidden', sel.value !== 'auto_custom');
    const ruleInput = document.getElementById('cfgDiscogsCustomFolderRule');
    if (ruleInput && document.activeElement !== ruleInput) {
      ruleInput.value = cfg.discogsCustomFolderRule || '';
    }
    const badge = document.getElementById('discogsUserBadge');
    if (badge) {
      if (cfg.discogsToken && cfg.discogsTokenInvalid) {
        badge.style.color = 'var(--red-text)';
        badge.textContent = '❌ Invalid or revoked token — generate a new Personal Access Token';
      } else if (cfg.discogsUser) {
        badge.style.color = 'var(--green-text)';
        badge.textContent = `Connected: @${cfg.discogsUser}`;
      } else {
        badge.textContent = '';
      }
    }
    updateSettingsDirtyButtons();
  }

  // ==================== UNIFIED AUTO-DETECTING MULTI-PLATFORM .ZIP / .CSV MUSIC LIBRARY MANAGER ====================
  function ensureLibraryProfile() {
    spotifyProfile = CC.normalizeMusicLibraryProfile(spotifyProfile);
    return spotifyProfile;
  }

  function bucketKindIcon(kind) {
    if (kind === 'liked') return '❤️';
    if (kind === 'album') return '💿';
    if (kind === 'artist') return '👤';
    return '🎵';
  }

  function serviceShortBadge(serviceId) {
    const meta = CC.getMusicServiceMeta(serviceId);
    return String(meta.name || serviceId).toUpperCase().slice(0, 14);
  }

  function buildMusicExportGuideHtml(serviceId, includeAddBtn = false) {
    const meta = CC.getMusicServiceMeta(serviceId || 'spotify');
    let bodyHtml = '';
    if (meta.id === 'spotify') {
      bodyHtml = `
        <strong>Spotify (Exportify):</strong>
        <ol style="margin:5px 0 0; padding-left:18px;">
          <li>Sign in with Spotify on Exportify</li>
          <li>Click <strong>Export All</strong> (downloads a <code>.zip</code> with all playlists + genres, audio features &amp; popularity) or export individual <code>.csv</code> playlists</li>
          <li>Upload the <code>.zip</code> or <code>.csv</code> file(s) below</li>
          <li>Open <a href="https://exportify.net" target="_blank" rel="noopener">Exportify ↗</a></li>
        </ol>`;
    } else if (meta.id === 'lastfm') {
      bodyHtml = `
        <strong>Last.fm (TuneMyMusic or lastfm-to-csv):</strong>
        <ol style="margin:5px 0 0; padding-left:18px;">
          <li>Pick <strong>Last.fm</strong> as your source on TuneMyMusic (or use free no-login <code>lastfm-to-csv</code> with your username)</li>
          <li>Select your Playlists, Favorites, or Scrobbles</li>
          <li>Choose <strong>Export to file</strong> as the destination → pick <strong>CSV</strong></li>
          <li>Click <strong>Start Transfer</strong> to download your <code>.csv</code> file(s), then upload them below</li>
          <li>Open <a href="https://www.tunemymusic.com/transfer" target="_blank" rel="noopener">TuneMyMusic ↗</a> or <a href="https://benjaminbenben.com/lastfm-to-csv/" target="_blank" rel="noopener">lastfm-to-csv ↗</a></li>
        </ol>`;
    } else {
      bodyHtml = `
        <strong>${esc(meta.name)} (TuneMyMusic CSV):</strong>
        <ol style="margin:5px 0 0; padding-left:18px;">
          <li>Pick <strong>${esc(meta.name)}</strong> as your source and sign in <em>(Apple Music: make sure <strong>Sync Library</strong> is on in Apple Music settings)</em></li>
          <li>Select your Playlists, Favorites, or Albums</li>
          <li>Choose <strong>Export to file</strong> as the destination → pick <strong>CSV</strong></li>
          <li>Click <strong>Start Transfer</strong> to download your <code>.csv</code> file(s), then upload them below</li>
          <li>Open <a href="https://www.tunemymusic.com/transfer" target="_blank" rel="noopener">TuneMyMusic ↗</a></li>
        </ol>`;
    }
    const addRow = includeAddBtn
      ? `<div class="inline-actions" style="margin-top:8px;">
           <button type="button" class="btn btn-secondary btn-sm" data-service-id="${esc(meta.id)}" onclick="triggerServiceFileUpload(this.dataset.serviceId, 'add')">📂 Upload .zip / .csv (Auto-Detects Platform)</button>
           <button type="button" class="btn btn-secondary btn-sm" onclick="closeMusicServiceGuideUI()">Hide Guide</button>
         </div>`
      : '';
    return bodyHtml + addRow;
  }

  window.selectMusicServiceGuideUI = (serviceId) => {
    const svcId = String(serviceId || '').trim().toLowerCase();
    activeMusicGuideServiceId = svcId;
    const box = document.getElementById('svcExportGuideBox');
    if (!box) return;
    if (!svcId) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    box.innerHTML = buildMusicExportGuideHtml(svcId, true);
    box.classList.remove('hidden');
  };

  window.closeMusicServiceGuideUI = () => {
    activeMusicGuideServiceId = '';
    const box = document.getElementById('svcExportGuideBox');
    const sel = document.getElementById('moreMusicServiceSelect');
    if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
    if (sel) sel.value = '';
  };

  window.onMusicServiceBucketsToggle = (detailsEl) => {
    const sid = String(detailsEl?.dataset?.serviceId || '').trim();
    if (!sid) return;
    if (detailsEl.open) expandedMusicServiceIds.add(sid);
    else expandedMusicServiceIds.delete(sid);
  };

  function renderMusicServicesUI() {
    const container = document.getElementById('musicServicesList');
    if (!container) return;

    const prof = ensureLibraryProfile();
    const sourcesBySvc = new Map();
    for (const b of (prof.importedSources || [])) {
      if (!b?.serviceId) continue;
      if (!sourcesBySvc.has(b.serviceId)) sourcesBySvc.set(b.serviceId, []);
      sourcesBySvc.get(b.serviceId).push(b);
    }

    // Only render service cards that have imported playlists OR were explicitly added (all services including Top 5 are removable!)
    const knownIds = new Set(CC.MUSIC_SERVICES.map(s => s.id));
    const extraDynamicServices = Array.from(sourcesBySvc.keys())
      .filter(id => !knownIds.has(id))
      .map(id => CC.getMusicServiceMeta(id));
    const visibleServices = [...CC.MUSIC_SERVICES, ...extraDynamicServices].filter(svc =>
      sourcesBySvc.has(svc.id) || Boolean(prof.serviceSettings?.[svc.id]?.added)
    );

    if (!visibleServices.length) {
      container.innerHTML = `<div style="font-size:0.76rem; color:var(--muted); padding:6px 0;">No services imported yet. Pick your platform above for step-by-step export instructions, then upload your <code>.zip</code> or <code>.csv</code> file(s).</div>`;
      return;
    }

    const cardsHtml = visibleServices.map(svc => {
      const buckets = sourcesBySvc.get(svc.id) || [];
      const svcEnabled = prof.serviceSettings?.[svc.id]?.enabled !== false;
      const hasData = buckets.length > 0;
      const enabledBuckets = buckets.filter(b => b.enabled !== false);
      const totalItems = buckets.reduce((s, b) => s + Number(b.trackCount || b.itemCount || 0), 0);
      const enabledItems = enabledBuckets.reduce((s, b) => s + Number(b.trackCount || b.itemCount || 0), 0);
      const badgeLabel = serviceShortBadge(svc.id);
      const isExpanded = expandedMusicServiceIds.has(svc.id);
      const allChecked = hasData && enabledBuckets.length === buckets.length;

      const metaLine = hasData
        ? `${enabledBuckets.length}/${buckets.length} playlist${buckets.length === 1 ? '' : 's'} enabled · ${(svcEnabled ? enabledItems : 0).toLocaleString()} active / ${totalItems.toLocaleString()} total`
        : 'Added — no playlists uploaded yet';

      const bucketsHtml = hasData ? `
        <details class="svc-buckets" data-service-id="${esc(svc.id)}" ${isExpanded ? 'open' : ''} ontoggle="onMusicServiceBucketsToggle(this)">
          <summary>
            <span>Playlists &amp; Buckets (${buckets.length})</span>
            <span style="color:var(--muted); font-size:0.7rem;">Tap to expand ▾</span>
          </summary>
          ${buckets.length > 1 ? `
            <div class="svc-bucket-toolbar">
              <button type="button" class="btn btn-secondary btn-recheck-mini" data-service-id="${esc(svc.id)}" onclick="toggleAllServiceBuckets(this.dataset.serviceId, ${allChecked ? 'false' : 'true'})">${allChecked ? '☐ Uncheck All' : '☑️ Check All'}</button>
            </div>
          ` : ''}
          <div class="svc-bucket-list">
            ${buckets.map(b => {
              const bOn = b.enabled !== false;
              const cnt = Number(b.trackCount || b.itemCount || 0);
              const unit = b.kind === 'artist' ? 'art' : (b.kind === 'album' && !b.trackCount ? 'alb' : 'tr');
              return `
                <div class="svc-bucket-row ${bOn && svcEnabled ? '' : 'is-off'}">
                  <label class="svc-bucket-main">
                    <input type="checkbox" ${bOn ? 'checked' : ''} data-source-id="${esc(b.sourceId)}" onchange="toggleMusicBucketEnabled(this.dataset.sourceId, this.checked)" />
                    <span>${bucketKindIcon(b.kind)}</span>
                    <span class="svc-bucket-name" title="${esc(b.name)}">${esc(b.name)}</span>
                  </label>
                  <span class="svc-bucket-badge">${esc(badgeLabel)}</span>
                  <span class="svc-bucket-cnt">${cnt.toLocaleString()} ${unit}</span>
                  <button type="button" class="svc-bucket-del" title="Delete ${esc(b.name)}" data-source-id="${esc(b.sourceId)}" onclick="deleteMusicBucket(this.dataset.sourceId)">×</button>
                </div>
              `;
            }).join('')}
          </div>
        </details>
      ` : '';

      return `
        <div class="svc-card ${hasData ? 'has-data' : ''} ${!svcEnabled ? 'is-disabled' : ''}">
          <div class="svc-card-top">
            <label class="svc-card-left" title="Enable or disable ${esc(svc.name)} for matching &amp; Auto-Draft">
              <input class="svc-card-chk" type="checkbox" ${svcEnabled ? 'checked' : ''} data-service-id="${esc(svc.id)}" onchange="toggleMusicServiceEnabled(this.dataset.serviceId, this.checked)" />
              <div class="svc-card-title-wrap">
                <div class="svc-title-line">
                  <span>${esc(svc.name)}</span>
                  ${svc.badge ? `<span class="svc-rec-badge">${esc(svc.badge)}</span>` : ''}
                </div>
                <div class="svc-meta">${esc(metaLine)}</div>
              </div>
            </label>
            <button type="button" class="btn btn-danger btn-sm svc-del-btn" data-service-id="${esc(svc.id)}" onclick="deleteMusicService(this.dataset.serviceId)">🗑️ Delete</button>
          </div>
          ${bucketsHtml}
        </div>
      `;
    }).join('');

    container.innerHTML = cardsHtml;
  }

  async function finalizeMusicProfileMutation(updRes, autoSync = true) {
    if (updRes?.profile) spotifyProfile = updRes.profile;
    tasteCache.clear();
    updateSpotifyUI();
    updateCloudUI();
    updateInspectorTasteRecheckBtn();
    if (autoSync) scheduleGoogleAutoSync();
  }

  window.toggleAllServiceBuckets = async (serviceId, enableAll) => {
    const svcId = String(serviceId || '').trim().toLowerCase();
    if (!svcId) return;
    const nextVal = Boolean(enableAll);
    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      let changed = false;
      (prof.importedSources || []).forEach(b => {
        if (b && b.serviceId === svcId && (b.enabled !== false) !== nextVal) {
          b.enabled = nextVal;
          b.updatedAt = now;
          b.rev = CC.newRev();
          changed = true;
        }
      });
      if (!changed) return false;
      prof.libraryUpdatedAt = now;
      prof.syncedAt = now;
      return prof;
    }, { rebuildLibrary: true, markLibraryPending: true });
    if (updRes.mutated) await finalizeMusicProfileMutation(updRes);
  };

  window.addMoreMusicServiceUI = async (serviceId) => {
    const svcId = String(serviceId || '').trim().toLowerCase();
    if (!svcId) return;
    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      prof.serviceSettings[svcId] = {
        ...(prof.serviceSettings[svcId] || {}),
        enabled: true,
        added: true,
        updatedAt: now,
        rev: CC.newRev()
      };
      prof.libraryUpdatedAt = now;
      prof.syncedAt = now;
      return prof;
    }, { rebuildLibrary: true, markLibraryPending: true });
    await finalizeMusicProfileMutation(updRes);
    toast(`Added ${CC.getMusicServiceMeta(svcId).name}`);
  };

  window.toggleMusicServiceEnabled = async (serviceId, enabled) => {
    const svcId = String(serviceId || '').trim().toLowerCase();
    if (!svcId) return;
    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      prof.serviceSettings[svcId] = {
        ...(prof.serviceSettings[svcId] || {}),
        enabled: Boolean(enabled),
        added: true,
        updatedAt: now,
        rev: CC.newRev()
      };
      prof.libraryUpdatedAt = now;
      prof.syncedAt = now;
      return prof;
    }, { rebuildLibrary: true, markLibraryPending: true });
    await finalizeMusicProfileMutation(updRes);
  };

  window.toggleMusicBucketEnabled = async (sourceId, enabled) => {
    const sid = String(sourceId || '');
    if (!sid) return;
    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      const bucket = (prof.importedSources || []).find(b => b.sourceId === sid);
      if (!bucket) return false;
      bucket.enabled = Boolean(enabled);
      bucket.updatedAt = now;
      bucket.rev = CC.newRev();
      prof.libraryUpdatedAt = now;
      prof.syncedAt = now;
      return prof;
    }, { rebuildLibrary: true, markLibraryPending: true });
    if (updRes.mutated) await finalizeMusicProfileMutation(updRes);
  };

  window.deleteMusicBucket = async (sourceId) => {
    const sid = String(sourceId || '');
    if (!sid) return;
    let removedName = '';
    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      const idx = (prof.importedSources || []).findIndex(b => b.sourceId === sid);
      if (idx === -1) return false;
      const removed = prof.importedSources[idx];
      removedName = removed.name || 'Playlist';
      const prevDelTs = Number(prof.deletedSourceIds?.[sid]?.ts || prof.deletedSourceIds?.[sid] || 0);
      const delTs = CC.nextEditTime(Math.max(Number(removed.updatedAt || 0), prevDelTs, now));
      prof.importedSources.splice(idx, 1);
      prof.deletedSourceIds[sid] = { ts: delTs, rev: CC.newRev() };
      // If that was the last bucket for this service, also collapse its empty card cleanly
      const remainingForSvc = prof.importedSources.some(b => b.serviceId === removed.serviceId);
      if (!remainingForSvc && prof.serviceSettings[removed.serviceId]) {
        const prevSvcTs = Number(prof.serviceSettings[removed.serviceId]?.updatedAt || 0);
        prof.serviceSettings[removed.serviceId] = {
          enabled: true,
          added: false,
          updatedAt: CC.nextEditTime(Math.max(prevSvcTs, delTs)),
          rev: CC.newRev()
        };
      }
      prof.libraryUpdatedAt = delTs;
      prof.syncedAt = delTs;
      return prof;
    }, { rebuildLibrary: true, markLibraryPending: true });
    if (updRes.mutated) {
      await finalizeMusicProfileMutation(updRes);
      toast(`Removed "${removedName}"`);
    }
  };

  window.deleteMusicService = async (serviceId) => {
    const svcId = String(serviceId || '').trim().toLowerCase();
    if (!svcId) return;
    const profNow = ensureLibraryProfile();
    const meta = CC.getMusicServiceMeta(svcId);
    const matching = (profNow.importedSources || []).filter(b => b.serviceId === svcId);
    if (matching.length > 0) {
      if (!confirm(`Delete all ${matching.length} imported playlist(s) from ${meta.name}? Your written Taste Profile and other services stay untouched.`)) return;
    }
    expandedMusicServiceIds.delete(svcId);
    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      let maxTs = now;
      (prof.importedSources || []).forEach(b => {
        if (b.serviceId === svcId) {
          const prevDelTs = Number(prof.deletedSourceIds?.[b.sourceId]?.ts || prof.deletedSourceIds?.[b.sourceId] || 0);
          const delTs = CC.nextEditTime(Math.max(Number(b.updatedAt || 0), prevDelTs, maxTs));
          maxTs = Math.max(maxTs, delTs);
          prof.deletedSourceIds[b.sourceId] = { ts: delTs, rev: CC.newRev() };
        }
      });
      prof.importedSources = (prof.importedSources || []).filter(b => b.serviceId !== svcId);
      const prevSvcTs = Number(prof.serviceSettings?.[svcId]?.updatedAt || 0);
      const svcDelTs = CC.nextEditTime(Math.max(prevSvcTs, maxTs));
      prof.serviceSettings[svcId] = { enabled: true, added: false, updatedAt: svcDelTs, rev: CC.newRev() };
      prof.libraryUpdatedAt = svcDelTs;
      prof.syncedAt = svcDelTs;
      return prof;
    }, { rebuildLibrary: true, markLibraryPending: true });
    await finalizeMusicProfileMutation(updRes);
    toast(`🗑️ Removed ${meta.name}`);
  };

  window.triggerServiceFileUpload = (serviceId, mode = 'add') => {
    pendingSvcUpload = { serviceId: serviceId || 'auto', mode: mode === 'replace' ? 'replace' : 'add' };
    const inp = document.getElementById('svcFileImportInput');
    if (inp) {
      inp.value = '';
      inp.click();
    }
  };

  window.handleUnifiedMusicUploadChange = async (inputEl) => {
    const files = Array.from(inputEl?.files || []);
    if (inputEl) inputEl.value = '';
    if (!files.length) return;
    await importMusicFilesUnified(files, { mode: 'add', forcedServiceId: 'auto', fallbackServiceId: activeMusicGuideServiceId || 'spotify' });
  };

  window.handleServiceFileImportChange = async (inputEl) => {
    const files = Array.from(inputEl?.files || []);
    if (inputEl) inputEl.value = '';
    if (!files.length) return;
    // ALWAYS auto-detect from file headers/URIs/filenames; only use the guide platform as fallback if unknown!
    await importMusicFilesUnified(files, {
      mode: pendingSvcUpload.mode,
      forcedServiceId: 'auto',
      fallbackServiceId: pendingSvcUpload.serviceId || activeMusicGuideServiceId || 'spotify'
    });
  };

  async function importMusicFilesUnified(fileList, opts = {}) {
    const { mode = 'add', forcedServiceId = 'auto', fallbackServiceId = 'spotify', statusElId = '' } = opts || {};
    const files = Array.isArray(fileList) ? fileList : Array.from(fileList || []);
    if (!files.length) return { ok: false, importedBuckets: 0 };

    const isAuto = !forcedServiceId || forcedServiceId === 'auto';
    const targetSvcLabel = isAuto ? 'music library' : CC.getMusicServiceMeta(forcedServiceId).name;
    const stEl = statusElId ? document.getElementById(statusElId) : null;
    if (stEl) { stEl.style.color = 'var(--muted)'; stEl.textContent = `Parsing ${files.length} file(s)...`; }
    setStatus(`📂 Importing ${targetSvcLabel} (${files.length} file${files.length === 1 ? '' : 's'})...`, true);

    const parsedBuckets = [];
    const skippedFiles = [];
    let zipDedupedCount = 0;

    for (const f of files) {
      try {
        const lowerName = String(f.name || '').toLowerCase();
        if (lowerName.endsWith('.zip')) {
          const buf = await f.arrayBuffer();
          const zRes = await CC.extractCsvFilesFromZip(buf);
          zipDedupedCount += Number(zRes.skippedDuplicates || 0);
          if (!zRes.files.length) {
            skippedFiles.push(`${f.name} (no .csv files found in ZIP)`);
            continue;
          }
          for (const zf of zRes.files) {
            const p = CC.parseMusicFileToBuckets(zf.text, zf.baseName, isAuto ? 'auto' : forcedServiceId, {
              fromZip: true,
              fallbackServiceId
            });
            if (p.ok && p.buckets.length) parsedBuckets.push(...p.buckets);
            else skippedFiles.push(`${zf.baseName} (${p.error || '0 rows'})`);
          }
        } else {
          const text = await f.text();
          const p = CC.parseMusicFileToBuckets(text, f.name, isAuto ? 'auto' : forcedServiceId, {
            fromZip: false,
            fallbackServiceId
          });
          if (p.ok && p.buckets.length) parsedBuckets.push(...p.buckets);
          else skippedFiles.push(`${f.name} (${p.error || '0 rows'})`);
        }
      } catch (err) {
        skippedFiles.push(`${f.name} (${err?.message || 'Read error'})`);
      }
    }

    setStatus('', false);

    // C07: Abort Replace mode cleanly if ANY file failed to parse so existing buckets are NEVER wiped on partial failure!
    if (mode === 'replace' && skippedFiles.length > 0) {
      const msg = `Replace aborted (existing playlists kept): ${skippedFiles[0]}`;
      if (stEl) { stEl.style.color = 'var(--red)'; stEl.textContent = '❌ ' + msg; }
      toast(msg, 5200);
      return { ok: false, importedBuckets: 0, abortedReplace: true };
    }

    if (!parsedBuckets.length) {
      const msg = skippedFiles.length ? `Could not import: ${skippedFiles[0]}` : 'No valid .zip / .csv music files found';
      if (stEl) { stEl.style.color = 'var(--red)'; stEl.textContent = '❌ ' + msg; }
      toast(msg, 4500);
      return { ok: false, importedBuckets: 0 };
    }

    const touchedServiceIds = Array.from(new Set(parsedBuckets.map(b => b.serviceId).filter(Boolean)));

    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      for (const sid of touchedServiceIds) {
        prof.serviceSettings[sid] = {
          enabled: true,
          added: true,
          updatedAt: now,
          rev: CC.newRev()
        };
      }

      if (mode === 'replace' && !isAuto) {
        (prof.importedSources || []).forEach(b => {
          if (b.serviceId === forcedServiceId) {
            prof.deletedSourceIds[b.sourceId] = { ts: now - 1, rev: CC.newRev() };
          }
        });
        prof.importedSources = (prof.importedSources || []).filter(b => b.serviceId !== forcedServiceId);
      }

      const bySourceId = new Map();
      (prof.importedSources || []).forEach(b => bySourceId.set(b.sourceId, b));
      for (const nb of parsedBuckets) {
        const existing = bySourceId.get(nb.sourceId);
        const nextBucket = {
          ...nb,
          enabled: existing ? existing.enabled !== false : true,
          updatedAt: now,
          rev: CC.newRev()
        };
        bySourceId.set(nb.sourceId, nextBucket);
        if (prof.deletedSourceIds[nb.sourceId]) {
          delete prof.deletedSourceIds[nb.sourceId];
        }
      }
      prof.importedSources = Array.from(bySourceId.values());
      prof.libraryUpdatedAt = now;
      prof.syncedAt = now;
      return prof;
    }, { rebuildLibrary: true, markLibraryPending: true });

    // Auto-enable matching Mini-Player Open-In links for every imported service
    const openInElMap = {
      showSpotify: 'cfgShowSpotify',
      showApple: 'cfgShowApple',
      showTidal: 'cfgShowTidal',
      showYoutubeMusic: 'cfgShowYoutubeMusic',
      showAmazonMusic: 'cfgShowAmazonMusic',
      showDeezer: 'cfgShowDeezer',
      showSoundCloud: 'cfgShowSoundCloud',
      showQobuz: 'cfgShowQobuz',
      showPandora: 'cfgShowPandora',
      showLastFm: 'cfgShowLastFm',
      showYoutube: 'cfgShowYoutube'
    };
    let openInChanged = false;
    for (const sid of touchedServiceIds) {
      const meta = CC.getMusicServiceMeta(sid);
      if (meta.openInKey && !cfg[meta.openInKey]) {
        cfg[meta.openInKey] = true;
        const chkEl = document.getElementById(openInElMap[meta.openInKey] || '');
        if (chkEl) chkEl.checked = true;
        openInChanged = true;
      }
    }
    if (openInChanged) {
      CC.persistCfg(true);
      const outPrefs = { cfgUpdatedAt: Number(cfg.cfgUpdatedAt || Date.now()) };
      (CC.PREF_KEYS || []).forEach(k => { outPrefs[k] = cfg[k]; });
      await CC.commitLocalMutation({ extraOps: [{ type: 'prefs', prefs: outPrefs }], queueOutbox: true }).catch(() => {});
    }

    await finalizeMusicProfileMutation(updRes);

    const svcNames = touchedServiceIds.map(id => CC.getMusicServiceMeta(id).name).join(', ');
    const dedupeNote = zipDedupedCount ? ` · deduped ${zipDedupedCount} duplicate CSV${zipDedupedCount === 1 ? '' : 's'}` : '';
    const skipNote = skippedFiles.length ? ` · skipped ${skippedFiles.length}` : '';
    const summaryText = `✅ ${svcNames}: imported ${parsedBuckets.length} bucket${parsedBuckets.length === 1 ? '' : 's'}${dedupeNote}${skipNote} · Active: ${Number(spotifyProfile.totalTracks || 0).toLocaleString()} tracks & ${Number(spotifyProfile.totalArtists || 0).toLocaleString()} artists`;
    if (stEl) { stEl.style.color = 'var(--green-text)'; stEl.textContent = summaryText; }
    toast(summaryText, 4400);
    return { ok: true, importedBuckets: parsedBuckets.length, touchedServiceIds, summaryText };
  }

  window.clearMusicLibraryUI = async () => {
    const profNow = ensureLibraryProfile();
    const hasLib = Boolean((profNow.importedSources && profNow.importedSources.length > 0) || profNow.totalTracks > 0 || profNow.totalArtists > 0);
    if (!hasLib) { toast('Music library is already empty'); return; }
    if (!confirm('Clear all imported music libraries across every service? Your written Taste Profile will be kept.')) return;

    expandedMusicServiceIds.clear();
    const updRes = await CC.updateMusicProfile((prof, { now }) => {
      (prof.importedSources || []).forEach(b => {
        prof.deletedSourceIds[b.sourceId] = { ts: now, rev: CC.newRev() };
      });
      prof.importedSources = [];
      Object.keys(prof.serviceSettings || {}).forEach(svcId => {
        prof.serviceSettings[svcId] = { enabled: true, added: false, updatedAt: now, rev: CC.newRev() };
      });
      prof.libraryUpdatedAt = now;
      prof.syncedAt = now;
      return prof;
    }, { rebuildLibrary: true, markLibraryPending: true });
    await finalizeMusicProfileMutation(updRes);
    toast('🗑️ All music libraries cleared (Taste Profile kept)');
  };

  function updateSpotifyUI() {
    const pill = document.getElementById('spotifyPill');
    const sum = document.getElementById('spotifySummary');
    const fpLine = document.getElementById('libraryFingerprintLine');
    const dnaSum = document.getElementById('dnaSummary');
    const btnClear = document.getElementById('btnClearMusicLib');
    const btnDraft = document.getElementById('btnAnalyzeDna');
    const btnDraftSub = document.getElementById('btnAnalyzeDnaSub');
    const obDraftBtn = document.getElementById('obBtnAutoDraft');

    const prof = ensureLibraryProfile();
    const hasWrittenDna = Boolean(String(prof.tasteDna || '').trim());
    const totalArtists = Number(prof.totalArtists || 0);
    const totalTracks = Number(prof.totalTracks || 0);
    const enabledSvcCount = Number(prof.enabledServiceCount || 0);
    const enabledBucketCount = Number(prof.enabledBucketCount || 0);
    const hasAnyBuckets = Array.isArray(prof.importedSources) && prof.importedSources.length > 0;
    const canDraft = Boolean(enabledBucketCount > 0 && (totalTracks > 0 || totalArtists > 0));

    // 4th header pill: Library: Off / Library: N art
    if (pill) {
      if (totalArtists > 0) {
        pill.textContent = `Library: ${totalArtists} art`;
        pill.className = 'pill ok';
      } else {
        pill.textContent = 'Library: Off';
        pill.className = 'pill';
      }
    }

    if (sum) {
      if (totalArtists > 0) {
        sum.style.color = 'var(--green-text)';
        sum.textContent = `Active: ${enabledSvcCount} service${enabledSvcCount === 1 ? '' : 's'} · ${enabledBucketCount} playlist${enabledBucketCount === 1 ? '' : 's'} · ${totalTracks.toLocaleString()} tracks · ${totalArtists.toLocaleString()} artists`;
      } else if (hasAnyBuckets) {
        sum.style.color = 'var(--yellow-text)';
        sum.textContent = 'Imported libraries are currently toggled OFF — toggle ON below to match & draft.';
      } else {
        sum.style.color = 'var(--muted)';
        sum.textContent = 'No music libraries imported yet — upload any .zip or .csv below.';
      }
    }

    if (fpLine) {
      const fp = prof.tasteFingerprint;
      if (fp && totalArtists > 0) {
        const bits = [];
        if (fp.topGenres?.length) bits.push(`Top genres: ${fp.topGenres.slice(0, 4).map(g => g.genre).join(', ')}`);
        if (fp.artistTiers?.totalUniqueArtists) bits.push(`${fp.artistTiers.coreCount} core · ${fp.artistTiers.oneOffSharePct}% one-offs`);
        if (fp.sonic?.tempoBpm) bits.push(`${fp.sonic.tempoBpm} BPM avg`);
        if (fp.popularity?.avg) bits.push(`Pop ${fp.popularity.avg}/100`);
        fpLine.textContent = bits.length ? `📊 Fingerprint: ${bits.join(' · ')}` : '';
        fpLine.classList.toggle('hidden', !bits.length);
      } else {
        fpLine.textContent = '';
        fpLine.classList.add('hidden');
      }
    }

    if (btnClear) btnClear.disabled = !hasAnyBuckets;

    syncAutoDraftButtonsState();

    if (dnaSum) {
      const originTag = prof.tasteProfileOrigin === 'ai_drafted'
        ? ' · Auto-Drafted from Library'
        : prof.tasteProfileOrigin === 'ai_expanded'
          ? ' · AI-Expanded'
          : '';
      dnaSum.textContent = hasWrittenDna
        ? `✅ Taste Profile active (${prof.tasteDna.length} chars${originTag})`
        : 'Write your Taste Profile above (auto-saves), tap ✨ Expand with AI, or tap 🧠 Auto-Draft Profile after importing music.';
    }

    renderMusicServicesUI();
    updateTasteExpandButtons();
    updateSettingsPills();
  }

  function setScanMode(mode) {
    scanMode = mode;
    document.querySelectorAll('#scanModeSeg .mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    document.getElementById('singleModeWrap').classList.toggle('hidden', mode !== 'single');
    document.getElementById('pileModeWrap').classList.toggle('hidden', mode !== 'pile');
    if (mode === 'pile') {
      document.getElementById('detectiveCard').classList.add('hidden');
      document.getElementById('inspectorCard').classList.add('hidden');
      document.getElementById('candidatesCard').classList.add('hidden');
    }
  }

  // ==================== FIRST-RUN WELCOME & GATED 5-STEP SETUP WIZARD ====================
  function renderObWelcomeBackCard(stashCount = stashCache.length) {
    const box = document.getElementById('obWelcomeBackBox');
    if (!box) return;
    if (!CC.isGoogleSignedIn() || cloudAccountMismatch) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    const hasLib = Number(spotifyProfile?.totalArtists || 0) > 0;
    const hasTaste = Boolean(String(spotifyProfile?.tasteDna || '').trim() || hasLib);
    const gemStatusHtml = obGeminiVerified
      ? `<span class="wb-ok">✅ Verified</span>`
      : (cfg.geminiKeyInvalid
        ? `<span class="wb-err">⚠️ Invalid key</span>`
        : `<span class="wb-warn">⚠️ Needs key</span>`);
    const discogsStatusHtml = obDiscogsVerified && cfg.discogsUser
      ? `<span class="wb-ok">✅ Verified @${esc(cfg.discogsUser)}</span>`
      : (cfg.discogsTokenInvalid
        ? `<span class="wb-err">⚠️ Invalid token</span>`
        : `<span class="wb-warn">⚠️ Needs token</span>`);
    const tasteStatusHtml = hasTaste
      ? `<span class="wb-ok">✅ Ready</span>`
      : `<span class="wb-muted">Optional — not set yet</span>`;

    let ctaHtml = '';
    if (obGeminiVerified && obDiscogsVerified && hasTaste) {
      ctaHtml = `
        <div class="ob-btn-stack">
          <button type="button" class="btn btn-green btn-sm" style="width:100%;" onclick="finishOnboardingWizard(false)">🚀 Enter Soft Spot</button>
          <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" onclick="obGoStep(2)">Review Setup Steps</button>
        </div>`;
    } else {
      let targetStep = hasLib ? 5 : 4;
      let ctaLabel = 'Continue Setup →';
      if (!obGeminiVerified) {
        targetStep = 2;
        ctaLabel = cfg.geminiKeyInvalid ? 'Continue Setup (Fix Gemini) →' : 'Continue Setup (Add Gemini) →';
      } else if (!obDiscogsVerified) {
        targetStep = 3;
        ctaLabel = cfg.discogsTokenInvalid ? 'Continue Setup (Fix Discogs) →' : 'Continue Setup (Add Discogs) →';
      }
      ctaHtml = `
        <div class="ob-btn-stack">
          <button type="button" class="btn btn-green btn-sm" style="width:100%;" onclick="obGoStep(${targetStep})">${ctaLabel}</button>
          ${obGeminiVerified && obDiscogsVerified ? `<button type="button" class="btn btn-secondary btn-sm" style="width:100%;" onclick="finishOnboardingWizard(false)">🚀 Enter Soft Spot</button>` : ''}
        </div>`;
    }

    box.innerHTML = `
      <div class="welcome-back-title">👋 Welcome Back</div>
      <div class="welcome-back-list">
        <div class="welcome-back-row"><strong>Cloud Stash</strong><span class="${stashCount > 0 ? 'wb-ok' : 'wb-muted'}">${stashCount > 0 ? `✅ ${stashCount} item${stashCount === 1 ? '' : 's'} loaded` : '0 items'}</span></div>
        <div class="welcome-back-row"><strong>Gemini AI</strong>${gemStatusHtml}</div>
        <div class="welcome-back-row"><strong>Discogs</strong>${discogsStatusHtml}</div>
        <div class="welcome-back-row"><strong>Taste Profile &amp; Music</strong>${tasteStatusHtml}</div>
      </div>
      ${ctaHtml}
    `;
    box.classList.remove('hidden');
  }

  function renderObAccountMismatchBox() {
    const box = document.getElementById('obAccountMismatchBox');
    if (!box) return;
    if (!cloudAccountMismatch) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    box.innerHTML = `
      <div>⚠️ <strong>Different Google Account Detected</strong> — this browser's local data belongs to <strong>${esc(cloudAccountMismatch.previousEmail)}</strong>, but you signed in as <strong>${esc(cloudAccountMismatch.currentEmail)}</strong>.</div>
      <div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
        <button type="button" class="btn btn-green btn-sm" style="width:100%;" onclick="googleSwitchCleanlyToNewAccount(true)">🔄 Switch Cleanly to ${esc(cloudAccountMismatch.currentEmail)} (Clear Local Cache)</button>
        <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" onclick="obReconnectPreviousGoogleAccount()">↩️ Reconnect ${esc(cloudAccountMismatch.previousEmail)}</button>
      </div>
      <div style="font-size:0.72rem; color:var(--muted); margin-top:6px;">
        <strong>Switch Cleanly</strong> clears only this browser's local cache and loads ${esc(cloudAccountMismatch.currentEmail)} fresh — ${esc(cloudAccountMismatch.previousEmail)}'s cloud backup is NEVER touched.
      </div>
    `;
    box.classList.remove('hidden');
  }

  async function liveVerifyPulledOnboardingKeys() {
    const st = document.getElementById('obDriveStatus');
    const gInput = document.getElementById('obGeminiKey');
    if (gInput) gInput.value = cfg.geminiKey || '';
    const dInput = document.getElementById('obDiscogsToken');
    if (dInput) dInput.value = cfg.discogsToken || '';

    obGeminiVerified = false;
    obDiscogsVerified = false;

    const hasGemKey = Boolean(String(cfg.geminiKey || '').trim());
    const hasDTok = Boolean(String(cfg.discogsToken || '').trim());

    if (hasGemKey) {
      if (st) { st.style.color = 'var(--muted)'; st.textContent = 'Verifying loaded Gemini key...'; }
      try {
        await CC.callAI([{ text: 'Return ONLY valid JSON: {"ok": true}' }], null, { retryLabel: 'Verify Gemini' });
        cfg.geminiKeyInvalid = false;
        cfg.geminiKeyVerified = true;
        obGeminiVerified = true;
        const gSt = document.getElementById('obGeminiStatus');
        if (gSt) { gSt.style.color = 'var(--green-text)'; gSt.textContent = `${formatGeminiVerifiedStatus()}!`; }
        syncGeminiStatusBadgeFromCfg();
      } catch (err) {
        obGeminiVerified = false;
        cfg.geminiKeyVerified = false;
        if (err?.code === 'GEMINI_KEY_INVALID') cfg.geminiKeyInvalid = true;
        const gSt = document.getElementById('obGeminiStatus');
        if (gSt) { gSt.style.color = 'var(--red-text)'; gSt.textContent = '❌ ' + (err?.message || 'Gemini key invalid'); }
      }
      CC.persistCfg();
    }

    if (hasDTok) {
      if (st) { st.style.color = 'var(--muted)'; st.textContent = 'Verifying loaded Discogs token...'; }
      const ok = await verifyDiscogsAccount().catch(() => false);
      obDiscogsVerified = Boolean(ok && cfg.discogsUser && !cfg.discogsTokenInvalid);
      const dSt = document.getElementById('obDiscogsStatus');
      if (dSt) {
        if (obDiscogsVerified) {
          dSt.style.color = 'var(--green-text)';
          dSt.textContent = `✅ Verified @${cfg.discogsUser} (${getDiscogsFoldersList().length} folder(s))!`;
        } else {
          dSt.style.color = 'var(--red-text)';
          dSt.textContent = '❌ Loaded Discogs token is invalid or revoked — paste a new token below.';
        }
      }
    }

    refreshNotice();
    updateOnboardingNavState();
  }

  window.obFinishStep5 = async () => {
    const dna = (document.getElementById('obTasteDna')?.value || '').trim();
    if (dna && dna !== String(spotifyProfile?.tasteDna || '').trim()) {
      const cfgDna = document.getElementById('cfgTasteDna');
      if (cfgDna) cfgDna.value = dna;
      await saveTasteDnaManual(true);
    }
    obCurrentStep = 'complete';
    updateOnboardingNavState();
  };
  window.obFinishStep4 = window.obFinishStep5;

  function updateOnboardingNavState() {
    const isComplete = obCurrentStep === 'complete';
    const topBar = document.getElementById('obTopBar');
    const stepLbl = document.getElementById('obStepLabel');
    const fill = document.getElementById('obProgressFill');
    if (topBar) topBar.classList.toggle('hidden', obCurrentStep === 0 || isComplete);
    if (!isComplete && stepLbl && obCurrentStep > 0) stepLbl.textContent = `STEP ${obCurrentStep} OF 5`;
    if (!isComplete && fill && obCurrentStep > 0) fill.style.width = `${Math.min(100, (obCurrentStep / 5) * 100)}%`;

    for (let i = 0; i <= 5; i++) {
      const s = document.getElementById(`obSlide${i}`);
      if (s) s.classList.toggle('hidden', isComplete || i !== obCurrentStep);
    }
    const compSlide = document.getElementById('obSlideComplete');
    if (compSlide) compSlide.classList.toggle('hidden', !isComplete);

    const signedIn = CC.isGoogleSignedIn();
    const s1Btn = document.getElementById('obBtnConnectDrive');
    if (s1Btn && !obDriveConnecting) {
      s1Btn.disabled = false;
      s1Btn.textContent = signedIn ? '🔄 Switch Google Account' : '☁️ Connect Google Cloud';
    }
    const wbBox = document.getElementById('obWelcomeBackBox');
    const wbVisible = Boolean(wbBox && !wbBox.classList.contains('hidden') && !cloudAccountMismatch);
    const s1Next = document.getElementById('obStep1NextBtn');
    const s1NavRow = document.getElementById('obStep1NavRow');
    if (s1Next) {
      // Hide redundant Step 1 Next/Skip button whenever the returning-user Welcome Back card is visible
      s1Next.classList.toggle('hidden', wbVisible);
      s1Next.textContent = signedIn && !cloudAccountMismatch ? 'Next →' : 'Skip for Now →';
      s1Next.className = (signedIn && !cloudAccountMismatch ? 'btn btn-green btn-sm' : 'btn btn-sm') + (wbVisible ? ' hidden' : '');
    }
    if (s1NavRow) {
      s1NavRow.style.gridTemplateColumns = wbVisible ? '1fr' : '';
    }
    const s2Next = document.getElementById('obStep2NextBtn');
    if (s2Next) s2Next.disabled = !obGeminiVerified;

    const s3Verify = document.getElementById('obBtnVerifyDiscogs');
    if (s3Verify) {
      if (obDiscogsVerified && cfg.discogsUser) {
        s3Verify.disabled = true;
        s3Verify.textContent = `✅ Verified @${cfg.discogsUser}`;
      } else {
        s3Verify.disabled = false;
        s3Verify.textContent = 'Save & Verify Discogs';
      }
    }
    const s3Sync = document.getElementById('obBtnSyncDiscogs');
    if (s3Sync) s3Sync.disabled = !obDiscogsVerified;
    const s3Next = document.getElementById('obStep3NextBtn');
    if (s3Next) s3Next.disabled = !obDiscogsVerified;

    // Step 4: Import Music Library
    const hasImportedMusic = Number(spotifyProfile?.totalArtists || 0) > 0;
    const s4Next = document.getElementById('obStep4NextBtn');
    if (s4Next) {
      s4Next.textContent = hasImportedMusic ? 'Next →' : 'Skip for Now →';
      s4Next.className = hasImportedMusic ? 'btn btn-green btn-sm' : 'btn btn-sm';
    }

    // Step 5: Unified Taste Profile (single editable #obTasteDna + smart Auto-Draft button state)
    const obDna = document.getElementById('obTasteDna');
    if (obDna && document.activeElement !== obDna && !obDna.value.trim() && String(spotifyProfile?.tasteDna || '').trim()) {
      obDna.value = spotifyProfile.tasteDna;
    }
    syncAutoDraftButtonsState();
    updateTasteExpandButtons();
    const finBtn = document.getElementById('obFinishBtn');
    if (finBtn) finBtn.disabled = false;
    const finHint = document.getElementById('obFinishHint');
    if (finHint) finHint.classList.add('hidden');
  }

  window.openOnboardingWizard = (startStep = 0) => {
    const modal = document.getElementById('onboardingModal');
    if (!modal) return;
    obCurrentStep = Math.max(0, Math.min(5, Number(startStep) || 0));
    obDriveConnecting = false;
    obGeminiVerified = isSetupGeminiReady();
    obDiscogsVerified = isSetupDiscogsReady();

    const gInput = document.getElementById('obGeminiKey');
    if (gInput) gInput.value = cfg.geminiKey || '';
    const dInput = document.getElementById('obDiscogsToken');
    if (dInput) dInput.value = cfg.discogsToken || '';
    const dnaEl = document.getElementById('obTasteDna');
    if (dnaEl) dnaEl.value = spotifyProfile?.tasteDna || '';

    const driveSt = document.getElementById('obDriveStatus');
    if (driveSt) {
      if (cloudAccountMismatch) {
        driveSt.style.color = 'var(--yellow-text)';
        driveSt.textContent = `⚠️ Account mismatch (${cloudAccountMismatch.currentEmail} vs ${cloudAccountMismatch.previousEmail})`;
      } else if (CC.isGoogleSignedIn()) {
        driveSt.style.color = 'var(--green-text)';
        driveSt.textContent = `✅ Connected as ${cfg.googleEmail || cfg.googleBoundEmail || 'Google'}`;
      } else {
        driveSt.style.color = 'var(--muted)';
        driveSt.textContent = '';
      }
    }
    renderObAccountMismatchBox();

    const bothKeysLocal = Boolean(CC.isAiReady() && String(cfg.discogsToken || '').trim());
    const secBox = document.getElementById('obRemoteSecretsBox');
    if (secBox) secBox.classList.toggle('hidden', !(CC.isGoogleSignedIn() && !cloudAccountMismatch && cfg.googleSyncSecrets === false && hasRemoteCloudSecrets && !bothKeysLocal));
    const wbBox = document.getElementById('obWelcomeBackBox');
    if (wbBox) {
      if (CC.isGoogleSignedIn() && !cloudAccountMismatch) renderObWelcomeBackCard(stashCache.length);
      else { wbBox.classList.add('hidden'); wbBox.innerHTML = ''; }
    }

    const gSt = document.getElementById('obGeminiStatus');
    if (gSt) {
      gSt.style.color = obGeminiVerified ? 'var(--green-text)' : 'var(--muted)';
      gSt.textContent = obGeminiVerified ? `${formatGeminiVerifiedStatus()} — tap Next → or edit to re-test.` : '';
    }
    const dSt = document.getElementById('obDiscogsStatus');
    if (dSt) {
      dSt.style.color = obDiscogsVerified ? 'var(--green-text)' : 'var(--muted)';
      dSt.textContent = obDiscogsVerified ? `✅ Already verified as @${cfg.discogsUser} — tap Next → or edit to re-verify.` : '';
    }
    const csvSt = document.getElementById('obCsvStatus');
    if (csvSt) {
      if (spotifyProfile?.totalArtists > 0) {
        csvSt.style.color = 'var(--green-text)';
        csvSt.textContent = `Active library: ${spotifyProfile.totalTracks.toLocaleString()} tracks · ${spotifyProfile.totalArtists.toLocaleString()} artists`;
      } else {
        csvSt.textContent = '';
        csvSt.style.color = 'var(--muted)';
      }
    }
    const manSt = document.getElementById('obManualStatus');
    if (manSt) { manSt.textContent = ''; manSt.style.color = 'var(--muted)'; }

    const svcSel = document.getElementById('obServiceSelect');
    if (svcSel) svcSel.value = '';
    obSelectMusicService('');
    updateTasteExpandButtons();
    updateOnboardingNavState();
    modal.classList.remove('hidden');
  };

  window.obGoStep = (step) => {
    const target = Math.max(0, Math.min(5, Number(step) || 0));
    if (target > 2 && !obGeminiVerified) {
      toast('Test & verify your Gemini API Key before continuing', 2600);
      return;
    }
    if (target > 3 && !obDiscogsVerified) {
      toast('Verify your Discogs token before continuing', 2600);
      return;
    }
    obCurrentStep = target;
    updateOnboardingNavState();
  };

  window.obReconnectPreviousGoogleAccount = async () => {
    const prevEmail = cloudAccountMismatch?.previousEmail || cfg.googleBoundEmail || '';
    const st = document.getElementById('obDriveStatus');
    if (st) { st.style.color = 'var(--muted)'; st.textContent = `Reconnecting ${prevEmail || 'previous account'}...`; }
    try {
      await CC.requestGoogleAccessToken('select_account', prevEmail);
      const res = await performSharedGooglePull({ quiet: false });
      if (res?.status === 'account_mismatch') {
        if (st) { st.style.color = 'var(--yellow-text)'; st.textContent = `⚠️ Still signed into ${res.currentEmail} (local cache belongs to ${res.previousEmail}).`; }
        renderObAccountMismatchBox();
        return;
      }
      renderObAccountMismatchBox();
      await liveVerifyPulledOnboardingKeys();
      if (st) { st.style.color = 'var(--green-text)'; st.textContent = `✅ Connected as ${res?.email || cfg.googleEmail || prevEmail}`; }
      renderObWelcomeBackCard(Number(res?.stashCount ?? stashCache.length));
    } catch (err) {
      if (st) { st.style.color = 'var(--red-text)'; st.textContent = '❌ ' + (err?.message || 'Reconnect cancelled'); }
    } finally {
      updateOnboardingNavState();
    }
  };

  window.obConnectGoogleDrive = async () => {
    if (obDriveConnecting) return;
    obDriveConnecting = true;
    const btn = document.getElementById('obBtnConnectDrive');
    const st = document.getElementById('obDriveStatus');
    const secBox = document.getElementById('obRemoteSecretsBox');
    const wbBox = document.getElementById('obWelcomeBackBox');
    const mmBox = document.getElementById('obAccountMismatchBox');
    const switching = CC.isGoogleSignedIn();
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Connecting...'; }
    if (st) { st.style.color = 'var(--muted)'; st.textContent = switching ? 'Switching Google account...' : 'Connecting to Google Cloud...'; }
    if (wbBox) { wbBox.classList.add('hidden'); wbBox.innerHTML = ''; }
    if (mmBox) { mmBox.classList.add('hidden'); mmBox.innerHTML = ''; }
    try {
      // ALWAYS show Google's account picker so users can choose the right Google account explicitly
      await CC.requestGoogleAccessToken('select_account', '');
      updateCloudUI();
      const res = await performSharedGooglePull({ quiet: false });
      if (res?.status === 'account_mismatch') {
        // Explicit account mismatch handling: NEVER show "✅ Connected" or a false Welcome Back card!
        if (secBox) secBox.classList.add('hidden');
        if (wbBox) { wbBox.classList.add('hidden'); wbBox.innerHTML = ''; }
        if (st) {
          st.style.color = 'var(--yellow-text)';
          st.textContent = `⚠️ Signed in as ${res.currentEmail}, but this browser's local cache belongs to ${res.previousEmail}.`;
        }
        renderObAccountMismatchBox();
        return;
      }

      renderObAccountMismatchBox();
      const remoteSecFound = Boolean(res?.hasRemoteSecrets || hasRemoteCloudSecrets);
      const bothKeysLocal = Boolean(CC.isAiReady() && String(cfg.discogsToken || '').trim());
      if (secBox) secBox.classList.toggle('hidden', !(cfg.googleSyncSecrets === false && remoteSecFound && !bothKeysLocal));

      // Live-verify any keys loaded from cloud (never blindly mark verified just because a string exists!)
      await liveVerifyPulledOnboardingKeys();

      if (st) {
        st.style.color = 'var(--green-text)';
        st.textContent = `✅ Connected as ${res?.email || cfg.googleEmail || 'Google'}`;
      }
      renderObWelcomeBackCard(Number(res?.stashCount ?? stashCache.length));
    } catch (err) {
      if (st) { st.style.color = 'var(--red-text)'; st.textContent = '❌ ' + (err?.message || 'Sign-in cancelled'); }
    } finally {
      obDriveConnecting = false;
      if (btn) btn.disabled = false;
      updateOnboardingNavState();
    }
  };

  window.obLoadSavedKeys = async () => runButtonGuarded('obBtnLoadSecrets', '⏳ Loading Keys...', async () => {
    const secBox = document.getElementById('obRemoteSecretsBox');
    await loadRemoteSecretsFromUI(true);
    if (secBox) secBox.classList.add('hidden');
    await liveVerifyPulledOnboardingKeys();
    renderObWelcomeBackCard(stashCache.length);
  });

  window.obOnGeminiInput = () => {
    obGeminiVerified = false;
    const st = document.getElementById('obGeminiStatus');
    if (st) st.textContent = '';
    updateOnboardingNavState();
  };

  window.obSaveAndTestGemini = async () => runButtonGuarded('obBtnTestGemini', '⏳ Testing...', async () => {
    const val = (document.getElementById('obGeminiKey')?.value || '').trim();
    const st = document.getElementById('obGeminiStatus');
    if (!val) {
      if (st) { st.style.color = 'var(--red-text)'; st.textContent = '❌ Paste your Gemini API key first.'; }
      return;
    }
    const cfgInput = document.getElementById('cfgGeminiKey');
    if (cfgInput) cfgInput.value = val;
    saveSettings(true, 'gemini');
    setAutoSaveIndicator('geminiSaveState', '✓ Auto-saved');
    if (st) { st.style.color = 'var(--muted)'; st.textContent = 'Testing Gemini connection...'; }
    try {
      await CC.callAI([{ text: 'Return ONLY valid JSON: {"ok": true}' }], null, { retryLabel: 'Gemini Test' });
      cfg.geminiKeyInvalid = false;
      cfg.geminiKeyVerified = true;
      CC.touchSecretsUpdatedAt();
      if (cfg.googleSyncSecrets) cfg.secretsDirty = true;
      CC.persistCfg();
      scheduleGoogleAutoSync();
      obGeminiVerified = true;
      if (st) { st.style.color = 'var(--green-text)'; st.textContent = `${formatGeminiVerifiedStatus()} — tap Next →`; }
      syncGeminiStatusBadgeFromCfg();
      updateOnboardingNavState();
    } catch (err) {
      obGeminiVerified = false;
      cfg.geminiKeyVerified = false;
      if (st) { st.style.color = 'var(--red-text)'; st.textContent = '❌ ' + (err?.message || 'Gemini test failed'); }
      updateOnboardingNavState();
    }
  });

  window.obOnDiscogsInput = () => {
    obDiscogsVerified = false;
    const st = document.getElementById('obDiscogsStatus');
    if (st) st.textContent = '';
    updateOnboardingNavState();
  };

  window.obSaveAndVerifyDiscogs = async () => runButtonGuarded('obBtnVerifyDiscogs', '⏳ Verifying...', async () => {
    const val = (document.getElementById('obDiscogsToken')?.value || '').trim();
    const st = document.getElementById('obDiscogsStatus');
    if (!val) {
      if (st) { st.style.color = 'var(--red-text)'; st.textContent = '❌ Paste your Discogs Personal Access Token first.'; }
      return;
    }
    const cfgInput = document.getElementById('cfgDiscogsToken');
    if (cfgInput) cfgInput.value = val;
    saveSettings(true, 'discogs');
    setAutoSaveIndicator('discogsSaveState', '✓ Auto-saved');
    if (st) { st.style.color = 'var(--muted)'; st.textContent = 'Verifying Discogs account...'; }
    const ok = await verifyDiscogsAccount();
    if (ok) {
      obDiscogsVerified = true;
      if (st) { st.style.color = 'var(--green-text)'; st.textContent = `✅ Verified @${cfg.discogsUser} (${getDiscogsFoldersList().length} folder(s))! Tap Sync Collection (optional) or Next →`; }
    } else {
      obDiscogsVerified = false;
      if (st) { st.style.color = 'var(--red-text)'; st.textContent = '❌ Discogs verification failed — double-check your token.'; }
    }
    updateOnboardingNavState();
  }, () => updateOnboardingNavState());

  window.obSyncDiscogsOptional = async () => runButtonGuarded('obBtnSyncDiscogs', '⏳ Syncing...', async () => {
    const st = document.getElementById('obDiscogsStatus');
    if (!obDiscogsVerified || !cfg.discogsUser) {
      if (st) { st.style.color = 'var(--red-text)'; st.textContent = '❌ Verify your Discogs account first.'; }
      return;
    }
    if (st) { st.style.color = 'var(--muted)'; st.textContent = `Syncing @${cfg.discogsUser}'s Discogs collection...`; }
    const res = await syncWithDiscogsUI(true, false);
    if (res && st) {
      st.style.color = 'var(--green-text)';
      st.textContent = `✅ Synced ${res.totalCopies} copy/copies (${res.folders?.length || 1} folder(s)) for @${cfg.discogsUser}! Tap Next →`;
    } else if (st) {
      st.style.color = 'var(--yellow-text)';
      st.textContent = `Verified @${cfg.discogsUser} — you can retry Discogs sync anytime in Settings.`;
    }
  }, () => updateOnboardingNavState());

  window.obResetTasteBranch = () => {
    ['obBranchLibraryImport', 'obBranchManualTaste'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
    const choice = document.getElementById('obTasteChoice');
    if (choice) choice.classList.remove('hidden');
    updateOnboardingNavState();
  };

  window.obStep4Back = () => {
    const imp = document.getElementById('obBranchLibraryImport');
    const man = document.getElementById('obBranchManualTaste');
    const inSubBranch = Boolean((imp && !imp.classList.contains('hidden')) || (man && !man.classList.contains('hidden')));
    if (inSubBranch) {
      obResetTasteBranch();
    } else {
      obGoStep(3);
    }
  };

  window.obChooseTasteOption = (opt) => {
    document.getElementById('obTasteChoice')?.classList.add('hidden');
    if (opt === 'import') {
      document.getElementById('obBranchLibraryImport')?.classList.remove('hidden');
      const sel = document.getElementById('obServiceSelect');
      obSelectMusicService(sel?.value || '');
    } else {
      document.getElementById('obBranchManualTaste')?.classList.remove('hidden');
      updateTasteExpandButtons();
    }
    updateOnboardingNavState();
  };

  window.obSelectMusicService = (serviceId) => {
    const svc = String(serviceId || '').trim().toLowerCase();
    const sel = document.getElementById('obServiceSelect');
    if (sel && sel.value !== svc) sel.value = svc;
    const stepsEl = document.getElementById('obSvcStepsBox');
    if (!svc) {
      obSelectedServiceId = 'spotify';
      if (stepsEl) { stepsEl.classList.add('hidden'); stepsEl.innerHTML = ''; }
      return;
    }
    const meta = CC.getMusicServiceMeta(svc);
    obSelectedServiceId = meta.id;
    if (stepsEl) {
      stepsEl.innerHTML = buildMusicExportGuideHtml(meta.id, false);
      stepsEl.classList.remove('hidden');
    }
    const upBtn = document.getElementById('obBtnUploadLib');
    if (upBtn) upBtn.textContent = '📂 Upload Music Library (.zip or .csv)';
  };

  window.obImportMusicFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    await importMusicFilesUnified(files, {
      mode: 'add',
      forcedServiceId: 'auto',
      fallbackServiceId: obSelectedServiceId || 'spotify',
      statusElId: 'obCsvStatus'
    });
    updateOnboardingNavState();
  };

  window.obAutoDraftTaste = async () => runButtonGuarded('obBtnAutoDraft', '⏳ Drafting Profile...', async () => {
    const btn = document.getElementById('obBtnAutoDraft');
    const st = document.getElementById('obManualStatus');
    if (!spotifyProfile?.totalArtists) {
      if (st) { st.style.color = 'var(--red-text)'; st.textContent = '❌ Import a music library in Step 4 first.'; }
      return;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Drafting Profile...';
    }
    if (st) { st.style.color = 'var(--muted)'; st.textContent = '⏳ Drafting your Taste Profile from imported tracks...'; }
    const ok = await analyzeFullSpotifyDNA();
    if (ok && spotifyProfile?.tasteDna) {
      const obDna = document.getElementById('obTasteDna');
      if (obDna) obDna.value = spotifyProfile.tasteDna;
      const cfgDna = document.getElementById('cfgTasteDna');
      if (cfgDna) cfgDna.value = spotifyProfile.tasteDna;
      if (st) {
        st.style.color = 'var(--green-text)';
        st.textContent = `✅ Taste Profile drafted (${spotifyProfile.tasteDna.length} chars) — tweak freely above, then tap Finish Setup.`;
      }
    } else if (!ok && st) {
      st.style.color = 'var(--muted)';
      st.textContent = '';
    }
    updateTasteExpandButtons();
    updateOnboardingNavState();
  }, () => updateOnboardingNavState());

  window.finishOnboardingWizard = async (skipped = false, opts = {}) => {
    const { openTutorial = false } = (opts && typeof opts === 'object') ? opts : {};
    if (!skipped) {
      const dna = (document.getElementById('obTasteDna')?.value || '').trim();
      if (dna && dna !== String(spotifyProfile?.tasteDna || '').trim()) {
        const cfgDna = document.getElementById('cfgTasteDna');
        if (cfgDna) cfgDna.value = dna;
        await saveTasteDnaManual(true);
      }
    }
    // Enforced First-Run Setup: ONLY mark onboarding permanently complete once BOTH Gemini & Discogs are configured!
    const bothConfigured = Boolean(
      CC.isAiReady() && !cfg.geminiKeyInvalid &&
      String(cfg.discogsToken || '').trim() && String(cfg.discogsUser || '').trim() && !cfg.discogsTokenInvalid
    );
    if (bothConfigured) {
      try { localStorage.setItem(ONBOARDING_DONE_KEY, '1'); } catch (_) {}
    }
    document.getElementById('onboardingModal')?.classList.add('hidden');
    refreshNotice();
    updateSpotifyUI();
    updateCloudUI();
    if (openTutorial) {
      openScanTutorial(0);
    } else if (!skipped) {
      toast('✅ Setup complete — ready to scan!', 3000);
    }
  };

  // ==================== INIT ====================
  async function init() {
    CC.setStatusCallback(setStatus);
    CC.setRateCallback(updateRatePill);
    CC.setGeminiRateCallback(updateAiPillUI);
    CC.setAuthStateCallback(handleAuthStateChange);
    applyThemeToDom(cfg.theme || localStorage.getItem(THEME_KEY) || 'dark');
    await CC.openDB();
    // Automatically repair any verified duplicate Discogs copies, purge legacy false conflicts & compact outbox on startup (zero Discogs/Drive writes!)
    const startupRepair = await CC.repairLocalDiscogsDuplicates().catch(() => null);
    await CC.purgeFalseConflicts().catch(() => null);
    await CC.coalesceCloudOutbox().catch(() => null);
    await loadStashCache();
    if (startupRepair?.repairSummary) {
      setTimeout(() => toast(`🧹 ${startupRepair.repairSummary}`, 5200), 600);
    }

    const spRec = await CC.idbGet('meta', 'spotify_profile');
    if (spRec?.value) {
      const wasLegacy = !spRec.value.libraryVersion;
      spotifyProfile = CC.normalizeMusicLibraryProfile(spRec.value);
      let migrated = migrateLegacySoftSpots(spotifyProfile);
      if (wasLegacy && spotifyProfile.importedSources?.length) {
        spotifyProfile = CC.rebuildMusicLibraryIndex(spotifyProfile);
        migrated = true;
      } else if (spotifyProfile.importedSources?.length && !spotifyProfile.tasteFingerprint) {
        spotifyProfile = CC.rebuildMusicLibraryIndex(spotifyProfile);
      }
      if (migrated) {
        await CC.commitLocalMutation({
          metaPuts: [{ key: 'spotify_profile', value: spotifyProfile }],
          extraOps: [{
            type: 'taste_profile',
            tasteDna: spotifyProfile.tasteDna || '',
            tasteProfileOrigin: spotifyProfile.tasteProfileOrigin || 'manual',
            tasteManualSeed: spotifyProfile.tasteManualSeed || '',
            softSpots: '',
            dnaUpdatedAt: spotifyProfile.dnaUpdatedAt || Date.now()
          }],
          queueOutbox: true
        }).catch(() => {});
      }
    } else {
      spotifyProfile = CC.normalizeMusicLibraryProfile(null);
    }

    const dcRec = await CC.idbGet('meta', 'discogs_collection_index');
    if (dcRec?.value) discogsCollectionIndex = dcRec.value;

    // Sync pending badge from authoritative IndexedDB outbox on startup
    const startupOutbox = await CC.getCloudOutbox();
    CC.setPendingCloudChanges(startupOutbox.length);

    document.getElementById('cfgGoogleAutoSync').checked = cfg.googleAutoSync !== false;
    document.getElementById('cfgGoogleSyncSecrets').checked = cfg.googleSyncSecrets !== false;
    document.getElementById('cfgGeminiKey').value = cfg.geminiKey || '';
    document.getElementById('cfgGeminiModel').value = cfg.geminiModel || 'gemini-3.5-flash-lite';
    const paidInitEl = document.getElementById('cfgGeminiPaidTier');
    if (paidInitEl) paidInitEl.checked = Boolean(cfg.geminiPaidTier);
    document.getElementById('cfgAutoPlay').checked = cfg.autoPlayHighlight !== false;
    document.getElementById('cfgAutoDetective').checked = cfg.autoDetective !== false;
    document.getElementById('cfgAutoGradeOnScan').checked = Boolean(cfg.autoGradeOnScan);
    document.getElementById('scanAutoGradeChk').checked = Boolean(cfg.autoGradeOnScan);
    const acEl = document.getElementById('cfgAutoCropPhotos');
    if (acEl) acEl.checked = cfg.autoCropPhotos !== false;
    const scanAcEl = document.getElementById('scanAutoCropChk');
    if (scanAcEl) scanAcEl.checked = cfg.autoCropPhotos !== false;
    const spCovEl = document.getElementById('cfgAutoExtractSpineFromCover');
    if (spCovEl) spCovEl.checked = Boolean(cfg.autoExtractSpineFromCover);
    const pqEl = document.getElementById('cfgPhotoQuality');
    if (pqEl) pqEl.value = cfg.photoQuality || 'medium';
    document.getElementById('cfgDiscogsToken').value = cfg.discogsToken || '';
    const customRuleInitEl = document.getElementById('cfgDiscogsCustomFolderRule');
    if (customRuleInitEl) customRuleInitEl.value = cfg.discogsCustomFolderRule || '';
    const curInitEl = document.getElementById('cfgDisplayCurrency');
    if (curInitEl) curInitEl.value = CC.getDisplayCurrency();
    updateThresholdCurrencyLabel();
    updateVgSellerUI();
    document.getElementById('cfgThreshold').value = cfg.threshold ?? 20;
    document.getElementById('cfgVoice').checked = Boolean(cfg.voice);

    const openInInit = [
      ['cfgShowSpotify', cfg.showSpotify !== false],
      ['cfgShowApple', cfg.showApple !== false],
      ['cfgShowTidal', Boolean(cfg.showTidal)],
      ['cfgShowYoutubeMusic', Boolean(cfg.showYoutubeMusic)],
      ['cfgShowAmazonMusic', Boolean(cfg.showAmazonMusic)],
      ['cfgShowDeezer', cfg.showDeezer !== false],
      ['cfgShowSoundCloud', Boolean(cfg.showSoundCloud)],
      ['cfgShowQobuz', Boolean(cfg.showQobuz)],
      ['cfgShowPandora', Boolean(cfg.showPandora)],
      ['cfgShowLastFm', Boolean(cfg.showLastFm)],
      ['cfgShowYoutube', cfg.showYoutube !== false]
    ];
    openInInit.forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.checked = val;
    });

    document.getElementById('cfgTasteDna').value = spotifyProfile?.tasteDna || '';
    setAutoSaveIndicator('geminiSaveState', cfg.geminiKey ? '✓ Auto-saved' : '');
    setAutoSaveIndicator('discogsSaveState', cfg.discogsToken ? '✓ Auto-saved' : '');
    setAutoSaveIndicator('tasteSaveState', spotifyProfile?.tasteDna ? '✓ Auto-saved' : '');

    document.getElementById('gMediaCond').innerHTML = gradeOptionsHtml(MEDIA_GRADES, 'Not Graded');
    document.getElementById('gSleeveCond').innerHTML = gradeOptionsHtml(SLEEVE_GRADES, 'Not Graded');

    pileZoomInline = createZoomPanController(
      document.getElementById('pileViewport'),
      document.getElementById('pileZoomContent'),
      document.getElementById('pileZoomLbl')
    );
    pileZoomFs = createZoomPanController(
      document.getElementById('pileFsViewport'),
      document.getElementById('pileFsZoomContent'),
      document.getElementById('pileFsZoomLbl')
    );

    populateFolders();
    updateDiscogsCollectionUI();
    updateSpotifyUI();
    updateVgSellerUI();
    updateAiPillUI();
    updateRatePill();
    syncGeminiStatusBadgeFromCfg();
    refreshNotice();
    updateStageUI();

    const syncCropAutoBtnOnline = () => {
      const autoBtn = document.getElementById('btnCropAuto');
      if (!autoBtn || !cropState.active) return;
      const off = isDeviceOffline();
      autoBtn.disabled = off;
      autoBtn.textContent = off ? '✨ Auto-Crop (Offline)' : '✨ Auto-Crop';
      autoBtn.title = off ? 'Offline — manual crop handles work 100% offline' : 'Auto-frame with Gemini Vision';
    };
    window.addEventListener('online', syncCropAutoBtnOnline);
    window.addEventListener('offline', syncCropAutoBtnOnline);

    // Re-sync Pile overlay bounds whenever preview images finish decoding
    ['pilePreviewImg', 'pileFsImg'].forEach(imgId => {
      const imgEl = document.getElementById(imgId);
      if (imgEl) imgEl.addEventListener('load', () => renderPileUI());
    });

    const stashSortSel = document.getElementById('stashSort');
    if (stashSortSel) stashSortSel.value = activeStashSort;

    // Quietly pull cloud updates on tab focus/visibility ONLY when already signed in (NEVER triggers unprompted Google popups!)
    const maybeQuietCloudPull = async () => {
      if (document.visibilityState && document.visibilityState !== 'visible') {
        // C08: Release active camera tracks immediately when tab goes backgrounded!
        if (camStream) hideCameraUI();
        return;
      }
      if (!CC.isGoogleSignedIn() || cloudAccountMismatch || googleSyncInFlight) return;
      const now = Date.now();
      const lastCheck = Math.max(Number(cfg.googleLastLoadAt || 0), Number(cfg.googleLastSyncAt || 0), lastQuietFocusPullAt);
      if (now - lastCheck < 120000) return;
      lastQuietFocusPullAt = now;
      performSharedGooglePull({ quiet: true }).catch(() => {});
    };
    document.addEventListener('visibilitychange', maybeQuietCloudPull);
    window.addEventListener('pagehide', () => { if (camStream) hideCameraUI(); });
    window.addEventListener('focus', maybeQuietCloudPull);

    document.getElementById('camStage').addEventListener('click', (e) => tapCameraToFocus(e));

    document.querySelectorAll('#scanModeSeg .mode-btn').forEach(btn => {
      btn.addEventListener('click', () => setScanMode(btn.dataset.mode));
    });

    document.querySelectorAll('#formatSeg .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#formatSeg .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeFormat = btn.dataset.fmt;
        const otherWrap = document.getElementById('otherFormatWrap');
        if (otherWrap) otherWrap.classList.toggle('hidden', activeFormat !== 'Other');
        const eff = getEffectiveScanFormat();
        if (eff !== 'Auto' && eff !== 'Other') setSelectFormatValue('fFormat', eff);
      });
    });

    document.querySelectorAll('#stashFilters .chip').forEach(ch => {
      ch.addEventListener('click', () => {
        document.querySelectorAll('#stashFilters .chip').forEach(c => c.classList.remove('active'));
        ch.classList.add('active');
        activeStashFilter = ch.dataset.filter;
        const otherStashWrap = document.getElementById('stashOtherFormatWrap');
        if (otherStashWrap) otherStashWrap.classList.toggle('hidden', activeStashFilter !== 'other');
        if (activeStashFilter === 'localonly' || activeStashFilter === 'all') {
          activeDiscogsFolderFilter = null;
        }
        renderStash();
      });
    });

    document.getElementById('galleryInput').addEventListener('change', (e) => { stagePhotoFiles(e.target.files); e.target.value = ''; });
    document.getElementById('nativeCamInput').addEventListener('change', (e) => { stagePhotoFiles(e.target.files); e.target.value = ''; });
    document.getElementById('pileGalleryInput').addEventListener('change', (e) => { handlePilePhotos(e.target.files, false); e.target.value = ''; });
    document.getElementById('pileCamInput').addEventListener('change', (e) => { handlePilePhotos(e.target.files, pilePhotos.length > 0 && pilePhotos.length < MAX_PILE_PHOTOS); e.target.value = ''; });

    try { history.replaceState({ view: 'scan', modal: null }, ''); } catch (_) {}
    // Strict two-key setup gate: ALWAYS require both Gemini & Discogs before entering the app
    const geminiReady = isSetupGeminiReady();
    const discogsReady = isSetupDiscogsReady();
    if (!geminiReady || !discogsReady) {
      if (!geminiReady && !discogsReady) {
        openOnboardingWizard(0);
      } else if (!geminiReady) {
        openOnboardingWizard(2);
      } else {
        openOnboardingWizard(3);
      }
    }
  }

  init();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
})();
