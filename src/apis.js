/* softspot-shell: 2.7.4 */
(() => {
  'use strict';

  const CC = {};
  CC.APP_URL = location.origin + location.pathname;
  // Migration safety: keep legacy IndexedDB / localStorage keys unchanged so existing Stash & settings persist
  CC.CFG_KEY = 'cratecheck_cfg_v1';
  CC.CLOUD_DIRTY_KEY = 'cratecheck_cloud_dirty_v1';
  CC.DEFAULT_GOOGLE_CLIENT_ID = '409160262973-fr2ostrkem4nqpcp6p6igjqf2hjdp7fn.apps.googleusercontent.com';

  CC.MEDIA_GRADES = [
    'Not Graded',
    'Mint (M)',
    'Near Mint (NM or M-)',
    'Very Good Plus (VG+)',
    'Very Good (VG)',
    'Good Plus (G+)',
    'Good (G)',
    'Fair (F)',
    'Poor (P)'
  ];

  CC.SLEEVE_GRADES = [
    'Mint (M)',
    'Near Mint (NM or M-)',
    'Very Good Plus (VG+)',
    'Very Good (VG)',
    'Good Plus (G+)',
    'Good (G)',
    'Fair (F)',
    'Poor (P)',
    'Generic',
    'Not Graded',
    'No Cover'
  ];

  CC.PRIMARY_MEDIA_FORMATS = ['Cassette', 'CD', 'Vinyl'];
  CC.OTHER_MEDIA_FORMATS = [
    '8-Track Cartridge',
    'Reel-To-Reel',
    'MiniDisc',
    'DAT',
    'DVD',
    'VHS',
    'LaserDisc',
    'Blu-ray',
    'Betamax',
    'UMD',
    'Shellac',
    'SACD',
    'File',
    'Box Set'
  ];
  CC.ALL_MEDIA_FORMATS = [...CC.PRIMARY_MEDIA_FORMATS, ...CC.OTHER_MEDIA_FORMATS];

  CC.isPrimaryMediaFormat = (fmt) => {
    const s = String(fmt || '').trim().toLowerCase();
    return CC.PRIMARY_MEDIA_FORMATS.some(f => f.toLowerCase() === s);
  };

  // Normalize Discogs format arrays/strings into Soft Spot's canonical format names.
  // Unifies all Vinyl sizes/variants (LP, 12", 7", 10", Flexi-disc, Lathe Cut) under "Vinyl",
  // while supporting all Other Discogs media formats cleanly.
  CC.normalizeDiscogsFormat = (rawFormats) => {
    const tokens = [];
    const primaryNames = [];
    if (Array.isArray(rawFormats)) {
      rawFormats.forEach(entry => {
        if (!entry) return;
        if (typeof entry === 'string') {
          const s = entry.trim();
          if (s) { tokens.push(s); primaryNames.push(s); }
        } else if (typeof entry === 'object') {
          if (entry.name) { primaryNames.push(String(entry.name).trim()); tokens.push(String(entry.name).trim()); }
          if (Array.isArray(entry.descriptions)) entry.descriptions.forEach(d => { if (d) tokens.push(String(d).trim()); });
          if (entry.text) tokens.push(String(entry.text).trim());
        }
      });
    } else if (typeof rawFormats === 'string' && rawFormats.trim()) {
      tokens.push(rawFormats.trim());
      primaryNames.push(rawFormats.trim());
    }

    const joined = tokens.join(' | ');
    const primaryJoined = primaryNames.join(' | ');
    if (!joined) return 'Unknown';

    // Check specific non-primary / specialized optical/tape/digital formats first so SACD/DVD/LaserDisc/MiniDisc aren't misclassified
    const checkList = (txt) => {
      if (/\b8[\s-]*track\b/i.test(txt)) return '8-Track Cartridge';
      if (/\breel[\s-]*to[\s-]*reel\b/i.test(txt)) return 'Reel-To-Reel';
      if (/\bmini\s*disc\b/i.test(txt)) return 'MiniDisc';
      if (/\b(dat|digital audio tape)\b/i.test(txt)) return 'DAT';
      if (/\blaser\s*disc\b/i.test(txt)) return 'LaserDisc';
      if (/\bblu[\s-]*ray\b/i.test(txt)) return 'Blu-ray';
      if (/\bbetamax\b/i.test(txt)) return 'Betamax';
      if (/\bumd\b/i.test(txt)) return 'UMD';
      if (/\bsacd\b|\bsuper audio cd\b/i.test(txt)) return 'SACD';
      if (/\bdvd\b|\bdvd-video\b|\bdvd-audio\b/i.test(txt)) return 'DVD';
      if (/\bvhs\b/i.test(txt)) return 'VHS';
      if (/\bshellac\b/i.test(txt)) return 'Shellac';
      if (/\bcassette\b|\bmicrocassette\b/i.test(txt)) return 'Cassette';
      if (/\bvinyl\b|\bflexi[\s-]*disc\b|\blathe cut\b|\bacetate\b|\b(7|10|12)"|\b(7|10|12)\s*inch\b|\b\blp\b/i.test(txt)) return 'Vinyl';
      if (/\b(cd|cdr|cd-r|cd-rom|hdcd|cdv|dualdisc|mini cd)\b/i.test(txt)) return 'CD';
      if (/\b(file|flac|wav|mp3|alac|aiff|aac|ogg|digital)\b/i.test(txt)) return 'File';
      if (/\bbox\s*set\b/i.test(txt)) return 'Box Set';
      return '';
    };

    // Evaluate primary Discogs format entries IN ORDER (skipping container names 'Box Set' and 'All Media')
    // so e.g. a CD + DVD combo resolves to 'CD' while standalone DVD/SACD resolves to 'DVD'/'SACD'.
    const orderedPrimary = primaryNames.filter(n => n && !/^box\s*set$/i.test(n) && !/^all media$/i.test(n));
    for (const pName of orderedPrimary) {
      const hit = checkList(pName);
      if (hit) return hit;
    }
    if (orderedPrimary.length > 0) {
      return orderedPrimary[0];
    }

    const fromPrimary = checkList(primaryJoined);
    if (fromPrimary) return fromPrimary;

    const fromAll = checkList(joined);
    if (fromAll) return fromAll;

    return primaryNames[0] || 'Unknown';
  };

  CC.matchesMediaFormat = (rawFormats, targetFormat) => {
    const target = String(targetFormat || '').trim();
    if (!target || target === 'Auto' || target === 'Unknown') return true;
    const rawStr = Array.isArray(rawFormats)
      ? rawFormats.map(f => typeof f === 'string' ? f : [f?.name, ...(f?.descriptions || []), f?.text].filter(Boolean).join(' ')).join(' ')
      : String(rawFormats || '');
    if (!rawStr.trim()) return true;

    const normalized = CC.normalizeDiscogsFormat(rawFormats);
    if (target === 'Other') {
      return !CC.isPrimaryMediaFormat(normalized);
    }
    if (normalized.toLowerCase() === target.toLowerCase()) return true;

    // Secondary check for multi-format releases (e.g., CD + DVD combo pack)
    if (target === 'Cassette') return /\bcassette\b|\bmicrocassette\b/i.test(rawStr);
    if (target === 'CD') return /\b(cd|cdr|cd-r|hdcd|cdv|dualdisc)\b/i.test(rawStr) && !/\bsacd\b/i.test(rawStr);
    if (target === 'Vinyl') return /\b(vinyl|lp|12"|7"|10"|flexi[\s-]*disc|lathe cut|acetate)\b/i.test(rawStr);
    if (target === '8-Track Cartridge') return /\b8[\s-]*track\b/i.test(rawStr);
    if (target === 'Reel-To-Reel') return /\breel[\s-]*to[\s-]*reel\b/i.test(rawStr);
    if (target === 'MiniDisc') return /\bmini\s*disc\b/i.test(rawStr);
    if (target === 'DAT') return /\b(dat|digital audio tape)\b/i.test(rawStr);
    if (target === 'DVD') return /\bdvd\b/i.test(rawStr);
    if (target === 'VHS') return /\bvhs\b/i.test(rawStr);
    if (target === 'LaserDisc') return /\blaser\s*disc\b/i.test(rawStr);
    if (target === 'Blu-ray') return /\bblu[\s-]*ray\b/i.test(rawStr);
    if (target === 'Betamax') return /\bbetamax\b/i.test(rawStr);
    if (target === 'UMD') return /\bumd\b/i.test(rawStr);
    if (target === 'Shellac') return /\bshellac\b/i.test(rawStr);
    if (target === 'SACD') return /\bsacd\b|\bsuper audio cd\b/i.test(rawStr);
    if (target === 'File') return /\b(file|flac|wav|mp3|alac|aiff|aac|ogg)\b/i.test(rawStr);
    if (target === 'Box Set') return /\bbox\s*set\b/i.test(rawStr);
    return rawStr.toLowerCase().includes(target.toLowerCase());
  };

  let storedCfg = {};
  try {
    storedCfg = JSON.parse(localStorage.getItem(CC.CFG_KEY) || '{}') || {};
  } catch (_) {
    storedCfg = {};
  }

  CC.cfg = Object.assign({
    theme: 'dark',
    geminiKey: '',
    geminiModel: 'gemini-3.5-flash-lite',
    geminiPaidTier: false,
    autoPlayHighlight: true,
    autoDetective: true,
    autoGradeOnScan: false,
    autoCropPhotos: true,
    autoExtractSpineFromCover: false,
    photoQuality: 'medium',
    preferredCameraId: '',
    googleAutoSync: true,
    googleSyncSecrets: true,
    googleSyncSecretsUserSet: false,
    secretsDirty: false,
    secretsUpdatedAt: 0,
    geminiKeyVerified: false,
    discogsTokenInvalid: false,
    geminiKeyInvalid: false,
    discogsSellerEnabled: null,
    libraryDirty: false,
    googleBoundEmail: '',
    googleLastLoadAt: 0,
    googleLastSyncAt: 0,
    googleEmail: '',
    googleStorageStats: null,
    discogsLastSyncAt: 0,
    cfgUpdatedAt: 0,
    discogsToken: '',
    discogsUser: '',
    discogsFolderId: '1',
    discogsCustomFolderRule: '',
    discogsFolders: [{ id: 1, name: 'Uncategorized' }],
    discogsFields: { media: 1, sleeve: 2, notes: 3 },
    homeCountry: '',
    displayCurrency: 'USD',
    fetchVgSuggestions: false,
    threshold: 20,
    voice: false,
    showSpotify: true,
    showApple: true,
    showTidal: false,
    showYoutubeMusic: false,
    showAmazonMusic: false,
    showDeezer: true,
    showSoundCloud: false,
    showQobuz: false,
    showPandora: false,
    showLastFm: false,
    showYoutube: true
  }, storedCfg);

  // Opt-out key sync migration: default ON for fresh & upgrading configs unless user explicitly changed it
  if (storedCfg.googleSyncSecretsUserSet !== true) {
    CC.cfg.googleSyncSecrets = true;
  }

  // Migrate removed Gemini models cleanly to gemini-3.5-flash-lite
  const ALLOWED_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  if (!ALLOWED_GEMINI_MODELS.includes(String(CC.cfg.geminiModel || '').trim())) {
    CC.cfg.geminiModel = 'gemini-3.5-flash-lite';
  }
  CC.cfg.geminiPaidTier = Boolean(CC.cfg.geminiPaidTier);
  // Remove artificial pressing region bias — rely strictly on visible country clues + Variant Detective
  CC.cfg.homeCountry = '';
  // Upgrade compatibility: previously configured non-invalid Gemini keys stay verified until edited
  if (storedCfg.geminiKeyVerified === undefined && String(CC.cfg.geminiKey || '').trim() && !CC.cfg.geminiKeyInvalid) {
    CC.cfg.geminiKeyVerified = true;
  }
  CC.cfg.displayCurrency = String(CC.cfg.displayCurrency || 'USD').trim().toUpperCase();
  if (!['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'].includes(CC.cfg.displayCurrency)) {
    CC.cfg.displayCurrency = 'USD';
  }

  // Cleanly strip legacy Ollama, Spotify OAuth & removed Billing Mode / custom Client ID keys
  delete CC.cfg.aiProvider;
  delete CC.cfg.ollamaUrl;
  delete CC.cfg.ollamaModel;
  delete CC.cfg.ollamaFallback;
  delete CC.cfg.spotifyClientId;
  delete CC.cfg.spotifyAccessToken;
  delete CC.cfg.spotifyRefreshToken;
  delete CC.cfg.spotifyExpiresAt;
  delete CC.cfg.geminiTier;
  delete CC.cfg.googleClientId;
  try { localStorage.removeItem('cratecheck_gemini_usage_v1'); } catch (_) {}

  CC.persistCfg = (touchTimestamp = false) => {
    if (touchTimestamp) CC.cfg.cfgUpdatedAt = Date.now();
    localStorage.setItem(CC.CFG_KEY, JSON.stringify(CC.cfg));
  };

  CC.touchSecretsUpdatedAt = () => {
    const base = Math.max(Number(CC.cfg.secretsUpdatedAt || 0), Number(CC.cfg.cfgUpdatedAt || 0));
    CC.cfg.secretsUpdatedAt = CC.nextEditTime(base);
    return CC.cfg.secretsUpdatedAt;
  };

  // Builds a sanitized secrets snapshot for Google Cloud Sync: NEVER includes unverified or invalid keys/tokens!
  CC.buildSafeSecretsForUpload = () => {
    const gemKeyStr = String(CC.cfg.geminiKey || '').trim();
    const gemVerifiedOrCleared = (gemKeyStr === '') || (Boolean(gemKeyStr) && CC.cfg.geminiKeyVerified === true && !CC.cfg.geminiKeyInvalid);
    const dTokStr = String(CC.cfg.discogsToken || '').trim();
    const discogsVerifiedOrCleared = (dTokStr === '') || (Boolean(dTokStr) && Boolean(String(CC.cfg.discogsUser || '').trim()) && !CC.cfg.discogsTokenInvalid);

    const secrets = {};
    if (gemVerifiedOrCleared) {
      secrets.geminiKey = gemKeyStr;
    }
    if (discogsVerifiedOrCleared) {
      secrets.discogsToken = dTokStr;
      secrets.discogsUser = dTokStr ? String(CC.cfg.discogsUser || '').trim() : '';
      secrets.discogsFolderId = CC.cfg.discogsFolderId;
      secrets.discogsFolders = CC.cfg.discogsFolders;
      secrets.discogsFields = CC.cfg.discogsFields;
    }
    const hasAnyVerifiedSecret = Boolean(
      (gemKeyStr && gemVerifiedOrCleared) ||
      (dTokStr && discogsVerifiedOrCleared)
    );
    return { secrets, gemVerifiedOrCleared, discogsVerifiedOrCleared, hasAnyVerifiedSecret };
  };

  let authStateCb = () => {};
  CC.setAuthStateCallback = (fn) => {
    authStateCb = typeof fn === 'function' ? fn : (() => {});
  };

  CC.generateSyncId = () => {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
      }
    } catch (_) {}
    return 'cc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
  };

  CC.getDeviceId = () => {
    const key = 'cratecheck_device_id_v1';
    try {
      let id = localStorage.getItem(key);
      if (!id) {
        id = 'dev_' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(key, id);
      }
      return id;
    } catch (_) {
      return 'dev_local';
    }
  };

  CC.newRev = () => 'r_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);

  CC.newBatchId = () => Date.now().toString(36) + '_' + CC.getDeviceId().slice(-4) + '_' + Math.random().toString(36).slice(2, 8);

  CC.isAiReady = () => Boolean(CC.cfg.geminiKey?.trim());

  // Lightweight approximate FX-to-USD rates for currency-aware Display Currency & High-Value threshold checks
  CC.FX_TO_USD = {
    USD: 1.0,
    EUR: 1.09,
    GBP: 1.27,
    CAD: 0.72,
    AUD: 0.65,
    JPY: 0.0066,
    CHF: 1.13,
    SEK: 0.095,
    MXN: 0.050,
    BRL: 0.17,
    NZD: 0.60,
    ZAR: 0.055
  };

  CC.CURRENCY_SYMBOLS = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', CAD: 'CA$', AUD: 'A$', NZD: 'NZ$' };

  CC.getDisplayCurrency = () => {
    const c = String(CC.cfg.displayCurrency || 'USD').trim().toUpperCase();
    return CC.FX_TO_USD[c] ? c : 'USD';
  };

  CC.getCurrencySymbol = (currency = CC.getDisplayCurrency()) => {
    const code = String(currency || CC.getDisplayCurrency() || 'USD').trim().toUpperCase();
    return CC.CURRENCY_SYMBOLS[code] || code;
  };

  CC.toApproxUsd = (val, currency = 'USD') => {
    if (val === null || val === undefined || val === '' || !Number.isFinite(Number(val))) return null;
    const code = String(currency || 'USD').trim().toUpperCase();
    const rate = CC.FX_TO_USD[code];
    if (!rate) return null;
    return Number(val) * rate;
  };

  CC.convertCurrency = (val, fromCurrency = 'USD', toCurrency = null) => {
    if (val === null || val === undefined || val === '' || !Number.isFinite(Number(val))) return null;
    const fromCode = String(fromCurrency || 'USD').trim().toUpperCase();
    const toCode = String(toCurrency || CC.getDisplayCurrency()).trim().toUpperCase();
    if (fromCode === toCode) return Number(val);
    const usd = CC.toApproxUsd(val, fromCode);
    const toRate = CC.FX_TO_USD[toCode];
    if (usd === null || !toRate) return null;
    return usd / toRate;
  };

  CC.isHighValueAmount = (val, currency = 'USD') => {
    const targetCur = CC.getDisplayCurrency();
    const converted = CC.convertCurrency(val, currency, targetCur);
    if (converted === null) return false;
    return converted >= Number(CC.cfg.threshold || 20);
  };

  CC.formatMoney = (val, currency = 'USD') => {
    if (val === null || val === undefined || val === '' || !Number.isFinite(Number(val))) return '—';
    const num = Number(val);
    const code = String(currency || 'USD').trim().toUpperCase();
    const sym = CC.CURRENCY_SYMBOLS[code];
    const decimals = code === 'JPY' ? 0 : 2;
    if (sym) return `${sym}${num.toFixed(decimals)}`;
    return `${code} ${num.toFixed(decimals)}`;
  };

  CC.formatMoneyWithUsd = (val, currency = 'USD') => {
    const base = CC.formatMoney(val, currency);
    if (base === '—') return base;
    const code = String(currency || 'USD').trim().toUpperCase();
    const targetCur = CC.getDisplayCurrency();
    if (code === targetCur) return base;
    const conv = CC.convertCurrency(val, code, targetCur);
    if (conv === null) return base;
    const sym = CC.getCurrencySymbol(targetCur);
    const convStr = (targetCur === 'JPY' || conv >= 10)
      ? `${sym}${Math.round(conv)}`
      : `${sym}${conv.toFixed(2)}`;
    return `${base} (~${convStr})`;
  };

  CC.sleep = (ms, signal) => new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Cancelled', 'AbortError')); return; }
    const t = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(t);
      reject(new DOMException('Cancelled', 'AbortError'));
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });

  CC.esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  CC.safeExternalUrl = (rawUrl) => {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    try {
      const u = new URL(s, location.href);
      if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
    } catch (_) {}
    return '';
  };

  let _lastMonotonicTs = 0;
  CC.nextEditTime = (minTs = 0) => {
    const base = Math.max(Date.now(), Number(minTs || 0) + 1, _lastMonotonicTs + 1);
    _lastMonotonicTs = base;
    return base;
  };
  CC.foldText = (s) => String(s || '')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  CC.norm = (s) => CC.foldText(s).toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  CC.normFull = (s) => CC.foldText(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // 1) Exact/Edition normalizer: strips ONLY non-recording-changing edition/remaster qualifiers
  //    INCLUDING double-hyphen remasters (e.g. "Save a Prayer - 2009 - Remaster", " - Remastered 2015", " - Mono", " - Album Version")
  //    while keeping alternate-recording qualifiers ("Live", "Acoustic", "Demo", "Remix", "Radio Edit", "Single Version") distinct!
  CC.normTrackEdition = (title) => {
    let s = CC.foldText(title || '').trim();
    const editionParenRx = /[\(\[]\s*(?:\d{4}\s*(?:[-–—]\s*)?)?(?:digital\s+|hd\s+|24[\s-]*bit\s+)?(?:remaster(?:ed)?(?:\s*(?:[-–—]\s*)?\d{4})?|mono|stereo|album\s+(?:version|mix)|lp\s+version|bonus\s+track|deluxe(?:\s+edition)?|anniversary(?:\s+edition)?|reissue|original\s+(?:version|mix|album\s+version)|\d{4}\s*(?:[-–—]\s*)?(?:remaster(?:ed)?|mix|version))\s*[\)\]]/gi;
    const editionDashRx = /\s+[-–—]\s+(?:\d{4}\s*(?:[-–—]\s*)?)?(?:digital\s+|hd\s+|24[\s-]*bit\s+)?(?:remaster(?:ed)?(?:\s*(?:[-–—]\s*)?\d{4})?|mono|stereo|album\s+(?:version|mix)|lp\s+version|bonus\s+track|deluxe(?:\s+edition)?|anniversary(?:\s+edition)?|reissue|original\s+(?:version|mix|album\s+version)|\d{4}\s*(?:[-–—]\s*)?(?:remaster(?:ed)?|mix|version))\b.*$/i;
    for (let i = 0; i < 4; i++) {
      const next = s.replace(editionParenRx, ' ').replace(editionDashRx, '').trim();
      if (next === s || !next) break;
      s = next;
    }
    const cleaned = CC.normFull(s);
    return cleaned || CC.normFull(title || '');
  };

  // 2) Loose/Alt-Version normalizer: also strips alternate recording qualifiers
  //    ("Live", "Acoustic", "Unplugged", "Demo", "Remix", "Radio Edit", "Single Version", "Extended", "Club Mix", "Dub")
  CC.normTrackLoose = (title) => {
    let s = CC.foldText(title || '').replace(/\(.*?\)|\[.*?\]/g, ' ').trim();
    const looseDashRx = /\s+[-–—]\s+(?:\d{4}\s*(?:[-–—]\s*)?)?(?:digital\s+|hd\s+|24[\s-]*bit\s+)?(?:remaster(?:ed)?(?:\s*(?:[-–—]\s*)?\d{4})?|radio\s+edit|single\s+(?:version|edit|mix)|album\s+(?:version|mix)|lp\s+version|night\s+version|club\s+(?:version|mix)|dub\s+(?:version|mix)|(?:us|uk)\s+(?:version|mix|edit)|7["']?\s*(?:version|edit|mix)|12["']?\s*(?:version|edit|mix)|mono|stereo|bonus\s+track|edit|extended(?:\s+[a-z0-9'"]+){0,2}\s+(?:version|mix|edit)|extended|original\s+(?:version|mix)|deluxe(?:\s+edition)?|anniversary(?:\s+edition)?|reissue|live(?:\s+at\b.*|\s+in\b.*|\s+from\b.*|\s+version)?|acoustic(?:\s+version)?|unplugged(?:\s+version)?|demo(?:\s+version)?|(?:[a-z0-9']+\s+){0,2}remix|from\s+["'].*|\d{4}\s*(?:[-–—]\s*)?(?:remaster(?:ed)?|mix|version))\b.*$/i;
    for (let i = 0; i < 4; i++) {
      const next = s.replace(looseDashRx, '').trim();
      if (next === s || !next) break;
      s = next;
    }
    const base = CC.norm(s);
    return base || CC.norm(title || '');
  };

  // Backward-compatible alias
  CC.normTrackBase = CC.normTrackEdition;

  // Smart Target Discogs Folder Resolution (Format / Artist / Decade / Genre / Custom AI Rule)
  CC.isAutoDiscogsFolderMode = (mode) => ['auto', 'auto_artist', 'auto_decade', 'auto_genre', 'auto_custom'].includes(String(mode || ''));

  function computeDeterministicFolderName(mode, item) {
    const it = (item && typeof item === 'object') ? item : { format: String(item || '') };
    if (mode === 'auto') {
      const normFmt = CC.normalizeDiscogsFormat(it.format || '');
      return (normFmt && !/^(unknown|auto|other)$/i.test(normFmt)) ? normFmt : '';
    }
    if (mode === 'auto_artist') {
      const raw = String(it.artist || '').replace(/\s*\(\d+\)\s*$/, '').trim();
      const first = raw.split(/\s+(?:feat\.?|ft\.?|featuring)\s+/i)[0].trim();
      return (first && !/^(unknown|various|various artists)$/i.test(first)) ? first.slice(0, 60) : (first ? 'Various Artists' : '');
    }
    if (mode === 'auto_decade') {
      const m = String(it.year || '').match(/\b(19\d\d|20\d\d)\b/);
      if (!m) return '';
      const yr = Number(m[1]);
      const dec = Math.floor(yr / 10) * 10;
      return `${dec}s`;
    }
    if (mode === 'auto_genre') {
      const g = Array.isArray(it.genres) ? it.genres.find(x => String(x || '').trim()) : String(it.genre || '').trim();
      return g ? String(g).trim().slice(0, 50) : '';
    }
    return '';
  }

  function findMatchingDiscogsFolderId(mode, targetName) {
    const folders = (Array.isArray(CC.cfg.discogsFolders) ? CC.cfg.discogsFolders : []).filter(f => Number(f.id) !== 0 && Number(f.id) !== 1);
    if (!folders.length || !targetName) return '1';
    const cleanKey = (str) => CC.foldText(str || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

    if (mode === 'auto') {
      const stripPlural = (str) => str.replace(/\b(tapes|records|discs|cartridges|cassettes|cds|vinyls|dvds|vhs|blurays|blu rays|minidiscs|box sets|files)\b/g, (m) => {
        const map = { tapes: 'tape', records: 'record', discs: 'disc', cartridges: 'cartridge', cassettes: 'cassette', cds: 'cd', vinyls: 'vinyl', dvds: 'dvd', vhs: 'vhs', blurays: 'blu ray', 'blu rays': 'blu ray', minidiscs: 'minidisc', 'box sets': 'box set', files: 'file' };
        return map[m] || m;
      }).replace(/s\b/g, '').trim();

      const fmtKey = cleanKey(targetName);
      const fmtSing = stripPlural(fmtKey);
      const shortAliases = {
        '8 track cartridge': ['8 track', '8 tracks', '8track', '8tracks'],
        'reel to reel': ['reel to reel', 'reel', 'reels'],
        'vinyl': ['vinyl', 'vinyls', 'lp', 'lps', 'records'],
        'cassette': ['cassette', 'cassettes', 'tape', 'tapes'],
        'cd': ['cd', 'cds', 'compact disc', 'compact discs'],
        'dvd': ['dvd', 'dvds'],
        'vhs': ['vhs', 'vhs tapes'],
        'blu ray': ['blu ray', 'blu rays', 'bluray', 'blurays'],
        'minidisc': ['minidisc', 'minidiscs', 'mini disc', 'mini discs']
      };
      const candidates = new Set([fmtKey, fmtSing, ...(shortAliases[fmtKey] || [])].filter(Boolean));
      for (const f of folders) {
        const fk = cleanKey(f.name);
        const fs = stripPlural(fk);
        if (candidates.has(fk) || candidates.has(fs)) return String(f.id);
      }
      for (const f of folders) {
        const fk = cleanKey(f.name);
        const words = new Set(fk.split(' ').filter(Boolean));
        for (const c of candidates) {
          if (c.length >= 2 && (words.has(c) || fk.includes(c))) return String(f.id);
        }
      }
      return '1';
    }

    // Exact case-insensitive normalized match for Artist, Decade, Genre & Custom folders
    const wantKey = cleanKey(targetName);
    if (!wantKey) return '1';
    for (const f of folders) {
      if (cleanKey(f.name) === wantKey) return String(f.id);
    }
    return '1';
  }

  CC.resolveTargetDiscogsFolderId = (itemOrFormat = '', explicitFolderId = null) => {
    const rawTarget = explicitFolderId !== null && explicitFolderId !== undefined && explicitFolderId !== ''
      ? String(explicitFolderId)
      : String(CC.cfg.discogsFolderId || '1');
    if (!CC.isAutoDiscogsFolderMode(rawTarget)) return rawTarget || '1';
    if (rawTarget === 'auto_custom') return '1';
    const targetName = computeDeterministicFolderName(rawTarget, itemOrFormat);
    if (!targetName) return '1';
    return findMatchingDiscogsFolderId(rawTarget, targetName);
  };

  // Smart Auto-Folder Router: resolves or auto-creates target Discogs folder for Format / Artist / Decade / Genre / Custom AI Rule
  CC.ensureDiscogsTargetFolder = async (itemOrFormat = '', explicitFolderId = null) => {
    const rawTarget = explicitFolderId !== null && explicitFolderId !== undefined && explicitFolderId !== ''
      ? String(explicitFolderId)
      : String(CC.cfg.discogsFolderId || '1');
    if (!CC.isAutoDiscogsFolderMode(rawTarget)) {
      return { folderId: rawTarget || '1', created: false, folderName: '' };
    }

    const it = (itemOrFormat && typeof itemOrFormat === 'object') ? itemOrFormat : { format: String(itemOrFormat || '') };
    const account = (CC.cfg.discogsUser || '').trim();
    if (!account || !CC.cfg.discogsToken) {
      return { folderId: '1', created: false, folderName: 'Uncategorized' };
    }

    let desiredName = '';
    if (rawTarget === 'auto_custom') {
      const rule = String(CC.cfg.discogsCustomFolderRule || '').trim();
      if (!rule || !CC.isAiReady() || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        return { folderId: '1', created: false, folderName: 'Uncategorized' };
      }
      try {
        const existingNames = (CC.cfg.discogsFolders || [])
          .filter(f => Number(f.id) !== 0 && Number(f.id) !== 1)
          .map(f => String(f.name || '').trim())
          .filter(Boolean);
        const prompt = `Pick the best Discogs collection folder name for this item following the user's rule.
User rule: "${rule}"
Existing folders: ${JSON.stringify(existingNames)}
Item: artist="${it.artist || ''}", title="${it.title || ''}", format="${it.format || ''}", year="${it.year || ''}", genres=${JSON.stringify((it.genres || []).slice(0, 4))}, label="${it.label || ''}"
Prefer an existing folder name if it matches the rule; otherwise return a short clean new folder name (max 40 chars), or "Uncategorized" if unsure.
Return ONLY valid JSON: {"folder_name": "..."}`;
        const aiRes = await CC.callAI([{ text: prompt }], null, { retryLabel: 'Custom Folder Router', maxOutputTokens: 120 });
        desiredName = String(aiRes?.folder_name || '').trim().slice(0, 50);
      } catch (_) {
        return { folderId: '1', created: false, folderName: 'Uncategorized' };
      }
      if (!desiredName || /^uncategorized$/i.test(desiredName)) {
        return { folderId: '1', created: false, folderName: 'Uncategorized' };
      }
    } else {
      desiredName = computeDeterministicFolderName(rawTarget, it);
      if (!desiredName) {
        return { folderId: '1', created: false, folderName: 'Uncategorized' };
      }
    }

    const matchedId = findMatchingDiscogsFolderId(rawTarget, desiredName);
    if (matchedId && matchedId !== '1') {
      const existing = (CC.cfg.discogsFolders || []).find(f => String(f.id) === String(matchedId));
      return { folderId: String(matchedId), created: false, folderName: existing?.name || desiredName };
    }

    try {
      const created = await CC.discogsFetch(
        `/users/${encodeURIComponent(account)}/collection/folders`,
        {},
        'POST',
        { name: desiredName }
      );
      const newId = Number(created?.id || 0);
      if (newId > 0) {
        const newName = String(created?.name || desiredName).trim() || desiredName;
        const list = Array.isArray(CC.cfg.discogsFolders) ? CC.cfg.discogsFolders.slice() : [{ id: 1, name: 'Uncategorized' }];
        if (!list.some(f => Number(f.id) === newId)) {
          list.push({ id: newId, name: newName, count: 0 });
        }
        CC.cfg.discogsFolders = list;
        if (CC.cfg.googleSyncSecrets) {
          CC.touchSecretsUpdatedAt();
          CC.cfg.secretsDirty = true;
        }
        CC.persistCfg();
        return { folderId: String(newId), created: true, folderName: newName };
      }
    } catch (_) {
      // Fall back safely to Uncategorized ('1') without failing item save
    }
    return { folderId: '1', created: false, folderName: 'Uncategorized' };
  };

  // Backward-compatible alias
  CC.ensureDiscogsFormatFolder = CC.ensureDiscogsTargetFolder;

  function tokenSim(na, nb) {
    const ta = new Set(na.split(' ').filter(w => w.length > 1));
    const tb = new Set(nb.split(' ').filter(w => w.length > 1));
    if (!ta.size || !tb.size) return 0;
    let inter = 0;
    ta.forEach(w => { if (tb.has(w)) inter++; });
    const sub = (na && nb && (na.includes(nb) || nb.includes(na))) ? 0.25 : 0;
    return Math.min(1, inter / (ta.size + tb.size - inter) + sub);
  }

  CC.similarity = (a, b) => tokenSim(CC.norm(a), CC.norm(b));
  CC.simFull = (a, b) => tokenSim(CC.normFull(a), CC.normFull(b));

  let statusCb = () => {};
  let rateCb = () => {};
  let geminiRateCb = () => {};
  CC.setStatusCallback = (fn) => { statusCb = fn || (() => {}); };
  CC.setRateCallback = (fn) => { rateCb = fn || (() => {}); };
  CC.setGeminiRateCallback = (fn) => { geminiRateCb = fn || (() => {}); };

  // ==================== INDEXEDDB ====================
  let db = null;
  CC.openDB = () => new Promise((resolve, reject) => {
    const req = indexedDB.open('CrateCheckDB', 1);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('stash')) d.createObjectStore('stash', { keyPath: 'id', autoIncrement: true });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => { db = req.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });

  CC.idbGet = (store, key) => new Promise((res, rej) => {
    const r = db.transaction(store, 'readonly').objectStore(store).get(key);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  CC.idbPut = (store, val) => new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    let outKey;
    let reqErr = null;
    tx.oncomplete = () => res(outKey);
    tx.onerror = () => rej(reqErr || tx.error || new Error('IndexedDB put failed'));
    tx.onabort = () => rej(reqErr || tx.error || new Error('IndexedDB put aborted'));
    const r = tx.objectStore(store).put(val);
    r.onsuccess = () => { outKey = r.result; };
    r.onerror = () => { reqErr = r.error; };
  });
  CC.idbDelete = (store, key) => new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    let reqErr = null;
    tx.oncomplete = () => res();
    tx.onerror = () => rej(reqErr || tx.error || new Error('IndexedDB delete failed'));
    tx.onabort = () => rej(reqErr || tx.error || new Error('IndexedDB delete aborted'));
    const r = tx.objectStore(store).delete(key);
    r.onerror = () => { reqErr = r.error; };
  });
  CC.idbGetAll = (store) => new Promise((res, rej) => {
    const r = db.transaction(store, 'readonly').objectStore(store).getAll();
    r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error);
  });

  // Consistent single-transaction readonly snapshot helper (e.g., for Drive snapshot compaction)
  CC.idbAtomicRead = (fn) => new Promise((resolve, reject) => {
    const tx = db.transaction(['stash', 'meta'], 'readonly');
    const stashStore = tx.objectStore('stash');
    const metaStore = tx.objectStore('meta');
    let resultVal;
    let fnErr = null;
    tx.oncomplete = () => resolve(resultVal);
    tx.onerror = () => reject(fnErr || tx.error || new Error('IndexedDB read transaction failed'));
    tx.onabort = () => reject(fnErr || tx.error || new Error('IndexedDB read transaction aborted'));
    try {
      resultVal = fn({ stashStore, metaStore, tx, setResult: (v) => { resultVal = v; } });
    } catch (e) {
      fnErr = e;
      try { tx.abort(); } catch (_) {}
    }
  });

  // Atomic multi-store IndexedDB transaction helper (e.g., persist stash record + cloud outbox together)
  CC.idbAtomicWrite = (fn) => new Promise((resolve, reject) => {
    const tx = db.transaction(['stash', 'meta'], 'readwrite');
    const stashStore = tx.objectStore('stash');
    const metaStore = tx.objectStore('meta');
    let resultVal;
    let fnErr = null;
    tx.oncomplete = () => resolve(resultVal);
    tx.onerror = () => reject(fnErr || tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(fnErr || tx.error || new Error('IndexedDB transaction aborted'));
    try {
      resultVal = fn({ stashStore, metaStore, tx });
    } catch (e) {
      fnErr = e;
      try { tx.abort(); } catch (_) {}
    }
  });

  // In-process commit mutex: serializes all local IDB read-modify-write commits (NEVER held across network calls!)
  let localCommitChain = Promise.resolve();
  function withLocalCommitLock(fn) {
    const run = () => Promise.resolve().then(fn);
    const p = localCommitChain.then(run, run);
    localCommitChain = p.catch(() => {});
    return p;
  }

  // Canonical physical Discogs copy identity: normalized account + release ID + instance ID (NEVER folder ID!)
  CC.getDiscogsCopyKey = (rec) => {
    if (!rec || rec.discogs_removed) return '';
    const acct = String(rec.discogs_account || '').trim().toLowerCase();
    const relId = Number(rec.discogs_id || 0);
    const instId = Number(rec.discogs_instance_id || 0);
    if (!acct || !Number.isInteger(relId) || relId <= 0 || !Number.isInteger(instId) || instId <= 0) return '';
    return `${acct}|${relId}|${instId}`;
  };

  CC.formatDuplicateRepairSummary = (mergedCount, discogsCopyCount) => {
    if (!mergedCount) return '';
    const noun = mergedCount === 1 ? 'entry' : 'entries';
    const copyNoun = discogsCopyCount === 1 ? 'copy' : 'copies';
    return `Merged ${mergedCount} duplicate Stash ${noun}. ${discogsCopyCount} Discogs ${copyNoun} in Stash.`;
  };

  // ==================== DISCOGS SMART BURST QUEUE + TTL GET CACHE + IN-FLIGHT DEDUPE (60/MIN LIMIT) ====================
  const dQueue = [];
  let dBusy = false;
  let lastDCall = 0;
  let recentDCalls = [];
  CC.releaseDetailCache = new Map();
  const dGetCache = new Map();       // cacheKey -> { expiresAt, value }
  const dInFlightGet = new Map();    // cacheKey -> Promise
  let vgSuggestionsBlockedInSession = false;
  let vgSuggestionsBlockedToken = '';

  CC.isVgSuggestionsBlocked = () => Boolean(
    vgSuggestionsBlockedInSession &&
    vgSuggestionsBlockedToken === (CC.cfg.discogsToken || '').trim()
  );

  CC.markVgSuggestionsBlocked = () => {
    vgSuggestionsBlockedInSession = true;
    vgSuggestionsBlockedToken = (CC.cfg.discogsToken || '').trim();
  };

  CC.clearVgSuggestionsBlocked = () => {
    vgSuggestionsBlockedInSession = false;
    vgSuggestionsBlockedToken = '';
  };

  function getDiscogsCacheTtlMs(path) {
    const p = String(path || '');
    if (/^\/marketplace\/stats\//i.test(p)) return 5 * 60 * 1000;
    if (/^\/marketplace\/price_suggestions\//i.test(p)) return 5 * 60 * 1000;
    if (/^\/database\/search$/i.test(p)) return 5 * 60 * 1000;
    if (/^\/releases\/\d+$/i.test(p)) return 5 * 60 * 1000;
    if (/^\/users\/[^/]+\/collection\/releases\/\d+$/i.test(p)) return 2 * 60 * 1000;
    return 0;
  }

  function makeDiscogsCacheKey(boundUser, path, params) {
    const entries = Object.entries(params || {})
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${String(v)}`);
    return `${boundUser}|${path}?${entries.join('&')}`;
  }

  CC.invalidateDiscogsCache = (scope = 'all') => {
    if (scope === 'all') {
      dGetCache.clear();
      CC.releaseDetailCache.clear();
      return;
    }
    if (scope === 'instances') {
      for (const k of dGetCache.keys()) {
        if (k.includes('/collection/releases/')) dGetCache.delete(k);
      }
      return;
    }
    if (scope === 'collection') {
      for (const k of dGetCache.keys()) {
        if (k.includes('/collection/')) dGetCache.delete(k);
      }
      return;
    }
    if (typeof scope === 'string' && scope) {
      for (const k of dGetCache.keys()) {
        if (k.includes(scope)) dGetCache.delete(k);
      }
    }
  };

  CC.getRateCount = () => {
    const now = Date.now();
    recentDCalls = recentDCalls.filter(t => now - t < 60000);
    return recentDCalls.length;
  };

  function cloneCacheVal(v) {
    if (v === null || v === undefined || typeof v !== 'object') return v;
    if (typeof structuredClone === 'function') {
      try { return structuredClone(v); } catch (_) {}
    }
    return JSON.parse(JSON.stringify(v));
  }

  CC.discogsFetch = (path, params = {}, method = 'GET', body = null, fetchOpts = {}) => {
    const upperMethod = String(method || 'GET').toUpperCase();
    const boundToken = (CC.cfg.discogsToken || '').trim();
    const boundUser = (CC.cfg.discogsUser || '').trim().toLowerCase();
    const ttlMs = upperMethod === 'GET' ? getDiscogsCacheTtlMs(path) : 0;
    const bypassCache = Boolean(fetchOpts?.bypassCache);
    const cacheKey = (upperMethod === 'GET' && ttlMs > 0) ? makeDiscogsCacheKey(boundUser, path, params) : '';

    if (upperMethod !== 'GET') {
      // Any collection write immediately invalidates cached instance/folder lookups
      if (/\/collection\//i.test(String(path || ''))) {
        CC.invalidateDiscogsCache('collection');
      }
    } else if (cacheKey && !bypassCache) {
      const hit = dGetCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        return Promise.resolve(cloneCacheVal(hit.value));
      }
      if (hit) dGetCache.delete(cacheKey);
      const inFlight = dInFlightGet.get(cacheKey);
      if (inFlight) {
        return inFlight.then(val => cloneCacheVal(val));
      }
    }

    const p = new Promise((resolve, reject) => {
      dQueue.push({ path, params, method: upperMethod, body, boundToken, boundUser, resolve, reject });
      runDQueue();
    });

    if (cacheKey) {
      dInFlightGet.set(cacheKey, p);
      p.then(
        (val) => {
          dInFlightGet.delete(cacheKey);
          dGetCache.set(cacheKey, { expiresAt: Date.now() + ttlMs, value: cloneCacheVal(val) });
          // Bound cache size softly
          if (dGetCache.size > 400) {
            const firstKey = dGetCache.keys().next().value;
            if (firstKey) dGetCache.delete(firstKey);
          }
        },
        () => {
          dInFlightGet.delete(cacheKey);
        }
      );
      return p.then(val => cloneCacheVal(val));
    }

    return p;
  };

  async function runDQueue() {
    if (dBusy || !dQueue.length) return;
    dBusy = true;
    const job = dQueue.shift();
    try {
      const isUserScopedPath = /^\/users\/[^/]+(\/|$)/i.test(String(job.path || ''));
      const assertUserBinding = () => {
        if (isUserScopedPath && (
          (CC.cfg.discogsUser || '').trim().toLowerCase() !== job.boundUser ||
          (CC.cfg.discogsToken || '').trim() !== job.boundToken
        )) {
          throw new Error('Discogs account changed while request was queued — aborted safely');
        }
      };

      assertUserBinding();

      const now = Date.now();
      recentDCalls = recentDCalls.filter(t => now - t < 60000);
      if (recentDCalls.length >= 57) {
        const waitMs = 60600 - (now - recentDCalls[0]);
        statusCb(`Discogs 60/min ceiling reached — resuming in ${Math.ceil(waitMs / 1000)}s...`, true);
        await CC.sleep(Math.max(1000, waitMs));
      }
      const minGap = recentDCalls.length > 42 ? 950 : 160;
      const gap = Date.now() - lastDCall;
      if (gap < minGap) await CC.sleep(minGap - gap);

      // Re-verify account binding immediately before initial fetch
      assertUserBinding();

      const url = new URL('https://api.discogs.com' + job.path);
      Object.entries(job.params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v); });
      if (job.boundToken) url.searchParams.set('token', job.boundToken);

      lastDCall = Date.now();
      recentDCalls.push(lastDCall);
      rateCb(CC.getRateCount());

      const handleDiscogsHttpFailure = (status, rawTxt) => {
        const txt = String(rawTxt || '');
        const isPriceSuggestionsPath = /\/marketplace\/price_suggestions\//i.test(String(job.path || ''));
        if (isPriceSuggestionsPath && [401, 403, 404].includes(Number(status))) {
          const se = new Error('Discogs Seller Settings required for VG+ price suggestions.');
          se.status = Number(status);
          se.code = 'DISCOGS_SELLER_REQUIRED';
          return se;
        }
        const isInvalidToken = status === 401 || /invalid consumer token|you must authenticate/i.test(txt);
        if (isInvalidToken) {
          const curTok = (CC.cfg.discogsToken || '').trim();
          if (curTok && curTok === job.boundToken) {
            CC.cfg.discogsUser = '';
            CC.cfg.discogsFolders = [{ id: 1, name: 'Uncategorized' }];
            if (CC.cfg.discogsFolderId !== 'auto') CC.cfg.discogsFolderId = '1';
            CC.cfg.discogsTokenInvalid = true;
            CC.cfg.discogsSellerEnabled = null;
            CC.invalidateDiscogsCache('all');
            CC.persistCfg();
            try { authStateCb('discogs_invalid'); } catch (_) {}
          }
          const e = new Error('Invalid or revoked Discogs token — paste a valid Personal Access Token.');
          e.status = status || 401;
          e.code = 'DISCOGS_TOKEN_INVALID';
          return e;
        }
        const e = new Error(`Discogs HTTP ${status}: ${txt.slice(0, 120)}`);
        e.status = status;
        return e;
      };

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const offErr = new Error('Could not reach Discogs — you appear to be offline.');
        offErr.code = 'OFFLINE';
        throw offErr;
      }

      const fetchOpts = { method: job.method };
      if (job.body !== null && job.body !== undefined) {
        fetchOpts.headers = { 'Content-Type': 'application/json' };
        fetchOpts.body = JSON.stringify(job.body);
      }

      let res;
      try {
        res = await fetch(url.toString(), fetchOpts);
      } catch (netErr) {
        const friendly = new Error('Could not reach Discogs — check your internet connection and token.');
        friendly.code = 'DISCOGS_NETWORK';
        friendly.cause = netErr;
        throw friendly;
      }
      if (res.status === 429) {
        statusCb('Discogs rate limit hit — cooling down 60s...', true);
        await CC.sleep(60000);
        // Re-verify account binding immediately after 60s cooldown before sending retry fetch!
        assertUserBinding();
        lastDCall = Date.now();
        recentDCalls.push(lastDCall);
        rateCb(CC.getRateCount());
        let retry;
        try {
          retry = await fetch(url.toString(), fetchOpts);
        } catch (netErr) {
          const friendly = new Error('Could not reach Discogs — check your internet connection and token.');
          friendly.code = 'DISCOGS_NETWORK';
          friendly.cause = netErr;
          throw friendly;
        }
        if (retry.status === 204) {
          if (CC.cfg.discogsTokenInvalid && (CC.cfg.discogsToken || '').trim() === job.boundToken) {
            CC.cfg.discogsTokenInvalid = false; CC.persistCfg();
            try { authStateCb('discogs_valid'); } catch (_) {}
          }
          job.resolve({});
        } else if (!retry.ok) {
          const retryErrTxt = await retry.text().catch(() => '');
          throw handleDiscogsHttpFailure(retry.status, retryErrTxt);
        } else {
          if (CC.cfg.discogsTokenInvalid && (CC.cfg.discogsToken || '').trim() === job.boundToken) {
            CC.cfg.discogsTokenInvalid = false; CC.persistCfg();
            try { authStateCb('discogs_valid'); } catch (_) {}
          }
          job.resolve(await retry.json().catch(() => ({})));
        }
      } else if (res.status === 204) {
        if (CC.cfg.discogsTokenInvalid && (CC.cfg.discogsToken || '').trim() === job.boundToken) {
          CC.cfg.discogsTokenInvalid = false; CC.persistCfg();
          try { authStateCb('discogs_valid'); } catch (_) {}
        }
        job.resolve({});
      } else if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        throw handleDiscogsHttpFailure(res.status, errTxt);
      } else {
        if (CC.cfg.discogsTokenInvalid && (CC.cfg.discogsToken || '').trim() === job.boundToken) {
          CC.cfg.discogsTokenInvalid = false; CC.persistCfg();
          try { authStateCb('discogs_valid'); } catch (_) {}
        }
        job.resolve(await res.json().catch(() => ({})));
      }
    } catch (e) {
      job.reject(e);
    } finally {
      dBusy = false;
      if (dQueue.length) runDQueue();
    }
  }

  CC.getReleaseCached = async (releaseId, opts = {}) => {
    const id = Number(releaseId);
    const force = Boolean(opts?.forceRefresh);
    if (!force && CC.releaseDetailCache.has(id)) return CC.releaseDetailCache.get(id);
    const data = await CC.discogsFetch(`/releases/${id}`, {}, 'GET', null, { bypassCache: force });
    CC.releaseDetailCache.set(id, data);
    return data;
  };

  CC.findDiscogsInstances = async (releaseId, opts = {}) => {
    const { throwOnError = false, bypassCache = false } = opts || {};
    if (!CC.cfg.discogsUser || !releaseId) return [];
    try {
      const data = await CC.discogsFetch(
        `/users/${encodeURIComponent(CC.cfg.discogsUser)}/collection/releases/${releaseId}`,
        {},
        'GET',
        null,
        { bypassCache }
      );
      return Array.isArray(data?.releases) ? data.releases : [];
    } catch (err) {
      if (throwOnError) throw err;
      return [];
    }
  };

  CC.deleteDiscogsInstance = async (folderId, releaseId, instanceId) => {
    if (!CC.cfg.discogsUser || !releaseId || !instanceId) return false;
    await CC.discogsFetch(
      `/users/${encodeURIComponent(CC.cfg.discogsUser)}/collection/folders/${encodeURIComponent(folderId || '1')}/releases/${releaseId}/instances/${instanceId}`,
      {},
      'DELETE'
    );
    return true;
  };

  CC.syncDiscogsInstanceFields = async (folderId, releaseId, instanceId, mediaCond, sleeveCond, notes) => {
    if (!CC.cfg.discogsUser || !releaseId || !instanceId) {
      return { okCount: 0, failedCount: 0, errors: [] };
    }
    const f = CC.cfg.discogsFields || { media: 1, sleeve: 2, notes: 3 };
    const updates = [];
    const mediaSet = Boolean(mediaCond && mediaCond !== 'Not Graded');
    const sleeveSet = Boolean(sleeveCond && sleeveCond !== 'Not Graded');
    const isUngraded = !mediaSet;
    const noteStr = notes !== undefined && notes !== null ? String(notes) : '';

    if (f.media && mediaSet) updates.push({ id: f.media, val: mediaCond, label: 'Media Condition' });
    if (f.sleeve && sleeveSet) updates.push({ id: f.sleeve, val: sleeveCond, label: 'Sleeve Condition' });
    if (f.notes && (!isUngraded || noteStr.trim() !== '')) updates.push({ id: f.notes, val: noteStr, label: 'Notes' });

    let okCount = 0;
    let failedCount = 0;
    const errors = [];
    for (const u of updates) {
      try {
        await CC.discogsFetch(
          `/users/${encodeURIComponent(CC.cfg.discogsUser)}/collection/folders/${encodeURIComponent(folderId || '1')}/releases/${releaseId}/instances/${instanceId}/fields/${u.id}`,
          {},
          'POST',
          { value: u.val }
        );
        okCount++;
      } catch (err) {
        failedCount++;
        errors.push(`${u.label}: ${err?.message || 'Write failed'}`);
      }
    }
    return { okCount, failedCount, errors };
  };

  CC.moveDiscogsInstanceFolder = async (releaseId, instanceId, targetFolderId, opts = {}) => {
    const { expectedSourceFolderId = null, force = false } = opts || {};
    const account = (CC.cfg.discogsUser || '').trim();
    if (!account || !CC.cfg.discogsToken) throw new Error('Connect and verify your Discogs account first');
    const relId = Number(releaseId);
    const instId = Number(instanceId);
    const targetStr = String(targetFolderId);
    if (!relId || !instId) throw new Error('Missing Discogs release or instance ID');
    if (!targetStr || targetStr === '0') throw new Error('Cannot move a copy into the "All" view — choose a real Discogs folder');

    const checkAccount = () => {
      if ((CC.cfg.discogsUser || '').trim() !== account) {
        throw new Error('Discogs account changed during move — aborted safely');
      }
    };

    // 1. Confirm live current source folder & rating on Discogs
    const liveInsts = await CC.findDiscogsInstances(relId, { throwOnError: true });
    checkAccount();
    const live = liveInsts.find(r => Number(r.instance_id) === instId);
    if (!live) {
      const err = new Error(`Discogs copy #${instId} for release #${relId} was not found on @${account}`);
      err.code = 'INSTANCE_NOT_FOUND';
      throw err;
    }

    const actualFolderId = String(live.folder_id ?? '1');
    const rating = Number(live.rating || 0);

    if (actualFolderId === targetStr) {
      return { ok: true, status: 'already_in_target', releaseId: relId, instanceId: instId, fromFolderId: actualFolderId, folderId: targetStr, rating };
    }

    if (!force && expectedSourceFolderId && actualFolderId !== String(expectedSourceFolderId)) {
      return {
        ok: false,
        status: 'conflict_third_folder',
        releaseId: relId,
        instanceId: instId,
        expectedSourceFolderId: String(expectedSourceFolderId),
        actualFolderId,
        targetFolderId: targetStr,
        rating
      };
    }

    // 2. Move the existing instance in-place using Discogs' authenticated collection-instance update endpoint
    const body = { folder_id: Number(targetStr) };
    if (rating > 0) body.rating = rating;
    await CC.discogsFetch(
      `/users/${encodeURIComponent(account)}/collection/folders/${encodeURIComponent(actualFolderId)}/releases/${relId}/instances/${instId}`,
      {},
      'POST',
      body
    );
    checkAccount();

    // 3. Readback verification: confirm the same instance_id is now in targetFolderId with rating intact
    const afterInsts = await CC.findDiscogsInstances(relId, { throwOnError: true });
    checkAccount();
    const verified = afterInsts.find(r => Number(r.instance_id) === instId);
    if (!verified || String(verified.folder_id ?? '1') !== targetStr) {
      throw new Error(`Move verification failed: instance #${instId} is in folder ${verified?.folder_id ?? '?'} instead of ${targetStr}`);
    }

    return {
      ok: true,
      status: 'moved',
      releaseId: relId,
      instanceId: instId,
      fromFolderId: actualFolderId,
      folderId: targetStr,
      rating: Number(verified.rating ?? rating)
    };
  };

  CC.syncDiscogsCollectionFull = async (opts = {}) => {
    const { quiet = false } = opts || {};
    const account = (CC.cfg.discogsUser || '').trim();
    if (!account || !CC.cfg.discogsToken) {
      throw new Error('Verify your Discogs account first');
    }

    const checkAccount = () => {
      if ((CC.cfg.discogsUser || '').trim() !== account) {
        throw new Error('Discogs account switched mid-sync — aborted safely');
      }
    };

    const report = (msg) => { if (!quiet) statusCb(msg, true); };

    // 1. Fetch authenticated user's actual folder list (keep all folders except 0 = "All" view)
    report('📀 Reading Discogs folders...');
    CC.invalidateDiscogsCache('collection');
    const fRes = await CC.discogsFetch(`/users/${encodeURIComponent(account)}/collection/folders`);
    checkAccount();
    const rawFolders = Array.isArray(fRes?.folders) ? fRes.folders : [];
    const folders = rawFolders
      .filter(f => Number(f.id) !== 0)
      .map(f => ({ id: Number(f.id), name: String(f.name || `Folder ${f.id}`), count: Number(f.count || 0) }));
    if (!folders.some(f => f.id === 1)) {
      folders.unshift({ id: 1, name: 'Uncategorized', count: 0 });
    }

    // 2. Paginate ALL collection copies across folder 0 (All view) and validate completeness
    const releaseIds = new Set();
    const masterIds = new Set();
    const masterMap = {};
    const albumKeys = {};
    const copies = [];
    const seenInstanceKeys = new Set();
    const fieldIds = CC.cfg.discogsFields || { media: 1, sleeve: 2, notes: 3 };

    const pushEntry = (mapObj, key, entry) => {
      if (!key) return;
      if (!mapObj[key]) mapObj[key] = [];
      if (!mapObj[key].some(e => e.releaseId === entry.releaseId)) {
        mapObj[key].push(entry);
      }
    };

    let page = 1;
    let totalPages = 1;
    let expectedTotalItems = null;

    while (page <= totalPages) {
      checkAccount();
      report(`📀 Syncing with Discogs (page ${page}/${totalPages})...`);
      const res = await CC.discogsFetch(
        `/users/${encodeURIComponent(account)}/collection/folders/0/releases`,
        { per_page: 100, page }
      );
      checkAccount();
      if (!res || !Array.isArray(res.releases)) {
        throw new Error(`Malformed Discogs collection response on page ${page}`);
      }
      if (res.pagination) {
        totalPages = Math.max(1, Number(res.pagination.pages || 1));
        if (typeof res.pagination.items === 'number') expectedTotalItems = res.pagination.items;
      }

      for (const item of res.releases) {
        const info = item.basic_information || {};
        const relId = Number(info.id || item.id || 0);
        const instId = Number(item.instance_id || 0);
        if (!relId || !instId) continue;

        const copyKey = `${relId}:${instId}`;
        if (seenInstanceKeys.has(copyKey)) continue;
        seenInstanceKeys.add(copyKey);

        releaseIds.add(relId);
        const mId = Number(info.master_id || 0);
        const artist = (info.artists || []).map(a => String(a.name || '').replace(/\s*\(\d+\)$/, '')).join(', ').trim() || 'Unknown Artist';
        const title = String(info.title || '').trim() || 'Untitled Release';
        const formatNames = (info.formats || []).map(f => f.name).filter(Boolean);
        const primaryFmt = CC.normalizeDiscogsFormat(info.formats);
        const format = formatNames.join(', ');
        const year = info.year ? String(info.year) : '';
        const label = info.labels?.[0]?.name || '';
        const catno = info.labels?.[0]?.catno || '';
        const folderId = String(item.folder_id ?? '1');
        const thumb = info.thumb || info.cover_image || '';
        const rating = Number(item.rating || 0);

        let mediaCond = 'Not Graded';
        let sleeveCond = 'Not Graded';
        let condNote = '';
        if (Array.isArray(item.notes)) {
          for (const n of item.notes) {
            const fid = Number(n.field_id);
            const val = String(n.value || '').trim();
            if (!val) continue;
            if (fid === Number(fieldIds.media)) mediaCond = val;
            else if (fid === Number(fieldIds.sleeve)) sleeveCond = val;
            else if (fid === Number(fieldIds.notes)) condNote = val;
          }
        }

        copies.push({
          discogs_account: account,
          discogs_id: relId,
          discogs_instance_id: instId,
          discogs_folder_id: folderId,
          master_id: mId || null,
          artist,
          title,
          format: primaryFmt,
          year,
          label,
          catno,
          genres: [...(info.genres || []), ...(info.styles || [])],
          discogs_thumb: thumb,
          discogs_url: `https://www.discogs.com/release/${relId}`,
          rating,
          media_condition: mediaCond,
          sleeve_condition: sleeveCond,
          condition_note: condNote,
          date_added: item.date_added ? Date.parse(item.date_added) || Date.now() : Date.now()
        });

        const entry = { releaseId: relId, artist, title, format, year };
        if (mId > 0) {
          masterIds.add(mId);
          pushEntry(masterMap, String(mId), entry);
        }
        const na = CC.norm(artist);
        const nt = CC.norm(title);
        if (na && nt) {
          pushEntry(albumKeys, `${na}|${nt}`, entry);
        }
      }
      page++;
    }

    const complete = expectedTotalItems === null || copies.length >= expectedTotalItems || (page > totalPages && expectedTotalItems === 0);
    if (!complete) {
      throw new Error(`Incomplete Discogs collection read (received ${copies.length} of ${expectedTotalItems} items) — existing rows kept untouched`);
    }

    const syncedAt = Date.now();
    const collectionIndex = {
      username: account,
      syncedAt,
      totalItems: copies.length,
      releaseIds: Array.from(releaseIds),
      masterIds: Array.from(masterIds),
      masterMap,
      albumKeys
    };

    return {
      complete: true,
      account,
      syncedAt,
      folders,
      copies,
      collectionIndex
    };
  };

  // Pure geometry helpers (shared by app.js and automated tests)
  CC.computeSquareFitRect = (srcW, srcH, size = 1600) => {
    const w = Math.max(1, Number(srcW) || 1);
    const h = Math.max(1, Number(srcH) || 1);
    const s = Math.max(1, Math.round(Number(size) || 1600));
    const scale = Math.min(s / w, s / h);
    const drawW = Math.max(1, Math.round(w * scale));
    const drawH = Math.max(1, Math.round(h * scale));
    const dx = Math.floor((s - drawW) / 2);
    const dy = Math.floor((s - drawH) / 2);
    return { size: s, drawW, drawH, dx, dy };
  };

  CC.resolveSpineTransform = (srcW, srcH, rotationHint = '', opts = {}) => {
    const { exactAngle = false } = opts || {};
    const w = Math.max(1, Number(srcW) || 1);
    const h = Math.max(1, Number(srcH) || 1);
    const hint = String(rotationHint ?? '').trim().toLowerCase();
    let angleDeg = 0;
    if (hint === '90cw' || hint === '90') angleDeg = 90;
    else if (hint === '90ccw' || hint === '270' || hint === '-90') angleDeg = 270;
    else if (hint === '180') angleDeg = 180;
    else if (hint === '0') angleDeg = exactAngle ? 0 : (h > w ? 90 : 0);
    else angleDeg = h > w ? 90 : 0;
    if (!exactAngle && h > w && (angleDeg === 0 || angleDeg === 180)) angleDeg = 90;
    return { angleDeg, swapDims: angleDeg === 90 || angleDeg === 270 };
  };

  // Reconcile a complete Discogs collection read into local Stash by (discogs_account, discogs_id, discogs_instance_id)
  // Automatically repairs verified duplicates, preserves local edits/photos/notes, and makes ZERO Discogs writes!
  CC.reconcileDiscogsCollectionIntoStash = async (syncResult, opts = {}) => {
    const { confirmMissingOnline = true } = opts || {};
    if (!syncResult || syncResult.complete !== true || !syncResult.account) {
      throw new Error('Incomplete Discogs sync result — local Stash left untouched');
    }
    const account = String(syncResult.account).trim();
    const acctLower = account.toLowerCase();
    const syncedAt = Number(syncResult.syncedAt || Date.now());
    const copies = Array.isArray(syncResult.copies) ? syncResult.copies : [];

    const copyKey = (relId, instId) => `${Number(relId)}:${Number(instId)}`;
    const remoteByKey = new Map();
    const remoteByRel = new Map();
    copies.forEach(c => {
      const k = copyKey(c.discogs_id, c.discogs_instance_id);
      remoteByKey.set(k, c);
      const rk = Number(c.discogs_id);
      if (!remoteByRel.has(rk)) remoteByRel.set(rk, []);
      remoteByRel.get(rk).push(c);
    });

    const belongsToAccount = (row) => {
      if (!row.discogs_account) return true;
      return String(row.discogs_account).trim().toLowerCase() === acctLower;
    };

    // Phase 1 (Network ONLY, outside commit lock): confirm any missing previously-linked copies live on Discogs
    const preStash = await CC.idbGetAll('stash');
    const liveMissingCheck = new Map(); // `${relId}:${instId||'none'}` -> { status: 'missing'|'present'|'error', folderId? }
    if (confirmMissingOnline) {
      const checkedKeys = new Set();
      for (const row of preStash) {
        if (!row.synced_to_discogs || !row.discogs_id || !belongsToAccount(row)) continue;
        if (row.discogs_instance_id && remoteByKey.has(copyKey(row.discogs_id, row.discogs_instance_id))) continue;
        if (!row.discogs_instance_id && (remoteByRel.get(Number(row.discogs_id)) || []).length > 0) continue;
        const ck = `${Number(row.discogs_id)}:${row.discogs_instance_id ? Number(row.discogs_instance_id) : 'none'}`;
        if (checkedKeys.has(ck)) continue;
        checkedKeys.add(ck);
        try {
          const liveInsts = await CC.findDiscogsInstances(row.discogs_id, { throwOnError: true });
          if (row.discogs_instance_id) {
            const stillThere = liveInsts.find(r => Number(r.instance_id) === Number(row.discogs_instance_id));
            if (stillThere) {
              liveMissingCheck.set(ck, { status: 'present', folderId: String(stillThere.folder_id ?? '1') });
            } else {
              liveMissingCheck.set(ck, { status: 'missing' });
            }
          } else {
            liveMissingCheck.set(ck, { status: liveInsts.length === 0 ? 'missing' : 'present' });
          }
        } catch (_) {
          liveMissingCheck.set(ck, { status: 'error' });
        }
      }
    }

    // Phase 2 (Single Atomic Read+Write Transaction inside commit lock against LATEST local IndexedDB state!)
    return withLocalCommitLock(async () => {
      let addedCount = 0;
      let movedCount = 0;
      let updatedCount = 0;
      let removedCount = 0;
      let ambiguousCount = 0;
      let mergedDuplicateCount = 0;
      let discogsCopyCount = 0;
      let nextQueueLen = null;

      await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
        const allReq = stashStore.getAll();
        allReq.onsuccess = () => {
          const rawLocalStash = Array.isArray(allReq.result) ? allReq.result : [];
          readMetaInTx(metaStore, [SYNC_ID_ALIASES_KEY, CLOUD_OUTBOX_KEY], (m) => {
            const existingAliases = m[SYNC_ID_ALIASES_KEY] || {};
            const liveQBefore = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue.slice() : [];

            const preNormalized = rawLocalStash.map(it => (it.sync_id ? it : { ...it, sync_id: CC.generateSyncId() }));

            // Step A: Automatically merge any existing verified duplicates by (discogs_account, discogs_id, discogs_instance_id)
            const repair = CC.dedupeAndMergeStashRecords(preNormalized, existingAliases);
            const localStash = repair.records;
            const mergedAliases = repair.aliases;
            const localIdsToDelete = [...repair.duplicateLocalIdsToDelete];
            const repairedSyncIds = new Set(repair.repairedSurvivors.map(r => r.sync_id));
            mergedDuplicateCount = repair.mergedDuplicateCount;

            const claimedRemoteKeys = new Set();
            const matchedLocalIds = new Set();
            const toPutBySync = new Map();
            repair.repairedSurvivors.forEach(s => toPutBySync.set(s.sync_id, s));

            // Pass 1: Exact match by (discogs_account, discogs_id, discogs_instance_id) — excluding folder ID!
            for (const row of localStash) {
              if (!row.discogs_id || !row.discogs_instance_id || !belongsToAccount(row)) continue;
              const k = copyKey(row.discogs_id, row.discogs_instance_id);
              const rem = remoteByKey.get(k);
              if (!rem) continue;

              claimedRemoteKeys.add(k);
              if (row.id !== undefined) matchedLocalIds.add(row.id);

              const prevFolder = String(row.discogs_folder_id || '');
              const nextFolder = String(rem.discogs_folder_id || '1');
              const changedFolder = prevFolder !== nextFolder;
              const changedFields = [];
              const next = { ...row };

              if (next.discogs_account !== account) { next.discogs_account = account; changedFields.push('discogs_account'); }
              if (String(next.discogs_folder_id || '') !== nextFolder) { next.discogs_folder_id = nextFolder; changedFields.push('discogs_folder_id'); }
              if (!next.synced_to_discogs) { next.synced_to_discogs = true; changedFields.push('synced_to_discogs'); }
              if (next.discogs_removed) { next.discogs_removed = false; next.discogs_removed_at = null; changedFields.push('discogs_removed', 'discogs_removed_at'); }
              if (next.discogs_link_ambiguous) { next.discogs_link_ambiguous = false; next.discogs_ambiguous_candidates = null; changedFields.push('discogs_link_ambiguous'); }
              if (Number(next.rating || 0) !== Number(rem.rating || 0)) { next.rating = Number(rem.rating || 0); changedFields.push('rating'); }
              if (!next.master_id && rem.master_id) { next.master_id = rem.master_id; changedFields.push('master_id'); }
              if (!next.discogs_thumb && rem.discogs_thumb) { next.discogs_thumb = rem.discogs_thumb; changedFields.push('discogs_thumb'); }
              if (!next.thumb_data_url && rem.discogs_thumb) { next.thumb_data_url = rem.discogs_thumb; changedFields.push('thumb_data_url'); }
              if ((!next.media_condition || next.media_condition === 'Not Graded') && rem.media_condition && rem.media_condition !== 'Not Graded') {
                next.media_condition = rem.media_condition;
                changedFields.push('media_condition');
              }
              if ((!next.sleeve_condition || next.sleeve_condition === 'Not Graded') && rem.sleeve_condition && rem.sleeve_condition !== 'Not Graded') {
                next.sleeve_condition = rem.sleeve_condition;
                changedFields.push('sleeve_condition');
              }
              if (!next.condition_note && rem.condition_note) {
                next.condition_note = rem.condition_note;
                changedFields.push('condition_note');
              }
              if (next.pending_folder_move && String(next.pending_folder_move.targetFolderId) === nextFolder) {
                next.pending_folder_move = null;
                changedFields.push('pending_folder_move');
              }

              if (changedFields.length > 0) {
                next.discogs_folder_verified_at = syncedAt;
                changedFields.push('discogs_folder_verified_at');
                const stamped = CC.stampStashRevision(next, row, changedFields);
                toPutBySync.set(stamped.sync_id, stamped);
                if (changedFolder) movedCount++;
                else updatedCount++;
              } else if (repairedSyncIds.has(row.sync_id)) {
                toPutBySync.set(row.sync_id, row);
              }
            }

            // Pass 2: Legacy release-only local rows (synced_to_discogs without discogs_instance_id)
            const ambiguousRelIds = new Set();
            for (const row of localStash) {
              if (row.id !== undefined && matchedLocalIds.has(row.id)) continue;
              if (!row.synced_to_discogs || !row.discogs_id || row.discogs_instance_id || !belongsToAccount(row)) continue;

              const unclaimed = (remoteByRel.get(Number(row.discogs_id)) || [])
                .filter(c => !claimedRemoteKeys.has(copyKey(c.discogs_id, c.discogs_instance_id)));

              if (unclaimed.length === 1) {
                const rem = unclaimed[0];
                const k = copyKey(rem.discogs_id, rem.discogs_instance_id);
                claimedRemoteKeys.add(k);
                if (row.id !== undefined) matchedLocalIds.add(row.id);
                const prevFolder = String(row.discogs_folder_id || '');
                const nextFolder = String(rem.discogs_folder_id || '1');
                const next = {
                  ...row,
                  discogs_account: account,
                  discogs_instance_id: rem.discogs_instance_id,
                  discogs_folder_id: nextFolder,
                  discogs_folder_verified_at: syncedAt,
                  synced_to_discogs: true,
                  discogs_removed: false,
                  discogs_removed_at: null,
                  discogs_link_ambiguous: false,
                  discogs_ambiguous_candidates: null,
                  rating: Number(rem.rating || row.rating || 0)
                };
                const stamped = CC.stampStashRevision(next, row, [
                  'discogs_account', 'discogs_instance_id', 'discogs_folder_id',
                  'discogs_folder_verified_at', 'synced_to_discogs', 'discogs_removed',
                  'discogs_removed_at', 'discogs_link_ambiguous', 'rating'
                ]);
                toPutBySync.set(stamped.sync_id, stamped);
                if (prevFolder && prevFolder !== nextFolder) movedCount++;
                else updatedCount++;
              } else if (unclaimed.length > 1) {
                if (row.id !== undefined) matchedLocalIds.add(row.id);
                ambiguousRelIds.add(Number(row.discogs_id));
                const candidates = unclaimed.map(c => ({
                  instance_id: c.discogs_instance_id,
                  folder_id: String(c.discogs_folder_id || '1'),
                  rating: Number(c.rating || 0)
                }));
                const next = {
                  ...row,
                  discogs_account: account,
                  discogs_link_ambiguous: true,
                  discogs_ambiguous_candidates: candidates
                };
                const stamped = CC.stampStashRevision(next, row, ['discogs_account', 'discogs_link_ambiguous']);
                toPutBySync.set(stamped.sync_id, stamped);
                ambiguousCount++;
              }
            }

            // Pass 3: New Discogs copies -> create distinct Stash rows
            for (const rem of copies) {
              const k = copyKey(rem.discogs_id, rem.discogs_instance_id);
              if (claimedRemoteKeys.has(k)) continue;
              if (ambiguousRelIds.has(Number(rem.discogs_id))) continue;

              const fresh = CC.stampStashRevision({
                sync_id: CC.generateSyncId(),
                discogs_account: account,
                discogs_id: rem.discogs_id,
                discogs_instance_id: rem.discogs_instance_id,
                discogs_folder_id: String(rem.discogs_folder_id || '1'),
                discogs_folder_verified_at: syncedAt,
                master_id: rem.master_id || null,
                title: rem.title,
                artist: rem.artist,
                catno: rem.catno || '',
                format: rem.format || 'Vinyl',
                year: rem.year || '',
                label: rem.label || '',
                country: '',
                genres: rem.genres || [],
                media_condition: rem.media_condition || 'Not Graded',
                sleeve_condition: rem.sleeve_condition || 'Not Graded',
                condition_note: rem.condition_note || '',
                rating: Number(rem.rating || 0),
                thumbs: [],
                thumb_data_url: rem.discogs_thumb || '',
                spine_thumb_url: '',
                spine_source_url: '',
                spine_flipped: false,
                discogs_thumb: rem.discogs_thumb || '',
                discogs_url: rem.discogs_url || `https://www.discogs.com/release/${rem.discogs_id}`,
                synced_to_discogs: true,
                discogs_removed: false,
                discogs_removed_at: null,
                pending_discogs_sync: false,
                pending_field_sync: false,
                pending_delete_old: null,
                is_high_value: false,
                is_scarce: false,
                is_signed: false,
                est_price: null,
                est_currency: 'USD',
                est_usd: null,
                lowest_price: null,
                lowest_currency: 'USD',
                vg_plus_price: null,
                vg_plus_currency: 'USD',
                num_for_sale: null,
                have: 0,
                want: 0,
                tracklist: [],
                pressing_notes: '',
                discogs_details_synced_at: 0,
                taste_score: null,
                taste_verdict: null,
                taste_summary: '',
                context_note: '',
                notable_songs: [],
                litmus_track: '',
                litmus_artist: '',
                created_at: rem.date_added || syncedAt,
                updated_at: syncedAt
              }, null);
              toPutBySync.set(fresh.sync_id, fresh);
              addedCount++;
            }

            // Pass 4: Missing previously-linked copies of the SAME account -> use pre-checked live result
            for (const row of localStash) {
              if (row.id !== undefined && matchedLocalIds.has(row.id)) continue;
              if (!row.synced_to_discogs || !row.discogs_id || !belongsToAccount(row)) continue;

              const ck = `${Number(row.discogs_id)}:${row.discogs_instance_id ? Number(row.discogs_instance_id) : 'none'}`;
              let confirmedMissing = !confirmMissingOnline;
              if (confirmMissingOnline) {
                const chk = liveMissingCheck.get(ck);
                if (chk?.status === 'present' && chk.folderId) {
                  const nextFolder = chk.folderId;
                  const next = {
                    ...row,
                    discogs_account: account,
                    discogs_folder_id: nextFolder,
                    discogs_folder_verified_at: syncedAt,
                    discogs_removed: false,
                    discogs_removed_at: null
                  };
                  const stamped = CC.stampStashRevision(next, row, ['discogs_account', 'discogs_folder_id', 'discogs_folder_verified_at', 'discogs_removed', 'discogs_removed_at']);
                  toPutBySync.set(stamped.sync_id, stamped);
                  if (String(row.discogs_folder_id || '') !== nextFolder) movedCount++;
                  continue;
                }
                confirmedMissing = chk?.status === 'missing';
              }

              if (confirmedMissing) {
                const next = {
                  ...row,
                  discogs_account: account,
                  synced_to_discogs: false,
                  discogs_removed: true,
                  discogs_removed_at: syncedAt,
                  discogs_folder_verified_at: syncedAt,
                  discogs_instance_id: null,
                  discogs_folder_id: null,
                  pending_folder_move: null
                };
                const stamped = CC.stampStashRevision(next, row, [
                  'discogs_account', 'synced_to_discogs', 'discogs_removed', 'discogs_removed_at',
                  'discogs_folder_verified_at', 'discogs_instance_id', 'discogs_folder_id', 'pending_folder_move'
                ]);
                toPutBySync.set(stamped.sync_id, stamped);
                removedCount++;
              }
            }

            const toPut = Array.from(toPutBySync.values());
            const ops = [];
            for (const [retiredSid, entry] of Object.entries(repair.newAliases)) {
              ops.push({
                type: 'retire_sync_id',
                retired_sync_id: retiredSid,
                target_sync_id: entry.targetSyncId,
                copy_key: entry.copyKey,
                retired_at: entry.retiredAt,
                rev: entry.rev
              });
            }
            toPut.forEach(rec => {
              const c = { ...rec };
              delete c.id;
              ops.push({ type: 'upsert_stash', sync_id: rec.sync_id, record: c });
            });
            if (syncResult.collectionIndex) {
              ops.push({ type: 'discogs_index', index: syncResult.collectionIndex });
            }

            const delIdSet = new Set(localIdsToDelete);
            for (const delId of localIdsToDelete) stashStore.delete(delId);
            for (const rec of toPut) stashStore.put(rec);
            if (Object.keys(repair.newAliases).length > 0) {
              metaStore.put({ key: SYNC_ID_ALIASES_KEY, value: mergedAliases });
            }
            if (syncResult.collectionIndex) {
              metaStore.put({ key: 'discogs_collection_index', value: syncResult.collectionIndex });
            }
            if (ops.length > 0) {
              liveQBefore.push({
                batchId: CC.newBatchId(),
                accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
                createdAt: syncedAt,
                deviceId: CC.getDeviceId(),
                status: 'queued',
                ops
              });
              metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: liveQBefore } });
              nextQueueLen = liveQBefore.length;
            }

            // Compute final Discogs copy count from the merged in-tx state
            const finalBySid = new Map();
            localStash.forEach(r => { if (r.id === undefined || !delIdSet.has(r.id)) finalBySid.set(r.sync_id, r); });
            toPut.forEach(r => finalBySid.set(r.sync_id, r));
            discogsCopyCount = Array.from(finalBySid.values())
              .filter(x => x.synced_to_discogs && !x.discogs_removed && x.discogs_id && x.discogs_instance_id).length;
          });
        };
      });

      if (nextQueueLen !== null) CC.setPendingCloudChanges(nextQueueLen);

      CC.cfg.discogsFolders = syncResult.folders;
      CC.cfg.discogsLastSyncAt = syncedAt;
      if (String(CC.cfg.discogsFolderId) !== 'auto' && !syncResult.folders.some(f => String(f.id) === String(CC.cfg.discogsFolderId))) {
        CC.cfg.discogsFolderId = '1';
      }
      CC.persistCfg();

      return {
        account,
        folders: syncResult.folders,
        collectionIndex: syncResult.collectionIndex,
        addedCount,
        movedCount,
        updatedCount,
        removedCount,
        ambiguousCount,
        mergedDuplicateCount,
        discogsCopyCount,
        repairSummary: CC.formatDuplicateRepairSummary(mergedDuplicateCount, discogsCopyCount),
        totalCopies: copies.length,
        syncedAt
      };
    });
  };

  CC.syncDiscogsCollectionIndex = async () => {
    const res = await CC.syncDiscogsCollectionFull();
    return res.collectionIndex;
  };

  // ==================== DISCOGS RELEASE DETAIL HYDRATION & DELETE-FROM-BOTH ====================
  let discogsEnrichCancelled = false;
  let discogsEnrichRunning = false;

  CC.cancelDiscogsEnrich = () => {
    discogsEnrichCancelled = true;
  };
  CC.isDiscogsEnrichRunning = () => Boolean(discogsEnrichRunning);

  function cleanDiscogsArtistsArr(arr) {
    return (Array.isArray(arr) ? arr : [])
      .map(a => String(a?.name || '').replace(/\s*\(\d+\)$/, '').trim())
      .filter(Boolean)
      .join(', ');
  }

  function buildDiscogsPressingNotes(release) {
    if (!release) return '';
    const notesParts = [];
    if (Array.isArray(release.formats) && release.formats.length) {
      notesParts.push('Format: ' + release.formats.map(f => [f.name, ...(f.descriptions || []), f.text || ''].filter(Boolean).join(', ')).join(' | '));
    }
    if (release.notes) notesParts.push('\nNotes:\n' + release.notes);
    if (Array.isArray(release.identifiers) && release.identifiers.length) {
      notesParts.push('\nIdentifiers:\n' + release.identifiers.map(x => `• ${x.type}${x.description ? ` (${x.description})` : ''}: ${x.value}`).join('\n'));
    }
    if (Array.isArray(release.companies) && release.companies.length) {
      notesParts.push('\nCompanies:\n' + release.companies.map(c => `• ${c.entity_type_name}: ${c.name}`).join('\n'));
    }
    return notesParts.join('\n').trim();
  }

  // Fetch Discogs release metadata, tracklist & marketplace values.
  // When bulkMode === true (default for bulk sync): 1-call mode reads lowest_price & num_for_sale directly from GET /releases/{id}!
  // When bulkMode === false (single scan / manual refresh): also fetches /marketplace/stats/{id} and optional VG+ suggestions.
  CC.hydrateDiscogsReleaseDetails = async (releaseId, opts = {}) => {
    const id = Number(releaseId || 0);
    if (!id) throw new Error('Invalid Discogs release ID');
    const { forceRefresh = false, bulkMode = false } = opts || {};

    if (forceRefresh) CC.releaseDetailCache.delete(id);
    const release = await CC.getReleaseCached(id, { forceRefresh });

    let statsOk = false;
    let stats = null;
    let suggestionsOk = false;
    let suggestions = null;
    let vgBlockedNotice = false;

    if (bulkMode) {
      // 1-call bulk mode: skip /marketplace/stats & /marketplace/price_suggestions completely!
      statsOk = true;
    } else {
      try {
        const sRes = await CC.discogsFetch(`/marketplace/stats/${id}`, {}, 'GET', null, { bypassCache: forceRefresh });
        if (sRes && typeof sRes === 'object') {
          stats = sRes;
          statsOk = true;
        }
      } catch (_) {
        statsOk = false;
        stats = null;
      }

      if (CC.cfg.fetchVgSuggestions === true && !CC.isVgSuggestionsBlocked()) {
        try {
          const sugRes = await CC.discogsFetch(`/marketplace/price_suggestions/${id}`, {}, 'GET', null, { bypassCache: forceRefresh });
          if (sugRes && typeof sugRes === 'object') {
            suggestions = sugRes;
            suggestionsOk = true;
          }
        } catch (sugErr) {
          if (sugErr && [401, 403, 404].includes(Number(sugErr.status))) {
            CC.markVgSuggestionsBlocked();
            vgBlockedNotice = true;
          }
          suggestionsOk = false;
          suggestions = null;
        }
      }
    }

    const tracklist = (release.tracklist || [])
      .filter(t => t && t.type_ !== 'heading' && String(t.title || '').trim())
      .map(t => ({
        pos: t.position || '',
        artist: cleanDiscogsArtistsArr(t.artists),
        title: String(t.title || '').trim()
      }));

    const lowestPrice = bulkMode
      ? (release.lowest_price ?? null)
      : (statsOk ? (stats?.lowest_price?.value ?? release.lowest_price ?? null) : null);
    const lowestCurrency = bulkMode
      ? 'USD'
      : (statsOk ? (stats?.lowest_price?.currency || 'USD') : 'USD');
    const numForSale = bulkMode
      ? (release.num_for_sale ?? 0)
      : (statsOk ? (stats?.num_for_sale ?? release.num_for_sale ?? 0) : null);
    const vgPlusPrice = suggestionsOk ? (suggestions?.['Very Good Plus (VG+)']?.value ?? null) : null;
    const vgPlusCurrency = suggestionsOk ? (suggestions?.['Very Good Plus (VG+)']?.currency || lowestCurrency || 'USD') : 'USD';
    const estPrice = statsOk ? (vgPlusPrice ?? lowestPrice) : null;
    const estCurrency = statsOk ? (vgPlusPrice !== null ? vgPlusCurrency : lowestCurrency) : 'USD';
    const estUsd = statsOk ? CC.toApproxUsd(estPrice, estCurrency) : null;
    const have = Number(release.community?.have ?? 0);
    const want = Number(release.community?.want ?? 0);
    const isHighValue = statsOk ? CC.isHighValueAmount(estPrice, estCurrency) : false;
    const isScarce = statsOk ? (numForSale === 0 && (want >= 10 || (want > have && want >= 5))) : false;

    return {
      discogs_id: id,
      master_id: Number(release.master_id || 0) || null,
      title: String(release.title || '').trim(),
      artist: cleanDiscogsArtistsArr(release.artists),
      catno: release.labels?.[0]?.catno || '',
      label: release.labels?.[0]?.name || '',
      format: CC.normalizeDiscogsFormat(release.formats),
      year: release.year ? String(release.year) : '',
      country: release.country || '',
      genres: [...(release.genres || []), ...(release.styles || [])],
      tracklist,
      pressing_notes: buildDiscogsPressingNotes(release),
      discogs_thumb: release.thumb || release.images?.[0]?.uri150 || '',
      discogs_url: release.uri || `https://www.discogs.com/release/${id}`,
      stats_ok: statsOk,
      suggestions_ok: suggestionsOk,
      vg_blocked_notice: vgBlockedNotice,
      lowest_price: lowestPrice,
      lowest_currency: lowestCurrency,
      vg_plus_price: vgPlusPrice,
      vg_plus_currency: vgPlusCurrency,
      est_price: estPrice,
      est_currency: estCurrency,
      est_usd: estUsd,
      num_for_sale: numForSale,
      have,
      want,
      is_high_value: isHighValue,
      is_scarce: isScarce,
      discogs_details_synced_at: Date.now()
    };
  };

  function needsDiscogsDetailHydration(it) {
    if (!it || !Number(it.discogs_id || 0)) return false;
    if (Number(it.discogs_details_synced_at || 0) > 0) return false;
    return true;
  }

  // Hydrate missing tracklists, pressing notes, country, and marketplace values for Discogs-linked Stash items.
  // Uses 1-call bulkMode by default (skipping /marketplace/stats & /price_suggestions during bulk sync);
  // single-item manual refresh passes bulkMode: false for full marketplace stats + optional VG+ suggestions.
  CC.enrichSyncedDiscogsStashItems = async (opts = {}) => {
    const {
      stashIds = null,
      releaseIds = null,
      forceRefresh = false,
      bulkMode = true,
      quiet = false,
      onItemUpdated = null
    } = opts || {};

    if (!CC.cfg.discogsToken) {
      return { hydratedReleases: 0, updatedRows: 0, failedReleases: 0, statsFailedReleases: 0, cancelled: false, totalTargets: 0, vgBlockedNotice: false };
    }

    const stashIdSet = Array.isArray(stashIds) ? new Set(stashIds.map(Number)) : null;
    const relIdSet = Array.isArray(releaseIds) ? new Set(releaseIds.map(Number)) : null;
    const allBefore = await CC.idbGetAll('stash');

    const targetRelIds = [];
    const seenRel = new Set();
    for (const it of allBefore) {
      const rid = Number(it.discogs_id || 0);
      if (!rid) continue;
      if (stashIdSet && !stashIdSet.has(Number(it.id))) continue;
      if (relIdSet && !relIdSet.has(rid)) continue;
      if (!forceRefresh && !needsDiscogsDetailHydration(it)) continue;
      if (!seenRel.has(rid)) {
        seenRel.add(rid);
        targetRelIds.push(rid);
      }
    }

    if (!targetRelIds.length) {
      return { hydratedReleases: 0, updatedRows: 0, failedReleases: 0, statsFailedReleases: 0, cancelled: false, totalTargets: 0, vgBlockedNotice: false };
    }

    discogsEnrichCancelled = false;
    discogsEnrichRunning = true;
    let hydratedReleases = 0;
    let updatedRows = 0;
    let failedReleases = 0;
    let statsFailedReleases = 0;
    let vgBlockedNotice = false;
    const runOutboxOpsBySync = new Map();

    try {
      for (let i = 0; i < targetRelIds.length; i++) {
        if (discogsEnrichCancelled) break;
        const rid = targetRelIds[i];
        if (!quiet) {
          statusCb(
            `🎵 Loading Discogs tracklists & values (${i + 1}/${targetRelIds.length}) · Discogs API ${CC.getRateCount()}/58...`,
            true,
            { cancellable: true }
          );
        }

        let details = null;
        try {
          details = await CC.hydrateDiscogsReleaseDetails(rid, { forceRefresh, bulkMode });
        } catch (_) {
          failedReleases++;
          continue;
        }
        if (discogsEnrichCancelled) break;
        if (!details.stats_ok) statsFailedReleases++;
        if (details.vg_blocked_notice) vgBlockedNotice = true;

        // Atomically apply hydrated fields to ALL Stash rows matching this releaseId,
        // strictly preserving local photos, spine, grades, notes, taste, folder, AND last-known prices when stats_ok === false!
        const appliedCount = await withLocalCommitLock(async () => {
          const curStash = await CC.idbGetAll('stash');
          const matching = curStash.filter(x => {
            if (Number(x.discogs_id || 0) !== rid) return false;
            if (stashIdSet && !stashIdSet.has(Number(x.id))) return false;
            return true;
          });
          if (!matching.length) return 0;

          const toPut = [];
          for (const row of matching) {
            const next = { ...row };
            const changed = [];
            const applyIfVal = (field, val, onlyIfEmpty = false) => {
              if (val === undefined) return;
              if (onlyIfEmpty && next[field]) return;
              if (JSON.stringify(next[field]) !== JSON.stringify(val)) {
                next[field] = val;
                changed.push(field);
              }
            };

            applyIfVal('tracklist', details.tracklist, false);
            applyIfVal('pressing_notes', details.pressing_notes, false);
            applyIfVal('country', details.country, !details.country);
            if (details.year) applyIfVal('year', details.year, true);
            if (details.label) applyIfVal('label', details.label, true);
            if (details.catno) applyIfVal('catno', details.catno, true);
            if (details.master_id) applyIfVal('master_id', details.master_id, true);
            if (details.genres?.length) applyIfVal('genres', details.genres, false);
            if (details.format) applyIfVal('format', details.format, false);
            if (details.discogs_thumb) {
              applyIfVal('discogs_thumb', details.discogs_thumb, true);
              if (!next.thumb_data_url) applyIfVal('thumb_data_url', details.discogs_thumb, true);
            }
            if (details.discogs_url) applyIfVal('discogs_url', details.discogs_url, true);

            applyIfVal('have', details.have, false);
            applyIfVal('want', details.want, false);

            if (details.suggestions_ok) {
              applyIfVal('vg_plus_price', details.vg_plus_price, false);
              applyIfVal('vg_plus_currency', details.vg_plus_currency, false);
            }
            if (details.stats_ok) {
              applyIfVal('lowest_price', details.lowest_price, false);
              applyIfVal('lowest_currency', details.lowest_currency, false);
              applyIfVal('num_for_sale', details.num_for_sale, false);
              applyIfVal('is_scarce', details.is_scarce, false);

              const effVgPrice = details.suggestions_ok ? details.vg_plus_price : (next.vg_plus_price ?? null);
              const effVgCur = details.suggestions_ok ? details.vg_plus_currency : (next.vg_plus_currency || details.lowest_currency || 'USD');
              const effEstPrice = effVgPrice ?? details.lowest_price;
              const effEstCur = effVgPrice !== null ? effVgCur : details.lowest_currency;
              const effEstUsd = CC.toApproxUsd(effEstPrice, effEstCur);
              const effHighVal = CC.isHighValueAmount(effEstPrice, effEstCur);

              applyIfVal('est_price', effEstPrice, false);
              applyIfVal('est_currency', effEstCur, false);
              applyIfVal('est_usd', effEstUsd, false);
              applyIfVal('is_high_value', effHighVal, false);
            }

            applyIfVal('discogs_details_synced_at', details.discogs_details_synced_at, false);

            const stamped = CC.stampStashRevision(next, row, changed.length ? changed : ['discogs_details_synced_at']);
            toPut.push(stamped);
            const opCopy = { ...stamped };
            delete opCopy.id;
            runOutboxOpsBySync.set(stamped.sync_id, { type: 'upsert_stash', sync_id: stamped.sync_id, record: opCopy });
          }

          await CC.idbAtomicWrite(({ stashStore }) => {
            for (const rec of toPut) stashStore.put(rec);
          });
          return toPut.length;
        });

        hydratedReleases++;
        updatedRows += appliedCount;
        if (typeof onItemUpdated === 'function') {
          try { await onItemUpdated({ releaseId: rid, details, index: i + 1, total: targetRelIds.length }); } catch (_) {}
        }
      }

      return {
        hydratedReleases,
        updatedRows,
        failedReleases,
        statsFailedReleases,
        cancelled: Boolean(discogsEnrichCancelled),
        totalTargets: targetRelIds.length,
        vgBlockedNotice
      };
    } finally {
      if (runOutboxOpsBySync.size > 0) {
        try {
          await withLocalCommitLock(async () => {
            // Re-read LIVE IndexedDB stash, tombstones & outbox inside ONE readwrite transaction
            // so concurrent tabs or mid-hydration deletions can never be overwritten or resurrected!
            let finalPending = null;
            await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
              const stashReq = stashStore.getAll();
              stashReq.onsuccess = () => {
                const liveStash = stashReq.result || [];
                readMetaInTx(metaStore, ['deleted_sync_ids', CLOUD_OUTBOX_KEY], (m) => {
                  const liveDeleted = m.deleted_sync_ids || {};
                  const liveBySync = new Map();
                  liveStash.forEach(x => { if (x?.sync_id) liveBySync.set(x.sync_id, x); });

                  const freshOps = [];
                  for (const [sid] of runOutboxOpsBySync.entries()) {
                    const liveRec = liveBySync.get(sid);
                    if (!liveRec) continue;
                    const delTs = normTombstoneTs(liveDeleted[sid]);
                    const recTs = Number(liveRec.updated_at || liveRec.created_at || 0);
                    if (delTs > 0 && delTs >= recTs) continue;
                    const opCopy = { ...liveRec };
                    delete opCopy.id;
                    freshOps.push({ type: 'upsert_stash', sync_id: sid, record: opCopy });
                  }

                  if (freshOps.length > 0) {
                    const liveQ = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue.slice() : [];
                    liveQ.push({
                      batchId: CC.newBatchId(),
                      accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
                      createdAt: Date.now(),
                      deviceId: CC.getDeviceId(),
                      status: 'queued',
                      ops: freshOps
                    });
                    metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: liveQ } });
                    finalPending = liveQ.length;
                  }
                });
              };
            });
            if (finalPending !== null) CC.setPendingCloudChanges(finalPending);
          });
        } catch (_) {}
      }
      discogsEnrichRunning = false;
    }
  };

  // Auto-detect whether the verified Discogs account has free Seller Settings enabled (unlocks VG+ price suggestions)
  CC.probeDiscogsSellerSettings = async () => {
    const tok = String(CC.cfg.discogsToken || '').trim();
    if (!tok || CC.cfg.discogsTokenInvalid) {
      CC.cfg.discogsSellerEnabled = null;
      CC.persistCfg();
      return { enabled: null, checked: false };
    }
    try {
      const res = await CC.discogsFetch('/marketplace/price_suggestions/249504', {}, 'GET', null, { bypassCache: true });
      const hasConditions = Boolean(
        res && typeof res === 'object' &&
        Object.keys(res).some(k => /Mint|Very Good|Good|Fair|Poor/i.test(k))
      );
      if (hasConditions) {
        CC.cfg.discogsSellerEnabled = true;
        CC.clearVgSuggestionsBlocked();
        CC.persistCfg();
        return { enabled: true, checked: true };
      }
      CC.cfg.discogsSellerEnabled = false;
      CC.cfg.fetchVgSuggestions = false;
      CC.markVgSuggestionsBlocked();
      CC.persistCfg();
      return { enabled: false, checked: true };
    } catch (err) {
      if (err?.code === 'DISCOGS_SELLER_REQUIRED' || [401, 403, 404].includes(Number(err?.status))) {
        CC.cfg.discogsSellerEnabled = false;
        CC.cfg.fetchVgSuggestions = false;
        CC.markVgSuggestionsBlocked();
        CC.persistCfg();
        return { enabled: false, checked: true };
      }
      return { enabled: CC.cfg.discogsSellerEnabled, checked: false, error: err?.message || 'Probe failed' };
    }
  };

  let stashPriceRefreshRunning = false;
  let stashPriceRefreshCancelled = false;
  CC.isStashPriceRefreshRunning = () => stashPriceRefreshRunning;
  CC.cancelStashPriceRefresh = () => {
    stashPriceRefreshCancelled = true;
    discogsEnrichCancelled = true;
  };

  // Economical Stash price refresh planner: deduplicates by discogs_id and separates stale (>24h) vs fresh releases
  CC.getStashPriceRefreshPlan = (items, opts = {}) => {
    const onlyStaleHours = opts.onlyStaleHours === undefined ? 24 : Math.max(0, Number(opts.onlyStaleHours) || 0);
    const cutoffMs = onlyStaleHours * 3600 * 1000;
    const now = Date.now();
    const byRel = new Map();
    for (const it of (items || [])) {
      const rid = Number(it?.discogs_id || 0);
      if (rid <= 0) continue;
      const lastTs = Math.max(Number(it.price_refreshed_at || 0), Number(it.discogs_details_synced_at || 0));
      const isStale = cutoffMs <= 0 || lastTs <= 0 || (now - lastTs) >= cutoffMs;
      const prev = byRel.get(rid);
      // If any copy of this release is stale, mark the release stale
      byRel.set(rid, prev ? (prev || isStale) : isStale);
    }
    const allRelIds = Array.from(byRel.keys());
    const staleRelIds = allRelIds.filter(rid => byRel.get(rid));
    const freshRelIds = allRelIds.filter(rid => !byRel.get(rid));
    const wantVg = Boolean(CC.cfg.discogsSellerEnabled === true && CC.cfg.fetchVgSuggestions === true && !CC.isVgSuggestionsBlocked());
    const callsPerRelease = wantVg ? 2 : 1;
    return {
      totalUnique: allRelIds.length,
      staleRelIds,
      freshRelIds,
      staleCount: staleRelIds.length,
      freshCount: freshRelIds.length,
      callsPerRelease,
      estimatedStaleCalls: staleRelIds.length * callsPerRelease,
      estimatedAllCalls: allRelIds.length * callsPerRelease,
      onlyStaleHours
    };
  };

  // Economical bulk refresh of market values across unique discogs_id items in Stash (skips <24h fresh releases by default)
  CC.refreshAllStashPrices = async (opts = {}) => {
    const {
      onItemUpdated = null,
      onlyStaleHours = 24,
      force = false
    } = opts || {};
    if (stashPriceRefreshRunning) {
      return { refreshedReleases: 0, skippedFreshReleases: 0, updatedRows: 0, failedReleases: 0, cancelled: false, busy: true };
    }
    if (!String(CC.cfg.discogsToken || '').trim() || CC.cfg.discogsTokenInvalid) {
      throw new Error('Verify your Discogs account first');
    }

    stashPriceRefreshRunning = true;
    stashPriceRefreshCancelled = false;
    discogsEnrichCancelled = false;
    const runOutboxOpsBySync = new Map();
    let refreshedReleases = 0;
    let skippedFreshReleases = 0;
    let updatedRows = 0;
    let failedReleases = 0;
    let vgBlockedNotice = false;

    try {
      const allStash = await CC.idbGetAll('stash');
      const plan = CC.getStashPriceRefreshPlan(allStash || [], { onlyStaleHours: force ? 0 : onlyStaleHours });
      const targetRelIds = force ? [...plan.staleRelIds, ...plan.freshRelIds] : plan.staleRelIds;
      skippedFreshReleases = force ? 0 : plan.freshCount;
      if (!targetRelIds.length) {
        return { refreshedReleases: 0, skippedFreshReleases, updatedRows: 0, failedReleases: 0, cancelled: false, totalTargets: 0, vgBlockedNotice: false };
      }

      const wantVg = Boolean(CC.cfg.discogsSellerEnabled === true && CC.cfg.fetchVgSuggestions === true);

      for (let i = 0; i < targetRelIds.length; i++) {
        if (stashPriceRefreshCancelled || discogsEnrichCancelled) break;
        const rid = targetRelIds[i];
        statusCb(`💰 Refreshing Stash values ${i + 1}/${targetRelIds.length}...`, true, { cancellable: true });

        let stats = null;
        let statsOk = false;
        try {
          const sRes = await CC.discogsFetch(`/marketplace/stats/${rid}`, {}, 'GET', null, { bypassCache: true });
          if (sRes && typeof sRes === 'object') {
            stats = sRes;
            statsOk = true;
          }
        } catch (err) {
          if (err?.code === 'DISCOGS_TOKEN_INVALID' || err?.code === 'OFFLINE') throw err;
          statsOk = false;
        }
        if (stashPriceRefreshCancelled || discogsEnrichCancelled) break;

        let suggestions = null;
        let suggestionsOk = false;
        if (wantVg && !CC.isVgSuggestionsBlocked()) {
          try {
            const sugRes = await CC.discogsFetch(`/marketplace/price_suggestions/${rid}`, {}, 'GET', null, { bypassCache: true });
            if (sugRes && typeof sugRes === 'object') {
              suggestions = sugRes;
              suggestionsOk = true;
            }
          } catch (sugErr) {
            if (sugErr?.code === 'DISCOGS_SELLER_REQUIRED' || [401, 403, 404].includes(Number(sugErr?.status))) {
              CC.cfg.discogsSellerEnabled = false;
              CC.cfg.fetchVgSuggestions = false;
              CC.markVgSuggestionsBlocked();
              CC.persistCfg();
              vgBlockedNotice = true;
            }
          }
        }
        if (stashPriceRefreshCancelled || discogsEnrichCancelled) break;

        if (!statsOk && !suggestionsOk) {
          failedReleases++;
          continue;
        }

        const lowestPrice = statsOk ? (stats?.lowest_price?.value ?? null) : null;
        const lowestCurrency = statsOk ? (stats?.lowest_price?.currency || 'USD') : 'USD';
        const numForSale = statsOk ? (stats?.num_for_sale ?? 0) : null;
        const vgPlusPrice = suggestionsOk ? (suggestions?.['Very Good Plus (VG+)']?.value ?? null) : null;
        const vgPlusCurrency = suggestionsOk ? (suggestions?.['Very Good Plus (VG+)']?.currency || lowestCurrency || 'USD') : 'USD';

        const appliedCount = await withLocalCommitLock(async () => {
          const liveStash = await CC.idbGetAll('stash');
          const matches = (liveStash || []).filter(x => Number(x?.discogs_id || 0) === rid);
          if (!matches.length) return 0;

          const toPut = [];
          for (const row of matches) {
            const next = { ...row };
            const changed = [];
            const applyField = (field, val) => {
              if (val === undefined) return;
              if (JSON.stringify(next[field]) !== JSON.stringify(val)) {
                next[field] = val;
                changed.push(field);
              }
            };
            if (suggestionsOk) {
              applyField('vg_plus_price', vgPlusPrice);
              applyField('vg_plus_currency', vgPlusCurrency);
            }
            if (statsOk) {
              applyField('lowest_price', lowestPrice);
              applyField('lowest_currency', lowestCurrency);
              applyField('num_for_sale', numForSale);
              applyField('stats_ok', true);
              const have = Number(row.have || 0);
              const want = Number(row.want || 0);
              applyField('is_scarce', numForSale === 0 && (want >= 10 || (want > have && want >= 5)));
            }
            const effVgPrice = suggestionsOk ? vgPlusPrice : (next.vg_plus_price ?? null);
            const effVgCur = suggestionsOk ? vgPlusCurrency : (next.vg_plus_currency || lowestCurrency || 'USD');
            const effLowPrice = statsOk ? lowestPrice : (next.lowest_price ?? null);
            const effLowCur = statsOk ? lowestCurrency : (next.lowest_currency || 'USD');
            const effEstPrice = effVgPrice ?? effLowPrice;
            const effEstCur = effVgPrice !== null ? effVgCur : effLowCur;
            const effEstUsd = CC.toApproxUsd(effEstPrice, effEstCur);
            const effHighVal = CC.isHighValueAmount(effEstPrice, effEstCur);

            applyField('est_price', effEstPrice);
            applyField('est_currency', effEstCur);
            applyField('est_usd', effEstUsd);
            applyField('is_high_value', effHighVal);
            applyField('price_refreshed_at', Date.now());

            if (changed.length > 0) {
              const stamped = CC.stampStashRevision(next, row, changed);
              toPut.push(stamped);
              const opCopy = { ...stamped };
              delete opCopy.id;
              runOutboxOpsBySync.set(stamped.sync_id, { type: 'upsert_stash', sync_id: stamped.sync_id, record: opCopy });
            }
          }
          if (toPut.length > 0) {
            await CC.idbAtomicWrite(({ stashStore }) => {
              for (const rec of toPut) stashStore.put(rec);
            });
          }
          return toPut.length;
        });

        refreshedReleases++;
        updatedRows += appliedCount;
        if (typeof onItemUpdated === 'function') {
          try { await onItemUpdated({ releaseId: rid, index: i + 1, total: targetRelIds.length }); } catch (_) {}
        }
      }

      return {
        refreshedReleases,
        skippedFreshReleases,
        updatedRows,
        failedReleases,
        cancelled: Boolean(stashPriceRefreshCancelled || discogsEnrichCancelled),
        totalTargets: targetRelIds.length,
        vgBlockedNotice
      };
    } finally {
      if (runOutboxOpsBySync.size > 0) {
        try {
          await withLocalCommitLock(async () => {
            let finalPending = null;
            await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
              const stashReq = stashStore.getAll();
              stashReq.onsuccess = () => {
                const liveStash = stashReq.result || [];
                readMetaInTx(metaStore, ['deleted_sync_ids', CLOUD_OUTBOX_KEY], (m) => {
                  const liveDeleted = m.deleted_sync_ids || {};
                  const liveBySync = new Map();
                  liveStash.forEach(x => { if (x?.sync_id) liveBySync.set(x.sync_id, x); });
                  const freshOps = [];
                  for (const [sid] of runOutboxOpsBySync.entries()) {
                    const liveRec = liveBySync.get(sid);
                    if (!liveRec) continue;
                    const delTs = normTombstoneTs(liveDeleted[sid]);
                    const recTs = Number(liveRec.updated_at || liveRec.created_at || 0);
                    if (delTs > 0 && delTs >= recTs) continue;
                    const opCopy = { ...liveRec };
                    delete opCopy.id;
                    freshOps.push({ type: 'upsert_stash', sync_id: sid, record: opCopy });
                  }
                  if (freshOps.length > 0) {
                    const liveQ = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue.slice() : [];
                    liveQ.push({
                      batchId: CC.newBatchId(),
                      accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
                      createdAt: Date.now(),
                      deviceId: CC.getDeviceId(),
                      status: 'queued',
                      ops: freshOps
                    });
                    metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: liveQ } });
                    finalPending = liveQ.length;
                  }
                });
              };
            });
            if (finalPending !== null) CC.setPendingCloudChanges(finalPending);
          });
        } catch (_) {}
      }
      stashPriceRefreshRunning = false;
    }
  };

  // Delete a Discogs-synced copy from BOTH Discogs AND Local Stash (+ Drive tombstone).
  // Enforces Discogs account ownership, confirms live folder & instance first so remote folder moves work cleanly,
  // and refuses to guess on ambiguous legacy multi-copy items!
  CC.deleteDiscogsAndStashCopy = async (stashItem, opts = {}) => {
    const { deleteRemote = true } = opts || {};
    if (!stashItem) throw new Error('Stash item not found');

    const isSynced = Boolean(stashItem.synced_to_discogs && !stashItem.discogs_removed && stashItem.discogs_id);
    let remoteStatus = 'local_only';
    let deletedInstanceId = null;
    let deletedFolderId = null;

    if (deleteRemote && isSynced) {
      const account = (CC.cfg.discogsUser || '').trim();
      if (!account || !CC.cfg.discogsToken) {
        throw new Error('Connect and verify your Discogs account in Settings to delete this synced copy from Discogs');
      }
      const itemAcct = String(stashItem.discogs_account || '').trim();
      const instNum = Number(stashItem.discogs_instance_id);
      const hasValidInst = Number.isInteger(instNum) && instNum > 0;
      if (!itemAcct || !hasValidInst) {
        throw new Error('This synced copy is missing a verified Discogs account or exact instance ID — run Sync with Discogs first to link the exact copy safely before deleting from Discogs.');
      }
      if (itemAcct.toLowerCase() !== account.toLowerCase()) {
        throw new Error(`This copy belongs to Discogs account @${itemAcct}, not @${account} — switch accounts or delete locally only.`);
      }

      const verifySameAccount = () => {
        if ((CC.cfg.discogsUser || '').trim().toLowerCase() !== account.toLowerCase()) {
          throw new Error('Discogs account changed during delete — aborted safely');
        }
      };

      const relId = Number(stashItem.discogs_id);
      const liveInsts = await CC.findDiscogsInstances(relId, { throwOnError: true });
      verifySameAccount();

      const live = liveInsts.find(r => Number(r.instance_id) === instNum);
      if (live) {
        const actualFolderId = String(live.folder_id ?? stashItem.discogs_folder_id ?? '1');
        verifySameAccount();
        await CC.deleteDiscogsInstance(actualFolderId, relId, instNum);
        remoteStatus = 'deleted_remote';
        deletedInstanceId = instNum;
        deletedFolderId = actualFolderId;
      } else {
        // Already absent on Discogs — safe to remove locally without failing
        remoteStatus = 'already_absent';
      }
    }

    // Only remove locally + tombstone to Drive AFTER Discogs deletion succeeded (or confirmed already absent / local-only)
    await CC.commitLocalMutation({
      deleteStash: { id: stashItem.id, sync_id: stashItem.sync_id || null },
      queueOutbox: Boolean(stashItem.sync_id)
    });

    // Keep cached discogs_collection_index consistent if this was the last local copy of that release
    if (isSynced && stashItem.discogs_id) {
      try {
        const remaining = await CC.idbGetAll('stash');
        const stillHasRel = remaining.some(x => x.synced_to_discogs && !x.discogs_removed && Number(x.discogs_id) === Number(stashItem.discogs_id));
        const idxRec = await CC.idbGet('meta', 'discogs_collection_index');
        if (idxRec?.value) {
          const idx = { ...idxRec.value };
          idx.totalItems = Math.max(0, Number(idx.totalItems || 1) - 1);
          if (!stillHasRel && Array.isArray(idx.releaseIds)) {
            idx.releaseIds = idx.releaseIds.filter(r => Number(r) !== Number(stashItem.discogs_id));
          }
          await CC.idbPut('meta', { key: 'discogs_collection_index', value: idx });
        }
      } catch (_) {}
    }

    return {
      ok: true,
      remoteStatus,
      deletedInstanceId,
      deletedFolderId
    };
  };

  // ==================== GEMINI CLOUD AI ENGINE (WITH INFINITE 5s AUTO-RETRY) ====================
  let activeAiCtrl = null;

  CC.cancelAI = () => {
    if (activeAiCtrl) {
      try { activeAiCtrl.abort(); } catch (_) {}
      activeAiCtrl = null;
    }
  };
  CC.cancelGemini = CC.cancelAI;

  function repairJsonStringAware(str) {
    const src = String(str || '');
    const out = [];
    let inString = false;
    let escaped = false;
    const len = src.length;

    for (let i = 0; i < len; i++) {
      const ch = src[i];
      const code = src.charCodeAt(i);

      if (inString) {
        if (escaped) {
          out.push(ch);
          escaped = false;
          continue;
        }
        if (ch === '\\') {
          out.push(ch);
          escaped = true;
          continue;
        }
        if (ch === '"') {
          out.push(ch);
          inString = false;
          continue;
        }
        // Escape raw newlines/tabs inside strings; strip other unescaped ASCII control chars
        if (code < 0x20) {
          if (ch === '\n') out.push('\\n');
          else if (ch === '\r') out.push('\\r');
          else if (ch === '\t') out.push('\\t');
          continue;
        }
        out.push(ch);
        continue;
      }

      if (ch === '"') {
        inString = true;
        out.push(ch);
        continue;
      }

      // Outside strings: drop raw non-whitespace ASCII control chars
      if (code < 0x20 && ch !== '\t' && ch !== '\n' && ch !== '\r') {
        continue;
      }

      // Outside strings: remove trailing commas immediately before '}' or ']'
      if (ch === ',') {
        let j = i + 1;
        while (j < len) {
          const nc = src[j];
          const ncode = src.charCodeAt(j);
          if (nc === ' ' || nc === '\t' || nc === '\n' || nc === '\r' || ncode < 0x20) {
            j++;
            continue;
          }
          break;
        }
        if (j < len && (src[j] === '}' || src[j] === ']')) {
          continue;
        }
      }

      out.push(ch);
    }

    return out.join('').trim();
  }

  function stripLeadingThinkAndFences(str) {
    let s = String(str || '').trim();
    let prev;
    do {
      prev = s;
      // Strip ONLY leading outside-JSON <think>...</think> wrappers and outer code fences (never touch text inside quoted JSON strings!)
      s = s.replace(/^\s*<think>[\s\S]*?<\/think>\s*/i, '');
      s = s.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    } while (s !== prev);
    return s;
  }

  function cleanJsonText(raw, opts = {}) {
    const { expectedRootType = 'object', validate = null } = (opts && typeof opts === 'object') ? opts : {};
    const throwParseErr = (msg = 'Could not parse AI JSON response') => {
      const err = new Error(msg);
      err.code = 'AI_JSON_PARSE';
      throw err;
    };

    const matchesExpected = (val) => {
      if (expectedRootType === 'object') {
        if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
      } else if (expectedRootType === 'array') {
        if (!Array.isArray(val)) return false;
      }
      if (typeof validate === 'function') {
        try {
          if (!validate(val)) return false;
        } catch (_) {
          return false;
        }
      }
      return true;
    };

    const rawTrimmed = String(raw || '').trim();
    if (!rawTrimmed) throwParseErr();

    // 1. Try strict JSON.parse FIRST before stripping <think> so literal "<think>...</think>" inside quoted strings is preserved verbatim!
    let rawParsedOk = false;
    let rawParsedVal = null;
    try {
      rawParsedVal = JSON.parse(rawTrimmed);
      rawParsedOk = true;
    } catch (_) {}
    if (rawParsedOk) {
      if (matchesExpected(rawParsedVal)) return rawParsedVal;
      // Valid JSON whose root type/validation fails (e.g. Array when expecting Object) -> throw immediately, NEVER extract inner {...}!
      throwParseErr('AI JSON root shape did not match expected schema');
    }

    // 2. Strip ONLY leading <think>...</think> wrappers and outer code fences, then try strict + string-aware repaired full parse
    const cleaned = stripLeadingThinkAndFences(rawTrimmed);
    if (!cleaned) throwParseErr();

    for (const fullCand of [cleaned, repairJsonStringAware(cleaned)]) {
      let parsedOk = false;
      let parsedVal = null;
      try {
        parsedVal = JSON.parse(fullCand);
        parsedOk = true;
      } catch (_) {}
      if (parsedOk) {
        if (matchesExpected(parsedVal)) return parsedVal;
        // Full text parsed as valid JSON with wrong root type / failed validation -> throw immediately!
        throwParseErr('AI JSON root shape did not match expected schema');
      }
    }

    // 3. Only extract a substring when there is non-JSON wrapper text whose FIRST structural character matches expectedRootType
    const firstObj = cleaned.indexOf('{');
    const lastObj = cleaned.lastIndexOf('}');
    const firstArr = cleaned.indexOf('[');
    const lastArr = cleaned.lastIndexOf(']');
    let span = '';

    if (expectedRootType === 'object') {
      if (firstObj !== -1 && lastObj > firstObj && (firstArr === -1 || firstObj < firstArr)) {
        span = cleaned.slice(firstObj, lastObj + 1);
      }
    } else if (expectedRootType === 'array') {
      if (firstArr !== -1 && lastArr > firstArr && (firstObj === -1 || firstArr < firstObj)) {
        span = cleaned.slice(firstArr, lastArr + 1);
      }
    } else {
      if (firstArr !== -1 && lastArr > firstArr && (firstObj === -1 || firstArr < firstObj)) {
        span = cleaned.slice(firstArr, lastArr + 1);
      } else if (firstObj !== -1 && lastObj > firstObj) {
        span = cleaned.slice(firstObj, lastObj + 1);
      }
    }

    if (span) {
      for (const sCand of [span, repairJsonStringAware(span)]) {
        try {
          const parsed = JSON.parse(sCand);
          if (matchesExpected(parsed)) return parsed;
        } catch (_) {}
      }
    }

    throwParseErr();
  }
  CC.cleanJsonText = cleanJsonText;

  function parseRetryAfterSec(headerVal) {
    if (!headerVal) return 0;
    const num = Number(headerVal);
    if (Number.isFinite(num) && num > 0) return Math.min(120, Math.ceil(num));
    const dt = Date.parse(headerVal);
    if (Number.isFinite(dt)) {
      const diff = Math.ceil((dt - Date.now()) / 1000);
      if (diff > 0) return Math.min(120, diff);
    }
    return 0;
  }

  // Live 60-second sliding-window Gemini RPM tracker + per-model 400 capability fallback cache
  let recentGeminiCalls = [];
  const geminiModelCapsCache = new Map(); // model -> { noPerPartUltra, noGlobalRes, noThinking }

  CC.getGeminiRateCount = () => {
    const now = Date.now();
    recentGeminiCalls = recentGeminiCalls.filter(t => now - t < 60000);
    return recentGeminiCalls.length;
  };

  function recordGeminiAttempt() {
    const now = Date.now();
    recentGeminiCalls = recentGeminiCalls.filter(t => now - t < 60000);
    recentGeminiCalls.push(now);
    geminiRateCb(recentGeminiCalls.length);
  }

  function getModelCaps(model) {
    if (!geminiModelCapsCache.has(model)) {
      geminiModelCapsCache.set(model, { noPerPartUltra: false, noGlobalRes: false, noThinking: false });
    }
    return geminiModelCapsCache.get(model);
  }

  async function runGeminiRequest(parts, thinkingLevel, opts = {}) {
    const {
      expectJSON = true,
      retryLabel = 'Gemini',
      maxOutputTokens = null,
      mediaResolution = null,
      expectedRootType = 'object',
      validate = null,
      timeoutMs = 60000
    } = opts;
    if (!CC.cfg.geminiKey?.trim()) throw new Error('Add your Gemini API Key in Settings');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offErr = new Error('You are offline — connect to the internet to run Gemini AI.');
      offErr.code = 'OFFLINE';
      throw offErr;
    }
    const boundGemKey = CC.cfg.geminiKey.trim();
    const model = (CC.cfg.geminiModel || 'gemini-3.5-flash-lite').trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(boundGemKey)}`;
    const caps = getModelCaps(model);

    const isInvalidGeminiKeyErr = (status, rawText) =>
      [400, 401, 403].includes(Number(status)) &&
      /API_KEY_INVALID|API key not valid|API key expired|invalid api key/i.test(String(rawText || ''));

    const markGeminiKeyInvalidIfBound = (status) => {
      if ((CC.cfg.geminiKey || '').trim() === boundGemKey) {
        CC.cfg.geminiKeyInvalid = true;
        CC.cfg.geminiKeyVerified = false;
        CC.persistCfg();
        try { authStateCb('gemini_invalid'); } catch (_) {}
      }
      const e = new Error('Invalid Gemini API key — paste a valid key from Google AI Studio.');
      e.status = Number(status) || 400;
      e.code = 'GEMINI_KEY_INVALID';
      return e;
    };

    const check400NotKeyInvalid = async (response) => {
      if (!response || response.status !== 400) return false;
      const previewTxt = await response.clone().text().catch(() => '');
      if (isInvalidGeminiKeyErr(400, previewTxt)) {
        throw markGeminiKeyInvalidIfBound(400);
      }
      return true;
    };

    const ctrl = new AbortController();
    activeAiCtrl = ctrl;
    const outerSignal = ctrl.signal;

    const send = async (useThinking, resMode) => {
      const genCfg = { temperature: expectJSON ? 0 : 0.1 };
      if (expectJSON) genCfg.responseMimeType = 'application/json';
      if (maxOutputTokens) genCfg.maxOutputTokens = maxOutputTokens;
      if (useThinking && thinkingLevel && !caps.noThinking) genCfg.thinkingConfig = { thinkingLevel };

      let reqParts = parts;
      if (resMode === 'per_part_ultra') {
        reqParts = parts.map(p => (p && p.inline_data)
          ? { ...p, mediaResolution: { level: 'MEDIA_RESOLUTION_ULTRA_HIGH' } }
          : p
        );
      } else if (resMode === 'global_high') {
        genCfg.mediaResolution = 'MEDIA_RESOLUTION_HIGH';
      } else if (resMode === 'global_opt' && mediaResolution) {
        genCfg.mediaResolution = mediaResolution;
      }

      const attemptCtrl = new AbortController();
      let timedOut = false;
      const onOuterAbort = () => attemptCtrl.abort();
      if (outerSignal.aborted) attemptCtrl.abort();
      else outerSignal.addEventListener('abort', onOuterAbort, { once: true });
      const timer = setTimeout(() => {
        timedOut = true;
        attemptCtrl.abort();
      }, timeoutMs);

      recordGeminiAttempt();
      try {
        return await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: reqParts }], generationConfig: genCfg }),
          signal: attemptCtrl.signal
        });
      } catch (err) {
        if (timedOut && !outerSignal.aborted) {
          const te = new Error(`Gemini request timed out after ${Math.round(timeoutMs / 1000)}s`);
          te.code = 'GEMINI_TIMEOUT';
          throw te;
        }
        throw err;
      } finally {
        clearTimeout(timer);
        outerSignal.removeEventListener('abort', onOuterAbort);
      }
    };

    const isUltra = mediaResolution === 'MEDIA_RESOLUTION_ULTRA_HIGH';
    const MAX_TRANSIENT_RETRIES = 4;
    const MAX_429_RETRIES = 3;
    const BACKOFF_429_SECS = [15, 30, 60];

    let transientRetries = 0;
    let rateRetries = 0;
    let jsonRetry = 0;
    try {
      while (true) {
        if (outerSignal.aborted) throw new DOMException('Cancelled by user', 'AbortError');
        let res = null;
        try {
          const wantThink = Boolean(thinkingLevel && !caps.noThinking);
          if (isUltra) {
            if (!caps.noPerPartUltra) {
              res = await send(wantThink, 'per_part_ultra');
              if (res.status === 400) { await check400NotKeyInvalid(res); caps.noPerPartUltra = true; }
            }
            if ((!res || res.status === 400) && !caps.noGlobalRes) {
              res = await send(wantThink, 'global_high');
              if (res.status === 400) { await check400NotKeyInvalid(res); caps.noGlobalRes = true; }
            }
            if (!res || res.status === 400) {
              res = await send(wantThink, 'none');
              if (res.status === 400) await check400NotKeyInvalid(res);
            }
            if (res.status === 400 && wantThink) {
              caps.noThinking = true;
              res = await send(false, 'none');
            }
          } else if (mediaResolution) {
            if (!caps.noGlobalRes) {
              res = await send(wantThink, 'global_opt');
              if (res.status === 400) { await check400NotKeyInvalid(res); caps.noGlobalRes = true; }
            }
            if (!res || res.status === 400) {
              res = await send(wantThink, 'none');
              if (res.status === 400) await check400NotKeyInvalid(res);
            }
            if (res.status === 400 && wantThink) {
              caps.noThinking = true;
              res = await send(false, 'none');
            }
          } else {
            res = await send(wantThink, 'none');
            if (res.status === 400) await check400NotKeyInvalid(res);
            if (res.status === 400 && wantThink) {
              caps.noThinking = true;
              res = await send(false, 'none');
            }
          }
        } catch (netErr) {
          if (netErr?.code === 'GEMINI_KEY_INVALID' || netErr?.code === 'OFFLINE') throw netErr;
          if (outerSignal.aborted || (netErr?.name === 'AbortError' && netErr?.code !== 'GEMINI_TIMEOUT')) {
            throw new DOMException('Cancelled by user', 'AbortError');
          }
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            const offErr = new Error('You are offline — connect to the internet to run Gemini AI.');
            offErr.code = 'OFFLINE';
            throw offErr;
          }
          if (transientRetries >= MAX_TRANSIENT_RETRIES) {
            throw new Error(`${retryLabel}: ${netErr?.message || 'Network error'} after ${MAX_TRANSIENT_RETRIES} retries`);
          }
          transientRetries++;
          const waitSec = 5;
          for (let sec = waitSec; sec >= 1; sec--) {
            const reason = netErr?.code === 'GEMINI_TIMEOUT' ? 'timed out' : 'connection hiccup';
            statusCb(`${retryLabel}: ${reason} — retrying in ${sec}s (${transientRetries}/${MAX_TRANSIENT_RETRIES})...`, true, { cancellable: true });
            await CC.sleep(1000, outerSignal);
          }
          continue;
        }

        if (res.status === 429) {
          if (rateRetries >= MAX_429_RETRIES) {
            const t = await res.text().catch(() => '');
            const e = new Error(`Gemini rate limit (HTTP 429) exceeded after ${MAX_429_RETRIES} waits. ${t.slice(0, 120)}`);
            e.status = 429;
            e.code = 'GEMINI_RATE_LIMIT';
            throw e;
          }
          const hdrSec = parseRetryAfterSec(res.headers?.get?.('Retry-After'));
          const waitSec = hdrSec || BACKOFF_429_SECS[rateRetries] || 60;
          rateRetries++;
          for (let sec = waitSec; sec >= 1; sec--) {
            statusCb(`${retryLabel}: Gemini rate limit (429) — waiting ${sec}s (${rateRetries}/${MAX_429_RETRIES})...`, true, { cancellable: true });
            await CC.sleep(1000, outerSignal);
          }
          continue;
        }

        if ([500, 502, 503, 504].includes(res.status)) {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            const offErr = new Error('You are offline — connect to the internet to run Gemini AI.');
            offErr.code = 'OFFLINE';
            throw offErr;
          }
          if (transientRetries >= MAX_TRANSIENT_RETRIES) {
            const e = new Error(`${retryLabel} busy (HTTP ${res.status}) after ${MAX_TRANSIENT_RETRIES} retries`);
            e.status = res.status;
            throw e;
          }
          transientRetries++;
          for (let sec = 5; sec >= 1; sec--) {
            statusCb(`${retryLabel} busy (HTTP ${res.status}) — retrying in ${sec}s (${transientRetries}/${MAX_TRANSIENT_RETRIES})...`, true, { cancellable: true });
            await CC.sleep(1000, outerSignal);
          }
          continue;
        }

        if (!res.ok) {
          const t = await res.text().catch(() => '');
          if (isInvalidGeminiKeyErr(res.status, t)) {
            throw markGeminiKeyInvalidIfBound(res.status);
          }
          const e = new Error(`Gemini HTTP ${res.status}: ${t.slice(0, 160)}`);
          e.status = res.status;
          throw e;
        }

        if ((CC.cfg.geminiKeyInvalid || !CC.cfg.geminiKeyVerified) && (CC.cfg.geminiKey || '').trim() === boundGemKey) {
          CC.cfg.geminiKeyInvalid = false;
          CC.cfg.geminiKeyVerified = true;
          CC.persistCfg();
          try { authStateCb('gemini_valid'); } catch (_) {}
        }

        const data = await res.json();
        const blockReason = data?.promptFeedback?.blockReason;
        if (blockReason && blockReason !== 'BLOCK_REASON_UNSPECIFIED') {
          const e = new Error(`Gemini blocked this request (${blockReason})`);
          e.code = 'GEMINI_BLOCKED';
          throw e;
        }
        const finishReason = data.candidates?.[0]?.finishReason || '';
        if (['SAFETY', 'RECITATION', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(finishReason)) {
          const e = new Error(`Gemini blocked the response (${finishReason})`);
          e.code = 'GEMINI_BLOCKED';
          throw e;
        }

        const raw = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
        if (!expectJSON) return raw.trim();

        let parseErr = null;
        if (finishReason === 'MAX_TOKENS') {
          parseErr = new Error('AI JSON response truncated (MAX_TOKENS)');
          parseErr.code = 'AI_JSON_PARSE';
        } else {
          try {
            return cleanJsonText(raw, { expectedRootType, validate });
          } catch (e) {
            parseErr = e;
          }
        }

        if (parseErr && parseErr.code === 'AI_JSON_PARSE' && jsonRetry < 2) {
          jsonRetry++;
          statusCb(`${retryLabel}: malformed AI JSON — retrying (${jsonRetry}/2)...`, true, { cancellable: true });
          await CC.sleep(1500, outerSignal);
          continue;
        }
        throw parseErr;
      }
    } finally {
      if (activeAiCtrl === ctrl) activeAiCtrl = null;
    }
  }

  CC.callAI = async (parts, thinkingLevel = null, opts = {}) => runGeminiRequest(parts, thinkingLevel, opts);
  CC.callGeminiJSON = CC.callAI;

  // ==================== LIVE-ALBUM DETECTION & ERA/ALBUM/LIVE-AWARE AUDIO PREVIEW ====================
  CC.isLiveRelease = (item) => {
    if (!item || typeof item !== 'object') return false;
    const title = String(item.title || '').trim();
    if (
      /(?:\b(?:live\s+(?:at|in|from|on|after|in\s+concert)|in\s+concert|unplugged|live\s+album)\b|\(\s*live\s*\)|\[\s*live\s*\]|\blive\s*$)/i.test(title)
    ) {
      return true;
    }

    const fmtParts = [];
    if (Array.isArray(item.formats)) {
      item.formats.forEach(f => {
        if (Array.isArray(f?.descriptions)) fmtParts.push(...f.descriptions);
        if (f?.text) fmtParts.push(f.text);
      });
    }
    if (Array.isArray(item.format_descriptions)) fmtParts.push(...item.format_descriptions);
    if (item.format) fmtParts.push(item.format);
    const fmtStr = fmtParts.join(' ');
    if (/\blive\b|recorded\s+live/i.test(fmtStr)) return true;

    const notesStr = [item.pressing_notes, item.notes].filter(Boolean).join('\n');
    if (notesStr && (
      /^Format:[^\n]*\bLive\b/mi.test(notesStr) ||
      /\b(?:recorded\s+live|live\s+recording|live\s+album|live\s+at\s+the|live\s+in\s+concert)\b/i.test(notesStr)
    )) {
      return true;
    }

    if (Array.isArray(item.tracklist) && item.tracklist.length) {
      const tracks = item.tracklist.filter(t => t && t.type_ !== 'heading' && String(t.title || '').trim());
      if (tracks.length > 0) {
        const liveTracks = tracks.filter(t =>
          /\(\s*live\b[^)]*\)|\[\s*live\b[^\]]*\]|[-–—]\s*live\b/i.test(String(t.title || ''))
        ).length;
        if (liveTracks / tracks.length >= 0.5) return true;
      }
    }
    return false;
  };

  function extractYear4(val) {
    const m = String(val || '').match(/\b(19\d{2}|20\d{2})\b/);
    return m ? Number(m[1]) : null;
  }

  function splitTrackVersion(raw) {
    const str = String(raw || '').trim();
    const parts = [];
    const parens = str.match(/[\(\[]([^\)\]]+)[\)\]]/g);
    if (parens) parens.forEach(p => parts.push(p.slice(1, -1).trim()));
    let base = str.replace(/[\(\[][^\)\]]*[\)\]]/g, '').trim();
    const dashMatch = base.match(/^(.*?)\s+[-–—]\s+(.*\b(?:mix|remix|version|edit|dub|extended|radio|club|instrumental|acoustic|live|remaster\w*)\b.*)$/i);
    if (dashMatch) { base = dashMatch[1].trim(); parts.push(dashMatch[2].trim()); }
    return { base, version: parts.join(' ').trim() };
  }

  function scoreAudioCandidate(candArtist, candTrack, candAlbum, targetArtist, rawTrack, targetAlbum, strictTrack, targetYear = null, candYear = null, isLiveAlbum = false) {
    const isVarious = !targetArtist || /^various(\s+artists)?$/i.test(targetArtist.trim());
    const aSim = isVarious ? 0.7 : CC.similarity(targetArtist, candArtist || '');
    const isTribute = /karaoke|tribute|cover band|lullaby|in the style of/i.test(`${candArtist} ${candAlbum} ${candTrack}`);
    if (isTribute) return { score: -1, versionMatched: false, safeAlt: false };

    const req = splitTrackVersion(rawTrack);
    const cand = splitTrackVersion(candTrack);
    const tSimBase = req.base ? CC.similarity(req.base, cand.base || candTrack || '') : 0;
    const albSim = targetAlbum ? CC.similarity(targetAlbum, candAlbum || '') : 0;
    const tYear = extractYear4(targetYear);
    const cYear = extractYear4(candYear);

    const applyEraAndAltAdjustments = (baseScore) => {
      let adj = baseScore;
      if (tYear && cYear) {
        if (Math.abs(cYear - tYear) <= 2) adj += 0.16;
        else if (cYear > tYear + 5 && albSim < 0.65) adj -= 0.24;
      }

      const reqText = String(rawTrack || '');
      const candMeta = `${candTrack || ''} ${candAlbum || ''}`;
      if (isLiveAlbum) {
        const candLooksLive = /\b(live|unplugged|in\s+concert)\b/i.test(candMeta);
        if (candLooksLive || albSim >= 0.55) {
          adj += 0.25;
        }
        return adj;
      }

      const reqAsksAlt = /\b(re-?record\w*|live|acoustic|unplugged|anniversary)\b/i.test(reqText) ||
        Boolean(tYear && Array.from(reqText.matchAll(/\b(19\d{2}|20\d{2})\b/g)).some(m => Number(m[1]) > tYear + 5));

      if (!reqAsksAlt) {
        const candNonTitle = `${cand.version || ''} ${candAlbum || ''}`;
        const hasReRecordOrAnniv = /\b(re-?record\w*|unplugged|anniversary)\b/i.test(candMeta);
        const reqBaseHasLive = /\blive\b/i.test(req.base || '');
        const reqBaseHasAcoustic = /\bacoustic\b/i.test(req.base || '');
        const hasLiveOrAcoustic =
          (!reqBaseHasLive && /\blive\b/i.test(candMeta)) ||
          (reqBaseHasLive && /\blive\b/i.test(candNonTitle)) ||
          (!reqBaseHasAcoustic && /\bacoustic\b/i.test(candMeta)) ||
          (reqBaseHasAcoustic && /\bacoustic\b/i.test(candNonTitle));

        let hasLaterParenYear = false;
        if (tYear) {
          const parenGroups = candMeta.match(/[\(\[]([^\)\]]+)[\)\]]/g) || [];
          for (const g of parenGroups) {
            const inner = g.slice(1, -1);
            const isStandardRemasterOnOrigAlb = /\bremaster\w*\b/i.test(inner) && albSim >= 0.65;
            if (isStandardRemasterOnOrigAlb) continue;
            const yrs = Array.from(inner.matchAll(/\b(19\d{2}|20\d{2})\b/g)).map(m => Number(m[1]));
            if (yrs.some(y => y > tYear + 5)) {
              hasLaterParenYear = true;
              break;
            }
          }
        }

        if (hasReRecordOrAnniv || hasLiveOrAcoustic || hasLaterParenYear) {
          adj -= 0.26;
        }
      }
      return adj;
    };

    if (strictTrack && req.base) {
      if (tSimBase < 0.45) return { score: -1, versionMatched: false, safeAlt: false };
      if (!isVarious && aSim < 0.35) return { score: -1, versionMatched: false, safeAlt: false };

      let score = tSimBase * 0.50 + aSim * 0.25 + albSim * 0.18;
      let versionMatched = !req.version;

      if (req.version) {
        const reqV = CC.normFull(req.version);
        const candFull = CC.normFull(candTrack || '');
        const candV = CC.normFull(cand.version || '');
        const vSim = Math.max(CC.simFull(req.version, cand.version || ''), CC.simFull(req.version, candTrack || ''));
        const stop = new Set(['mix', 'remix', 'version', 'edit', 'the', 'and', 'original', 'single']);
        const reqDistinct = reqV.split(' ').filter(w => w.length > 2 && !stop.has(w));
        const distinctHits = reqDistinct.filter(w => candFull.includes(w)).length;
        const distinctRatio = reqDistinct.length ? (distinctHits / reqDistinct.length) : vSim;
        const isLenientEdit = /^(radio(\s+edit|\s+version|\s+mix)?|single(\s+version|\s+edit)?|edit|album(\s+version)?|original(\s+version|\s+mix)?)$/i.test(reqV);
        const candIsNonStudio = /remix|line dance|dub|club|extended|karaoke|instrumental/i.test(candV || '');

        if (distinctRatio >= 0.5 || vSim >= 0.55) {
          score += 0.45 + distinctRatio * 0.25;
          versionMatched = true;
        } else if (isLenientEdit && !candIsNonStudio) {
          score += 0.30;
          versionMatched = true;
        } else if (candV && /remix|mix|line dance|dub|club|extended|karaoke/i.test(candV)) {
          score -= 0.25;
        }
      } else {
        if (cand.version && /remix|line dance|dub|club mix|extended|karaoke|instrumental/i.test(cand.version)) score -= 0.22;
        else score += 0.12;
      }
      score = applyEraAndAltAdjustments(score);
      const safeAlt = tSimBase >= 0.55 && (isVarious || aSim >= 0.45);
      return { score, versionMatched, safeAlt };
    }

    if (!isVarious && aSim < 0.45) return { score: -1, versionMatched: false, safeAlt: false };
    if (targetAlbum && albSim < 0.35) return { score: -1, versionMatched: false, safeAlt: false };
    return { score: applyEraAndAltAdjustments(aSim * 0.55 + albSim * 0.45), versionMatched: true, safeAlt: false };
  }

  async function queryApple(term, artist, rawTrack, album, strictTrack, targetYear = null, isLiveAlbum = false) {
    try {
      const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=25`);
      if (!res.ok) return null;
      const data = await res.json();
      const items = (data.results || []).filter(r => r.previewUrl || r.trackViewUrl);
      if (!items.length) return null;
      const best = items
        .map(r => {
          const candYear = extractYear4(r.releaseDate);
          const ev = scoreAudioCandidate(r.artistName, r.trackName, r.collectionName, artist, rawTrack, album, strictTrack, targetYear, candYear, isLiveAlbum);
          return { r, score: ev.score, versionMatched: ev.versionMatched, safeAlt: Boolean(ev.safeAlt) };
        })
        .filter(x => x.score > 0)
        .sort((a, b) => b.score - a.score)[0];
      if (!best) return null;
      return {
        previewUrl: best.r.previewUrl || '',
        externalUrl: best.r.trackViewUrl || '',
        trackName: best.r.trackName,
        artistName: best.r.artistName,
        score: best.score,
        exactVersion: best.versionMatched,
        safeAlt: best.safeAlt
      };
    } catch (_) { return null; }
  }

  function queryDeezerJSONP(query, artist, rawTrack, album, strictTrack, targetYear = null, isLiveAlbum = false) {
    return new Promise((resolve) => {
      const cbName = '_dzcb_' + Math.random().toString(36).slice(2, 9);
      const script = document.createElement('script');
      const timer = setTimeout(() => { cleanup(); resolve(null); }, 4500);
      function cleanup() { clearTimeout(timer); delete window[cbName]; if (script.parentNode) script.parentNode.removeChild(script); }

      window[cbName] = (payload) => {
        cleanup();
        const list = (payload?.data || []).filter(x => x.preview || x.link);
        if (!list.length) { resolve(null); return; }
        const best = list
          .map(x => {
            const candYear = extractYear4(x.album?.release_date || x.release_date);
            const ev = scoreAudioCandidate(x.artist?.name, x.title, x.album?.title, artist, rawTrack, album, strictTrack, targetYear, candYear, isLiveAlbum);
            return { x, score: ev.score, versionMatched: ev.versionMatched, safeAlt: Boolean(ev.safeAlt) };
          })
          .filter(y => y.score > 0)
          .sort((a, b) => b.score - a.score)[0];
        if (best) {
          resolve({
            previewUrl: best.x.preview || '',
            externalUrl: best.x.link || '',
            trackName: best.x.title,
            artistName: best.x.artist?.name || artist,
            score: best.score,
            exactVersion: best.versionMatched,
            safeAlt: best.safeAlt
          });
        } else resolve(null);
      };

      script.onerror = () => { cleanup(); resolve(null); };
      script.src = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=20&output=jsonp&callback=${cbName}`;
      document.body.appendChild(script);
    });
  }

  // 100% keyless/local during normal scanning, inspecting & audio previews — NEVER touches Spotify Web API!
  CC.fetchAudioAndPlatforms = async (artist, track, album, strictTrack = true, targetYear = null, isLiveAlbum = false) => {
    const isVarious = !artist || /^various(\s+artists)?$/i.test(artist.trim());
    const rawTrack = String(track || '').trim();
    const { base, version } = splitTrackVersion(rawTrack);
    const prefix = isVarious ? '' : `${artist} `;

    const basePrimaryQ = (base && version) ? `${prefix}${base} ${version}`.trim()
      : (base ? `${prefix}${base}`.trim() : `${prefix}${album}`.trim());
    const primaryQ = (isLiveAlbum && !/\b(live|unplugged|concert)\b/i.test(basePrimaryQ))
      ? `${basePrimaryQ} Live`.trim()
      : basePrimaryQ;
    const baseQ = base ? `${prefix}${base}`.trim() : basePrimaryQ;
    const foldedBaseQ = CC.foldText(baseQ).trim();
    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(primaryQ)}`;

    const pickBetter = (cur, next) => (!cur || (next && ((next.exactVersion && !cur.exactVersion) || (next.exactVersion === cur.exactVersion && next.score > cur.score)))) ? next : cur;

    const [ap1, dz1] = await Promise.all([
      queryApple(primaryQ, artist, rawTrack, album, strictTrack, targetYear, isLiveAlbum),
      queryDeezerJSONP(primaryQ, artist, rawTrack, album, strictTrack, targetYear, isLiveAlbum)
    ]);

    let apBest = ap1, dzBest = dz1;

    // Fallback 1: parentheticals/brackets stripped (baseQ) across enabled keyless services lacking an exact match
    if (baseQ && baseQ !== primaryQ && (!apBest?.exactVersion || !dzBest?.exactVersion)) {
      const [ap2, dz2] = await Promise.all([
        !apBest?.exactVersion ? queryApple(baseQ, artist, rawTrack, album, strictTrack, targetYear, isLiveAlbum) : Promise.resolve(null),
        !dzBest?.exactVersion ? queryDeezerJSONP(baseQ, artist, rawTrack, album, strictTrack, targetYear, isLiveAlbum) : Promise.resolve(null)
      ]);
      apBest = pickBetter(apBest, ap2);
      dzBest = pickBetter(dzBest, dz2);
    }

    // Fallback 2: ASCII-folded query (e.g., Turkish/accented titles) across enabled keyless services lacking an exact match
    if (foldedBaseQ && foldedBaseQ !== baseQ && foldedBaseQ !== primaryQ && (!apBest?.exactVersion || !dzBest?.exactVersion)) {
      const [ap3, dz3] = await Promise.all([
        !apBest?.exactVersion ? queryApple(foldedBaseQ, artist, rawTrack, album, strictTrack, targetYear, isLiveAlbum) : Promise.resolve(null),
        !dzBest?.exactVersion ? queryDeezerJSONP(foldedBaseQ, artist, rawTrack, album, strictTrack, targetYear, isLiveAlbum) : Promise.resolve(null)
      ]);
      apBest = pickBetter(apBest, ap3);
      dzBest = pickBetter(dzBest, dz3);
    }

    const streamCandidates = [apBest, dzBest].filter(x => x && x.previewUrl);
    const exactStream = streamCandidates.filter(x => x.exactVersion).sort((a, b) => b.score - a.score)[0] || null;
    const altStream = !exactStream ? (streamCandidates.sort((a, b) => b.score - a.score)[0] || null) : null;

    const q = encodeURIComponent(primaryQ);
    return {
      clip: exactStream,
      fallbackClip: altStream,
      requestedVersion: version || '',
      platforms: {
        spotify: { url: `https://open.spotify.com/search/${q}`, label: 'Spotify' },
        apple: {
          url: apBest?.externalUrl || `https://music.apple.com/search?term=${q}`,
          label: apBest?.externalUrl ? `Apple Music${apBest.exactVersion === false ? ' (closest)' : ''}` : 'Apple Music'
        },
        tidal: { url: `https://tidal.com/search?q=${q}`, label: 'Tidal' },
        youtubeMusic: { url: `https://music.youtube.com/search?q=${q}`, label: 'YouTube Music' },
        amazonMusic: { url: `https://music.amazon.com/search/${q}`, label: 'Amazon Music' },
        deezer: {
          url: dzBest?.externalUrl || `https://www.deezer.com/search/${q}`,
          label: dzBest?.externalUrl ? `Deezer${dzBest.exactVersion === false ? ' (closest)' : ''}` : 'Deezer'
        },
        soundCloud: { url: `https://soundcloud.com/search?q=${q}`, label: 'SoundCloud' },
        qobuz: { url: `https://www.qobuz.com/us-en/search?q=${q}`, label: 'Qobuz' },
        pandora: { url: `https://www.pandora.com/search/${q}/all`, label: 'Pandora' },
        lastFm: { url: `https://www.last.fm/search?q=${q}`, label: 'Last.fm' },
        youtube: { url: ytUrl, label: 'YouTube' }
      }
    };
  };

  // ==================== MULTI-PLATFORM .ZIP / .CSV MUSIC LIBRARY ENGINE & TASTE FINGERPRINT ====================
  CC.MUSIC_SERVICES = [
    {
      id: 'spotify',
      name: 'Spotify',
      badge: 'Exportify — Recommended',
      top: true,
      openInKey: 'showSpotify',
      toolName: 'Exportify',
      toolUrl: 'https://exportify.net',
      altToolUrl: 'https://www.tunemymusic.com/transfer',
      note: 'Exportify is unlimited and includes genres, release dates, popularity & audio features. Supports direct Exportify .zip, multiple .csvs, or TuneMyMusic .csv.'
    },
    {
      id: 'apple_music',
      name: 'Apple Music',
      top: true,
      openInKey: 'showApple',
      toolName: 'TuneMyMusic',
      toolUrl: 'https://www.tunemymusic.com/transfer',
      note: 'TuneMyMusic .csv (no account needed → Apple Music → Export to file → CSV) or local iTunes/Music export.'
    },
    {
      id: 'youtube_music',
      name: 'YouTube Music',
      top: true,
      openInKey: 'showYoutubeMusic',
      toolName: 'TuneMyMusic',
      toolUrl: 'https://www.tunemymusic.com/transfer',
      note: 'TuneMyMusic .csv (no account needed → YouTube Music → Export to file → CSV) or Google Takeout CSV.'
    },
    {
      id: 'amazon_music',
      name: 'Amazon Music',
      top: true,
      openInKey: 'showAmazonMusic',
      toolName: 'TuneMyMusic',
      toolUrl: 'https://www.tunemymusic.com/transfer',
      note: 'TuneMyMusic .csv (no account needed → Amazon Music → Export to file → CSV).'
    },
    {
      id: 'tidal',
      name: 'Tidal',
      top: true,
      openInKey: 'showTidal',
      toolName: 'TuneMyMusic',
      toolUrl: 'https://www.tunemymusic.com/transfer',
      note: 'TuneMyMusic .csv (no account needed → Tidal → Export to file → CSV).'
    },
    { id: 'soundcloud', name: 'SoundCloud', top: false, openInKey: 'showSoundCloud', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'deezer', name: 'Deezer', top: false, openInKey: 'showDeezer', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'pandora', name: 'Pandora', top: false, openInKey: 'showPandora', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'youtube', name: 'YouTube', top: false, openInKey: 'showYoutube', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv or Google Takeout playlist CSV.' },
    { id: 'lastfm', name: 'Last.fm', top: false, openInKey: 'showLastFm', toolName: 'lastfm-to-csv / TuneMyMusic', toolUrl: 'https://benjaminbenben.com/lastfm-to-csv/', altToolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv or free no-login lastfm-to-csv (headerless artist,album,track,date).' },
    { id: 'qobuz', name: 'Qobuz', top: false, openInKey: 'showQobuz', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'itunes', name: 'iTunes', top: false, openInKey: 'showApple', toolName: 'iTunes / TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'Local iTunes TSV/CSV export or TuneMyMusic .csv.' },
    { id: 'beatport', name: 'Beatport', top: false, openInKey: '', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'audiomack', name: 'Audiomack', top: false, openInKey: '', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'yandex_music', name: 'Yandex Music', top: false, openInKey: '', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'anghami', name: 'Anghami', top: false, openInKey: '', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'kkbox', name: 'KKBOX', top: false, openInKey: '', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'boomplay', name: 'Boomplay', top: false, openInKey: '', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' },
    { id: 'soundmachine', name: 'SoundMachine', top: false, openInKey: '', toolName: 'TuneMyMusic', toolUrl: 'https://www.tunemymusic.com/transfer', note: 'TuneMyMusic .csv export.' }
  ];

  CC.getMusicServiceMeta = (serviceId) => {
    const id = String(serviceId || '').trim().toLowerCase();
    return CC.MUSIC_SERVICES.find(s => s.id === id) || {
      id: id || 'spotify',
      name: id ? id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Music Library',
      top: false,
      openInKey: '',
      toolName: 'TuneMyMusic',
      toolUrl: 'https://www.tunemymusic.com/transfer',
      note: 'Local .csv / .zip import.'
    };
  };

  function slugifySourcePart(str) {
    const s = CC.foldText(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    return s || 'library';
  }

  function cleanExportifyBucketName(rawBaseName) {
    return String(rawBaseName || '')
      .replace(/\.(csv|tsv|txt)$/i, '')
      .replace(/_+$/g, '')
      .replace(/_+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'Playlist';
  }

  const MAX_ZIP_INPUT_BYTES = 32 * 1024 * 1024;    // 32 MiB input limit
  const MAX_ZIP_EXPANDED_BYTES = 24 * 1024 * 1024; // 24 MiB cumulative expanded limit
  const MAX_ZIP_ENTRIES = 2000;
  const MAX_CSV_ROWS = 100000;

  const CRC32_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32Bytes(u8) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) {
      crc = CRC32_TABLE[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  CC.crc32Bytes = crc32Bytes;

  async function inflateDeflateRawBytes(compBytes, maxAllowedBytes = MAX_ZIP_EXPANDED_BYTES) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('This browser cannot decompress DEFLATED .zip entries — please extract the .csv files first');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const writePromise = writer.write(compBytes).then(() => writer.close()).catch(() => {});
    const reader = ds.readable.getReader();
    const chunks = [];
    let totalLen = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value && value.byteLength) {
        totalLen += value.byteLength;
        if (totalLen > maxAllowedBytes) {
          try { await reader.cancel(); } catch (_) {}
          try { await writer.abort(); } catch (_) {}
          throw new Error(`ZIP archive exceeds the ${Math.round(MAX_ZIP_EXPANDED_BYTES / (1024 * 1024))} MiB expanded safety limit`);
        }
        chunks.push(value);
      }
    }
    await writePromise;
    const out = new Uint8Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  }

  // Pure-JS ZIP extractor supporting STORED (method 0 — Exportify spotify_playlists.zip) and DEFLATED (method 8),
  // with CRC32 verification, declared-size checks, zip-bomb bounds, and exact duplicate CSV deduplication.
  CC.extractCsvFilesFromZip = async (arrayBuffer) => {
    const u8 = arrayBuffer instanceof Uint8Array
      ? arrayBuffer
      : new Uint8Array(arrayBuffer);
    const len = u8.byteLength;
    if (len < 22) throw new Error('Invalid or truncated .zip archive');
    if (len > MAX_ZIP_INPUT_BYTES) {
      throw new Error(`ZIP file exceeds ${Math.round(MAX_ZIP_INPUT_BYTES / (1024 * 1024))} MiB size limit`);
    }
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);

    // 1. Locate End of Central Directory (EOCD: 0x06054b50)
    const minEocd = Math.max(0, len - 65557);
    let eocdPos = -1;
    for (let i = len - 22; i >= minEocd; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocdPos = i;
        break;
      }
    }
    if (eocdPos === -1) throw new Error('Could not find ZIP End of Central Directory');

    const totalEntries = dv.getUint16(eocdPos + 10, true);
    if (totalEntries > MAX_ZIP_ENTRIES) {
      throw new Error(`ZIP archive has ${totalEntries} entries (max ${MAX_ZIP_ENTRIES})`);
    }
    const cdSize = dv.getUint32(eocdPos + 12, true);
    const cdOffset = dv.getUint32(eocdPos + 16, true);
    if (cdOffset + cdSize > len) throw new Error('Corrupt ZIP Central Directory bounds');

    const dec = new TextDecoder('utf-8', { fatal: false });
    const rawExtracted = [];
    let pos = cdOffset;
    const cdEnd = cdOffset + cdSize;
    let totalExpandedBytes = 0;

    for (let idx = 0; idx < totalEntries && pos + 46 <= cdEnd; idx++) {
      const sig = dv.getUint32(pos, true);
      if (sig !== 0x02014b50) break;

      const method = dv.getUint16(pos + 10, true);
      const expectedCrc = dv.getUint32(pos + 16, true);
      const compSize = dv.getUint32(pos + 20, true);
      const uncompSize = dv.getUint32(pos + 24, true);
      const nameLen = dv.getUint16(pos + 28, true);
      const extraLen = dv.getUint16(pos + 30, true);
      const commentLen = dv.getUint16(pos + 32, true);
      const lfhOffset = dv.getUint32(pos + 42, true);
      if (pos + 46 + nameLen > cdEnd) throw new Error('Corrupt ZIP entry header');
      const nameBytes = u8.subarray(pos + 46, pos + 46 + nameLen);
      const fullName = dec.decode(nameBytes);
      pos += 46 + nameLen + extraLen + commentLen;

      if (!fullName || fullName.endsWith('/')) continue;
      if (/(^|\/)__MACOSX(\/|$)/i.test(fullName)) continue;
      const baseName = fullName.split('/').pop() || '';
      if (!baseName || baseName.startsWith('.')) continue;
      if (!/\.(csv|tsv)$/i.test(baseName)) continue;

      if (compSize === 0xFFFFFFFF || uncompSize === 0xFFFFFFFF || lfhOffset === 0xFFFFFFFF) {
        throw new Error(`Unsupported ZIP64 entry "${baseName}"`);
      }
      if (uncompSize > MAX_ZIP_EXPANDED_BYTES || (totalExpandedBytes + uncompSize) > MAX_ZIP_EXPANDED_BYTES) {
        throw new Error(`ZIP archive exceeds the ${Math.round(MAX_ZIP_EXPANDED_BYTES / (1024 * 1024))} MiB expanded safety limit`);
      }
      if (lfhOffset + 30 > len || dv.getUint32(lfhOffset, true) !== 0x04034b50) {
        throw new Error(`Corrupt local file header for "${baseName}"`);
      }
      const lfhNameLen = dv.getUint16(lfhOffset + 26, true);
      const lfhExtraLen = dv.getUint16(lfhOffset + 28, true);
      const dataStart = lfhOffset + 30 + lfhNameLen + lfhExtraLen;
      const dataEnd = dataStart + compSize;
      if (dataEnd > len) throw new Error(`Truncated ZIP data for "${baseName}"`);

      const compSlice = u8.subarray(dataStart, dataEnd);
      let fileBytes = null;
      if (method === 0) {
        if (compSize !== uncompSize) {
          throw new Error(`Corrupt STORED entry "${baseName}" (size mismatch)`);
        }
        fileBytes = compSlice;
      } else if (method === 8) {
        fileBytes = await inflateDeflateRawBytes(compSlice, MAX_ZIP_EXPANDED_BYTES - totalExpandedBytes);
      } else {
        continue;
      }

      if (fileBytes.byteLength !== uncompSize) {
        throw new Error(`Corrupt ZIP entry "${baseName}" (declared size mismatch)`);
      }
      const actualCrc = crc32Bytes(fileBytes);
      if (actualCrc !== expectedCrc) {
        throw new Error(`Corrupt ZIP entry "${baseName}" (CRC32 checksum mismatch)`);
      }
      totalExpandedBytes += fileBytes.byteLength;
      if (totalExpandedBytes > MAX_ZIP_EXPANDED_BYTES) {
        throw new Error(`ZIP archive exceeds the ${Math.round(MAX_ZIP_EXPANDED_BYTES / (1024 * 1024))} MiB expanded safety limit`);
      }

      const text = dec.decode(fileBytes).replace(/^\uFEFF/, '');
      if (!text.trim()) continue;
      const contentHash = hashString64Hex(text.trim());
      rawExtracted.push({ name: fullName, baseName, text, contentHash, method });
    }

    // Deduplicate exact duplicate CSVs inside Exportify ZIPs by content hash
    // (e.g., Liked_Songs.csv + Liked_Songs__.csv, Saved_Albums.csv + Saved_Albums_.csv),
    // preferring the cleaner filename without trailing underscores before .csv!
    const byHash = new Map();
    let skippedDuplicates = 0;
    const trailingUnderscores = (bn) => {
      const m = String(bn || '').replace(/\.(csv|tsv)$/i, '').match(/_+$/);
      return m ? m[0].length : 0;
    };

    for (const item of rawExtracted) {
      const prev = byHash.get(item.contentHash);
      if (!prev) {
        byHash.set(item.contentHash, item);
      } else {
        skippedDuplicates++;
        const prevScore = trailingUnderscores(prev.baseName) * 1000 + prev.baseName.length;
        const curScore = trailingUnderscores(item.baseName) * 1000 + item.baseName.length;
        if (curScore < prevScore) {
          byHash.set(item.contentHash, item);
        }
      }
    }

    return {
      files: Array.from(byHash.values()),
      skippedDuplicates
    };
  };

  function splitLibraryArtistCell(raw) {
    const s = String(raw || '').trim();
    if (!s) return [];
    const cleaned = s.replace(/\s*-\s*topic\s*$/i, '').trim();
    if (!cleaned) return [];
    // Exportify uses ';' for multiple artists (and older versions use ',')
    if (/[;|]/.test(cleaned)) {
      return cleaned.split(/\s*[;|]\s*/).map(x => x.trim()).filter(Boolean);
    }
    // Preserve well-known comma-containing artist names
    if (
      /^(?:tyler,\s*the creator|earth,\s*wind\s*&\s*fire|crosby,\s*stills|emerson,\s*lake|blood,\s*sweat|peter,\s*paul|simon,\s*garfunkel)/i.test(cleaned) ||
      /,\s*(?:the|inc\.?|ltd\.?|jr\.?|sr\.?|ii|iii)\s*$/i.test(cleaned)
    ) {
      return [cleaned];
    }
    if (cleaned.includes(',')) {
      return cleaned.split(/\s*,\s*/).map(x => x.trim()).filter(Boolean);
    }
    return [cleaned];
  }

  function parseOptionalNum(val, min = -Infinity, max = Infinity) {
    const s = String(val ?? '').trim();
    if (!s) return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n < min || n > max) return null;
    return n;
  }

  function roundN(n, digits = 3) {
    const f = Math.pow(10, digits);
    return Math.round(n * f) / f;
  }

  // Auto-detect streaming service from CSV/ZIP headers, content, filename, or playlist names:
  // (1) TuneMyMusic `<Service> - id` column header (e.g. "Spotify - id", "Soundcloud - id", "Tidal - id")
  // (2) Exportify `Track URI` (`spotify:track:`) / Exportify columns or Exportify `.zip` -> spotify
  // (3) Filename (`My YouTube Music Library.csv`, `My Soundcloud Library.csv`, etc.) & playlist name (`My Subscriptions (Artists)` -> youtube_music)
  // (4) Headerless 4-column scrobbles (`artist,album,track,date`) -> lastfm
  // (5) Fallback to caller-selected service or `spotify`
  CC.detectMusicServiceFromFile = ({ fileName = '', headers = [], rows = [], rawText = '', fromZip = false, fallbackServiceId = 'spotify' } = {}) => {
    const normFallback = String(fallbackServiceId || 'spotify').trim().toLowerCase() || 'spotify';
    const headerList = Array.isArray(headers)
      ? headers.map(h => String(h || '').replace(/^\uFEFF/, '').trim().toLowerCase())
      : [];
    const baseName = String(fileName || '').split('/').pop().toLowerCase();

    const SERVICE_ALIAS_MAP = [
      { id: 'youtube_music', rx: /\byoutube\s*music\b|\byt\s*music\b|\byoutubemusic\b/i },
      { id: 'apple_music', rx: /\bapple\s*music\b|\bapplemusic\b/i },
      { id: 'amazon_music', rx: /\bamazon\s*music\b|\bamazonmusic\b|\bamazon\b/i },
      { id: 'yandex_music', rx: /\byandex\s*music\b|\byandexmusic\b|\byandex\b/i },
      { id: 'spotify', rx: /\bspotify\b/i },
      { id: 'tidal', rx: /\btidal\b/i },
      { id: 'soundcloud', rx: /\bsoundcloud\b|\bsound\s*cloud\b/i },
      { id: 'deezer', rx: /\bdeezer\b/i },
      { id: 'pandora', rx: /\bpandora\b/i },
      { id: 'lastfm', rx: /\blast\.?\s*fm\b|\blastfm\b/i },
      { id: 'qobuz', rx: /\bqobuz\b/i },
      { id: 'itunes', rx: /\bitunes\b/i },
      { id: 'beatport', rx: /\bbeatport\b/i },
      { id: 'audiomack', rx: /\baudiomack\b/i },
      { id: 'anghami', rx: /\banghami\b/i },
      { id: 'kkbox', rx: /\bkkbox\b/i },
      { id: 'boomplay', rx: /\bboomplay\b/i },
      { id: 'soundmachine', rx: /\bsoundmachine\b|\bsound\s*machine\b/i },
      { id: 'youtube', rx: /\byoutube\b/i },
      { id: 'apple_music', rx: /\bapple\b/i }
    ];

    const matchServiceName = (str) => {
      const s = String(str || '').trim();
      if (!s) return '';
      for (const entry of SERVICE_ALIAS_MAP) {
        if (entry.rx.test(s)) return entry.id;
      }
      return '';
    };

    // 1. `<Service> - id` column header (TuneMyMusic includes e.g. "Spotify - id", "Soundcloud - id", "Apple - id")
    for (const h of headerList) {
      const m = h.match(/^(.+?)\s*[-–—_]\s*id$/i);
      if (m) {
        const hit = matchServiceName(m[1]);
        if (hit) return { serviceId: hit, reason: `header:${h}` };
      }
    }

    // 2. Exportify `Track URI` (`spotify:track:`) / Exportify signature columns / Exportify `.zip`
    const uriIdx = headerList.findIndex(h => /^track\s*uri$/.test(h));
    if (uriIdx !== -1) {
      const sampleRows = Array.isArray(rows) ? rows.slice(1, 25) : [];
      if (sampleRows.some(r => String(r?.[uriIdx] || '').toLowerCase().includes('spotify:'))) {
        return { serviceId: 'spotify', reason: 'exportify:track_uri' };
      }
    }
    if (String(rawText || '').slice(0, 8192).includes('spotify:track:')) {
      return { serviceId: 'spotify', reason: 'exportify:spotify_uri' };
    }
    if (
      fromZip && (
        headerList.includes('artist name(s)') ||
        headerList.includes('track uri') ||
        (headerList.includes('danceability') && headerList.includes('energy'))
      )
    ) {
      return { serviceId: 'spotify', reason: 'exportify:zip' };
    }
    if (
      headerList.includes('artist name(s)') &&
      (headerList.includes('release date') || headerList.includes('danceability') || headerList.includes('popularity'))
    ) {
      return { serviceId: 'spotify', reason: 'exportify:headers' };
    }

    // 3. Filename patterns (e.g. "My YouTube Music Library.csv", "My Soundcloud Library.csv", "spotify_playlists.zip")
    const fileHit = matchServiceName(baseName.replace(/[_-]+/g, ' '));
    if (fileHit) return { serviceId: fileHit, reason: `filename:${baseName}` };

    // 3b. Playlist names inside TuneMyMusic rows (e.g., "My Subscriptions (Artists)" -> youtube_music)
    const playlistIdx = headerList.findIndex(h => /^playlist\s*name$|^playlist$/.test(h));
    if (playlistIdx !== -1 && Array.isArray(rows) && rows.length > 1) {
      const sampleLen = Math.min(rows.length, 400);
      for (let i = 1; i < sampleLen; i++) {
        const pl = String(rows[i]?.[playlistIdx] || '').trim().toLowerCase();
        if (!pl) continue;
        if (pl === 'my subscriptions (artists)' || pl === 'my subscriptions' || pl === 'liked music') {
          return { serviceId: 'youtube_music', reason: `playlist:${pl}` };
        }
        const plHit = matchServiceName(pl);
        if (plHit) return { serviceId: plHit, reason: `playlist:${pl}` };
      }
    }

    // 4. Headerless 4-column Last.fm scrobbles (artist,album,track,date)
    const hasHeaderKeyword = headerList.some(h =>
      /^(track\s*name|track\s*title|song\s*name|song\s*title|artist\s*name\(s\)|artist\s*name|artist\(s\)|artists?|album\s*name|album|playlist\s*name|playlist|type|track|song|title|channel\s*title|performer|track\s*uri)$/.test(h)
    );
    if (!hasHeaderKeyword && Array.isArray(rows) && rows.length > 0 && rows[0].length === 4) {
      const col3 = String(rows[0][3] || '').trim();
      if (/\b(19\d{2}|20\d{2})\b/.test(col3) || /\d{1,2}\s+[a-z]{3}\s+\d{4}/i.test(col3)) {
        return { serviceId: 'lastfm', reason: 'headerless:lastfm_4col' };
      }
    }

    if (fromZip) {
      return { serviceId: 'spotify', reason: 'zip:default' };
    }

    return { serviceId: normFallback, reason: 'fallback' };
  };

  // Smart format parser supporting Exportify CSV, TuneMyMusic CSV (Favorite/Playlist/Album/Artist),
  // Last.fm (headered or headerless artist,album,track,date), and Generic CSV/TSV.
  CC.parseMusicFileToBuckets = (rawText, fileName = 'Library.csv', serviceId = 'auto', opts = {}) => {
    const cleanText = String(rawText || '').replace(/^\uFEFF/, '');
    if (!cleanText.trim()) {
      return { ok: false, error: 'File is empty', buckets: [] };
    }
    let parsed;
    try {
      parsed = CC.parseDelimitedText(cleanText);
    } catch (parseErr) {
      return { ok: false, error: parseErr?.message || 'Failed to parse CSV/TSV', buckets: [] };
    }
    const { delimiter, rows } = parsed;
    if (!rows || !rows.length) {
      return { ok: false, error: 'File has no rows', buckets: [] };
    }

    const baseName = String(fileName || 'Library.csv').split('/').pop() || 'Library.csv';
    const rawStem = baseName.replace(/\.(csv|tsv|txt)$/i, '');
    const defaultName = cleanExportifyBucketName(baseName);
    const contentHash = hashString64Hex(cleanText.trim());
    const now = Date.now();

    const firstRowLower = rows[0].map(x => String(x || '').replace(/^\uFEFF/, '').trim().toLowerCase());
    const requestedSvc = String(serviceId || '').trim().toLowerCase();
    let svcId = requestedSvc;
    let detectionReason = 'explicit';
    if (!svcId || svcId === 'auto') {
      const det = CC.detectMusicServiceFromFile({
        fileName: baseName,
        headers: firstRowLower,
        rows,
        rawText: cleanText,
        fromZip: Boolean(opts?.fromZip),
        fallbackServiceId: opts?.fallbackServiceId || 'spotify'
      });
      svcId = det.serviceId;
      detectionReason = det.reason;
    }
    const hasHeaderKeyword = firstRowLower.some(h =>
      /^(track\s*name|track\s*title|song\s*name|song\s*title|artist\s*name\(s\)|artist\s*name|artist\(s\)|artists?|album\s*name|album|playlist\s*name|playlist|type|track|song|title|channel\s*title|performer|track\s*uri)$/.test(h)
    );

    const findCol = (patterns) => {
      for (const rx of patterns) {
        const idx = firstRowLower.findIndex(h => rx.test(h));
        if (idx !== -1) return idx;
      }
      return -1;
    };

    const makeBucket = (kind, name, format, items) => {
      const safeKind = ['liked', 'album', 'artist', 'playlist'].includes(kind) ? kind : 'playlist';
      const cleanName = String(name || defaultName).trim() || defaultName;
      const slug = slugifySourcePart(cleanName);
      const trackCount = safeKind === 'artist'
        ? 0
        : items.reduce((sum, it) => sum + (it.t ? 1 : 0), 0);
      return {
        sourceId: `${svcId}:${safeKind}:${slug}`,
        serviceId: svcId,
        kind: safeKind,
        name: cleanName,
        fileName: baseName,
        format,
        enabled: true,
        updatedAt: now,
        rev: CC.newRev(),
        contentHash,
        items,
        itemCount: items.length,
        trackCount
      };
    };

    // 1. Headerless Last.fm CSV: artist,album,track,date (4 columns, no header row)
    if (!hasHeaderKeyword && rows[0].length >= 3) {
      const col3 = String(rows[0][3] || '').trim();
      const looksDate = /\b(19\d{2}|20\d{2})\b/.test(col3) || /\d{1,2}\s+[a-z]{3}\s+\d{4}/i.test(col3);
      if (svcId === 'lastfm' || (rows[0].length === 4 && looksDate)) {
        const items = [];
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          if (!r || r.length < 3) continue;
          const artists = splitLibraryArtistCell(r[0]);
          const album = String(r[1] || '').trim();
          const track = String(r[2] || '').trim();
          const dateRaw = String(r[3] || '').trim();
          if (!artists.length && !track) continue;
          const yrM = dateRaw.match(/\b(19\d{2}|20\d{2})\b/);
          const item = { t: track, a: artists };
          if (album) item.al = album;
          if (yrM) item.y = yrM[1];
          items.push(item);
        }
        if (!items.length) return { ok: false, error: 'No valid Last.fm rows found', buckets: [] };
        return {
          ok: true,
          format: 'lastfm',
          serviceId: svcId,
          detectionReason,
          delimiter,
          buckets: [makeBucket('liked', defaultName || 'Last.fm Scrobbles', 'lastfm', items)]
        };
      }
    }

    if (rows.length < 2) {
      return { ok: false, error: 'File is empty or has no data rows', buckets: [] };
    }

    const trackIdx = findCol([
      /^track\s*name$/, /^track\s*title$/, /^song\s*name$/, /^song\s*title$/,
      /^video\s*title$/, /^track$/, /^song$/, /^title$/, /^name$/,
      /track\s*name|song\s*name|track\s*title|song\s*title/
    ]);
    const artistIdx = findCol([
      /^artist\s*name\(s\)$/, /^artist\s*name$/, /^artist\(s\)$/, /^artists?$/,
      /^album\s*artist$/, /^channel\s*title$/, /^channel$/, /^performer$/, /^creator$/,
      /artist|channel\s*title|performer/
    ]);
    const albumIdx = findCol([/^album\s*name$/, /^album\s*title$/, /^album$/, /album/]);
    const dateIdx = findCol([/^release\s*date$/, /^album\s*release\s*date$/, /^release\s*year$/, /^year$/, /^date$/, /^added\s*at$/, /release.*date|year/]);
    const playlistIdx = findCol([/^playlist\s*name$/, /^playlist$/, /^source$/, /^collection$/, /^folder$/, /playlist/]);
    const typeIdx = findCol([/^type$/, /^item\s*type$/]);

    if (trackIdx === -1 && artistIdx === -1) {
      return { ok: false, error: 'Missing Track / Artist header columns', buckets: [] };
    }

    // 2. TuneMyMusic CSV detection: Track name, Artist name, Album, Playlist name, Type
    const isTuneMyMusic = typeIdx !== -1 && (playlistIdx !== -1 || firstRowLower.includes('isrc'));
    if (isTuneMyMusic) {
      const favItems = [];
      const albumItems = [];
      const artistItems = [];
      const playlistsMap = new Map(); // playlistName -> items[]

      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r || !r.length) continue;
        const rawTrack = trackIdx !== -1 ? String(r[trackIdx] || '').trim() : '';
        const rawArtist = artistIdx !== -1 ? String(r[artistIdx] || '').trim() : '';
        const rawAlbum = albumIdx !== -1 ? String(r[albumIdx] || '').trim() : '';
        const rawPlaylist = playlistIdx !== -1 ? String(r[playlistIdx] || '').trim() : '';
        const rawType = String(r[typeIdx] || '').trim().toLowerCase();
        const rawDate = dateIdx !== -1 ? String(r[dateIdx] || '').trim() : '';
        const yrM = rawDate.match(/\b(19\d{2}|20\d{2})\b/);
        const year = yrM ? yrM[1] : '';

        if (rawType === 'artist' || rawType === 'favorite artist' || rawType === 'artists') {
          const artistSource = rawArtist || rawTrack;
          const artists = splitLibraryArtistCell(artistSource);
          if (!artists.length) continue;
          artistItems.push({ t: '', a: artists });
        } else if (rawType === 'album' || rawType === 'favorite album' || rawType === 'albums') {
          const artists = splitLibraryArtistCell(rawArtist);
          const albumName = rawAlbum || rawTrack;
          if (!artists.length && !albumName) continue;
          // Indexes artist & album without creating fake track matches!
          const item = { t: '', a: artists };
          if (albumName) item.al = albumName;
          if (year) item.y = year;
          albumItems.push(item);
        } else if (rawType === 'favorite' || rawType === 'favorites' || rawType === 'liked' || rawType === 'favorite song') {
          let track = rawTrack;
          let artists = splitLibraryArtistCell(rawArtist);
          if (!artists.length && track && /\s+[-–—]\s+/.test(track)) {
            const m = track.match(/^(.+?)\s+[-–—]\s+(.+)$/);
            if (m) { artists = splitLibraryArtistCell(m[1]); track = m[2].trim(); }
          }
          if (!track && !artists.length) continue;
          const item = { t: track, a: artists };
          if (rawAlbum) item.al = rawAlbum;
          if (year) item.y = year;
          favItems.push(item);
        } else {
          // Playlist (or fallback)
          let track = rawTrack;
          let artists = splitLibraryArtistCell(rawArtist);
          if (!artists.length && track && /\s+[-–—]\s+/.test(track)) {
            const m = track.match(/^(.+?)\s+[-–—]\s+(.+)$/);
            if (m) { artists = splitLibraryArtistCell(m[1]); track = m[2].trim(); }
          }
          if (!track && !artists.length) continue;
          const plName = rawPlaylist || defaultName || 'Playlist';
          if (!playlistsMap.has(plName)) playlistsMap.set(plName, []);
          const item = { t: track, a: artists };
          if (rawAlbum) item.al = rawAlbum;
          if (year) item.y = year;
          playlistsMap.get(plName).push(item);
        }
      }

      const buckets = [];
      if (favItems.length) buckets.push(makeBucket('liked', 'Favorite Songs', 'tunemymusic', favItems));
      if (albumItems.length) buckets.push(makeBucket('album', 'Favorite Albums', 'tunemymusic', albumItems));
      if (artistItems.length) buckets.push(makeBucket('artist', 'Favorite Artists', 'tunemymusic', artistItems));
      for (const [plName, plItems] of playlistsMap.entries()) {
        if (plItems.length) buckets.push(makeBucket('playlist', plName, 'tunemymusic', plItems));
      }
      if (!buckets.length) return { ok: false, error: 'No playable rows found in TuneMyMusic CSV', buckets: [] };
      return { ok: true, format: 'tunemymusic', serviceId: svcId, detectionReason, delimiter, buckets };
    }

    // 3. Exportify CSV detection & rich audio/genre/popularity parsing
    const durationIdx = findCol([/^duration\s*\(ms\)$/, /^track\s*duration\s*\(ms\)$/, /^duration_ms$/]);
    const popIdx = findCol([/^popularity$/, /^track\s*popularity$/]);
    const genresIdx = findCol([/^genres$/, /^artist\s*genres?$/]);
    const danceIdx = findCol([/^danceability$/]);
    const energyIdx = findCol([/^energy$/]);
    const keyIdx = findCol([/^key$/]);
    const loudIdx = findCol([/^loudness$/]);
    const modeIdx = findCol([/^mode$/]);
    const acoustIdx = findCol([/^acousticness$/]);
    const instrIdx = findCol([/^instrumentalness$/]);
    const valIdx = findCol([/^valence$/]);
    const tempoIdx = findCol([/^tempo$/]);

    const isExportify = (
      firstRowLower.includes('artist name(s)') ||
      firstRowLower.includes('track uri') ||
      genresIdx !== -1 ||
      danceIdx !== -1 ||
      energyIdx !== -1
    );

    if (isExportify) {
      const stemClean = rawStem.replace(/_+$/g, '').trim();
      let kind = 'playlist';
      let bName = cleanExportifyBucketName(baseName);
      if (/^liked[\s_-]*songs$/i.test(stemClean)) {
        kind = 'liked';
        bName = 'Liked Songs';
      } else if (/^saved[\s_-]*albums$/i.test(stemClean)) {
        kind = 'album';
        bName = 'Saved Albums';
      }

      const items = [];
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r || !r.length) continue;
        const track = trackIdx !== -1 ? String(r[trackIdx] || '').trim() : '';
        const artists = artistIdx !== -1 ? splitLibraryArtistCell(r[artistIdx]) : [];
        const album = albumIdx !== -1 ? String(r[albumIdx] || '').trim() : '';
        const dateRaw = dateIdx !== -1 ? String(r[dateIdx] || '').trim() : '';
        if (!track && !artists.length) continue;

        const item = { t: track, a: artists };
        if (album) item.al = album;
        const yrM = dateRaw.match(/\b(19\d{2}|20\d{2})\b/);
        if (yrM) item.y = yrM[1];

        if (genresIdx !== -1 && r[genresIdx]) {
          const gs = String(r[genresIdx])
            .split(/[,;|]/)
            .map(g => g.trim().toLowerCase())
            .filter(Boolean);
          if (gs.length) item.g = Array.from(new Set(gs));
        }

        if (popIdx !== -1) {
          const p = parseOptionalNum(r[popIdx], 0, 100);
          if (p !== null) item.p = Math.round(p);
        }
        if (durationIdx !== -1) {
          const d = parseOptionalNum(r[durationIdx], 1000, 7200000);
          if (d !== null) item.d = Math.round(d);
        }

        const dance = danceIdx !== -1 ? parseOptionalNum(r[danceIdx], 0, 1) : null;
        const energy = energyIdx !== -1 ? parseOptionalNum(r[energyIdx], 0, 1) : null;
        const key = keyIdx !== -1 ? parseOptionalNum(r[keyIdx], -1, 11) : null;
        const loud = loudIdx !== -1 ? parseOptionalNum(r[loudIdx], -60, 10) : null;
        const mode = modeIdx !== -1 ? parseOptionalNum(r[modeIdx], 0, 1) : null;
        const acoust = acoustIdx !== -1 ? parseOptionalNum(r[acoustIdx], 0, 1) : null;
        const instr = instrIdx !== -1 ? parseOptionalNum(r[instrIdx], 0, 1) : null;
        const val = valIdx !== -1 ? parseOptionalNum(r[valIdx], 0, 1) : null;
        const tempo = tempoIdx !== -1 ? parseOptionalNum(r[tempoIdx], 20, 300) : null;
        if (energy !== null || dance !== null || val !== null || tempo !== null) {
          item.af = [
            dance !== null ? roundN(dance, 3) : null,
            energy !== null ? roundN(energy, 3) : null,
            key !== null ? Math.round(key) : null,
            loud !== null ? roundN(loud, 2) : null,
            mode !== null ? Math.round(mode) : null,
            acoust !== null ? roundN(acoust, 3) : null,
            instr !== null ? roundN(instr, 3) : null,
            val !== null ? roundN(val, 3) : null,
            tempo !== null ? roundN(tempo, 1) : null
          ];
        }
        items.push(item);
      }

      if (!items.length) return { ok: false, error: 'No tracks found in Exportify CSV', buckets: [] };
      return {
        ok: true,
        format: 'exportify',
        serviceId: svcId,
        detectionReason,
        delimiter,
        buckets: [makeBucket(kind, bName, 'exportify', items)]
      };
    }

    // 4. Generic CSV / TSV (with optional Playlist column splitting & "Artist - Title" splitting)
    const grouped = new Map();
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!r || !r.length) continue;
      let track = trackIdx !== -1 ? String(r[trackIdx] || '').trim() : '';
      let artistRaw = artistIdx !== -1 ? String(r[artistIdx] || '').trim() : '';
      const album = albumIdx !== -1 ? String(r[albumIdx] || '').trim() : '';
      const dateRaw = dateIdx !== -1 ? String(r[dateIdx] || '').trim() : '';
      const plName = (playlistIdx !== -1 ? String(r[playlistIdx] || '').trim() : '') || defaultName;

      const isGenericArt = !artistRaw || /^(various artists|unknown|youtube|music|auto-generated)$/i.test(artistRaw);
      if (isGenericArt && track) {
        const dashMatch = track.match(/^(.+?)\s+[-–—]\s+(.+)$/);
        if (dashMatch && dashMatch[1].trim().length >= 2 && dashMatch[2].trim().length >= 1) {
          artistRaw = dashMatch[1].trim();
          track = dashMatch[2].trim();
        }
      }
      const artists = splitLibraryArtistCell(artistRaw);
      if (!track && !artists.length) continue;

      const item = { t: track, a: artists };
      if (album) item.al = album;
      const yrM = dateRaw.match(/\b(19\d{2}|20\d{2})\b/);
      if (yrM) item.y = yrM[1];
      if (genresIdx !== -1 && r[genresIdx]) {
        const gs = String(r[genresIdx]).split(/[,;|]/).map(g => g.trim().toLowerCase()).filter(Boolean);
        if (gs.length) item.g = Array.from(new Set(gs));
      }
      if (!grouped.has(plName)) grouped.set(plName, []);
      grouped.get(plName).push(item);
    }

    const buckets = [];
    for (const [bName, bItems] of grouped.entries()) {
      if (!bItems.length) continue;
      const lower = bName.toLowerCase();
      const kind = /^(liked\s*songs?|favorites?|favorite\s*songs?|scrobbles)$/.test(lower)
        ? 'liked'
        : (/^saved\s*albums?$|^favorite\s*albums?$/.test(lower) ? 'album' : 'playlist');
      buckets.push(makeBucket(kind, bName, svcId === 'lastfm' ? 'lastfm' : 'generic', bItems));
    }
    if (!buckets.length) return { ok: false, error: 'No valid rows found in CSV/TSV', buckets: [] };
    return { ok: true, format: svcId === 'lastfm' ? 'lastfm' : 'generic', serviceId: svcId, detectionReason, delimiter, buckets };
  };

  // Normalize legacy v2.5.0 profiles into v2.5.5 granular per-service/per-playlist schema with ZERO data loss
  CC.normalizeMusicLibraryProfile = (rawProfile) => {
    if (!rawProfile || typeof rawProfile !== 'object') {
      return {
        libraryVersion: 2,
        provenanceVersion: 2,
        syncedAt: 0,
        libraryUpdatedAt: 0,
        userDisplayName: '',
        serviceSettings: {},
        importedSources: [],
        deletedSourceIds: {},
        topArtists: [],
        allArtists: {},
        trackPairs: [],
        trackTitles: [],
        trackSources: {},
        playlistSummaries: [],
        decades: {},
        tasteFingerprint: null,
        totalTracks: 0,
        totalArtists: 0,
        totalPlaylists: 0,
        enabledServiceCount: 0,
        enabledBucketCount: 0,
        tasteDna: '',
        tasteProfileOrigin: 'manual',
        tasteManualSeed: '',
        dnaDraftedLibrarySig: '',
        softSpots: '',
        dnaUpdatedAt: 0
      };
    }

    const p = { ...rawProfile };
    p.serviceSettings = (p.serviceSettings && typeof p.serviceSettings === 'object' && !Array.isArray(p.serviceSettings))
      ? { ...p.serviceSettings }
      : {};
    p.deletedSourceIds = (p.deletedSourceIds && typeof p.deletedSourceIds === 'object' && !Array.isArray(p.deletedSourceIds))
      ? { ...p.deletedSourceIds }
      : {};
    if (!p.tasteProfileOrigin) p.tasteProfileOrigin = 'manual';
    if (typeof p.tasteManualSeed !== 'string') p.tasteManualSeed = '';
    if (typeof p.dnaDraftedLibrarySig !== 'string') p.dnaDraftedLibrarySig = '';

    const rawSources = Array.isArray(p.importedSources) ? p.importedSources : [];
    const structuredSources = rawSources.filter(s => s && typeof s === 'object' && s.sourceId && Array.isArray(s.items));

    // Legacy migration: if profile had v2.5.0 flat allArtists/trackPairs (strings in importedSources or old Spotify OAuth),
    // synthesize a structured bucket so existing users keep 100% of their tracks and can toggle/delete it cleanly!
    if (!structuredSources.length && p.allArtists && Object.keys(p.allArtists).length > 0 && !p.libraryVersion) {
      const legacyItems = [];
      const seenLegacy = new Set();
      Object.values(p.allArtists).forEach(rec => {
        const aName = String(rec?.name || '').trim();
        if (!aName) return;
        const tracks = Array.isArray(rec.tracks) ? rec.tracks : [];
        if (tracks.length) {
          tracks.forEach(tr => {
            const k = `${CC.norm(aName)}|${CC.norm(tr)}`;
            if (seenLegacy.has(k)) return;
            seenLegacy.add(k);
            legacyItems.push({ t: String(tr), a: [aName] });
          });
        } else {
          legacyItems.push({ t: '', a: [aName] });
        }
      });
      if (legacyItems.length) {
        const ts = Number(p.syncedAt || Date.now());
        structuredSources.push({
          sourceId: 'spotify:liked:migrated-library',
          serviceId: 'spotify',
          kind: 'liked',
          name: p.userDisplayName && p.userDisplayName !== 'Manual Profile' ? `${p.userDisplayName} (Migrated)` : 'Migrated Library',
          fileName: 'migrated',
          format: 'generic',
          enabled: true,
          updatedAt: ts,
          rev: CC.newRev(),
          items: legacyItems,
          itemCount: legacyItems.length,
          trackCount: legacyItems.filter(x => x.t).length
        });
        if (!p.serviceSettings.spotify) {
          p.serviceSettings.spotify = { enabled: true, added: true, updatedAt: ts, rev: CC.newRev() };
        }
      }
    }

    p.importedSources = structuredSources;
    p.libraryVersion = 2;
    p.provenanceVersion = 2;
    p.libraryUpdatedAt = Number(p.libraryUpdatedAt || p.syncedAt || 0);
    return p;
  };

  // Compute Exportify taste_analysis statistical fingerprint across ALL enabled services & enabled playlists
  CC.computeLibraryTasteFingerprint = (profile) => {
    const p = CC.normalizeMusicLibraryProfile(profile);
    const activeBuckets = p.importedSources.filter(b =>
      b && b.enabled !== false && p.serviceSettings?.[b.serviceId]?.enabled !== false
    );
    if (!activeBuckets.length) return null;

    const genreCounts = new Map();
    const artistUniqueTracks = new Map(); // normArtist -> { name, tracks: Set, count }
    const decades = {};
    const yearCounts = new Map();
    const oldestList = [];
    const seenTrackKey = new Set();
    const popularities = [];
    let durSum = 0, durCnt = 0;

    // Audio features accumulators: [dance, energy, key, loud, mode, acoust, instr, val, tempo]
    const afSum = { dance: 0, energy: 0, acoust: 0, instr: 0, val: 0, tempo: 0 };
    const afCnt = { dance: 0, energy: 0, acoust: 0, instr: 0, val: 0, tempo: 0 };
    let majorCnt = 0, minorCnt = 0;
    let audioFeatureTracks = 0;
    let totalEnabledRows = 0;
    let liveTrackCount = 0;
    const LIVE_TRACK_RX = /\b(live|unplugged|in concert)\b/i;

    for (const b of activeBuckets) {
      for (const it of (b.items || [])) {
        if (!it) continue;
        const artists = Array.isArray(it.a) ? it.a : [];
        const track = String(it.t || '').trim();
        const firstArt = artists[0] || '';
        const dedupKey = track
          ? `${CC.norm(firstArt)}|${CC.normTrackLoose(track) || CC.norm(track)}`
          : (it.al ? `alb:${CC.norm(firstArt)}|${CC.norm(it.al)}` : `art:${CC.norm(firstArt)}`);

        // Track artist frequency (unique tracks per artist)
        for (const aName of artists) {
          const na = CC.norm(aName).replace(/^the\s+/, '').trim();
          if (!na) continue;
          if (!artistUniqueTracks.has(na)) {
            artistUniqueTracks.set(na, { name: aName, tracks: new Set(), extraCount: 0 });
          }
          const rec = artistUniqueTracks.get(na);
          if (track) rec.tracks.add(CC.normTrackLoose(track) || CC.norm(track));
          else rec.extraCount++;
        }

        if (dedupKey && seenTrackKey.has(dedupKey)) continue;
        if (dedupKey) seenTrackKey.add(dedupKey);
        totalEnabledRows++;
        if (LIVE_TRACK_RX.test(`${track} ${it.al || ''}`)) liveTrackCount++;

        // Genres
        if (Array.isArray(it.g)) {
          for (const g of it.g) {
            const gn = String(g || '').trim().toLowerCase();
            if (gn) genreCounts.set(gn, (genreCounts.get(gn) || 0) + 1);
          }
        }

        // Era / Release Date
        const yrNum = it.y ? Number(it.y) : 0;
        if (yrNum >= 1920 && yrNum <= 2035) {
          const dec = `${Math.floor(yrNum / 10) * 10}s`;
          decades[dec] = (decades[dec] || 0) + 1;
          yearCounts.set(yrNum, (yearCounts.get(yrNum) || 0) + 1);
          if (track && firstArt) {
            oldestList.push({ year: yrNum, label: `${firstArt} - ${track} (${yrNum})` });
          }
        }

        // Popularity
        if (typeof it.p === 'number' && Number.isFinite(it.p)) {
          popularities.push(it.p);
        }

        // Duration
        if (typeof it.d === 'number' && it.d > 0) {
          durSum += it.d;
          durCnt++;
        }

        // Audio Features
        if (Array.isArray(it.af) && it.af.length >= 9) {
          const [dance, energy, , , mode, acoust, instr, val, tempo] = it.af;
          let hasAnyAf = false;
          if (typeof dance === 'number') { afSum.dance += dance; afCnt.dance++; hasAnyAf = true; }
          if (typeof energy === 'number') { afSum.energy += energy; afCnt.energy++; hasAnyAf = true; }
          if (typeof acoust === 'number') { afSum.acoust += acoust; afCnt.acoust++; hasAnyAf = true; }
          if (typeof instr === 'number') { afSum.instr += instr; afCnt.instr++; hasAnyAf = true; }
          if (typeof val === 'number') { afSum.val += val; afCnt.val++; hasAnyAf = true; }
          if (typeof tempo === 'number') { afSum.tempo += tempo; afCnt.tempo++; hasAnyAf = true; }
          if (mode === 1) majorCnt++;
          else if (mode === 0) minorCnt++;
          if (hasAnyAf) audioFeatureTracks++;
        }
      }
    }

    // 1. Genre Distribution: Top 25 core + distinct niche/long-tail genres
    const sortedGenres = Array.from(genreCounts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const totalGenreMentions = sortedGenres.reduce((s, [, c]) => s + c, 0);
    const topGenres = sortedGenres.slice(0, 25).map(([genre, count]) => ({
      genre,
      count,
      pct: totalGenreMentions ? Math.round((count / totalGenreMentions) * 1000) / 10 : 0
    }));
    const nicheGenres = sortedGenres
      .slice(25)
      .filter(([, c]) => c >= 1)
      .slice(0, 35)
      .map(([genre, count]) => ({ genre, count }));

    // 2. Artist Frequency Transform (Eclecticness)
    const artistEntries = Array.from(artistUniqueTracks.values()).map(r => ({
      name: r.name,
      count: r.tracks.size || r.extraCount || 1
    })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const coreArtists = artistEntries.filter(a => a.count >= 10);
    const regularArtists = artistEntries.filter(a => a.count >= 3 && a.count <= 9);
    const discoveryArtists = artistEntries.filter(a => a.count <= 2);
    const totalUniqueArtists = artistEntries.length;
    const oneOffSharePct = totalUniqueArtists ? Math.round((discoveryArtists.length / totalUniqueArtists) * 100) : 0;
    const eclecticLabel = oneOffSharePct >= 75
      ? 'Highly Eclectic / Crate-Digger'
      : (oneOffSharePct >= 50 ? 'Balanced Explorer' : 'Deep-Discography Loyalist');

    // 3. Era / Release Date Curve
    const peakYears = Array.from(yearCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, 5)
      .map(([year, count]) => ({ year, count }));
    oldestList.sort((a, b) => a.year - b.year || a.label.localeCompare(b.label));
    const oldestFavorites = [];
    const seenOld = new Set();
    for (const o of oldestList) {
      if (oldestFavorites.length >= 5) break;
      if (seenOld.has(o.label)) continue;
      seenOld.add(o.label);
      oldestFavorites.push(o.label);
    }

    // 4. Popularity Profile
    let popularity = null;
    if (popularities.length > 0) {
      popularities.sort((a, b) => a - b);
      const sumP = popularities.reduce((s, v) => s + v, 0);
      const avg = Math.round((sumP / popularities.length) * 10) / 10;
      const mid = Math.floor(popularities.length / 2);
      const median = popularities.length % 2 === 0
        ? Math.round((popularities[mid - 1] + popularities[mid]) / 2)
        : popularities[mid];
      const underPct = Math.round((popularities.filter(v => v <= 35).length / popularities.length) * 100);
      const mainPct = Math.round((popularities.filter(v => v >= 70).length / popularities.length) * 100);
      popularity = {
        sampleSize: popularities.length,
        avg,
        median,
        undergroundSharePct: underPct,
        mainstreamSharePct: mainPct,
        label: avg <= 40 ? 'Underground / Deep-Cut Lean' : (avg >= 62 ? 'Classic Hits / Mainstream Lean' : 'Balanced Classics & Deep Cuts')
      };
    }

    // 5. Sonic Audio Feature Fingerprint
    let sonic = null;
    const modeTotal = majorCnt + minorCnt;
    if (audioFeatureTracks > 0 || durCnt > 0) {
      const avgDurSec = durCnt ? Math.round((durSum / durCnt) / 1000) : null;
      const avgDurFmt = avgDurSec !== null
        ? `${Math.floor(avgDurSec / 60)}:${String(avgDurSec % 60).padStart(2, '0')}`
        : '';
      sonic = {
        sampleSize: audioFeatureTracks,
        energy: afCnt.energy ? roundN(afSum.energy / afCnt.energy, 2) : null,
        valence: afCnt.val ? roundN(afSum.val / afCnt.val, 2) : null,
        danceability: afCnt.dance ? roundN(afSum.dance / afCnt.dance, 2) : null,
        acousticness: afCnt.acoust ? roundN(afSum.acoust / afCnt.acoust, 2) : null,
        instrumentalness: afCnt.instr ? roundN(afSum.instr / afCnt.instr, 2) : null,
        tempoBpm: afCnt.tempo ? Math.round(afSum.tempo / afCnt.tempo) : null,
        majorPct: modeTotal ? Math.round((majorCnt / modeTotal) * 100) : null,
        minorPct: modeTotal ? Math.round((minorCnt / modeTotal) * 100) : null,
        avgDurationSec: avgDurSec,
        avgDurationFormatted: avgDurFmt
      };
    }

    const liveSharePct = totalEnabledRows ? Math.round((liveTrackCount / totalEnabledRows) * 1000) / 10 : 0;
    const liveLabel = liveSharePct >= 10
      ? 'Strong live-album listener'
      : (liveSharePct >= 3 ? 'Occasional live tracks' : 'Strongly prefers studio recordings');

    return {
      computedAt: Date.now(),
      uniqueItemsAnalyzed: totalEnabledRows,
      liveTrackCount,
      liveSharePct,
      liveLabel,
      topGenres,
      nicheGenres,
      artistTiers: {
        totalUniqueArtists,
        coreCount: coreArtists.length,
        regularCount: regularArtists.length,
        discoveryCount: discoveryArtists.length,
        oneOffSharePct,
        eclecticLabel,
        topCore: coreArtists.slice(0, 40),
        sampleRegular: regularArtists.slice(0, 40)
      },
      era: {
        decades,
        peakYears,
        oldestFavorites
      },
      popularity,
      sonic
    };
  };

  CC.formatTasteFingerprintForPrompt = (fp, compact = false) => {
    if (!fp || typeof fp !== 'object') return '';
    const lines = [];

    if (fp.topGenres?.length) {
      const lim = compact ? 12 : 25;
      lines.push(`TOP GENRES: ${fp.topGenres.slice(0, lim).map(g => `${g.genre} (${g.count})`).join(', ')}`);
    }
    if (fp.nicheGenres?.length) {
      const lim = compact ? 14 : 30;
      lines.push(`NICHE / LONG-TAIL GENRE POCKETS: ${fp.nicheGenres.slice(0, lim).map(g => g.genre).join(', ')}`);
    }
    if (fp.artistTiers?.totalUniqueArtists) {
      const at = fp.artistTiers;
      lines.push(`ARTIST DEPTH / ECLECTICNESS: ${at.eclecticLabel} — ${at.coreCount} Core Favorites (>=10 songs), ${at.regularCount} Familiar (3–9 songs), ${at.discoveryCount} 1–2 Song Discoveries (${at.oneOffSharePct}% one-off share across ${at.totalUniqueArtists} artists)`);
    }
    if (fp.era) {
      const decStr = Object.entries(fp.era.decades || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, compact ? 5 : 8)
        .map(([d, c]) => `${d}: ${c}`)
        .join(', ');
      const peakStr = (fp.era.peakYears || []).map(y => `${y.year} (${y.count})`).join(', ');
      if (decStr) lines.push(`ERA CURVE: ${decStr}${peakStr ? ` · Peak Years: ${peakStr}` : ''}`);
      if (!compact && fp.era.oldestFavorites?.length) {
        lines.push(`OLDEST FAVORITES: ${fp.era.oldestFavorites.join(' | ')}`);
      }
    }
    if (fp.popularity) {
      const pop = fp.popularity;
      lines.push(`POPULARITY PROFILE (${pop.sampleSize} tracks): avg ${pop.avg}/100, median ${pop.median}/100 (${pop.label}; ${pop.undergroundSharePct}% underground <=35, ${pop.mainstreamSharePct}% mainstream >=70)`);
    }
    if (fp.sonic && (fp.sonic.sampleSize > 0 || fp.sonic.avgDurationFormatted)) {
      const s = fp.sonic;
      const parts = [];
      if (s.energy !== null) parts.push(`Energy ${Math.round(s.energy * 100)}%`);
      if (s.valence !== null) parts.push(`Mood/Valence ${Math.round(s.valence * 100)}%`);
      if (s.danceability !== null) parts.push(`Danceability ${Math.round(s.danceability * 100)}%`);
      if (s.acousticness !== null) parts.push(`Acoustic ${Math.round(s.acousticness * 100)}%`);
      if (s.instrumentalness !== null) parts.push(`Instrumental ${Math.round(s.instrumentalness * 100)}%`);
      if (s.tempoBpm !== null) parts.push(`Avg Tempo ${s.tempoBpm} BPM`);
      if (s.majorPct !== null) parts.push(`Key ${s.majorPct}% Major / ${s.minorPct}% Minor`);
      if (s.avgDurationFormatted) parts.push(`Avg Track ${s.avgDurationFormatted}`);
      if (parts.length) lines.push(`SONIC FINGERPRINT: ${parts.join(' · ')}`);
    }
    if (fp.uniqueItemsAnalyzed > 0 && typeof fp.liveSharePct === 'number') {
      const lbl = fp.liveLabel || (fp.liveSharePct >= 10 ? 'Strong live-album listener' : (fp.liveSharePct >= 3 ? 'Occasional live tracks' : 'Strongly prefers studio recordings'));
      lines.push(`LIVE RECORDINGS SHARE: ${fp.liveSharePct}% (${lbl})`);
    }
    return lines.join('\n');
  };

  // Rebuild local matching indexes strictly from ENABLED services & ENABLED playlist buckets
  CC.rebuildMusicLibraryIndex = (rawProfile) => {
    const profile = CC.normalizeMusicLibraryProfile(rawProfile);
    const normArtistBase = (name) => CC.norm(name).replace(/^the\s+/, '').trim();

    const artistMap = {};
    const trackPairs = new Set();
    const trackTitles = new Set();
    const trackSourcesMap = {};
    const decades = {};
    const playlistSummaries = [];
    const enabledServices = new Set();
    let enabledBucketCount = 0;

    const ensureArtist = (name) => {
      const n = CC.norm(name);
      if (!n) return null;
      if (!artistMap[n]) {
        artistMap[n] = {
          name: String(name).trim(),
          count: 0,
          isTopArtist: false,
          isFollowed: false,
          tracks: new Set(),
          likedTracks: new Set(),
          topTracks: new Set(),
          albumTracks: new Set(),
          playlistTracks: new Set(),
          albums: new Set(),
          genres: new Set(),
          playlists: new Set(),
          services: new Set(),
          playlistTrackMap: {}
        };
      }
      return artistMap[n];
    };

    const ensureTrackSource = (artistName, trackTitle) => {
      const na = normArtistBase(artistName);
      const nt = CC.norm(trackTitle);
      if (!na || !nt) return null;
      const key = `${na}|${nt}`;
      if (!trackSourcesMap[key]) {
        trackSourcesMap[key] = {
          liked: false,
          top: false,
          album: false,
          playlists: new Set(),
          services: new Set()
        };
      }
      return trackSourcesMap[key];
    };

    for (const bucket of profile.importedSources) {
      if (!bucket || bucket.enabled === false) continue;
      if (profile.serviceSettings?.[bucket.serviceId]?.enabled === false) continue;

      enabledBucketCount++;
      enabledServices.add(bucket.serviceId);
      const svcMeta = CC.getMusicServiceMeta(bucket.serviceId);
      const plDisplay = bucket.name || 'Playlist';
      let bucketTrackHits = 0;

      for (const it of (bucket.items || [])) {
        if (!it) continue;
        const artists = Array.isArray(it.a) ? it.a : [];
        const cleanTitle = String(it.t || '').trim();
        const nt = cleanTitle ? CC.norm(cleanTitle) : '';
        const album = String(it.al || '').trim();
        const genres = Array.isArray(it.g) ? it.g : [];

        if (it.y) {
          const yrNum = Number(it.y);
          if (yrNum >= 1920 && yrNum <= 2035) {
            const dec = `${Math.floor(yrNum / 10) * 10}s`;
            decades[dec] = (decades[dec] || 0) + 1;
          }
        }

        if (cleanTitle && nt && bucket.kind !== 'artist') {
          trackTitles.add(nt);
          bucketTrackHits++;
        }

        for (const aName of artists) {
          const rec = ensureArtist(aName);
          if (!rec) continue;
          rec.services.add(svcMeta.name);
          genres.forEach(g => rec.genres.add(g));
          if (album) rec.albums.add(album);

          if (bucket.kind === 'artist') {
            rec.isFollowed = true;
            rec.count += 4;
            continue;
          }

          if (bucket.kind === 'album') {
            rec.count += cleanTitle ? 2 : 3;
            if (cleanTitle && nt) {
              rec.tracks.add(cleanTitle);
              rec.albumTracks.add(cleanTitle);
              const na = CC.norm(aName);
              if (na) trackPairs.add(`${na}|${nt}`);
              const srcRec = ensureTrackSource(aName, cleanTitle);
              if (srcRec) {
                srcRec.album = true;
                srcRec.services.add(svcMeta.name);
              }
            }
            continue;
          }

          if (bucket.kind === 'liked') {
            rec.count += 4;
            if (cleanTitle && nt) {
              rec.tracks.add(cleanTitle);
              rec.likedTracks.add(cleanTitle);
              const na = CC.norm(aName);
              if (na) trackPairs.add(`${na}|${nt}`);
              const srcRec = ensureTrackSource(aName, cleanTitle);
              if (srcRec) {
                srcRec.liked = true;
                srcRec.services.add(svcMeta.name);
              }
            }
            continue;
          }

          // Playlist bucket
          rec.count += 1;
          if (cleanTitle && nt) {
            rec.tracks.add(cleanTitle);
            rec.playlistTracks.add(cleanTitle);
            rec.playlists.add(plDisplay);
            if (!rec.playlistTrackMap[plDisplay]) rec.playlistTrackMap[plDisplay] = new Set();
            rec.playlistTrackMap[plDisplay].add(cleanTitle);
            const na = CC.norm(aName);
            if (na) trackPairs.add(`${na}|${nt}`);
            const srcRec = ensureTrackSource(aName, cleanTitle);
            if (srcRec) {
              srcRec.playlists.add(plDisplay);
              srcRec.services.add(svcMeta.name);
            }
          }
        }
      }

      playlistSummaries.push({
        sourceId: bucket.sourceId,
        serviceId: bucket.serviceId,
        serviceName: svcMeta.name,
        kind: bucket.kind,
        name: plDisplay,
        count: bucket.kind === 'artist' ? bucket.itemCount : (bucketTrackHits || bucket.itemCount || 0)
      });
    }

    const allArtists = {};
    Object.entries(artistMap).forEach(([k, v]) => {
      const plMapOut = {};
      Object.entries(v.playlistTrackMap || {}).forEach(([pl, setVal]) => {
        plMapOut[pl] = Array.from(setVal);
      });
      const uniqueTrackCount = v.tracks.size;
      const depthTier = uniqueTrackCount >= 10
        ? `Core Favorite: ${uniqueTrackCount} songs`
        : uniqueTrackCount >= 3
          ? `Familiar: ${uniqueTrackCount} songs`
          : uniqueTrackCount >= 1
            ? `${uniqueTrackCount === 1 ? '1-off' : '2-song'} discovery`
            : (v.isFollowed ? 'Followed Artist' : (v.albums.size ? 'Saved Album' : '1-off discovery'));

      allArtists[k] = {
        name: v.name,
        count: v.count,
        uniqueTrackCount,
        depthTier,
        isTopArtist: Boolean(v.isTopArtist || uniqueTrackCount >= 10),
        isFollowed: Boolean(v.isFollowed),
        tracks: Array.from(v.tracks),
        likedTracks: Array.from(v.likedTracks),
        topTracks: Array.from(v.topTracks),
        albumTracks: Array.from(v.albumTracks),
        playlistTracks: Array.from(v.playlistTracks),
        albums: Array.from(v.albums),
        genres: Array.from(v.genres).slice(0, 12),
        playlists: Array.from(v.playlists),
        services: Array.from(v.services),
        playlistTrackMap: plMapOut
      };
    });

    const trackSources = {};
    Object.entries(trackSourcesMap).forEach(([k, v]) => {
      trackSources[k] = {
        liked: Boolean(v.liked),
        top: Boolean(v.top),
        album: Boolean(v.album),
        playlists: Array.from(v.playlists),
        services: Array.from(v.services)
      };
    });

    const topArtists = Object.values(allArtists)
      .sort((a, b) => (b.uniqueTrackCount - a.uniqueTrackCount) || (b.count - a.count) || a.name.localeCompare(b.name))
      .map(x => x.name);

    profile.allArtists = allArtists;
    profile.topArtists = topArtists;
    profile.trackPairs = Array.from(trackPairs);
    profile.trackTitles = Array.from(trackTitles);
    profile.trackSources = trackSources;
    profile.playlistSummaries = playlistSummaries.sort((a, b) => b.count - a.count);
    profile.decades = decades;
    profile.totalTracks = trackPairs.size || trackTitles.size;
    profile.totalArtists = Object.keys(allArtists).length;
    profile.totalPlaylists = playlistSummaries.length;
    profile.enabledServiceCount = enabledServices.size;
    profile.enabledBucketCount = enabledBucketCount;
    profile.tasteFingerprint = CC.computeLibraryTasteFingerprint(profile);
    profile.provenanceVersion = 2;
    profile.userDisplayName = enabledServices.size
      ? `${enabledServices.size} Service${enabledServices.size === 1 ? '' : 's'}`
      : (profile.tasteDna ? 'Manual Profile' : '');

    return profile;
  };

  // Deterministic Per-Service / Per-Playlist Library CRDT Merge (commutative, associative, idempotent!)
  // Merges each sourceId using (updatedAt, rev) and deletedSourceIds tombstones ({ ts, rev }).
  CC.mergeMusicLibrariesDeterministic = (localLib, remoteLib) => {
    const loc = (localLib && typeof localLib === 'object') ? localLib : {};
    const rem = (remoteLib && typeof remoteLib === 'object') ? remoteLib : {};

    const normDel = (entry) => {
      if (!entry) return { ts: 0, rev: '' };
      if (typeof entry === 'number') return { ts: entry, rev: '' };
      return { ts: Number(entry.ts || 0), rev: String(entry.rev || '') };
    };

    // 1. Merge tombstones (latest (ts, rev) wins)
    const mergedDeleted = {};
    const foldDelMap = (mapObj) => {
      if (!mapObj || typeof mapObj !== 'object') return;
      for (const [sid, raw] of Object.entries(mapObj)) {
        if (!sid) continue;
        const next = normDel(raw);
        if (!next.ts && !next.rev) continue;
        const prev = mergedDeleted[sid];
        if (!prev || compareRevMeta(next.ts, next.rev, prev.ts, prev.rev) > 0) {
          mergedDeleted[sid] = next;
        }
      }
    };
    foldDelMap(loc.deletedSourceIds);
    foldDelMap(rem.deletedSourceIds);

    // 2. Merge per-service settings (enabled/added) strictly by (updatedAt, rev) — NEVER OR-merge `added`!
    const mergedServices = {};
    const locSvc = (loc.serviceSettings && typeof loc.serviceSettings === 'object') ? loc.serviceSettings : {};
    const remSvc = (rem.serviceSettings && typeof rem.serviceSettings === 'object') ? rem.serviceSettings : {};
    const allSvcIds = new Set([...Object.keys(locSvc), ...Object.keys(remSvc)]);
    for (const svcId of allSvcIds) {
      const a = locSvc[svcId];
      const b = remSvc[svcId];
      if (!a) { mergedServices[svcId] = { ...b }; continue; }
      if (!b) { mergedServices[svcId] = { ...a }; continue; }
      const cmp = compareRevMeta(Number(a.updatedAt || 0), String(a.rev || ''), Number(b.updatedAt || 0), String(b.rev || ''));
      let win;
      if (cmp !== 0) {
        win = cmp > 0 ? { ...a } : { ...b };
      } else {
        // Deterministic tie-breaker when (updatedAt, rev) are identical: prefer deleted (`added: false`), then disabled
        const aKey = `${a.added ? 1 : 0}|${a.enabled !== false ? 1 : 0}`;
        const bKey = `${b.added ? 1 : 0}|${b.enabled !== false ? 1 : 0}`;
        win = aKey.localeCompare(bKey) <= 0 ? { ...a } : { ...b };
      }
      mergedServices[svcId] = win;
    }

    // 3. Merge importedSources per stable sourceId using (updatedAt, rev) + tombstones
    const locSources = new Map();
    const remSources = new Map();
    const indexSrc = (arr, targetMap) => {
      if (!Array.isArray(arr)) return;
      for (const s of arr) {
        if (!s || typeof s !== 'object' || !s.sourceId || !Array.isArray(s.items)) continue;
        const prev = targetMap.get(s.sourceId);
        if (!prev || compareRevMeta(Number(s.updatedAt || 0), String(s.rev || ''), Number(prev.updatedAt || 0), String(prev.rev || '')) > 0) {
          targetMap.set(s.sourceId, s);
        }
      }
    };
    indexSrc(loc.importedSources, locSources);
    indexSrc(rem.importedSources, remSources);

    const allSourceIds = new Set([...locSources.keys(), ...remSources.keys()]);
    const mergedSources = [];

    for (const sid of allSourceIds) {
      const a = locSources.get(sid);
      const b = remSources.get(sid);
      let win = null;
      if (!a) win = b;
      else if (!b) win = a;
      else {
        const cmp = compareRevMeta(Number(a.updatedAt || 0), String(a.rev || ''), Number(b.updatedAt || 0), String(b.rev || ''));
        if (cmp !== 0) win = cmp > 0 ? a : b;
        else {
          // Strict deterministic tie-breaker
          const ah = `${a.contentHash || ''}|${a.enabled !== false ? 1 : 0}|${a.itemCount || 0}`;
          const bh = `${b.contentHash || ''}|${b.enabled !== false ? 1 : 0}|${b.itemCount || 0}`;
          win = ah.localeCompare(bh) >= 0 ? a : b;
        }
      }
      if (!win) continue;

      const del = mergedDeleted[sid];
      if (del && compareRevMeta(del.ts, del.rev, Number(win.updatedAt || 0), String(win.rev || '')) >= 0) {
        // Tombstone is newer or equal — keep deleted!
        continue;
      }
      // Keep deletedSourceIds tombstones intact (NEVER prune during merge!) so older remote library files never resurrect deleted items!
      mergedSources.push({ ...win });
      // Ensure owning service is marked present when an active source survives
      if (win.serviceId && (!mergedServices[win.serviceId] || !mergedServices[win.serviceId].added)) {
        mergedServices[win.serviceId] = {
          ...(mergedServices[win.serviceId] || {}),
          enabled: mergedServices[win.serviceId]?.enabled !== false,
          added: true,
          updatedAt: Math.max(Number(mergedServices[win.serviceId]?.updatedAt || 0), Number(win.updatedAt || 0)),
          rev: String(win.rev || '')
        };
      }
    }

    mergedSources.sort((a, b) =>
      String(a.serviceId || '').localeCompare(String(b.serviceId || '')) ||
      String(a.kind || '').localeCompare(String(b.kind || '')) ||
      String(a.sourceId || '').localeCompare(String(b.sourceId || ''))
    );

    return {
      serviceSettings: mergedServices,
      importedSources: mergedSources,
      deletedSourceIds: mergedDeleted,
      libraryUpdatedAt: Math.max(Number(loc.libraryUpdatedAt || 0), Number(rem.libraryUpdatedAt || 0))
    };
  };

  CC.parseDelimitedText = (rawText, forcedDelimiter = '', maxRows = MAX_CSV_ROWS) => {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    if (text.length > MAX_ZIP_EXPANDED_BYTES) {
      throw new Error(`CSV file exceeds ${Math.round(MAX_ZIP_EXPANDED_BYTES / (1024 * 1024))} MiB text safety limit`);
    }
    let delim = forcedDelimiter || '';
    if (!delim) {
      // Inspect first non-empty line outside quotes to detect TSV vs CSV vs semicolon-CSV
      const lines = text.split(/\r?\n/);
      const sample = lines.find(l => l.trim().length > 0) || '';
      let tabs = 0, commas = 0, semis = 0, inQ = false;
      for (let i = 0; i < sample.length; i++) {
        const ch = sample[i];
        if (ch === '"') inQ = !inQ;
        else if (!inQ) {
          if (ch === '\t') tabs++;
          else if (ch === ',') commas++;
          else if (ch === ';') semis++;
        }
      }
      if (tabs > commas && tabs > 0) delim = '\t';
      else if (commas === 0 && tabs === 0 && semis > 0) delim = ';';
      else delim = ',';
    }
    const out = [];
    let row = [], cur = '', inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i], next = text[i + 1];
      if (inQ) {
        if (c === '"' && next === '"') { cur += '"'; i++; }
        else if (c === '"') inQ = false;
        else cur += c;
      } else {
        if (c === '"') inQ = true;
        else if (c === delim) { row.push(cur); cur = ''; }
        else if (c === '\n' || c === '\r') {
          if (c === '\r' && next === '\n') i++;
          row.push(cur);
          if (row.some(x => x !== '')) {
            out.push(row);
            if (out.length > maxRows) {
              throw new Error(`CSV exceeds maximum allowed ${maxRows.toLocaleString()} rows`);
            }
          }
          row = []; cur = '';
        } else cur += c;
      }
    }
    if (cur || row.length) {
      row.push(cur);
      out.push(row);
      if (out.length > maxRows) {
        throw new Error(`CSV exceeds maximum allowed ${maxRows.toLocaleString()} rows`);
      }
    }
    return { delimiter: delim, rows: out };
  };

  CC.parseCSV = (text) => CC.parseDelimitedText(text, ',').rows;

  // ==================== GOOGLE DRIVE V2 IMMUTABLE-BATCH CLOUD SYNC ====================
  const GDRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  const GDRIVE_V2_SNAPSHOT_RX = /^ss_v2_snapshot_([a-z0-9_-]+)\.json$/i;
  const GDRIVE_V2_BATCH_RX = /^ss_v2_batch_([a-z0-9_-]+)\.json$/i;
  const GDRIVE_V2_SECRETS_RX = /^ss_v2_secrets_([a-z0-9_-]+)\.json$/i;
  const GDRIVE_V2_LIBRARY_RX = /^ss_v2_library_([a-z0-9_-]+)\.json$/i;
  const GDRIVE_LEGACY_STATE_NAMES = ['softspot_state.json', 'cratecheck_state.json'];
  const GDRIVE_LEGACY_DELTA_RX = /^delta_\d+_[a-z0-9]+\.json$/i;
  const GDRIVE_SESSION_KEY = 'cratecheck_gdrive_sess_v1';
  const CLOUD_OUTBOX_KEY = 'cloud_outbox_v2';
  const CLOUD_META_KEY = 'cloud_sync_meta_v2';
  const SYNC_ID_ALIASES_KEY = 'sync_id_aliases_v1';
  const MUSIC_LIBRARY_PENDING_KEY = 'music_library_pending_v2';

  const PREF_KEYS = [
    'theme', 'geminiModel', 'geminiPaidTier', 'autoPlayHighlight', 'autoDetective', 'autoGradeOnScan',
    'autoCropPhotos', 'autoExtractSpineFromCover', 'photoQuality',
    'displayCurrency', 'fetchVgSuggestions', 'threshold', 'voice', 'discogsCustomFolderRule',
    'showSpotify', 'showApple', 'showTidal', 'showYoutubeMusic', 'showAmazonMusic',
    'showDeezer', 'showSoundCloud', 'showQobuz', 'showPandora', 'showLastFm', 'showYoutube'
  ];
  const SECRET_KEYS = [
    'geminiKey', 'discogsToken', 'discogsUser', 'discogsFolderId',
    'discogsFolders', 'discogsFields'
  ];
  CC.PREF_KEYS = PREF_KEYS;
  CC.SECRET_KEYS = SECRET_KEYS;
  const STASH_MERGE_FIELDS = [
    'title', 'artist', 'catno', 'format', 'year', 'label', 'country', 'genres',
    'media_condition', 'sleeve_condition', 'condition_note',
    'playback_status', 'playback_issues', 'playback_side',
    'photo_slots', 'thumbs', 'thumb_data_url', 'spine_thumb_url', 'spine_source_url', 'spine_flipped',
    'taste_score', 'taste_verdict', 'taste_summary', 'context_note',
    'notable_songs', 'litmus_track', 'litmus_artist', 'taste_scored_at', 'taste_profile_ts',
    'discogs_id', 'master_id', 'discogs_account', 'discogs_instance_id',
    'discogs_folder_id', 'discogs_folder_verified_at', 'intended_discogs_folder_id',
    'synced_to_discogs', 'discogs_removed', 'discogs_removed_at', 'discogs_link_ambiguous',
    'pending_discogs_sync', 'pending_field_sync', 'pending_delete_old', 'pending_folder_move',
    'rating', 'is_high_value', 'is_scarce', 'est_price', 'est_currency', 'est_usd',
    'lowest_price', 'lowest_currency', 'vg_plus_price', 'vg_plus_currency',
    'num_for_sale', 'have', 'want', 'tracklist', 'pressing_notes', 'discogs_details_synced_at', 'price_refreshed_at',
    'discogs_url', 'discogs_thumb', 'is_conservative_tiebreak', 'tiebreak_confirmed', 'spotify_matches',
    'is_franken_copy', 'franken_type', 'franken_note', 'needs_verification', 'is_sealed', 'is_signed'
  ];

  let gToken = '';
  let gTokenExp = 0;
  let gSessionEpoch = 1;
  try {
    const rawSess = localStorage.getItem(GDRIVE_SESSION_KEY) || sessionStorage.getItem(GDRIVE_SESSION_KEY) || 'null';
    const savedSess = JSON.parse(rawSess);
    if (savedSess?.token && savedSess.exp > Date.now() + 20000) {
      gToken = savedSess.token;
      gTokenExp = savedSess.exp;
      localStorage.setItem(GDRIVE_SESSION_KEY, JSON.stringify({ token: gToken, exp: gTokenExp }));
    }
  } catch (_) {}

  CC.getPendingCloudChanges = () => {
    try { return Math.max(0, Number(localStorage.getItem(CC.CLOUD_DIRTY_KEY) || 0) || 0); }
    catch (_) { return 0; }
  };

  CC.setPendingCloudChanges = (count) => {
    try { localStorage.setItem(CC.CLOUD_DIRTY_KEY, String(Math.max(0, Math.floor(Number(count) || 0)))); }
    catch (_) {}
  };

  CC.getCloudOutbox = async () => {
    try {
      const rec = await CC.idbGet('meta', CLOUD_OUTBOX_KEY);
      const q = Array.isArray(rec?.value?.queue) ? rec.value.queue : [];
      return q;
    } catch (_) { return []; }
  };

  CC.getCloudSyncMeta = async () => {
    try {
      const rec = await CC.idbGet('meta', CLOUD_META_KEY);
      const v = rec?.value || {};
      return {
        appliedBatchIds: Object.assign({}, v.appliedBatchIds || {}),
        conflicts: Array.isArray(v.conflicts) ? v.conflicts : [],
        deviceId: v.deviceId || CC.getDeviceId()
      };
    } catch (_) {
      return { appliedBatchIds: {}, conflicts: [], deviceId: CC.getDeviceId() };
    }
  };

  // Stamp revision ancestry & per-field revisions on a Stash record before committing
  CC.stampStashRevision = (record, prevRecord = null, changedFields = null) => {
    const now = Date.now();
    const rev = CC.newRev();
    const deviceId = CC.getDeviceId();
    const rec = { ...record };
    if (!rec.sync_id) rec.sync_id = prevRecord?.sync_id || CC.generateSyncId();
    rec.parent_rev = prevRecord?.rev || rec.rev || null;
    rec.rev = rev;
    rec.updated_at = now;
    if (!rec.created_at) rec.created_at = prevRecord?.created_at || now;

    const fRevs = Object.assign({}, prevRecord?.field_revs || rec.field_revs || {});
    const fMeta = Object.assign({}, prevRecord?._fieldMeta || rec._fieldMeta || {});
    const fieldsToStamp = Array.isArray(changedFields)
      ? changedFields
      : STASH_MERGE_FIELDS.filter(f => {
          if (!prevRecord) return rec[f] !== undefined && !isMergeValueEmpty(f, rec[f]);
          return JSON.stringify(rec[f]) !== JSON.stringify(prevRecord[f]);
        });
    fieldsToStamp.forEach(f => {
      const entry = { ts: now, rev, deviceId };
      fRevs[f] = entry;
      fMeta[f] = entry;
    });

    // Independent per-slot photo revisions: photo_slots.front / photo_slots.back / photo_slots.extras
    // Allows Phone replacing Front and PC replacing Back to merge cleanly without clobbering each other.
    if (rec.photo_slots && typeof rec.photo_slots === 'object') {
      const prevSlots = prevRecord ? CC.normalizePhotoSlots(prevRecord) : { front: '', back: '', extras: [] };
      const nextSlots = CC.normalizePhotoSlots(rec);

      // Upgraded v2.2.0 record support: if prevRecord had photo_slots or legacy thumbs without
      // per-slot field_revs yet, initialize missing sub-slot revisions from prevRecord's baseline
      // BEFORE stamping the newly changed slot(s) so concurrent Phone/PC edits merge cleanly.
      if (prevRecord) {
        const hasPrevPhotos = Boolean(
          (prevRecord.photo_slots && typeof prevRecord.photo_slots === 'object') ||
          (Array.isArray(prevRecord.thumbs) && prevRecord.thumbs.length > 0) ||
          prevSlots.front || prevSlots.back || prevSlots.extras.length > 0
        );
        if (hasPrevPhotos) {
          const baseParent = prevRecord.field_revs?.photo_slots ||
            prevRecord._fieldMeta?.photo_slots ||
            { ts: Number(prevRecord.updated_at || prevRecord.created_at || 1), rev: prevRecord.rev || '' };
          const baseline = {
            ts: Number(baseParent.ts || prevRecord.updated_at || prevRecord.created_at || 1),
            rev: baseParent.rev || prevRecord.rev || '',
            ...(baseParent.deviceId ? { deviceId: baseParent.deviceId } : {})
          };
          ['photo_slots.front', 'photo_slots.back', 'photo_slots.extras'].forEach(sk => {
            if (!fRevs[sk]) fRevs[sk] = { ...baseline };
            if (!fMeta[sk]) fMeta[sk] = { ...baseline };
          });
        }
      }

      const prevExtrasRev = prevRecord?.field_revs?.['photo_slots.extras']?.rev || null;
      const slotChecks = [
        ['photo_slots.front', prevSlots.front, nextSlots.front, Boolean(nextSlots.front)],
        ['photo_slots.back', prevSlots.back, nextSlots.back, Boolean(nextSlots.back)],
        ['photo_slots.extras', prevSlots.extras, nextSlots.extras, nextSlots.extras.length > 0]
      ];
      slotChecks.forEach(([k, pv, nv, nonEmpty]) => {
        const changed = prevRecord ? (JSON.stringify(pv) !== JSON.stringify(nv)) : nonEmpty;
        if (changed) {
          const entry = k === 'photo_slots.extras'
            ? { ts: now, rev, deviceId, parentRev: prevExtrasRev }
            : { ts: now, rev, deviceId };
          fRevs[k] = entry;
          fMeta[k] = entry;
        }
      });

      // CRDT per-photo extra_added & extra_tombstones tracking alongside photo_slots.extras
      const extraAdded = Object.assign({}, prevSlots.extra_added || {}, nextSlots.extra_added || {});
      const extraTombstones = Object.assign({}, prevSlots.extra_tombstones || {}, nextSlots.extra_tombstones || {});
      const baseExtraMeta = {
        ts: Number(prevRecord?.field_revs?.['photo_slots.extras']?.ts || prevRecord?.updated_at || prevRecord?.created_at || 1),
        rev: String(prevRecord?.field_revs?.['photo_slots.extras']?.rev || prevRecord?.rev || ''),
        ...(prevRecord?.field_revs?.['photo_slots.extras']?.deviceId ? { deviceId: prevRecord.field_revs['photo_slots.extras'].deviceId } : {})
      };
      const prevExtraKeys = new Set();
      prevSlots.extras.forEach(src => {
        const k = CC.getPhotoKey(src);
        if (!k) return;
        prevExtraKeys.add(k);
        if (!extraAdded[k]) extraAdded[k] = { ...baseExtraMeta };
      });
      const nextExtraKeys = new Set();
      nextSlots.extras.forEach(src => {
        const k = CC.getPhotoKey(src);
        if (!k) return;
        nextExtraKeys.add(k);
      });

      if (prevRecord) {
        prevExtraKeys.forEach(k => {
          if (!nextExtraKeys.has(k)) {
            extraTombstones[k] = { ts: now, rev, deviceId };
          }
        });
        nextExtraKeys.forEach(k => {
          const tomb = extraTombstones[k];
          const add = extraAdded[k];
          const wasTombstoned = Boolean(tomb && (!add || compareRevMeta(Number(tomb.ts || 0), String(tomb.rev || ''), Number(add.ts || 0), String(add.rev || '')) >= 0));
          if (!prevExtraKeys.has(k) || wasTombstoned) {
            extraAdded[k] = { ts: now, rev, deviceId };
          }
        });
      } else {
        nextExtraKeys.forEach(k => {
          if (!extraAdded[k]) extraAdded[k] = { ts: now, rev, deviceId };
        });
      }

      rec.photo_slots = {
        front: nextSlots.front,
        back: nextSlots.back,
        extras: nextSlots.extras,
        extra_added: extraAdded,
        extra_tombstones: extraTombstones
      };
    }

    rec.field_revs = fRevs;
    rec._fieldMeta = fMeta;
    return rec;
  };

  CC.getSyncIdAliases = async () => {
    try {
      const rec = await CC.idbGet('meta', SYNC_ID_ALIASES_KEY);
      return Object.assign({}, rec?.value || {});
    } catch (_) {
      return {};
    }
  };

  function resolveCanonicalSyncId(sid, aliasMap) {
    let cur = String(sid || '');
    if (!cur || !aliasMap) return cur;
    const seen = new Set();
    while (aliasMap[cur]?.targetSyncId && !seen.has(cur)) {
      seen.add(cur);
      cur = String(aliasMap[cur].targetSyncId);
    }
    return cur;
  }

  function mergeAliasMaps(a, b) {
    const out = Object.assign({}, a || {});
    Object.entries(b || {}).forEach(([retiredSid, entry]) => {
      if (!retiredSid || !entry?.targetSyncId || retiredSid === entry.targetSyncId) return;
      const prev = out[retiredSid];
      if (!prev) {
        out[retiredSid] = { ...entry };
      } else {
        // Pick deterministic target (lexicographically smaller targetSyncId wins consistently across devices)
        const target = String(entry.targetSyncId).localeCompare(String(prev.targetSyncId)) <= 0
          ? entry.targetSyncId
          : prev.targetSyncId;
        out[retiredSid] = {
          ...prev,
          ...entry,
          targetSyncId: target,
          retiredAt: Math.max(Number(prev.retiredAt || 0), Number(entry.retiredAt || 0))
        };
      }
    });
    // Flatten chains (path compression)
    Object.keys(out).forEach(k => {
      const finalTarget = resolveCanonicalSyncId(k, out);
      if (finalTarget && finalTarget !== k) out[k].targetSyncId = finalTarget;
      else delete out[k];
    });
    return out;
  }

  // Read multiple meta keys inside an active readwrite IndexedDB transaction synchronously via onsuccess chaining
  function readMetaInTx(metaStore, keys, onDone) {
    const out = {};
    let remaining = keys.length;
    if (!remaining) { onDone(out); return; }
    keys.forEach(k => {
      const req = metaStore.get(k);
      req.onsuccess = () => {
        out[k] = req.result?.value;
        if (--remaining === 0) onDone(out);
      };
    });
  }

  function hashString64Hex(str) {
    const s = String(str || '');
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (c + i);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }

  // Fast synchronous deterministic photo key helper for CRDT extra-slot tracking
  CC.getPhotoKey = (src) => {
    const s = String(src || '').trim();
    if (!s) return '';
    if (s.startsWith('gdrive:')) return s;
    if (s.startsWith('data:image/')) return 'fp_' + hashString64Hex(s);
    return s;
  };

  function cleanExtraMetaMap(obj) {
    const out = {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        if (k && v && typeof v === 'object') out[String(k)] = { ...v };
      }
    }
    return out;
  }

  // Stable named photo slots helper (migrates legacy positional thumbs cleanly)
  CC.normalizePhotoSlots = (rec) => {
    if (rec && rec.photo_slots && typeof rec.photo_slots === 'object') {
      return {
        front: String(rec.photo_slots.front || ''),
        back: String(rec.photo_slots.back || ''),
        extras: Array.isArray(rec.photo_slots.extras) ? rec.photo_slots.extras.filter(Boolean).map(String) : [],
        extra_added: cleanExtraMetaMap(rec.photo_slots.extra_added),
        extra_tombstones: cleanExtraMetaMap(rec.photo_slots.extra_tombstones)
      };
    }
    const legacy = Array.isArray(rec?.thumbs) && rec.thumbs.length
      ? rec.thumbs.filter(Boolean).map(String)
      : (rec?.thumb_data_url && (String(rec.thumb_data_url).startsWith('data:image/') || String(rec.thumb_data_url).startsWith('gdrive:'))
        ? [String(rec.thumb_data_url)]
        : []);
    return {
      front: legacy[0] || '',
      back: legacy[1] || '',
      extras: legacy.slice(2),
      extra_added: {},
      extra_tombstones: {}
    };
  };

  CC.deriveThumbsFromSlots = (slots, discogsThumb = '') => {
    const s = slots || { front: '', back: '', extras: [] };
    const extras = Array.isArray(s.extras) ? s.extras.filter(Boolean) : [];
    const thumbs = [s.front, s.back, ...extras].filter(Boolean);
    const thumb_data_url = s.front || s.back || extras[0] || discogsThumb || '';
    return { thumbs, thumb_data_url };
  };

  // Atomic live-row Stash mutation: re-reads live row + tombstones + outbox inside ONE readwrite transaction.
  // If the item was deleted/tombstoned while photo work was in flight, aborts cleanly without recreating it!
  CC.mutateStashItemIfAlive = async (id, syncId, updaterFn, changedFields = null) => withLocalCommitLock(async () => {
    let outcome = { aborted: true, reason: 'missing', savedStash: null, pendingCount: 0 };
    await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
      readMetaInTx(metaStore, ['deleted_sync_ids', SYNC_ID_ALIASES_KEY, CLOUD_OUTBOX_KEY], (m) => {
        const deletedMap = Object.assign({}, m.deleted_sync_ids || {});
        const aliases = Object.assign({}, m[SYNC_ID_ALIASES_KEY] || {});
        const liveQueue = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue.slice() : [];

        const finishWithLiveRow = (liveRow) => {
          if (!liveRow) {
            outcome = { aborted: true, reason: 'deleted', savedStash: null, pendingCount: liveQueue.length };
            return;
          }
          const canonSid = resolveCanonicalSyncId(liveRow.sync_id || syncId || '', aliases);
          const delTs = normTombstoneTs(deletedMap[canonSid]);
          const recTs = Number(liveRow.updated_at || liveRow.created_at || 0);
          if (delTs > 0 && delTs >= recTs) {
            outcome = { aborted: true, reason: 'tombstoned', savedStash: null, pendingCount: liveQueue.length };
            return;
          }
          const nextRaw = updaterFn({ ...liveRow });
          if (!nextRaw) {
            outcome = { aborted: true, reason: 'noop', savedStash: liveRow, pendingCount: liveQueue.length };
            return;
          }
          const stamped = CC.stampStashRevision(nextRaw, liveRow, changedFields);
          stamped.sync_id = canonSid || stamped.sync_id || CC.generateSyncId();
          if (liveRow.id !== undefined) stamped.id = liveRow.id;
          stashStore.put(stamped);

          const opCopy = { ...stamped };
          delete opCopy.id;
          const now = Date.now();
          liveQueue.push({
            batchId: CC.newBatchId(),
            accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
            createdAt: now,
            deviceId: CC.getDeviceId(),
            status: 'queued',
            ops: [{ type: 'upsert_stash', sync_id: stamped.sync_id, record: opCopy }]
          });
          metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: liveQueue } });
          outcome = { aborted: false, reason: '', savedStash: stamped, pendingCount: liveQueue.length };
        };

        if (id !== undefined && id !== null) {
          const getReq = stashStore.get(id);
          getReq.onsuccess = () => {
            if (getReq.result) {
              finishWithLiveRow(getReq.result);
            } else if (syncId) {
              const allReq = stashStore.getAll();
              allReq.onsuccess = () => {
                const targetCanon = resolveCanonicalSyncId(syncId, aliases);
                const found = (allReq.result || []).find(r => resolveCanonicalSyncId(r.sync_id || '', aliases) === targetCanon);
                finishWithLiveRow(found || null);
              };
            } else {
              finishWithLiveRow(null);
            }
          };
        } else if (syncId) {
          const allReq = stashStore.getAll();
          allReq.onsuccess = () => {
            const targetCanon = resolveCanonicalSyncId(syncId, aliases);
            const found = (allReq.result || []).find(r => resolveCanonicalSyncId(r.sync_id || '', aliases) === targetCanon);
            finishWithLiveRow(found || null);
          };
        } else {
          finishWithLiveRow(null);
        }
      });
    });

    if (!outcome.aborted) CC.setPendingCloudChanges(outcome.pendingCount);
    return outcome;
  });

  // Atomic live-row BATCH Stash mutation inside ONE readwrite transaction:
  // Re-reads live stash rows, tombstones, aliases & outbox; skips deleted/tombstoned rows (never resurrects!),
  // applies ONLY patchFn(liveRow) so concurrent edits to notes/grades/photos survive, and queues ONE outbox batch.
  CC.mutateBatchStashItemsIfAlive = async (updatesList = [], changedFields = null, queueOutbox = true) => withLocalCommitLock(async () => {
    let updatedCount = 0;
    let skippedDeletedCount = 0;
    let pendingCount = 0;
    const list = Array.isArray(updatesList) ? updatesList : [];
    if (!list.length) return { updatedCount: 0, skippedDeletedCount: 0, pendingCount: 0 };

    await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
      const allReq = stashStore.getAll();
      allReq.onsuccess = () => {
        const liveRows = Array.isArray(allReq.result) ? allReq.result : [];
        readMetaInTx(metaStore, ['deleted_sync_ids', SYNC_ID_ALIASES_KEY, CLOUD_OUTBOX_KEY], (m) => {
          const deletedMap = Object.assign({}, m.deleted_sync_ids || {});
          const aliases = Object.assign({}, m[SYNC_ID_ALIASES_KEY] || {});
          const liveQueue = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue.slice() : [];
          pendingCount = liveQueue.length;

          const liveById = new Map();
          const liveByCanonSid = new Map();
          liveRows.forEach(r => {
            if (r.id !== undefined && r.id !== null) liveById.set(r.id, r);
            if (r.sync_id) {
              const cSid = resolveCanonicalSyncId(r.sync_id, aliases);
              if (cSid) liveByCanonSid.set(cSid, r);
            }
          });

          const ops = [];
          for (const entry of list) {
            if (!entry || typeof entry.patchFn !== 'function') continue;
            let liveRow = (entry.id !== undefined && entry.id !== null) ? liveById.get(entry.id) : null;
            if (!liveRow && entry.sync_id) {
              const targetCanon = resolveCanonicalSyncId(entry.sync_id, aliases);
              if (targetCanon) liveRow = liveByCanonSid.get(targetCanon) || null;
            }
            if (!liveRow) {
              skippedDeletedCount++;
              continue;
            }
            const canonSid = resolveCanonicalSyncId(liveRow.sync_id || entry.sync_id || '', aliases);
            const delTs = normTombstoneTs(deletedMap[canonSid]);
            const recTs = Number(liveRow.updated_at || liveRow.created_at || 0);
            if (delTs > 0 && delTs >= recTs) {
              skippedDeletedCount++;
              continue;
            }
            const nextRaw = entry.patchFn({ ...liveRow });
            if (!nextRaw) continue;

            const stamped = CC.stampStashRevision(nextRaw, liveRow, changedFields);
            stamped.sync_id = canonSid || stamped.sync_id || CC.generateSyncId();
            if (liveRow.id !== undefined) stamped.id = liveRow.id;
            stashStore.put(stamped);

            if (stamped.id !== undefined && stamped.id !== null) liveById.set(stamped.id, stamped);
            if (stamped.sync_id) liveByCanonSid.set(resolveCanonicalSyncId(stamped.sync_id, aliases), stamped);

            const opCopy = { ...stamped };
            delete opCopy.id;
            ops.push({ type: 'upsert_stash', sync_id: stamped.sync_id, record: opCopy });
            updatedCount++;
          }

          if (queueOutbox && ops.length > 0) {
            liveQueue.push({
              batchId: CC.newBatchId(),
              accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
              createdAt: Date.now(),
              deviceId: CC.getDeviceId(),
              status: 'queued',
              ops
            });
            metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: liveQueue } });
            pendingCount = liveQueue.length;
          }
        });
      };
    });

    if (queueOutbox && updatedCount > 0) {
      CC.setPendingCloudChanges(pendingCount);
    }
    return { updatedCount, skippedDeletedCount, pendingCount };
  });

  // Atomic Music Library & Taste Profile mutator (C05):
  // Runs inside ONE readwrite transaction with monotonic timestamps and a unique pending-library token
  // so mid-upload edits are NEVER lost or cleared when an earlier upload finishes.
  CC.getPendingLibraryToken = async () => {
    try {
      const rec = await CC.idbGet('meta', MUSIC_LIBRARY_PENDING_KEY);
      return String(rec?.value?.token || '');
    } catch (_) { return ''; }
  };

  CC.updateMusicProfile = async (mutatorFn, opts = {}) => withLocalCommitLock(async () => {
    const {
      rebuildLibrary = true,
      markLibraryPending = false,
      queueTasteOp = false
    } = opts || {};

    let updatedProfile = null;
    let pendingLibToken = '';
    let pendingCount = null;
    let mutated = true;

    await CC.idbAtomicWrite(({ metaStore }) => {
      readMetaInTx(metaStore, ['spotify_profile', CLOUD_OUTBOX_KEY, MUSIC_LIBRARY_PENDING_KEY], (m) => {
        const curNorm = CC.normalizeMusicLibraryProfile(m.spotify_profile || null);
        const minTs = Math.max(
          Number(curNorm.libraryUpdatedAt || 0),
          Number(curNorm.dnaUpdatedAt || 0),
          Number(curNorm.syncedAt || 0)
        );
        const editNow = CC.nextEditTime(minTs);
        const res = typeof mutatorFn === 'function' ? mutatorFn(curNorm, { now: editNow }) : curNorm;
        if (res === false) {
          mutated = false;
          updatedProfile = curNorm;
          return;
        }
        let nextProf = (res && typeof res === 'object') ? res : curNorm;
        if (rebuildLibrary) {
          nextProf = CC.rebuildMusicLibraryIndex(nextProf);
        }
        metaStore.put({ key: 'spotify_profile', value: nextProf });
        updatedProfile = nextProf;

        if (markLibraryPending) {
          pendingLibToken = CC.newBatchId();
          metaStore.put({ key: MUSIC_LIBRARY_PENDING_KEY, value: { token: pendingLibToken, updatedAt: editNow } });
        }

        if (queueTasteOp) {
          const liveQueue = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue.slice() : [];
          liveQueue.push({
            batchId: CC.newBatchId(),
            accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
            createdAt: editNow,
            deviceId: CC.getDeviceId(),
            status: 'queued',
            ops: [{
              type: 'taste_profile',
              tasteDna: nextProf.tasteDna || '',
              tasteProfileOrigin: nextProf.tasteProfileOrigin || 'manual',
              tasteManualSeed: nextProf.tasteManualSeed || '',
              dnaDraftedLibrarySig: nextProf.dnaDraftedLibrarySig || '',
              softSpots: '',
              dnaUpdatedAt: Number(nextProf.dnaUpdatedAt || editNow)
            }]
          });
          metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: liveQueue } });
          pendingCount = liveQueue.length;
        }
      });
    });

    if (mutated && markLibraryPending) {
      CC.cfg.libraryDirty = true;
      CC.persistCfg();
    }
    if (pendingCount !== null) {
      CC.setPendingCloudChanges(pendingCount);
    }
    return { mutated, profile: updatedProfile, pendingLibToken, pendingCount };
  });

  // Serialized atomic local mutation: reads & updates stash/outbox/tombstones/aliases inside ONE readwrite transaction (safe across tabs!)
  // Re-reads live Stash row + deleted_sync_ids inside the tx so a stale edit can NEVER resurrect a deleted item (C01).
  CC.commitLocalMutation = async (opts = {}) => withLocalCommitLock(async () => {
    const {
      upsertStash = null,
      deleteStash = null, // { id, sync_id }
      metaPuts = [],      // [{ key, value }]
      metaDeletes = [],   // ['key']
      extraOps = [],      // [{ type, ... }]
      queueOutbox = true,
      allowResurrect = false
    } = opts || {};

    let savedStash = upsertStash ? { ...upsertStash } : null;
    let assignedId = savedStash?.id;
    let createdBatch = null;
    let pendingCount = 0;
    let skippedDeleted = false;

    await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
      const finishInTx = (liveRows) => {
        readMetaInTx(metaStore, [CLOUD_OUTBOX_KEY, 'deleted_sync_ids', SYNC_ID_ALIASES_KEY], (m) => {
          const outboxBefore = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue : [];
          const deletedBefore = m.deleted_sync_ids || {};
          const aliases = m[SYNC_ID_ALIASES_KEY] || {};
          const now = CC.nextEditTime();
          const ops = [...extraOps];

          if (savedStash) {
            if (!savedStash.sync_id) savedStash.sync_id = CC.generateSyncId();
            savedStash.sync_id = resolveCanonicalSyncId(savedStash.sync_id, aliases);
            const delEntry = deletedBefore[savedStash.sync_id];
            const delTs = normTombstoneTs(delEntry);
            const recTs = Number(savedStash.updated_at || savedStash.created_at || 0);
            const liveBySync = (liveRows || []).find(r => r && resolveCanonicalSyncId(r.sync_id || '', aliases) === savedStash.sync_id);
            const liveById = (savedStash.id !== undefined && savedStash.id !== null)
              ? (liveRows || []).find(r => r && r.id === savedStash.id)
              : null;

            // Refuse to resurrect an item that was concurrently deleted (either tombstoned >= recTs, or editing an existing id that disappeared)
            if (!allowResurrect && (
              (delTs > 0 && delTs >= recTs) ||
              (savedStash.id !== undefined && savedStash.id !== null && !liveById && !liveBySync && delTs > 0)
            )) {
              skippedDeleted = true;
              savedStash = null;
              assignedId = null;
            } else {
              if (liveBySync && liveBySync.id !== undefined) {
                savedStash.id = liveBySync.id;
              }
              if (!savedStash.rev) savedStash = CC.stampStashRevision(savedStash, liveBySync || liveById || null);
              const opCopy = { ...savedStash };
              delete opCopy.id;
              ops.push({ type: 'upsert_stash', sync_id: savedStash.sync_id, record: opCopy });
            }
          }

          const updatedDeleted = Object.assign({}, deletedBefore);
          const delSyncId = deleteStash?.sync_id ? resolveCanonicalSyncId(deleteStash.sync_id, aliases) : null;
          if (delSyncId) {
            const delEntry = { ts: now, rev: CC.newRev(), deviceId: CC.getDeviceId() };
            updatedDeleted[delSyncId] = delEntry;
            ops.push({ type: 'delete_stash', sync_id: delSyncId, deleted: delEntry });
          }

          const nextQueue = outboxBefore.slice();
          if (queueOutbox && ops.length > 0) {
            createdBatch = {
              batchId: CC.newBatchId(),
              accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
              createdAt: now,
              deviceId: CC.getDeviceId(),
              status: 'queued',
              ops
            };
            nextQueue.push(createdBatch);
          }
          pendingCount = nextQueue.length;

          if (savedStash) {
            const req = stashStore.put(savedStash);
            req.onsuccess = () => { assignedId = req.result; savedStash.id = assignedId; };
          }
          if (deleteStash?.id !== undefined && deleteStash?.id !== null) {
            stashStore.delete(deleteStash.id);
          }
          if (delSyncId) {
            metaStore.put({ key: 'deleted_sync_ids', value: updatedDeleted });
          }
          for (const mp of metaPuts) {
            metaStore.put(mp);
          }
          for (const mk of metaDeletes) {
            metaStore.delete(mk);
          }
          if (createdBatch) {
            metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: nextQueue } });
          }
        });
      };

      if (savedStash) {
        const liveReq = stashStore.getAll();
        liveReq.onsuccess = () => finishInTx(Array.isArray(liveReq.result) ? liveReq.result : []);
      } else {
        finishInTx(null);
      }
    });

    if (createdBatch) CC.setPendingCloudChanges(pendingCount);
    return { savedStash, assignedId, batch: createdBatch, pendingCount, skippedDeleted };
  });

  CC.recordLocalCloudChange = async (syncId = null, isDelete = false, extraOps = []) => {
    const ops = [...extraOps];
    if (syncId && !isDelete) {
      const all = await CC.idbGetAll('stash');
      const found = all.find(x => x.sync_id === syncId);
      if (found) {
        const copy = { ...found };
        delete copy.id;
        ops.push({ type: 'upsert_stash', sync_id: syncId, record: copy });
      }
    } else if (syncId && isDelete) {
      ops.push({ type: 'delete_stash', sync_id: syncId, deleted: { ts: Date.now(), rev: CC.newRev(), deviceId: CC.getDeviceId() } });
    }
    if (!ops.length) {
      const cur = await CC.getCloudOutbox();
      CC.setPendingCloudChanges(cur.length);
      return cur.length;
    }
    const res = await CC.commitLocalMutation({ extraOps: ops, queueOutbox: true });
    return res.pendingCount;
  };

  CC.isGoogleSignedIn = () => Boolean(gToken && Date.now() < gTokenExp - 15000);
  CC.isGoogleTokenExpiringSoon = (withinMs = 5 * 60 * 1000) => Boolean(!gToken || Date.now() >= gTokenExp - withinMs);

  function captureDriveSession() {
    if (!CC.isGoogleSignedIn()) {
      const err = new Error('Google Drive session expired — tap Reconnect Google Drive');
      err.code = 'GOOGLE_AUTH_EXPIRED';
      throw err;
    }
    return Object.freeze({ epoch: gSessionEpoch, token: gToken });
  }

  function assertDriveSession(sess) {
    if (!sess || !sess.token || sess.epoch !== gSessionEpoch || gToken !== sess.token || !CC.isGoogleSignedIn()) {
      const err = new Error('Google Drive session changed or signed out mid-sync');
      err.code = 'GOOGLE_SESSION_CHANGED';
      throw err;
    }
    return sess;
  }

  CC.captureDriveSession = captureDriveSession;
  CC.assertDriveSession = assertDriveSession;

  CC.getGoogleClientId = () => (CC.DEFAULT_GOOGLE_CLIENT_ID || '').trim();

  CC.requestGoogleAccessToken = (promptMode = '', explicitHint = '') => new Promise((resolve, reject) => {
    const clientId = CC.getGoogleClientId();
    if (!clientId) {
      reject(new Error('Google OAuth Client ID is missing'));
      return;
    }
    if (!window.google?.accounts?.oauth2?.initTokenClient) {
      reject(new Error('Google Sign-In library is still loading or unavailable offline'));
      return;
    }
    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: GDRIVE_SCOPE,
        callback: (resp) => {
          if (!resp || resp.error || !resp.access_token) {
            reject(new Error(resp?.error_description || resp?.error || 'Google sign-in cancelled'));
            return;
          }
          gSessionEpoch++;
          gToken = resp.access_token;
          gTokenExp = Date.now() + (Number(resp.expires_in || 3600) - 60) * 1000;
          try {
            localStorage.setItem(GDRIVE_SESSION_KEY, JSON.stringify({ token: gToken, exp: gTokenExp }));
          } catch (_) {}
          resolve(gToken);
        },
        error_callback: (err) => {
          reject(new Error(err?.message || err?.type || 'Google sign-in popup blocked or closed'));
        }
      });
      const reqOpts = { prompt: promptMode };
      const cleanHint = String(explicitHint || '').trim();
      const hintEmail = promptMode === 'select_account'
        ? cleanHint
        : (cleanHint || CC.cfg.googleEmail || CC.cfg.googleBoundEmail || '');
      if (hintEmail) reqOpts.hint = hintEmail;
      client.requestAccessToken(reqOpts);
    } catch (err) {
      reject(err);
    }
  });

  CC.signOutGoogle = () => {
    const tok = gToken;
    gSessionEpoch++;
    gToken = '';
    gTokenExp = 0;
    try { localStorage.removeItem(GDRIVE_SESSION_KEY); } catch (_) {}
    try { sessionStorage.removeItem(GDRIVE_SESSION_KEY); } catch (_) {}
    CC.cfg.googleEmail = '';
    CC.persistCfg();
    try {
      if (tok && window.google?.accounts?.oauth2?.revoke) {
        window.google.accounts.oauth2.revoke(tok, () => {});
      }
    } catch (_) {}
  };

  CC.hashDataUrlToFilename = async (dataUrl) => {
    const str = String(dataUrl || '');
    try {
      if (window.crypto?.subtle) {
        const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        const hex = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
        return `img_${hex.slice(0, 16)}.webp`;
      }
    } catch (_) {}
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    const hex = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 16);
    return `img_${hex}.webp`;
  };

  function dataUrlToBlob(dataUrl) {
    const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
    if (!m) return null;
    const mime = m[1];
    const bin = atob(m[2]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(r.error || new Error('Failed to decode Drive image'));
      r.readAsDataURL(blob);
    });
  }

  async function gdriveFetch(url, opts = {}, sess = null) {
    const activeSess = sess ? assertDriveSession(sess) : captureDriveSession();
    const fetchOpts = opts || {};
    const headers = Object.assign({}, fetchOpts.headers || {}, { Authorization: `Bearer ${activeSess.token}` });
    const res = await fetch(url, { ...fetchOpts, headers });
    if (res.status === 401) {
      if (activeSess.epoch === gSessionEpoch && gToken === activeSess.token) {
        gSessionEpoch++;
        gToken = '';
        gTokenExp = 0;
        try { localStorage.removeItem(GDRIVE_SESSION_KEY); } catch (_) {}
        try { sessionStorage.removeItem(GDRIVE_SESSION_KEY); } catch (_) {}
        const err = new Error('Google session expired — tap Reconnect Google Drive');
        err.code = 'GOOGLE_AUTH_EXPIRED';
        throw err;
      }
      const err = new Error('Google Drive session changed mid-request');
      err.code = 'GOOGLE_SESSION_CHANGED';
      throw err;
    }
    assertDriveSession(activeSess);
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      const err = new Error(`Google Drive HTTP ${res.status}: ${txt.slice(0, 140)}`);
      err.status = res.status;
      throw err;
    }
    return res;
  }

  async function identifyGoogleAccount(sess = null) {
    const activeSess = sess ? assertDriveSession(sess) : captureDriveSession();
    const aboutRes = await gdriveFetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)', {}, activeSess);
    const about = await aboutRes.json();
    assertDriveSession(activeSess);
    const email = String(about?.user?.emailAddress || '').trim().toLowerCase();
    if (!email) throw new Error('Could not identify Google account email');
    CC.cfg.googleEmail = email;
    CC.persistCfg();
    return email;
  }

  CC.computeDriveStorageStats = (allFiles) => {
    const files = Array.isArray(allFiles) ? allFiles : [];
    let totalBytes = 0;
    let photoBytes = 0;
    let photoCount = 0;
    let dataBytes = 0;
    for (const f of files) {
      if (!f || !f.name) continue;
      const sz = Math.max(0, Number(f.size || 0) || 0);
      totalBytes += sz;
      const isPhoto = /^img_|\.(webp|jpe?g|png|gif|avif)$/i.test(String(f.name));
      if (isPhoto) {
        photoBytes += sz;
        photoCount++;
      } else {
        dataBytes += sz;
      }
    }
    return {
      totalBytes,
      photoBytes,
      photoCount,
      dataBytes,
      fileCount: files.length,
      updatedAt: Date.now()
    };
  };

  async function listAppDataFiles(sess = null) {
    const activeSess = sess ? assertDriveSession(sess) : captureDriveSession();
    const map = new Map();
    const allFiles = [];
    const v2Batches = new Map();     // batchId -> file
    const allV2BatchFiles = [];      // every ss_v2_batch_*.json file
    const v2Secrets = new Map();     // batchId -> file
    const v2Libraries = new Map();   // batchId -> file
    const allV2LibraryFiles = [];    // every ss_v2_library_*.json file (sorted oldest -> newest)
    const legacyDeltas = [];
    const snapshotFiles = [];        // ALL ss_v2_snapshot_*.json / legacy snapshot files (sorted oldest -> newest)
    let pageToken = '';
    const seenTokens = new Set();

    while (true) {
      const url = new URL('https://www.googleapis.com/drive/v3/files');
      url.searchParams.set('spaces', 'appDataFolder');
      url.searchParams.set('q', 'trashed = false');
      url.searchParams.set('fields', 'nextPageToken,incompleteSearch,files(id,name,modifiedTime,size)');
      url.searchParams.set('pageSize', '1000');
      if (pageToken) url.searchParams.set('pageToken', pageToken);
      const res = await gdriveFetch(url.toString(), {}, activeSess);
      const data = await res.json();
      assertDriveSession(activeSess);
      if (!data || !Array.isArray(data.files)) {
        throw new Error('Malformed Google Drive file listing response');
      }
      if (data.incompleteSearch === true) {
        throw new Error('Google Drive returned an incomplete file listing — sync paused to protect cloud data');
      }
      data.files.forEach(f => {
        if (!f?.name || !f?.id) return;
        allFiles.push(f);
        const prev = map.get(f.name);
        if (!prev || String(f.modifiedTime || '') > String(prev.modifiedTime || '')) {
          map.set(f.name, f);
        }
        if (GDRIVE_LEGACY_STATE_NAMES.includes(f.name) || GDRIVE_V2_SNAPSHOT_RX.test(f.name)) {
          const mSnap = f.name.match(GDRIVE_V2_SNAPSHOT_RX);
          snapshotFiles.push(mSnap ? { ...f, isV2Snapshot: true, batchId: mSnap[1] } : f);
        }
        const mBatch = f.name.match(GDRIVE_V2_BATCH_RX);
        if (mBatch) {
          allV2BatchFiles.push({ ...f, batchId: mBatch[1] });
          if (!v2Batches.has(mBatch[1])) {
            v2Batches.set(mBatch[1], { ...f, batchId: mBatch[1] });
          }
        }
        const mSec = f.name.match(GDRIVE_V2_SECRETS_RX);
        if (mSec && !v2Secrets.has(mSec[1])) {
          v2Secrets.set(mSec[1], { ...f, batchId: mSec[1] });
        }
        const mLib = f.name.match(GDRIVE_V2_LIBRARY_RX);
        if (mLib) {
          const libEntry = { ...f, batchId: mLib[1] };
          allV2LibraryFiles.push(libEntry);
          if (!v2Libraries.has(mLib[1])) {
            v2Libraries.set(mLib[1], libEntry);
          }
        }
        if (GDRIVE_LEGACY_DELTA_RX.test(f.name)) {
          legacyDeltas.push(f);
        }
      });
      if (!data.nextPageToken) break;
      if (seenTokens.has(data.nextPageToken)) {
        throw new Error('Incomplete Google Drive listing (repeated page token)');
      }
      seenTokens.add(data.nextPageToken);
      pageToken = data.nextPageToken;
    }

    snapshotFiles.sort((a, b) =>
      String(a.modifiedTime || '').localeCompare(String(b.modifiedTime || '')) ||
      String(a.id || '').localeCompare(String(b.id || ''))
    );
    allV2LibraryFiles.sort((a, b) =>
      String(a.modifiedTime || '').localeCompare(String(b.modifiedTime || '')) ||
      String(a.batchId || '').localeCompare(String(b.batchId || ''))
    );

    const storageStats = CC.computeDriveStorageStats(allFiles);
    return { map, allFiles, snapshotFiles, v2Batches, allV2BatchFiles, v2Secrets, v2Libraries, allV2LibraryFiles, legacyDeltas, storageStats };
  }

  async function uploadAppDataMultipart(name, contentBlob, mimeType, existingFileId = null, sess = null) {
    const activeSess = sess ? assertDriveSession(sess) : captureDriveSession();
    const boundary = 'ss_v2_' + Math.random().toString(36).slice(2, 12);
    const meta = existingFileId ? { name } : { name, parents: ['appDataFolder'] };
    const head =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(meta)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`;
    const tail = `\r\n--${boundary}--`;
    const body = new Blob([head, contentBlob, tail], { type: `multipart/related; boundary=${boundary}` });

    const endpoint = existingFileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    const res = await gdriveFetch(endpoint, {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body
    }, activeSess);
    return res.json();
  }

  async function deleteAppDataFile(fileId, sess = null) {
    if (!fileId) return false;
    const activeSess = sess ? assertDriveSession(sess) : captureDriveSession();
    try {
      await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, { method: 'DELETE' }, activeSess);
      return true;
    } catch (err) {
      if (err?.status === 404) return true;
      if (err?.code === 'GOOGLE_SESSION_CHANGED' || err?.code === 'GOOGLE_AUTH_EXPIRED') throw err;
      return false;
    }
  }

  async function readDriveSnapshotState() {
    let stash = [];
    let deleted = {};
    let aliases = {};
    let spotify = null;
    let discogsIdx = null;
    let pendingLibToken = '';
    await CC.idbAtomicRead(({ stashStore, metaStore }) => {
      const allReq = stashStore.getAll();
      allReq.onsuccess = () => {
        stash = Array.isArray(allReq.result) ? allReq.result : [];
      };
      readMetaInTx(
        metaStore,
        ['deleted_sync_ids', SYNC_ID_ALIASES_KEY, 'spotify_profile', 'discogs_collection_index', MUSIC_LIBRARY_PENDING_KEY],
        (m) => {
          deleted = m.deleted_sync_ids || {};
          aliases = m[SYNC_ID_ALIASES_KEY] || {};
          spotify = m.spotify_profile || null;
          discogsIdx = m.discogs_collection_index || null;
          pendingLibToken = String(m[MUSIC_LIBRARY_PENDING_KEY]?.token || '');
        }
      );
    });
    return { stash, deleted, aliases, spotify, discogsIdx, pendingLibToken };
  }

  function normTombstoneTs(entry) {
    if (!entry) return 0;
    if (typeof entry === 'number') return entry;
    return Number(entry.ts || 0);
  }

  function compareRevMeta(aTs, aRev, bTs, bRev) {
    if (aTs !== bTs) return aTs - bTs;
    return String(aRev || '').localeCompare(String(bRev || ''));
  }

  function mergePhotoListsUnique(listA, listB) {
    const out = [];
    const seen = new Set();
    const add = (src) => {
      const s = String(src || '').trim();
      if (!s || seen.has(s)) return;
      seen.add(s);
      out.push(s);
    };
    (Array.isArray(listA) ? listA : []).forEach(add);
    (Array.isArray(listB) ? listB : []).forEach(add);
    return out;
  }

  CC.USER_CONFLICT_FIELDS = new Set([
    'media_condition',
    'sleeve_condition',
    'condition_note',
    'title',
    'artist',
    'catno',
    'discogs_id'
  ]);

  function isMergeValueEmpty(field, val) {
    if (val === undefined || val === null || val === '') return true;
    if (Array.isArray(val) && val.length === 0) return true;
    if (field === 'photo_slots' && typeof val === 'object') {
      return !val.front && !val.back && (!Array.isArray(val.extras) || val.extras.length === 0);
    }
    if ((field === 'media_condition' || field === 'sleeve_condition') && val === 'Not Graded') return true;
    return false;
  }

  function isGenuineConflictEntry(c) {
    if (!c || !c.field) return false;
    if (!CC.USER_CONFLICT_FIELDS.has(c.field)) return false;
    if (isMergeValueEmpty(c.field, c.retainedVal)) return false;
    if (isMergeValueEmpty(c.field, c.keptVal)) return false;
    return true;
  }

  CC.mergeStashRecordsDeterministic = (localRec, remoteRec, opts = {}) => {
    const { localUnsynced = false, duplicateMerge = false } = opts || {};
    if (!localRec) return { merged: { ...remoteRec }, conflicts: [] };
    if (!remoteRec) return { merged: { ...localRec }, conflicts: [] };

    const locTs = Number(localRec.updated_at || localRec.created_at || 0);
    const remTs = Number(remoteRec.updated_at || remoteRec.created_at || 0);
    const locRev = String(localRec.rev || '');
    const remRev = String(remoteRec.rev || '');

    // Direct ancestry fast paths (only when NOT merging distinct duplicate records and local has no unpushed competing changes)
    if (!duplicateMerge && !localUnsynced && remoteRec.parent_rev && locRev && remoteRec.parent_rev === locRev) {
      const m = { ...remoteRec };
      if (localRec.id !== undefined) m.id = localRec.id;
      return { merged: m, conflicts: [] };
    }
    if (!duplicateMerge && localRec.parent_rev && remRev && localRec.parent_rev === remRev) {
      const m = { ...localRec };
      return { merged: m, conflicts: [] };
    }

    const merged = { ...localRec };
    const conflicts = (Array.isArray(localRec.conflicts) ? localRec.conflicts : []).filter(isGenuineConflictEntry);
    (Array.isArray(remoteRec.conflicts) ? remoteRec.conflicts : []).forEach(c => {
      if (isGenuineConflictEntry(c) && !conflicts.some(x => x.id === c.id)) conflicts.push(c);
    });
    const mergedFieldRevs = Object.assign({}, localRec.field_revs || {});
    const locFRevs = localRec.field_revs || {};
    const remFRevs = remoteRec.field_revs || {};
    const newConflicts = [];

    const DISCOGS_LOC_FIELDS = new Set([
      'discogs_folder_id', 'discogs_folder_verified_at', 'discogs_instance_id',
      'synced_to_discogs', 'discogs_removed', 'discogs_removed_at', 'discogs_account', 'rating'
    ]);
    const locDiscogsVerTs = Number(localRec.discogs_folder_verified_at || 0);
    const remDiscogsVerTs = Number(remoteRec.discogs_folder_verified_at || 0);

    // Pre-handle coherent spine unit during duplicate merge (if only one side has a spine, keep all 3 spine fields together!)
    const locHasSpine = Boolean(localRec.spine_thumb_url);
    const remHasSpine = Boolean(remoteRec.spine_thumb_url);
    let spineHandled = false;
    if (duplicateMerge && (locHasSpine !== remHasSpine)) {
      const src = locHasSpine ? localRec : remoteRec;
      const srcRevs = locHasSpine ? locFRevs : remFRevs;
      merged.spine_thumb_url = src.spine_thumb_url || '';
      merged.spine_source_url = src.spine_source_url || '';
      merged.spine_flipped = Boolean(src.spine_flipped);
      ['spine_thumb_url', 'spine_source_url', 'spine_flipped'].forEach(sf => {
        if (srcRevs[sf]) mergedFieldRevs[sf] = srcRevs[sf];
      });
      spineHandled = true;
    }

    for (const f of STASH_MERGE_FIELDS) {
      if (spineHandled && (f === 'spine_thumb_url' || f === 'spine_source_url' || f === 'spine_flipped')) {
        continue;
      }

      const lv = localRec[f];
      const rv = remoteRec[f];
      if (JSON.stringify(lv) === JSON.stringify(rv)) {
        if (remFRevs[f] && (!mergedFieldRevs[f] || remFRevs[f].ts > mergedFieldRevs[f].ts)) {
          mergedFieldRevs[f] = remFRevs[f];
        }
        continue;
      }

      // Independent per-slot photo_slots merge (photo_slots.front, photo_slots.back, photo_slots.extras with per-photo CRDT maps)
      if (f === 'photo_slots') {
        const slL = CC.normalizePhotoSlots({ photo_slots: lv, thumbs: localRec.thumbs, thumb_data_url: localRec.thumb_data_url });
        const slR = CC.normalizePhotoSlots({ photo_slots: rv, thumbs: remoteRec.thumbs, thumb_data_url: remoteRec.thumb_data_url });
        const parentLMeta = locFRevs.photo_slots || localRec._fieldMeta?.photo_slots || null;
        const parentRMeta = remFRevs.photo_slots || remoteRec._fieldMeta?.photo_slots || null;

        const mergeExtraMetaMaps = (mL, mR) => {
          const out = {};
          const keys = new Set([...Object.keys(mL || {}), ...Object.keys(mR || {})]);
          for (const k of keys) {
            const a = mL?.[k] || null;
            const b = mR?.[k] || null;
            if (a && !b) { out[k] = { ...a }; continue; }
            if (b && !a) { out[k] = { ...b }; continue; }
            if (a && b) {
              out[k] = compareRevMeta(Number(b.ts || 0), String(b.rev || ''), Number(a.ts || 0), String(a.rev || '')) > 0
                ? { ...b }
                : { ...a };
            }
          }
          return out;
        };

        const mergedExtraAdded = mergeExtraMetaMaps(slL.extra_added, slR.extra_added);
        const mergedExtraTombstones = mergeExtraMetaMaps(slL.extra_tombstones, slR.extra_tombstones);

        if (duplicateMerge) {
          const combinedExtras = mergePhotoListsUnique(slL.extras, slR.extras);
          const front = slL.front || slR.front || '';
          const back = slL.back || slR.back || '';
          if (slL.front && slR.front && slL.front !== slR.front && !combinedExtras.includes(slR.front)) combinedExtras.push(slR.front);
          if (slL.back && slR.back && slL.back !== slR.back && !combinedExtras.includes(slR.back)) combinedExtras.push(slR.back);
          merged.photo_slots = { front, back, extras: combinedExtras, extra_added: mergedExtraAdded, extra_tombstones: mergedExtraTombstones };
          ['photo_slots.front', 'photo_slots.back', 'photo_slots.extras'].forEach(sk => {
            const lm = locFRevs[sk] || localRec._fieldMeta?.[sk] || parentLMeta;
            const rm = remFRevs[sk] || remoteRec._fieldMeta?.[sk] || parentRMeta;
            const win = compareRevMeta(Number(rm?.ts || remTs), String(rm?.rev || remRev), Number(lm?.ts || locTs), String(lm?.rev || locRev)) > 0
              ? (rm || { ts: remTs, rev: remRev })
              : (lm || { ts: locTs, rev: locRev });
            mergedFieldRevs[sk] = win;
          });
          const winMeta = compareRevMeta(Number(parentRMeta?.ts || remTs), String(parentRMeta?.rev || remRev), Number(parentLMeta?.ts || locTs), String(parentLMeta?.rev || locRev)) > 0
            ? (parentRMeta || { ts: remTs, rev: remRev })
            : (parentLMeta || { ts: locTs, rev: locRev });
          mergedFieldRevs[f] = winMeta;
          continue;
        }

        const mergeSubSlot = (subKey, lSubVal, rSubVal, isArr = false) => {
          const lm = locFRevs[subKey] || localRec._fieldMeta?.[subKey] || (lv ? parentLMeta : null);
          const rm = remFRevs[subKey] || remoteRec._fieldMeta?.[subKey] || (rv ? parentRMeta : null);
          const lEmptySub = isArr ? (!Array.isArray(lSubVal) || lSubVal.length === 0) : !String(lSubVal || '').trim();
          const rEmptySub = isArr ? (!Array.isArray(rSubVal) || rSubVal.length === 0) : !String(rSubVal || '').trim();
          const lHasSubTs = Number(lm?.ts || 0) > 0;
          const rHasSubTs = Number(rm?.ts || 0) > 0;

          if (JSON.stringify(lSubVal) === JSON.stringify(rSubVal)) {
            if (rm && (!lm || Number(rm.ts || 0) > Number(lm.ts || 0))) mergedFieldRevs[subKey] = rm;
            else if (lm) mergedFieldRevs[subKey] = lm;
            return lSubVal;
          }

          // Per-photo CRDT merge for photo_slots.extras:
          // Direct descendant honors removals; concurrent edits union both sides' extras while excluding
          // every photo whose extra_tombstones[key] is newer than or equal to its extra_added[key].
          if (subKey === 'photo_slots.extras' && isArr) {
            if (rm?.parentRev && lm?.rev && rm.parentRev === lm.rev) {
              mergedFieldRevs[subKey] = rm;
              return rSubVal;
            }
            if (lm?.parentRev && rm?.rev && lm.parentRev === rm.rev) {
              mergedFieldRevs[subKey] = lm;
              return lSubVal;
            }
            const lSubTsU = Number(lm?.ts || locTs);
            const rSubTsU = Number(rm?.ts || remTs);
            const lSubRevU = String(lm?.rev || locRev);
            const rSubRevU = String(rm?.rev || remRev);
            const rWinsU = compareRevMeta(rSubTsU, rSubRevU, lSubTsU, lSubRevU) > 0;
            const hasCrdtMeta = Object.keys(mergedExtraAdded).length > 0 || Object.keys(mergedExtraTombstones).length > 0;
            const lDev = String(lm?.deviceId || '');
            const rDev = String(rm?.deviceId || '');
            const sameDevice = Boolean(lDev && rDev && lDev === rDev);

            if (hasCrdtMeta || (!sameDevice && Array.isArray(lSubVal) && lSubVal.length > 0 && Array.isArray(rSubVal) && rSubVal.length > 0)) {
              mergedFieldRevs[subKey] = rWinsU ? (rm || { ts: rSubTsU, rev: rSubRevU }) : (lm || { ts: lSubTsU, rev: lSubRevU });
              const firstList = rWinsU ? rSubVal : lSubVal;
              const secondList = rWinsU ? lSubVal : rSubVal;
              const byKey = new Map();
              const addSrc = (src) => {
                const s = String(src || '').trim();
                if (!s) return;
                const k = CC.getPhotoKey(s);
                if (!k) return;
                if (!byKey.has(k)) {
                  byKey.set(k, s);
                } else if (byKey.get(k).startsWith('gdrive:') && s.startsWith('data:image/')) {
                  byKey.set(k, s);
                }
              };
              (Array.isArray(firstList) ? firstList : []).forEach(addSrc);
              (Array.isArray(secondList) ? secondList : []).forEach(addSrc);

              const surviving = [];
              for (const [k, src] of byKey.entries()) {
                const tomb = mergedExtraTombstones[k];
                if (tomb) {
                  const add = mergedExtraAdded[k];
                  const delTs = Number(tomb.ts || 0);
                  const delRev = String(tomb.rev || '');
                  const addTs = Number(add?.ts || 0);
                  const addRev = String(add?.rev || '');
                  if (compareRevMeta(delTs, delRev, addTs, addRev) >= 0) continue;
                }
                surviving.push(src);
              }
              return surviving;
            }
          }

          if (lEmptySub && !rEmptySub && !lHasSubTs) {
            if (rm) mergedFieldRevs[subKey] = rm;
            return rSubVal;
          }
          if (rEmptySub && !lEmptySub && !rHasSubTs) {
            if (lm) mergedFieldRevs[subKey] = lm;
            return lSubVal;
          }
          if (rHasSubTs && !lHasSubTs) {
            mergedFieldRevs[subKey] = rm;
            return rSubVal;
          }
          if (lHasSubTs && !rHasSubTs) {
            mergedFieldRevs[subKey] = lm;
            return lSubVal;
          }
          const lSubTs = Number(lm?.ts || locTs);
          const rSubTs = Number(rm?.ts || remTs);
          const lSubRev = String(lm?.rev || locRev);
          const rSubRev = String(rm?.rev || remRev);
          const rWins = compareRevMeta(rSubTs, rSubRev, lSubTs, lSubRev) > 0;
          mergedFieldRevs[subKey] = rWins ? (rm || { ts: rSubTs, rev: rSubRev }) : (lm || { ts: lSubTs, rev: lSubRev });
          return rWins ? rSubVal : lSubVal;
        };

        const mergedFront = mergeSubSlot('photo_slots.front', slL.front, slR.front, false);
        const mergedBack = mergeSubSlot('photo_slots.back', slL.back, slR.back, false);
        const mergedExtras = mergeSubSlot('photo_slots.extras', slL.extras, slR.extras, true);
        merged.photo_slots = {
          front: String(mergedFront || ''),
          back: String(mergedBack || ''),
          extras: Array.isArray(mergedExtras) ? mergedExtras.filter(Boolean).map(String) : [],
          extra_added: mergedExtraAdded,
          extra_tombstones: mergedExtraTombstones
        };
        const maxSlotMeta = [
          mergedFieldRevs['photo_slots.front'],
          mergedFieldRevs['photo_slots.back'],
          mergedFieldRevs['photo_slots.extras'],
          parentLMeta,
          parentRMeta
        ].filter(Boolean).sort((a, b) => compareRevMeta(Number(b.ts || 0), String(b.rev || ''), Number(a.ts || 0), String(a.rev || '')))[0];
        if (maxSlotMeta) mergedFieldRevs.photo_slots = maxSlotMeta;
        continue;
      }

      if (duplicateMerge && f === 'thumbs') {
        const combined = mergePhotoListsUnique(lv, rv);
        merged.thumbs = combined;
        const winMeta = compareRevMeta(Number(remFRevs[f]?.ts || remTs), String(remFRevs[f]?.rev || remRev), Number(locFRevs[f]?.ts || locTs), String(locFRevs[f]?.rev || locRev)) > 0
          ? (remFRevs[f] || { ts: remTs, rev: remRev })
          : (locFRevs[f] || { ts: locTs, rev: locRev });
        mergedFieldRevs[f] = winMeta;
        continue;
      }

      if (duplicateMerge && f === 'thumb_data_url') {
        const lIsUser = typeof lv === 'string' && (lv.startsWith('data:image/') || lv.startsWith('gdrive:'));
        const rIsUser = typeof rv === 'string' && (rv.startsWith('data:image/') || rv.startsWith('gdrive:'));
        if (lIsUser && !rIsUser) { merged.thumb_data_url = lv; continue; }
        if (rIsUser && !lIsUser) { merged.thumb_data_url = rv; if (remFRevs[f]) mergedFieldRevs[f] = remFRevs[f]; continue; }
      }

      // Carry forward active pending_folder_move on duplicate merge (newest startedAt wins)
      if (duplicateMerge && f === 'pending_folder_move') {
        if (lv && !rv) { merged.pending_folder_move = lv; continue; }
        if (rv && !lv) { merged.pending_folder_move = rv; if (remFRevs[f]) mergedFieldRevs[f] = remFRevs[f]; continue; }
        if (lv && rv) {
          merged.pending_folder_move = Number(rv.startedAt || 0) > Number(lv.startedAt || 0) ? rv : lv;
          continue;
        }
      }

      // Discogs is authoritative for remote location: strictly newer verified timestamp wins cleanly without replaying moves
      if (DISCOGS_LOC_FIELDS.has(f) && locDiscogsVerTs !== remDiscogsVerTs) {
        if (remDiscogsVerTs > locDiscogsVerTs) {
          merged[f] = rv;
          if (remFRevs[f]) mergedFieldRevs[f] = remFRevs[f];
        }
        continue;
      }

      const lEmpty = isMergeValueEmpty(f, lv);
      const rEmpty = isMergeValueEmpty(f, rv);
      const lMeta = locFRevs[f] || localRec._fieldMeta?.[f] || null;
      const rMeta = remFRevs[f] || remoteRec._fieldMeta?.[f] || null;
      const lHasTs = Number(lMeta?.ts || 0) > 0;
      const rHasTs = Number(rMeta?.ts || 0) > 0;

      // ONLY allow populated value to beat an empty/reset value ("", [], 'Not Graded') automatically when the empty side has NO edit timestamp!
      // If the user intentionally cleared condition_note to "" or reset a grade to 'Not Graded', its timestamp is respected cleanly.
      if (lEmpty && !rEmpty && !lHasTs) {
        merged[f] = rv;
        if (rMeta) mergedFieldRevs[f] = rMeta;
        continue;
      }
      if (rEmpty && !lEmpty && !rHasTs) {
        continue;
      }

      // If only one side has explicit field_revs entry for this field (unrelated field edits on two devices!), take that side cleanly
      if (rHasTs && !lHasTs) {
        merged[f] = rv;
        mergedFieldRevs[f] = rMeta;
        continue;
      }
      if (lHasTs && !rHasTs) {
        continue;
      }

      // Both sides edited the same non-empty field -> converge deterministically by (ts, rev)
      const lFieldTs = lMeta ? Number(lMeta.ts || locTs) : locTs;
      const rFieldTs = rMeta ? Number(rMeta.ts || remTs) : remTs;
      const lFieldRev = lMeta ? String(lMeta.rev || locRev) : locRev;
      const rFieldRev = rMeta ? String(rMeta.rev || remRev) : remRev;

      const cmp = compareRevMeta(rFieldTs, rFieldRev, lFieldTs, lFieldRev);
      const remoteWins = cmp > 0;
      const keptVal = remoteWins ? rv : lv;
      const retainedVal = remoteWins ? lv : rv;

      merged[f] = keptVal;
      mergedFieldRevs[f] = remoteWins
        ? (rMeta || { ts: rFieldTs, rev: rFieldRev })
        : (lMeta || { ts: lFieldTs, rev: lFieldRev });

      // Restrict conflict banners STRICTLY to genuine cross-device edits on USER_CONFLICT_FIELDS!
      const sameDevice = Boolean(lMeta?.deviceId && rMeta?.deviceId && lMeta.deviceId === rMeta.deviceId);
      if (
        CC.USER_CONFLICT_FIELDS.has(f) &&
        !sameDevice &&
        !isMergeValueEmpty(f, keptVal) &&
        !isMergeValueEmpty(f, retainedVal)
      ) {
        const cEntry = {
          id: `${localRec.sync_id}:${f}:${Math.max(lFieldTs, rFieldTs)}`,
          sync_id: localRec.sync_id,
          itemLabel: `${merged.artist || '?'} — ${merged.title || '?'}`,
          field: f,
          keptVal,
          retainedVal,
          detectedAt: Date.now()
        };
        if (!conflicts.some(c => c.id === cEntry.id)) {
          conflicts.push(cEntry);
          newConflicts.push(cEntry);
        }
      }
    }

    // Keep derived thumbs / thumb_data_url consistent with photo_slots ONLY when photo_slots has equal or newer revision timestamps than thumbs
    // (so an older photo_slots never overwrites newer thumbs synced from a v2.1.x device!)
    if (merged.photo_slots && typeof merged.photo_slots === 'object') {
      const slotTs = Math.max(
        Number(mergedFieldRevs.photo_slots?.ts || 0),
        Number(mergedFieldRevs['photo_slots.front']?.ts || 0),
        Number(mergedFieldRevs['photo_slots.back']?.ts || 0),
        Number(mergedFieldRevs['photo_slots.extras']?.ts || 0)
      );
      const thumbsTs = Math.max(
        Number(mergedFieldRevs.thumbs?.ts || 0),
        Number(mergedFieldRevs.thumb_data_url?.ts || 0)
      );
      if (slotTs >= thumbsTs || duplicateMerge) {
        const derived = CC.deriveThumbsFromSlots(CC.normalizePhotoSlots(merged), merged.discogs_thumb || '');
        merged.thumbs = derived.thumbs;
        merged.thumb_data_url = derived.thumb_data_url;
      } else if (Array.isArray(merged.thumbs)) {
        // Legacy v2.1.x device had newer thumbs — refresh photo_slots from those newer thumbs
        merged.photo_slots = CC.normalizePhotoSlots({ thumbs: merged.thumbs, thumb_data_url: merged.thumb_data_url });
      }
    } else if (duplicateMerge && Array.isArray(merged.thumbs) && merged.thumbs.length > 0) {
      const curThumb = String(merged.thumb_data_url || '');
      if (!curThumb || (!curThumb.startsWith('data:image/') && !curThumb.startsWith('gdrive:'))) {
        merged.thumb_data_url = merged.thumbs[0];
      }
    }
    // Clear pending_folder_move if verified folder already reached target
    if (merged.pending_folder_move && String(merged.discogs_folder_id || '') === String(merged.pending_folder_move.targetFolderId || '')) {
      merged.pending_folder_move = null;
    }

    merged.field_revs = mergedFieldRevs;
    merged.updated_at = Math.max(locTs, remTs);
    merged.rev = compareRevMeta(remTs, remRev, locTs, locRev) > 0 ? (remRev || locRev) : (locRev || remRev);
    merged.created_at = Math.min(Number(localRec.created_at || merged.updated_at), Number(remoteRec.created_at || merged.updated_at));
    if (conflicts.length) merged.conflicts = conflicts.slice(-10);
    else delete merged.conflicts;
    if (localRec.id !== undefined) merged.id = localRec.id;

    return { merged, conflicts: newConflicts };
  };

  // Purge legacy false conflicts (derived/AI/hydrated fields or empty retainedVal) from Stash & cloud_sync_meta_v2
  CC.purgeFalseConflicts = async () => withLocalCommitLock(async () => {
    const stash = await CC.idbGetAll('stash');
    const syncMeta = await CC.getCloudSyncMeta();
    const toUpdate = [];
    let purgedCount = 0;

    for (const it of stash) {
      if (!Array.isArray(it.conflicts) || it.conflicts.length === 0) continue;
      const kept = it.conflicts.filter(isGenuineConflictEntry);
      if (kept.length !== it.conflicts.length) {
        purgedCount += (it.conflicts.length - kept.length);
        const next = { ...it };
        if (kept.length) next.conflicts = kept;
        else delete next.conflicts;
        toUpdate.push(next);
      }
    }

    const prevMetaLen = (syncMeta.conflicts || []).length;
    const keptMeta = (syncMeta.conflicts || []).filter(isGenuineConflictEntry);
    const metaChanged = keptMeta.length !== prevMetaLen;
    if (metaChanged) {
      purgedCount += (prevMetaLen - keptMeta.length);
      syncMeta.conflicts = keptMeta;
    }

    if (toUpdate.length > 0 || metaChanged) {
      await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
        for (const rec of toUpdate) stashStore.put(rec);
        if (metaChanged) metaStore.put({ key: CLOUD_META_KEY, value: syncMeta });
      });
    }
    return { purgedCount, updatedItems: toUpdate.length };
  });

  // Coalesce queued cloud outbox batches per accountEmail into ONE compact batch inside ONE readwrite transaction:
  // - Tracks timestamps per op so an older upsert_stash NEVER cancels a newer delete_stash tombstone
  // - Merges two upsert_stash ops for the same sync_id field-by-field via mergeStashRecordsDeterministic!
  CC.coalesceCloudOutbox = async () => withLocalCommitLock(async () => {
    let beforeLen = 0;
    let afterLen = 0;

    await CC.idbAtomicWrite(({ metaStore }) => {
      const req = metaStore.get(CLOUD_OUTBOX_KEY);
      req.onsuccess = () => {
        const rawQueue = Array.isArray(req.result?.value?.queue) ? req.result.value.queue : [];
        beforeLen = rawQueue.length;
        if (rawQueue.length <= 1) {
          afterLen = rawQueue.length;
          return;
        }

        const byAccount = new Map();
        for (const batch of rawQueue) {
          const acctKey = String(batch?.accountEmail || '').trim().toLowerCase();
          if (!byAccount.has(acctKey)) byAccount.set(acctKey, []);
          byAccount.get(acctKey).push(batch);
        }

        const opTimestamp = (op, batchCreatedAt) => {
          if (!op) return Number(batchCreatedAt || 0);
          if (op.type === 'delete_stash') return Math.max(normTombstoneTs(op.deleted), Number(batchCreatedAt || 0));
          if (op.type === 'upsert_stash') return Number(op.record?.updated_at || op.record?.created_at || batchCreatedAt || 0);
          return Number(batchCreatedAt || 0);
        };

        const compacted = [];
        for (const [, group] of byAccount.entries()) {
          if (group.length === 1) {
            compacted.push(group[0]);
            continue;
          }
          const opEntryByKey = new Map(); // key -> { op, ts }
          const orderedKeys = [];
          const putEntry = (key, op, ts) => {
            if (!opEntryByKey.has(key)) orderedKeys.push(key);
            opEntryByKey.set(key, { op, ts });
          };
          let isFullSeed = false;
          let latestCreatedAt = 0;
          let accountEmail = '';
          let deviceId = CC.getDeviceId();
          let idxCounter = 0;

          for (const b of group) {
            const bTs = Number(b.createdAt || 0);
            if (b.isFullSeed) isFullSeed = true;
            if (bTs > latestCreatedAt) latestCreatedAt = bTs;
            if (b.accountEmail) accountEmail = b.accountEmail;
            if (b.deviceId) deviceId = b.deviceId;
            for (const op of (b.ops || [])) {
              if (!op || !op.type) continue;
              const ts = opTimestamp(op, bTs);
              if ((op.type === 'upsert_stash' || op.type === 'delete_stash') && op.sync_id) {
                const key = `stash:${op.sync_id}`;
                const prev = opEntryByKey.get(key);
                if (!prev) {
                  putEntry(key, op, ts);
                } else if (prev.op.type === 'delete_stash' && op.type === 'upsert_stash') {
                  if (ts > prev.ts) putEntry(key, op, ts);
                } else if (prev.op.type === 'upsert_stash' && op.type === 'delete_stash') {
                  if (ts >= prev.ts) putEntry(key, op, ts);
                } else if (prev.op.type === 'delete_stash' && op.type === 'delete_stash') {
                  if (ts >= prev.ts) putEntry(key, op, ts);
                } else if (prev.op.type === 'upsert_stash' && op.type === 'upsert_stash') {
                  const mergedRes = CC.mergeStashRecordsDeterministic(prev.op.record, op.record);
                  const cleanRec = { ...mergedRes.merged };
                  delete cleanRec.id;
                  putEntry(key, { type: 'upsert_stash', sync_id: op.sync_id, record: cleanRec }, Math.max(prev.ts, ts));
                }
              } else if (op.type === 'retire_sync_id' && op.retired_sync_id) {
                putEntry(`retire:${op.retired_sync_id}`, op, ts);
              } else if (['prefs', 'discogs_index', 'spotify_profile', 'taste_profile'].includes(op.type)) {
                const key = `single:${op.type}`;
                const prev = opEntryByKey.get(key);
                if (!prev || ts >= prev.ts) putEntry(key, op, ts);
              } else {
                putEntry(`other:${idxCounter++}`, op, ts);
              }
            }
          }

          const ops = orderedKeys.map(k => opEntryByKey.get(k)?.op).filter(Boolean);
          if (ops.length > 0) {
            const mergedBatch = {
              batchId: CC.newBatchId(),
              accountEmail,
              createdAt: latestCreatedAt || Date.now(),
              deviceId,
              status: 'queued',
              ops
            };
            if (isFullSeed) mergedBatch.isFullSeed = true;
            compacted.push(mergedBatch);
          }
        }

        afterLen = compacted.length;
        metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: compacted } });
      };
    });

    CC.setPendingCloudChanges(afterLen);
    return { before: beforeLen, after: afterLen };
  });

  // Commit multiple Stash upserts + ONE combined Drive outbox batch atomically inside ONE readwrite transaction
  CC.commitBatchStashUpserts = async (records = [], queueOutbox = true) => withLocalCommitLock(async () => {
    const valid = (Array.isArray(records) ? records : []).filter(Boolean);
    if (!valid.length) return { count: 0 };
    let pendingCount = 0;
    let putCount = 0;

    await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
      readMetaInTx(metaStore, [CLOUD_OUTBOX_KEY, SYNC_ID_ALIASES_KEY], (m) => {
        const outboxBefore = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue : [];
        const aliases = m[SYNC_ID_ALIASES_KEY] || {};
        const toPut = [];
        const ops = [];

        for (const raw of valid) {
          let rec = { ...raw };
          if (!rec.sync_id) rec.sync_id = CC.generateSyncId();
          rec.sync_id = resolveCanonicalSyncId(rec.sync_id, aliases);
          if (!rec.rev) rec = CC.stampStashRevision(rec, null);
          toPut.push(rec);
          const opCopy = { ...rec };
          delete opCopy.id;
          ops.push({ type: 'upsert_stash', sync_id: rec.sync_id, record: opCopy });
        }

        const nextQueue = outboxBefore.slice();
        if (queueOutbox && ops.length > 0) {
          nextQueue.push({
            batchId: CC.newBatchId(),
            accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
            createdAt: Date.now(),
            deviceId: CC.getDeviceId(),
            status: 'queued',
            ops
          });
        }

        for (const rec of toPut) stashStore.put(rec);
        if (queueOutbox && ops.length > 0) {
          metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: nextQueue } });
        }
        putCount = toPut.length;
        pendingCount = nextQueue.length;
      });
    });
    if (queueOutbox && putCount > 0) CC.setPendingCloudChanges(pendingCount);
    return { count: putCount, pendingCount };
  });

  // Deduplicate & deterministically merge records sharing a verified (discogs_account, discogs_id, discogs_instance_id)
  // NEVER merges local-only rows, removed rows, or rows without both confirmed account and instance_id!
  CC.dedupeAndMergeStashRecords = (records, existingAliases = {}) => {
    const aliases = mergeAliasMaps(existingAliases, {});
    const newAliases = {};
    const duplicateLocalIdsToDelete = [];
    const newConflicts = [];
    const repairedSurvivors = [];
    let mergedDuplicateCount = 0;

    // Step 1: Collapse any rows that resolve to the same canonical sync_id through existing aliases
    const byCanonSync = new Map();
    for (const rawRec of (records || [])) {
      if (!rawRec) continue;
      const origSid = String(rawRec.sync_id || CC.generateSyncId());
      const canonSid = resolveCanonicalSyncId(origSid, aliases);
      const rec = origSid === canonSid ? { ...rawRec, sync_id: canonSid } : { ...rawRec, sync_id: canonSid };

      const prev = byCanonSync.get(canonSid);
      if (!prev) {
        byCanonSync.set(canonSid, rec);
      } else {
        // Pick local ID to keep (prefer the row that already had canonSid)
        const keepId = (origSid === canonSid && rawRec.id !== undefined)
          ? rawRec.id
          : (prev.id !== undefined ? prev.id : rawRec.id);
        const dropId = (keepId === rawRec.id) ? prev.id : rawRec.id;
        if (dropId !== undefined && dropId !== null && dropId !== keepId) {
          duplicateLocalIdsToDelete.push(dropId);
        }
        const mRes = CC.mergeStashRecordsDeterministic(prev, rec, { duplicateMerge: true });
        mRes.merged.sync_id = canonSid;
        if (keepId !== undefined) mRes.merged.id = keepId;
        byCanonSync.set(canonSid, mRes.merged);
        if (mRes.conflicts.length) newConflicts.push(...mRes.conflicts);
        mergedDuplicateCount++;
        repairedSurvivors.push(mRes.merged);
      }
    }

    // Step 2: Group verified physical Discogs copies by canonical copy key.
    // Pre-scan all records to collect distinct non-empty normalized accounts per (relId, instId)
    // so an unowned legacy row ONLY merges when EXACTLY ONE unique account owns that (relId, instId).
    const accountsByRelInst = new Map();
    for (const rec of byCanonSync.values()) {
      if (rec.discogs_removed) continue;
      const ckOwned = CC.getDiscogsCopyKey(rec);
      const relId = Number(rec.discogs_id || 0);
      const instId = Number(rec.discogs_instance_id || 0);
      const acct = String(rec.discogs_account || '').trim().toLowerCase();
      if (ckOwned && relId > 0 && instId > 0 && acct) {
        const pairKey = `${relId}|${instId}`;
        if (!accountsByRelInst.has(pairKey)) accountsByRelInst.set(pairKey, new Map());
        accountsByRelInst.get(pairKey).set(acct, ckOwned);
      }
    }

    const copyGroups = new Map();
    const ungrouped = [];
    for (const rec of byCanonSync.values()) {
      let ck = CC.getDiscogsCopyKey(rec);
      const instId = Number(rec.discogs_instance_id || 0);
      const relId = Number(rec.discogs_id || 0);
      if (!ck && !rec.discogs_removed && instId > 0 && relId > 0) {
        const acctMap = accountsByRelInst.get(`${relId}|${instId}`);
        if (acctMap && acctMap.size === 1) {
          ck = Array.from(acctMap.values())[0];
        } else if (acctMap && acctMap.size >= 2) {
          // Ambiguous multi-account ownership: NEVER guess — leave unmerged & flag for user review!
          ungrouped.push({ ...rec, discogs_link_ambiguous: true });
          continue;
        } else {
          ck = `_inst|${relId}|${instId}`;
        }
      }
      if (!ck) {
        ungrouped.push(rec);
      } else {
        if (!copyGroups.has(ck)) copyGroups.set(ck, []);
        copyGroups.get(ck).push(rec);
      }
    }

    const finalRecords = [...ungrouped];
    const now = Date.now();

    for (const [ck, group] of copyGroups.entries()) {
      if (group.length === 1) {
        finalRecords.push(group[0]);
        continue;
      }

      // Deterministic survivor across ALL devices: lexicographically smallest sync_id ALWAYS wins!
      const sorted = group.slice().sort((a, b) => String(a.sync_id || '').localeCompare(String(b.sync_id || '')));
      const survivorSid = sorted[0].sync_id;
      const keepId = sorted.find(r => r.id !== undefined && r.id !== null)?.id;

      let acc = { ...sorted[0], sync_id: survivorSid };
      if (keepId !== undefined) acc.id = keepId;

      for (let i = 1; i < sorted.length; i++) {
        const dup = sorted[i];
        const retiredSid = dup.sync_id;
        if (dup.id !== undefined && dup.id !== null && dup.id !== keepId) {
          duplicateLocalIdsToDelete.push(dup.id);
        }
        const mRes = CC.mergeStashRecordsDeterministic(acc, dup, { duplicateMerge: true });
        acc = mRes.merged;
        acc.sync_id = survivorSid;
        if (keepId !== undefined) acc.id = keepId;
        if (mRes.conflicts.length) newConflicts.push(...mRes.conflicts);

        if (retiredSid && retiredSid !== survivorSid) {
          const entry = { targetSyncId: survivorSid, copyKey: ck, retiredAt: now, rev: CC.newRev() };
          aliases[retiredSid] = entry;
          newAliases[retiredSid] = entry;
        }
        mergedDuplicateCount++;
      }

      // Stamp fresh revision on repaired survivor so Drive sync propagates the merged fields cleanly
      acc = CC.stampStashRevision(acc, sorted[0]);
      acc.sync_id = survivorSid;
      if (keepId !== undefined) acc.id = keepId;
      finalRecords.push(acc);
      repairedSurvivors.push(acc);
    }

    const finalAliases = mergeAliasMaps(aliases, newAliases);
    // Dedupe repairedSurvivors by sync_id
    const survBySync = new Map();
    repairedSurvivors.forEach(s => {
      const f = finalRecords.find(r => r.sync_id === s.sync_id) || s;
      survBySync.set(f.sync_id, f);
    });

    return {
      records: finalRecords,
      repairedSurvivors: Array.from(survBySync.values()),
      mergedDuplicateCount,
      aliases: finalAliases,
      newAliases,
      duplicateLocalIdsToDelete: Array.from(new Set(duplicateLocalIdsToDelete)),
      conflicts: newConflicts
    };
  };

  // Local-only duplicate repair (ZERO Discogs writes, ZERO Drive writes; reads & writes outbox inside ONE readwrite transaction!)
  CC.repairLocalDiscogsDuplicates = async () => withLocalCommitLock(async () => {
    let mergedDuplicateCount = 0;
    let discogsCopyCount = 0;
    let repairSummary = '';
    let nextPendingCount = null;

    await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
      const allReq = stashStore.getAll();
      allReq.onsuccess = () => {
        const rawStash = Array.isArray(allReq.result) ? allReq.result : [];
        readMetaInTx(metaStore, [SYNC_ID_ALIASES_KEY, CLOUD_OUTBOX_KEY], (m) => {
          const existingAliases = Object.assign({}, m[SYNC_ID_ALIASES_KEY] || {});
          const outboxBefore = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue : [];

          const repair = CC.dedupeAndMergeStashRecords(rawStash, existingAliases);
          mergedDuplicateCount = repair.mergedDuplicateCount;
          if (repair.mergedDuplicateCount === 0 && Object.keys(repair.newAliases).length === 0) {
            discogsCopyCount = rawStash.filter(x => Boolean(CC.getDiscogsCopyKey(x))).length;
            repairSummary = '';
            return;
          }

          const now = Date.now();
          const ops = [];
          for (const [retiredSid, entry] of Object.entries(repair.newAliases)) {
            ops.push({
              type: 'retire_sync_id',
              retired_sync_id: retiredSid,
              target_sync_id: entry.targetSyncId,
              copy_key: entry.copyKey,
              retired_at: entry.retiredAt,
              rev: entry.rev
            });
          }
          repair.repairedSurvivors.forEach(s => {
            const c = { ...s };
            delete c.id;
            ops.push({ type: 'upsert_stash', sync_id: s.sync_id, record: c });
          });

          const nextQueue = outboxBefore.slice();
          if (ops.length > 0) {
            nextQueue.push({
              batchId: CC.newBatchId(),
              accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
              createdAt: now,
              deviceId: CC.getDeviceId(),
              status: 'queued',
              ops
            });
          }

          for (const delId of repair.duplicateLocalIdsToDelete) stashStore.delete(delId);
          for (const rec of repair.repairedSurvivors) stashStore.put(rec);
          metaStore.put({ key: SYNC_ID_ALIASES_KEY, value: repair.aliases });
          if (ops.length > 0) {
            metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: nextQueue } });
            nextPendingCount = nextQueue.length;
          }

          discogsCopyCount = repair.records.filter(x => Boolean(CC.getDiscogsCopyKey(x))).length;
          repairSummary = CC.formatDuplicateRepairSummary(repair.mergedDuplicateCount, discogsCopyCount);
        });
      };
    });

    if (nextPendingCount !== null) CC.setPendingCloudChanges(nextPendingCount);
    return {
      mergedDuplicateCount,
      discogsCopyCount,
      repairSummary
    };
  });

  function collectUnsyncedSyncIds(outboxQueue, aliasMap = {}) {
    const s = new Set();
    (outboxQueue || []).forEach(b => {
      (b.ops || []).forEach(op => {
        if (op?.sync_id) s.add(resolveCanonicalSyncId(op.sync_id, aliasMap));
      });
    });
    return s;
  }

  // Single shared READ-ONLY pull path (ZERO Drive writes!) used by Connect Google Drive, Load, and Sync Now.
  // Phase 1 performs ALL network reads without holding the local commit lock, bound to an immutable { epoch, token } session.
  // Phase 2 reconciles against the LATEST local IndexedDB state at commit time so concurrent edits are never overwritten!
  CC.pullFromGoogleDrive = async (opts = {}) => {
    const { quiet = false, skipAccountBindOnEmpty = false, _prefetchedListing = null, _driveSession = null } = opts || {};
    const report = (msg) => { if (!quiet) statusCb(msg, true); };
    const sess = _driveSession ? assertDriveSession(_driveSession) : captureDriveSession();

    const stripRemoteId = (raw) => {
      if (!raw || typeof raw !== 'object') return raw;
      const copy = { ...raw };
      delete copy.id;
      return copy;
    };

    const email = await identifyGoogleAccount(sess);
    const preLocalStash = await CC.idbGetAll('stash');
    const preLocalSpotify = (await CC.idbGet('meta', 'spotify_profile'))?.value || null;
    const preOutboxQueue = await CC.getCloudOutbox();
    const hasLocalDataPre = preLocalStash.length > 0 || preOutboxQueue.length > 0 || Boolean(
      preLocalSpotify?.tasteDna ||
      preLocalSpotify?.softSpots ||
      preLocalSpotify?.totalTracks ||
      (Array.isArray(preLocalSpotify?.importedSources) && preLocalSpotify.importedSources.length > 0)
    );

    // Account switch protection: pause and warn before mixing two different Google accounts
    if (CC.cfg.googleBoundEmail && CC.cfg.googleBoundEmail !== email && hasLocalDataPre) {
      return {
        ok: false,
        status: 'account_mismatch',
        previousEmail: CC.cfg.googleBoundEmail,
        currentEmail: email
      };
    }

    report('☁️ Checking Google Drive appDataFolder...');
    const listing = _prefetchedListing || await listAppDataFiles(sess);
    assertDriveSession(sess);
    if (listing.storageStats) {
      CC.cfg.googleStorageStats = listing.storageStats;
      CC.persistCfg();
    }
    const { map: fileMap, v2Batches, v2Secrets, legacyDeltas } = listing;
    const allV2LibraryFiles = Array.isArray(listing.allV2LibraryFiles) ? listing.allV2LibraryFiles : [];
    const verifiedFileIds = {
      snapshots: new Set(),
      batches: new Set(),
      libraries: new Set(),
      secrets: new Set(),
      legacyDeltas: new Set()
    };

    // Read ALL present snapshot files (including multiple ss_v2_snapshot_*.json / legacy files, oldest -> newest!)
    const legacySnapshotFiles = Array.isArray(listing.snapshotFiles) && listing.snapshotFiles.length
      ? listing.snapshotFiles
      : GDRIVE_LEGACY_STATE_NAMES.map(n => fileMap.get(n)).filter(Boolean);
    const hasCloudData = Boolean(
      legacySnapshotFiles.length > 0 ||
      v2Batches.size > 0 ||
      allV2LibraryFiles.length > 0 ||
      legacyDeltas.length > 0
    );
    const hasRemoteSecrets = v2Secrets.size > 0;
    const preSyncMeta = await CC.getCloudSyncMeta();
    const alreadyAppliedIds = preSyncMeta?.appliedBatchIds || {};
    const hasExistingLocalState = Boolean(preLocalStash.length > 0 || Object.keys(alreadyAppliedIds).length > 0);

    if (!hasCloudData) {
      const emptyPartialErrors = [];
      // If the user opted into key sync and only remote secrets exist so far, pull them now
      if (CC.cfg.googleSyncSecrets && v2Secrets.size > 0) {
        const sortedSec = Array.from(v2Secrets.values()).sort((a, b) =>
          String(a.modifiedTime || '').localeCompare(String(b.modifiedTime || '')) || a.batchId.localeCompare(b.batchId)
        );
        let latestSec = null;
        for (const sf of sortedSec) {
          try {
            const res = await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(sf.id)}?alt=media`, {}, sess);
            const sJson = await res.json();
            if (sJson?.secrets) {
              verifiedFileIds.secrets.add(sf.id);
              if (!latestSec || Number(sJson.cfgUpdatedAt || 0) >= Number(latestSec._ts || 0)) {
                latestSec = { ...sJson.secrets, _ts: Number(sJson.cfgUpdatedAt || 0) };
              }
            }
          } catch (e) {
            if (e?.code === 'GOOGLE_SESSION_CHANGED' || e?.code === 'GOOGLE_AUTH_EXPIRED') throw e;
            emptyPartialErrors.push(`Failed reading secrets ${sf.name}: ${e.message}`);
          }
        }
        assertDriveSession(sess);
        if (latestSec) {
          SECRET_KEYS.forEach(k => {
            const rVal = latestSec[k];
            const lVal = CC.cfg[k];
            const rEmpty = rVal === undefined || rVal === null || rVal === '';
            const lEmpty = lVal === undefined || lVal === null || lVal === '';
            if (!rEmpty && (lEmpty || Number(latestSec._ts || 0) > Number(CC.cfg.cfgUpdatedAt || 0))) {
              CC.cfg[k] = rVal;
            }
          });
        }
      }

      // Still repair any verified local duplicates safely with zero Drive writes
      const localRepair = await CC.repairLocalDiscogsDuplicates();
      const latestStash = await CC.idbGetAll('stash');
      const latestSp = (await CC.idbGet('meta', 'spotify_profile'))?.value || null;
      const hasLocalNow = latestStash.length > 0 || Boolean(latestSp?.tasteDna || latestSp?.softSpots || latestSp?.totalTracks);
      assertDriveSession(sess);
      // Fresh / empty cloud (with no account_mismatch): bind googleBoundEmail cleanly so auto-sync & Discogs sync work immediately!
      CC.cfg.googleBoundEmail = email;
      CC.cfg.googleLastLoadAt = Date.now();
      CC.persistCfg();
      return {
        ok: true,
        status: 'empty_cloud',
        emptyCloud: true,
        email,
        hasLocalData: hasLocalNow,
        hasRemoteSecrets,
        compactedBatchIds: [],
        stashCount: latestStash.length,
        mergedDuplicateCount: localRepair.mergedDuplicateCount,
        discogsCopyCount: localRepair.discogsCopyCount,
        repairSummary: localRepair.repairSummary,
        appliedBatches: 0,
        downloadedPhotos: 0,
        conflicts: [],
        partialErrors: emptyPartialErrors,
        verifiedFileIds,
        listing
      };
    }

    // ==================== PHASE 1: NETWORK DOWNLOADS ONLY (NO COMMIT LOCK HELD) ====================
    const cloudRawItems = [];
    const cloudDeleted = {};
    const cloudAliases = {};
    let cloudSpotify = null;
    let cloudLibrary = null;
    let cloudDiscogsIdx = null;
    let cloudPrefs = null;
    let cloudSecrets = null;
    const partialErrors = [];
    const seenRemoteBatchIds = [];

    const foldRemoteLibrary = (libObj) => {
      if (!libObj || typeof libObj !== 'object') return;
      const hasAny = Boolean(
        (Array.isArray(libObj.importedSources) && libObj.importedSources.length) ||
        (libObj.deletedSourceIds && Object.keys(libObj.deletedSourceIds).length) ||
        (libObj.serviceSettings && Object.keys(libObj.serviceSettings).length)
      );
      if (!hasAny) return;
      cloudLibrary = cloudLibrary
        ? CC.mergeMusicLibrariesDeterministic(cloudLibrary, libObj)
        : CC.mergeMusicLibrariesDeterministic({}, libObj);
    };

    const foldRemoteTombstone = (sid, entry) => {
      if (!sid) return;
      const nextTs = normTombstoneTs(entry);
      const prevTs = normTombstoneTs(cloudDeleted[sid]);
      if (nextTs > prevTs) cloudDeleted[sid] = typeof entry === 'object' ? entry : { ts: nextTs };
    };

    const foldRemoteAlias = (retiredSid, targetSid, copyKey = '', retiredAt = 0, rev = '') => {
      if (!retiredSid || !targetSid || retiredSid === targetSid) return;
      const prev = cloudAliases[retiredSid];
      if (!prev) {
        cloudAliases[retiredSid] = { targetSyncId: targetSid, copyKey, retiredAt, rev };
      } else {
        const winTarget = String(targetSid).localeCompare(String(prev.targetSyncId)) <= 0 ? targetSid : prev.targetSyncId;
        cloudAliases[retiredSid] = {
          ...prev,
          targetSyncId: winTarget,
          copyKey: copyKey || prev.copyKey,
          retiredAt: Math.max(Number(prev.retiredAt || 0), Number(retiredAt || 0))
        };
      }
    };

    const foldRemoteSpotify = (sp) => {
      if (!sp || typeof sp !== 'object') return;
      // Fold any structured library data carried in legacy snapshots/batches via deterministic CRDT
      if (Array.isArray(sp.importedSources) && sp.importedSources.some(s => s && typeof s === 'object' && s.sourceId)) {
        foldRemoteLibrary(sp);
      }
      if (!cloudSpotify) { cloudSpotify = { ...sp }; return; }
      const base = Number(sp.syncedAt || 0) > Number(cloudSpotify.syncedAt || 0) ? { ...sp } : { ...cloudSpotify };
      if (Number(sp.dnaUpdatedAt || 0) >= Number(cloudSpotify.dnaUpdatedAt || 0)) {
        base.tasteDna = sp.tasteDna || '';
        base.tasteProfileOrigin = sp.tasteProfileOrigin || base.tasteProfileOrigin || 'manual';
        base.tasteManualSeed = typeof sp.tasteManualSeed === 'string' ? sp.tasteManualSeed : (base.tasteManualSeed || '');
        base.dnaDraftedLibrarySig = typeof sp.dnaDraftedLibrarySig === 'string' ? sp.dnaDraftedLibrarySig : (base.dnaDraftedLibrarySig || '');
        base.softSpots = sp.softSpots || '';
        base.dnaUpdatedAt = Number(sp.dnaUpdatedAt || 0);
      }
      cloudSpotify = base;
    };

    // A. Read ALL present snapshot files (softspot_state.json AND legacy cratecheck_state.json)
    const compactedBatchIdSet = new Set();
    for (const snapFile of legacySnapshotFiles) {
      if (!snapFile?.id) continue;
      try {
        report(`☁️ Reading cloud state (${snapFile.name})...`);
        const res = await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(snapFile.id)}?alt=media`, {}, sess);
        const snap = await res.json();
        if (!snap || typeof snap !== 'object') {
          partialErrors.push(`Malformed cloud snapshot ${snapFile.name}`);
          continue;
        }
        verifiedFileIds.snapshots.add(snapFile.id);
        (snap.stash || []).forEach(it => { if (it?.sync_id) cloudRawItems.push(stripRemoteId(it)); });
        Object.entries(snap.tombstones || snap.deleted_sync_ids || {}).forEach(([sid, ts]) => foldRemoteTombstone(sid, ts));
        Object.entries(snap.sync_id_aliases || {}).forEach(([retiredSid, entry]) => {
          if (entry?.targetSyncId) foldRemoteAlias(retiredSid, entry.targetSyncId, entry.copyKey || '', entry.retiredAt || 0, entry.rev || '');
        });
        if (snap.spotify_profile || snap.spotifyProfile) foldRemoteSpotify(snap.spotify_profile || snap.spotifyProfile);
        if (snap.discogs_index || snap.discogsCollectionIndex) {
          const idx = snap.discogs_index || snap.discogsCollectionIndex;
          if (!cloudDiscogsIdx || Number(idx.syncedAt || 0) >= Number(cloudDiscogsIdx.syncedAt || 0)) {
            cloudDiscogsIdx = idx;
          }
        }
        if (snap.prefs) {
          if (!cloudPrefs || Number(snap.prefs.cfgUpdatedAt || 0) >= Number(cloudPrefs.cfgUpdatedAt || 0)) {
            cloudPrefs = snap.prefs;
          }
        }
        if (CC.cfg.googleSyncSecrets && snap.secrets) cloudSecrets = snap.secrets;
        if (Array.isArray(snap.compactedBatchIds)) snap.compactedBatchIds.forEach(bid => compactedBatchIdSet.add(bid));
      } catch (e) {
        if (e?.code === 'GOOGLE_SESSION_CHANGED' || e?.code === 'GOOGLE_AUTH_EXPIRED') throw e;
        partialErrors.push(`Failed reading snapshot ${snapFile.name}: ${e.message}`);
      }
    }

    // B. Legacy delta_*.json migration inputs
    for (const df of legacyDeltas) {
      try {
        const res = await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(df.id)}?alt=media`, {}, sess);
        const dJson = await res.json();
        if (!dJson || typeof dJson !== 'object') {
          partialErrors.push(`Malformed legacy delta ${df.name}`);
          continue;
        }
        verifiedFileIds.legacyDeltas.add(df.id);
        (dJson?.items || []).forEach(it => { if (it?.sync_id) cloudRawItems.push(stripRemoteId(it)); });
        Object.entries(dJson?.deleted_sync_ids || {}).forEach(([sid, ts]) => foldRemoteTombstone(sid, ts));
      } catch (e) {
        if (e?.code === 'GOOGLE_SESSION_CHANGED' || e?.code === 'GOOGLE_AUTH_EXPIRED') throw e;
        partialErrors.push(`Skipped unreadable legacy delta ${df.name}: ${e.message}`);
      }
    }

    // C. Immutable v2 batches (fast incremental pull: skip batches already applied locally when device already has synced state)
    const allBatchesList = Array.from(v2Batches.values());
    // Batches already applied locally or already compacted in a verified snapshot are safe to mark verified for compaction
    allBatchesList.forEach(bf => {
      if (compactedBatchIdSet.has(bf.batchId) || (hasExistingLocalState && Boolean(alreadyAppliedIds[bf.batchId]))) {
        verifiedFileIds.batches.add(bf.id);
      }
    });
    const sortedV2 = allBatchesList
      .filter(bf => !compactedBatchIdSet.has(bf.batchId))
      .filter(bf => !(hasExistingLocalState && Boolean(alreadyAppliedIds[bf.batchId])))
      .sort((a, b) =>
        String(a.modifiedTime || '').localeCompare(String(b.modifiedTime || '')) || a.batchId.localeCompare(b.batchId)
      );
    const loadedBatches = [];
    for (let i = 0; i < sortedV2.length; i++) {
      const bf = sortedV2[i];
      report(`☁️ Reading cloud batch ${i + 1}/${sortedV2.length}...`);
      try {
        const res = await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(bf.id)}?alt=media`, {}, sess);
        const bJson = await res.json();
        if (!bJson || !Array.isArray(bJson.ops)) {
          partialErrors.push(`Malformed cloud batch ${bf.name}`);
          continue;
        }
        verifiedFileIds.batches.add(bf.id);
        loadedBatches.push({ batchId: bf.batchId, createdAt: Number(bJson.createdAt || 0), ops: bJson.ops });
      } catch (e) {
        if (e?.code === 'GOOGLE_SESSION_CHANGED' || e?.code === 'GOOGLE_AUTH_EXPIRED') throw e;
        // Do NOT mark this batchId as applied — keep it pending for retry on next pull!
        partialErrors.push(`Failed reading batch ${bf.name}: ${e.message}`);
      }
    }
    loadedBatches.sort((a, b) => (a.createdAt - b.createdAt) || a.batchId.localeCompare(b.batchId));

    for (const b of loadedBatches) {
      seenRemoteBatchIds.push(b.batchId);
      for (const op of b.ops) {
        if (!op || !op.type) continue;
        if (op.type === 'retire_sync_id' && op.retired_sync_id && op.target_sync_id) {
          foldRemoteAlias(op.retired_sync_id, op.target_sync_id, op.copy_key || '', op.retired_at || b.createdAt, op.rev || '');
        } else if (op.type === 'upsert_stash' && op.record) {
          cloudRawItems.push(stripRemoteId(op.record));
        } else if (op.type === 'delete_stash' && op.sync_id) {
          foldRemoteTombstone(op.sync_id, op.deleted || b.createdAt);
        } else if (op.type === 'spotify_profile' && op.profile) {
          foldRemoteSpotify(op.profile);
        } else if (op.type === 'taste_profile') {
          foldRemoteSpotify({
            ...(cloudSpotify || {}),
            tasteDna: op.tasteDna ?? '',
            tasteProfileOrigin: op.tasteProfileOrigin || 'manual',
            tasteManualSeed: typeof op.tasteManualSeed === 'string' ? op.tasteManualSeed : '',
            dnaDraftedLibrarySig: typeof op.dnaDraftedLibrarySig === 'string' ? op.dnaDraftedLibrarySig : '',
            softSpots: op.softSpots ?? '',
            dnaUpdatedAt: Number(op.dnaUpdatedAt || b.createdAt)
          });
        } else if (op.type === 'discogs_index' && op.index) {
          if (!cloudDiscogsIdx || Number(op.index.syncedAt || 0) >= Number(cloudDiscogsIdx.syncedAt || 0)) {
            cloudDiscogsIdx = op.index;
          }
        } else if (op.type === 'prefs' && op.prefs) {
          if (!cloudPrefs || Number(op.prefs.cfgUpdatedAt || 0) >= Number(cloudPrefs.cfgUpdatedAt || 0)) {
            cloudPrefs = op.prefs;
          }
        }
      }
    }

    // C2. Dedicated Music Library sync files (fold ALL ss_v2_library_*.json oldest -> newest via CRDT so concurrent uploads converge losslessly!)
    for (let i = 0; i < allV2LibraryFiles.length; i++) {
      const lf = allV2LibraryFiles[i];
      if (!lf?.id) continue;
      report(`☁️ Reading music library (${i + 1}/${allV2LibraryFiles.length})...`);
      try {
        const res = await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(lf.id)}?alt=media`, {}, sess);
        const lJson = await res.json();
        if (lJson && typeof lJson === 'object') {
          verifiedFileIds.libraries.add(lf.id);
          foldRemoteLibrary(lJson);
        } else {
          partialErrors.push(`Malformed library file ${lf.name}`);
        }
      } catch (e) {
        if (e?.code === 'GOOGLE_SESSION_CHANGED' || e?.code === 'GOOGLE_AUTH_EXPIRED') throw e;
        partialErrors.push(`Failed reading library file ${lf.name}: ${e.message}`);
      }
    }

    // D. Separate opt-out secrets batches (ON by default, skipped if user turned OFF)
    if (CC.cfg.googleSyncSecrets && v2Secrets.size > 0) {
      const sortedSec = Array.from(v2Secrets.values()).sort((a, b) =>
        String(a.modifiedTime || '').localeCompare(String(b.modifiedTime || '')) || a.batchId.localeCompare(b.batchId)
      );
      for (const sf of sortedSec) {
        try {
          const res = await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(sf.id)}?alt=media`, {}, sess);
          const sJson = await res.json();
          if (sJson?.secrets) {
            verifiedFileIds.secrets.add(sf.id);
            const secTs = Number(sJson.secretsUpdatedAt || sJson.cfgUpdatedAt || 0);
            if (!cloudSecrets || secTs >= Number(cloudSecrets._ts || 0)) {
              cloudSecrets = { ...sJson.secrets, _ts: secTs };
            }
          }
        } catch (e) {
          if (e?.code === 'GOOGLE_SESSION_CHANGED' || e?.code === 'GOOGLE_AUTH_EXPIRED') throw e;
          partialErrors.push(`Failed reading secrets ${sf.name}: ${e.message}`);
        }
      }
    }

    // E. Download all needed gdrive:img_<hash>.webp photos over the network BEFORE acquiring the local commit lock!
    const neededPhotoNames = new Set();
    const collectItemPhotoRefs = (it, targetSet) => {
      if (!it || typeof it !== 'object') return;
      const addRef = (val) => {
        const s = String(val || '');
        if (s.startsWith('gdrive:')) targetSet.add(s.slice(7));
      };
      if (it.photo_slots && typeof it.photo_slots === 'object') {
        addRef(it.photo_slots.front);
        addRef(it.photo_slots.back);
        if (Array.isArray(it.photo_slots.extras)) it.photo_slots.extras.forEach(addRef);
      }
      if (Array.isArray(it.thumbs)) it.thumbs.forEach(addRef);
      addRef(it.thumb_data_url);
      addRef(it.spine_thumb_url);
      addRef(it.spine_source_url);
    };

    const batchPhotoRefs = new Map(); // batchId -> Set<fname>
    for (const b of loadedBatches) {
      const refSet = new Set();
      for (const op of (b.ops || [])) {
        if (op?.type === 'upsert_stash' && op.record) collectItemPhotoRefs(op.record, refSet);
      }
      if (refSet.size > 0) batchPhotoRefs.set(b.batchId, refSet);
    }

    cloudRawItems.forEach(it => collectItemPhotoRefs(it, neededPhotoNames));
    preLocalStash.forEach(it => collectItemPhotoRefs(it, neededPhotoNames));

    let downloadedPhotos = 0;
    const dlCache = new Map();
    const failedPhotoNames = new Set();
    for (const fname of neededPhotoNames) {
      const fInfo = fileMap.get(fname);
      if (!fInfo?.id) {
        failedPhotoNames.add(fname);
        partialErrors.push(`Missing photo asset ${fname} on Drive`);
        continue;
      }
      try {
        report(`☁️ Downloading photo ${downloadedPhotos + 1}...`);
        const res = await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fInfo.id)}?alt=media`, {}, sess);
        const blob = await res.blob();
        const dataUrl = await blobToDataUrl(blob);
        dlCache.set(fname, dataUrl);
        downloadedPhotos++;
      } catch (e) {
        if (e?.code === 'GOOGLE_SESSION_CHANGED' || e?.code === 'GOOGLE_AUTH_EXPIRED') throw e;
        failedPhotoNames.add(fname);
        partialErrors.push(`Failed downloading ${fname}: ${e.message}`);
      }
    }

    // Guard before Phase 2 commit: if session changed or signed out during downloads, abort before mutating IDB!
    assertDriveSession(sess);

    // ==================== PHASE 2: SINGLE-TRANSACTION ATOMIC RECONCILIATION ====================
    // Reads live stashStore, deleted_sync_ids, aliases, outbox, syncMeta, spotify_profile, and discogs_collection_index
    // inside the EXACT SAME readwrite transaction where merged state is written — so another tab deleting an item
    // mid-pull can NEVER be undone or have its tombstone stripped!
    return withLocalCommitLock(async () => {
      let appliedBatchCount = 0;
      let mergedStashCount = 0;
      let totalMergedDups = 0;
      let discogsCopyCount = 0;
      let deletedCount = 0;
      let allNewConflictsOut = [];
      let mergedSpotifyOut = null;
      let mergedDiscogsIdxOut = null;
      let nextOutboxLen = 0;

      const hydrateFromCache = (val) => {
        const s = String(val || '');
        if (!s.startsWith('gdrive:')) return s;
        const fname = s.slice(7);
        if (dlCache.has(fname)) return dlCache.get(fname);
        return s;
      };

      const hydrateExtraMetaMapFromCache = (mapObj) => {
        const out = {};
        if (!mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) return out;
        for (const [rawKey, meta] of Object.entries(mapObj)) {
          if (!rawKey || !meta || typeof meta !== 'object') continue;
          let mappedKey = String(rawKey);
          if (mappedKey.startsWith('gdrive:')) {
            const fname = mappedKey.slice(7);
            if (dlCache.has(fname)) mappedKey = CC.getPhotoKey(dlCache.get(fname));
          }
          const prev = out[mappedKey];
          if (!prev || compareRevMeta(Number(meta.ts || 0), String(meta.rev || ''), Number(prev.ts || 0), String(prev.rev || '')) > 0) {
            out[mappedKey] = { ...meta };
          }
        }
        return out;
      };

      const hydrateItemPhotosFromCache = (rawObj) => {
        if (!rawObj || typeof rawObj !== 'object') return rawObj;
        const item = { ...rawObj };
        if (item.photo_slots && typeof item.photo_slots === 'object') {
          item.photo_slots = {
            front: hydrateFromCache(item.photo_slots.front || ''),
            back: hydrateFromCache(item.photo_slots.back || ''),
            extras: Array.isArray(item.photo_slots.extras) ? item.photo_slots.extras.map(hydrateFromCache).filter(Boolean) : [],
            extra_added: hydrateExtraMetaMapFromCache(item.photo_slots.extra_added),
            extra_tombstones: hydrateExtraMetaMapFromCache(item.photo_slots.extra_tombstones)
          };
          const derived = CC.deriveThumbsFromSlots(item.photo_slots, item.discogs_thumb || '');
          item.thumbs = derived.thumbs;
          item.thumb_data_url = derived.thumb_data_url;
        } else {
          if (Array.isArray(item.thumbs)) {
            item.thumbs = item.thumbs.map(hydrateFromCache).filter(Boolean);
          }
          if (item.thumb_data_url) item.thumb_data_url = hydrateFromCache(item.thumb_data_url);
        }
        if (item.spine_thumb_url) item.spine_thumb_url = hydrateFromCache(item.spine_thumb_url);
        if (item.spine_source_url) item.spine_source_url = hydrateFromCache(item.spine_source_url);
        return item;
      };

      await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
        const allReq = stashStore.getAll();
        allReq.onsuccess = () => {
          const rawLocalStash = Array.isArray(allReq.result) ? allReq.result : [];
          readMetaInTx(
            metaStore,
            ['spotify_profile', 'discogs_collection_index', 'deleted_sync_ids', SYNC_ID_ALIASES_KEY, CLOUD_META_KEY, CLOUD_OUTBOX_KEY],
            (m) => {
              const localSpotify = m.spotify_profile || null;
              const localDiscogsIdx = m.discogs_collection_index || null;
              const localDeleted = Object.assign({}, m.deleted_sync_ids || {});
              const localAliases = Object.assign({}, m[SYNC_ID_ALIASES_KEY] || {});
              const vMeta = m[CLOUD_META_KEY] || {};
              const syncMeta = {
                appliedBatchIds: Object.assign({}, vMeta.appliedBatchIds || {}),
                conflicts: Array.isArray(vMeta.conflicts) ? vMeta.conflicts.slice() : [],
                deviceId: vMeta.deviceId || CC.getDeviceId()
              };
              const outboxQueue = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue : [];

              seenRemoteBatchIds.forEach(bid => {
                const refs = batchPhotoRefs.get(bid);
                const hasFailedPhoto = refs ? Array.from(refs).some(fn => failedPhotoNames.has(fn)) : false;
                if (hasFailedPhoto) return; // Keep unapplied so next sync retries failed photo downloads!
                if (!syncMeta.appliedBatchIds[bid]) appliedBatchCount++;
                syncMeta.appliedBatchIds[bid] = Date.now();
              });

              const mergedAliases = mergeAliasMaps(localAliases, cloudAliases);
              const unsyncedSyncIds = collectUnsyncedSyncIds(outboxQueue, mergedAliases);

              // Hydrate remote photos from dlCache BEFORE folding/merging against localBySync
              // so identical local data:image/... and downloaded Drive photos compare equal and never duplicate!
              const cloudStashBySync = new Map();
              for (const rawIt of cloudRawItems) {
                if (!rawIt?.sync_id) continue;
                const cleanRaw = stripRemoteId(rawIt);
                const canonSid = resolveCanonicalSyncId(cleanRaw.sync_id, mergedAliases);
                const hydratedRemote = hydrateItemPhotosFromCache(canonSid === cleanRaw.sync_id ? cleanRaw : { ...cleanRaw, sync_id: canonSid });
                delete hydratedRemote.id;
                const prev = cloudStashBySync.get(canonSid);
                if (!prev) {
                  cloudStashBySync.set(canonSid, hydratedRemote);
                } else {
                  const mRes = CC.mergeStashRecordsDeterministic(prev, hydratedRemote, { duplicateMerge: cleanRaw.sync_id !== canonSid });
                  mRes.merged.sync_id = canonSid;
                  delete mRes.merged.id;
                  cloudStashBySync.set(canonSid, mRes.merged);
                }
              }

              // Normalize & hydrate local rows & collapse any local rows pointing to a retired sync_id
              const localBySync = new Map();
              const localIdsToDelete = [];
              let retiredLocalMergedCount = 0;
              for (const rawLoc of rawLocalStash) {
                const origSid = rawLoc.sync_id || CC.generateSyncId();
                const canonSid = resolveCanonicalSyncId(origSid, mergedAliases);
                const loc = hydrateItemPhotosFromCache({ ...rawLoc, sync_id: canonSid });
                const prev = localBySync.get(canonSid);
                if (!prev) {
                  localBySync.set(canonSid, loc);
                } else {
                  const keepId = (origSid === canonSid && rawLoc.id !== undefined) ? rawLoc.id : prev.id;
                  const dropId = keepId === rawLoc.id ? prev.id : rawLoc.id;
                  if (dropId !== undefined && dropId !== null && dropId !== keepId) localIdsToDelete.push(dropId);
                  const mRes = CC.mergeStashRecordsDeterministic(prev, loc, { duplicateMerge: true });
                  mRes.merged.sync_id = canonSid;
                  if (keepId !== undefined) mRes.merged.id = keepId;
                  localBySync.set(canonSid, mRes.merged);
                  retiredLocalMergedCount++;
                }
              }

              // Merge intentional deletions (distinct from duplicate retirements!)
              const mergedDeleted = {};
              Object.entries(localDeleted).forEach(([sid, entry]) => {
                const csid = resolveCanonicalSyncId(sid, mergedAliases);
                if (normTombstoneTs(entry) > normTombstoneTs(mergedDeleted[csid])) mergedDeleted[csid] = entry;
              });
              Object.entries(cloudDeleted).forEach(([sid, entry]) => {
                const csid = resolveCanonicalSyncId(sid, mergedAliases);
                if (normTombstoneTs(entry) > normTombstoneTs(mergedDeleted[csid])) mergedDeleted[csid] = entry;
              });

              const allSyncIds = new Set([...localBySync.keys(), ...cloudStashBySync.keys()]);
              const combinedBeforeDedupe = [];
              const allNewConflicts = [];

              for (const sid of allSyncIds) {
                const loc = localBySync.get(sid) || null;
                const rem = cloudStashBySync.get(sid) || null;
                const mergedRes = CC.mergeStashRecordsDeterministic(loc, rem, { localUnsynced: unsyncedSyncIds.has(sid) });
                const rec = mergedRes.merged;
                if (mergedRes.conflicts.length) allNewConflicts.push(...mergedRes.conflicts);

                const recTs = Number(rec.updated_at || rec.created_at || 0);
                const delTs = normTombstoneTs(mergedDeleted[sid]);
                if (delTs > 0 && delTs >= recTs) {
                  if (loc?.id !== undefined) localIdsToDelete.push(loc.id);
                  continue;
                }
                if (delTs > 0 && recTs > delTs) {
                  delete mergedDeleted[sid];
                }
                combinedBeforeDedupe.push(rec);
              }

              for (let idx = 0; idx < combinedBeforeDedupe.length; idx++) {
                combinedBeforeDedupe[idx] = hydrateItemPhotosFromCache(combinedBeforeDedupe[idx]);
              }

              const repair = CC.dedupeAndMergeStashRecords(combinedBeforeDedupe, mergedAliases);
              const mergedStash = repair.records;
              const finalAliases = repair.aliases;
              repair.duplicateLocalIdsToDelete.forEach(did => {
                if (!localIdsToDelete.includes(did)) localIdsToDelete.push(did);
              });
              if (repair.conflicts.length) allNewConflicts.push(...repair.conflicts);

              const nextOutbox = outboxQueue.slice();
              const newAliasEntries = Object.entries(repair.newAliases);
              if (newAliasEntries.length > 0) {
                const repairOps = [];
                for (const [retiredSid, entry] of newAliasEntries) {
                  repairOps.push({
                    type: 'retire_sync_id',
                    retired_sync_id: retiredSid,
                    target_sync_id: entry.targetSyncId,
                    copy_key: entry.copyKey,
                    retired_at: entry.retiredAt,
                    rev: entry.rev
                  });
                }
                repair.repairedSurvivors.forEach(s => {
                  const c = { ...s };
                  delete c.id;
                  repairOps.push({ type: 'upsert_stash', sync_id: s.sync_id, record: c });
                });
                nextOutbox.push({
                  batchId: CC.newBatchId(),
                  accountEmail: email,
                  createdAt: Date.now(),
                  deviceId: CC.getDeviceId(),
                  status: 'queued',
                  ops: repairOps
                });
              }

              let mergedSpotify = localSpotify;
              if (cloudSpotify || cloudLibrary) {
                const normLocal = localSpotify ? CC.normalizeMusicLibraryProfile(localSpotify) : CC.normalizeMusicLibraryProfile(null);
                const normCloud = cloudSpotify ? CC.normalizeMusicLibraryProfile(cloudSpotify) : null;
                let nextProf = { ...normLocal };

                // Merge Taste Profile text & origin metadata by dnaUpdatedAt
                if (normCloud && Number(normCloud.dnaUpdatedAt || 0) > Number(normLocal.dnaUpdatedAt || 0)) {
                  nextProf.tasteDna = normCloud.tasteDna || '';
                  nextProf.tasteProfileOrigin = normCloud.tasteProfileOrigin || 'manual';
                  nextProf.tasteManualSeed = typeof normCloud.tasteManualSeed === 'string' ? normCloud.tasteManualSeed : '';
                  nextProf.dnaDraftedLibrarySig = typeof normCloud.dnaDraftedLibrarySig === 'string' ? normCloud.dnaDraftedLibrarySig : '';
                  nextProf.softSpots = normCloud.softSpots || '';
                  nextProf.dnaUpdatedAt = Number(normCloud.dnaUpdatedAt || 0);
                }

                // Deterministic per-service / per-playlist CRDT library merge
                const remoteLibMerged = cloudLibrary
                  ? (normCloud && normCloud.importedSources?.length
                    ? CC.mergeMusicLibrariesDeterministic(normCloud, cloudLibrary)
                    : cloudLibrary)
                  : (normCloud && (normCloud.importedSources?.length || Object.keys(normCloud.deletedSourceIds || {}).length)
                    ? normCloud
                    : null);

                if (remoteLibMerged) {
                  const crdtLib = CC.mergeMusicLibrariesDeterministic(normLocal, remoteLibMerged);
                  nextProf.serviceSettings = crdtLib.serviceSettings;
                  nextProf.importedSources = crdtLib.importedSources;
                  nextProf.deletedSourceIds = crdtLib.deletedSourceIds;
                  nextProf.libraryUpdatedAt = crdtLib.libraryUpdatedAt;
                  nextProf.syncedAt = Math.max(Number(normLocal.syncedAt || 0), Number(crdtLib.libraryUpdatedAt || 0));
                  nextProf = CC.rebuildMusicLibraryIndex(nextProf);
                } else {
                  nextProf = CC.rebuildMusicLibraryIndex(nextProf);
                }

                mergedSpotify = nextProf;
              }

              const mergedDiscogsIdx = Number(cloudDiscogsIdx?.syncedAt || 0) > Number(localDiscogsIdx?.syncedAt || 0)
                ? cloudDiscogsIdx
                : localDiscogsIdx;

              syncMeta.conflicts = [...syncMeta.conflicts, ...allNewConflicts].slice(-20);

              for (const delId of localIdsToDelete) stashStore.delete(delId);
              for (const item of mergedStash) stashStore.put(item);
              metaStore.put({ key: 'deleted_sync_ids', value: mergedDeleted });
              metaStore.put({ key: SYNC_ID_ALIASES_KEY, value: finalAliases });
              metaStore.put({ key: CLOUD_META_KEY, value: syncMeta });
              if (newAliasEntries.length > 0) {
                metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: nextOutbox } });
              }
              if (mergedSpotify) metaStore.put({ key: 'spotify_profile', value: mergedSpotify });
              if (mergedDiscogsIdx) metaStore.put({ key: 'discogs_collection_index', value: mergedDiscogsIdx });

              mergedStashCount = mergedStash.length;
              totalMergedDups = repair.mergedDuplicateCount + retiredLocalMergedCount;
              discogsCopyCount = mergedStash.filter(x => Boolean(CC.getDiscogsCopyKey(x))).length;
              deletedCount = localIdsToDelete.length;
              allNewConflictsOut = allNewConflicts;
              mergedSpotifyOut = mergedSpotify;
              mergedDiscogsIdxOut = mergedDiscogsIdx;
              nextOutboxLen = nextOutbox.length;
            }
          );
        };
      });

      // Merge syncable preferences (never touching device-specific preferredCameraId or Spotify OAuth tokens)
      if (cloudPrefs && Number(cloudPrefs.cfgUpdatedAt || 0) > Number(CC.cfg.cfgUpdatedAt || 0)) {
        PREF_KEYS.forEach(k => { if (cloudPrefs[k] !== undefined) CC.cfg[k] = cloudPrefs[k]; });
        CC.cfg.cfgUpdatedAt = Number(cloudPrefs.cfgUpdatedAt);
      }
      // Stop cloud sync from ever clobbering unpushed local key edits/clears (secretsDirty === true)!
      if (CC.cfg.googleSyncSecrets && cloudSecrets && !CC.cfg.secretsDirty) {
        const localSecTs = Number(CC.cfg.secretsUpdatedAt || 0);
        const remoteSecTs = Number(cloudSecrets._ts || 0);
        const isFreshDevice = localSecTs === 0;
        const remoteIsNewer = remoteSecTs > localSecTs;
        if (isFreshDevice || remoteIsNewer) {
          SECRET_KEYS.forEach(k => {
            const rVal = cloudSecrets[k];
            const lVal = CC.cfg[k];
            const rEmpty = rVal === undefined || rVal === null || rVal === '';
            const lEmpty = lVal === undefined || lVal === null || lVal === '';
            if (remoteIsNewer) {
              // Strictly newer cloud secrets win — including intentional local clears ("") propagated from another device!
              if (rVal !== undefined) {
                if (k === 'discogsToken' && String(rVal || '').trim() !== String(lVal || '').trim()) {
                  CC.cfg.discogsTokenInvalid = false;
                }
                if (k === 'geminiKey' && String(rVal || '').trim() !== String(lVal || '').trim()) {
                  CC.cfg.geminiKeyInvalid = false;
                }
                CC.cfg[k] = rVal;
              }
            } else if (isFreshDevice && lEmpty && !rEmpty) {
              // Fresh device that has never configured keys: fill empty slots from cloud
              CC.cfg[k] = rVal;
            }
          });
          if (remoteSecTs > localSecTs) {
            CC.cfg.secretsUpdatedAt = remoteSecTs;
          }
        }
      }

      CC.setPendingCloudChanges(nextOutboxLen);
      CC.cfg.googleBoundEmail = email;
      CC.cfg.googleLastLoadAt = Date.now();
      CC.persistCfg();

      return {
        ok: true,
        status: partialErrors.length ? 'partial' : 'loaded',
        emptyCloud: false,
        email,
        hasRemoteSecrets,
        compactedBatchIds: Array.from(compactedBatchIdSet),
        stashCount: mergedStashCount,
        mergedDuplicateCount: totalMergedDups,
        discogsCopyCount,
        repairSummary: CC.formatDuplicateRepairSummary(totalMergedDups, discogsCopyCount),
        appliedBatches: appliedBatchCount,
        downloadedPhotos,
        deletedCount,
        conflicts: allNewConflictsOut,
        partialErrors,
        verifiedFileIds,
        spotifyProfile: mergedSpotifyOut,
        discogsCollectionIndex: mergedDiscogsIdxOut,
        listing
      };
    });
  };

  // One-tap helper for fresh devices: enables opt-in key sync and immediately pulls saved API keys from ss_v2_secrets_*.json
  CC.loadRemoteSecretsNow = async () => {
    const sess = captureDriveSession();
    const listing = await listAppDataFiles(sess);
    const { v2Secrets } = listing;
    if (!v2Secrets || v2Secrets.size === 0) {
      return { ok: false, found: false, loadedKeys: [] };
    }
    const sortedSec = Array.from(v2Secrets.values()).sort((a, b) =>
      String(a.modifiedTime || '').localeCompare(String(b.modifiedTime || '')) || a.batchId.localeCompare(b.batchId)
    );
    let latestSec = null;
    for (const sf of sortedSec) {
      try {
        const res = await gdriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(sf.id)}?alt=media`, {}, sess);
        const sJson = await res.json();
        if (sJson?.secrets) {
          const secTs = Number(sJson.secretsUpdatedAt || sJson.cfgUpdatedAt || 0);
          if (!latestSec || secTs >= Number(latestSec._ts || 0)) {
            latestSec = { ...sJson.secrets, _ts: secTs };
          }
        }
      } catch (e) {
        if (e?.code === 'GOOGLE_SESSION_CHANGED' || e?.code === 'GOOGLE_AUTH_EXPIRED') throw e;
      }
    }
    assertDriveSession(sess);
    if (!latestSec) return { ok: false, found: false, loadedKeys: [] };

    CC.cfg.googleSyncSecrets = true;
    CC.cfg.googleSyncSecretsUserSet = true;
    const loadedKeys = [];
    SECRET_KEYS.forEach(k => {
      const rVal = latestSec[k];
      const rEmpty = rVal === undefined || rVal === null || rVal === '';
      if (!rEmpty) {
        CC.cfg[k] = rVal;
        loadedKeys.push(k);
      }
    });
    CC.cfg.secretsUpdatedAt = Math.max(Number(CC.cfg.secretsUpdatedAt || 0), Number(latestSec._ts || Date.now()));
    CC.cfg.discogsTokenInvalid = false;
    CC.cfg.geminiKeyInvalid = false;
    CC.cfg.secretsDirty = false;
    CC.persistCfg();
    return { ok: true, found: true, loadedKeys };
  };

  // Queue unqueued local profile items into outbox (reads & writes CLOUD_OUTBOX_KEY inside ONE readwrite transaction!)
  CC.queueFullLocalProfileToOutbox = async (targetEmail) => withLocalCommitLock(async () => {
    let nextPendingCount = null;

    await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
      const allReq = stashStore.getAll();
      allReq.onsuccess = () => {
        const localStash = Array.isArray(allReq.result) ? allReq.result : [];
        readMetaInTx(
          metaStore,
          [CLOUD_OUTBOX_KEY, 'deleted_sync_ids', SYNC_ID_ALIASES_KEY, 'spotify_profile', 'discogs_collection_index'],
          (m) => {
            const existingOutbox = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue : [];
            if (existingOutbox.some(b => b.isFullSeed && (!b.accountEmail || b.accountEmail === targetEmail))) {
              return;
            }
            const localDeleted = m.deleted_sync_ids || {};
            const localAliases = m[SYNC_ID_ALIASES_KEY] || {};
            const localSpotify = m.spotify_profile || null;
            const localDiscogsIdx = m.discogs_collection_index || null;

            const queuedSyncIds = new Set();
            const queuedTypes = new Set();
            const queuedRetired = new Set();
            existingOutbox.forEach(b => {
              (b.ops || []).forEach(op => {
                if (op?.type) queuedTypes.add(op.type);
                if (op?.sync_id) queuedSyncIds.add(op.sync_id);
                if (op?.retired_sync_id) queuedRetired.add(op.retired_sync_id);
              });
            });

            const ops = [];
            const needsSyncIdPut = [];
            Object.entries(localAliases).forEach(([retiredSid, entry]) => {
              if (!queuedRetired.has(retiredSid) && entry?.targetSyncId) {
                ops.push({
                  type: 'retire_sync_id',
                  retired_sync_id: retiredSid,
                  target_sync_id: entry.targetSyncId,
                  copy_key: entry.copyKey || '',
                  retired_at: entry.retiredAt || Date.now(),
                  rev: entry.rev || CC.newRev()
                });
              }
            });
            for (const it of localStash) {
              if (!it.sync_id) {
                it.sync_id = CC.generateSyncId();
                needsSyncIdPut.push(it);
              }
              if (queuedSyncIds.has(it.sync_id)) continue;
              const copy = { ...it };
              delete copy.id;
              ops.push({ type: 'upsert_stash', sync_id: it.sync_id, record: copy });
            }
            Object.entries(localDeleted).forEach(([sid, entry]) => {
              if (!queuedSyncIds.has(sid)) {
                ops.push({ type: 'delete_stash', sync_id: sid, deleted: entry });
              }
            });
            if (localSpotify && !queuedTypes.has('taste_profile') && !queuedTypes.has('spotify_profile')) {
              const normSp = CC.normalizeMusicLibraryProfile(localSpotify);
              if (normSp.tasteDna || normSp.dnaUpdatedAt) {
                ops.push({
                  type: 'taste_profile',
                  tasteDna: normSp.tasteDna || '',
                  tasteProfileOrigin: normSp.tasteProfileOrigin || 'manual',
                  tasteManualSeed: normSp.tasteManualSeed || '',
                  dnaDraftedLibrarySig: normSp.dnaDraftedLibrarySig || '',
                  softSpots: '',
                  dnaUpdatedAt: Number(normSp.dnaUpdatedAt || Date.now())
                });
              }
              if ((normSp.importedSources?.length > 0) || Object.keys(normSp.deletedSourceIds || {}).length > 0) {
                CC.cfg.libraryDirty = true;
                metaStore.put({ key: MUSIC_LIBRARY_PENDING_KEY, value: { token: CC.newBatchId(), updatedAt: Date.now() } });
              }
            }
            if (localDiscogsIdx && !queuedTypes.has('discogs_index')) {
              ops.push({ type: 'discogs_index', index: localDiscogsIdx });
            }

            if (ops.length > 0 || existingOutbox.length === 0) {
              const outPrefs = { cfgUpdatedAt: Number(CC.cfg.cfgUpdatedAt || Date.now()) };
              PREF_KEYS.forEach(k => { outPrefs[k] = CC.cfg[k]; });
              ops.push({ type: 'prefs', prefs: outPrefs });
            }

            if (ops.length > 0 || needsSyncIdPut.length > 0) {
              const nextQueue = existingOutbox.slice();
              if (ops.length > 0) {
                nextQueue.push({
                  batchId: CC.newBatchId(),
                  accountEmail: targetEmail,
                  createdAt: Date.now(),
                  deviceId: CC.getDeviceId(),
                  status: 'queued',
                  isFullSeed: true,
                  ops
                });
              }
              for (const it of needsSyncIdPut) stashStore.put(it);
              if (ops.length > 0) {
                metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: nextQueue } });
                nextPendingCount = nextQueue.length;
              }
            }
          }
        );
      };
    });

    CC.cfg.googleBoundEmail = targetEmail;
    CC.persistCfg();
    if (nextPendingCount !== null) CC.setPendingCloudChanges(nextPendingCount);
  });

  // Full Two-Way Sync: require active session (prompt ONLY when interactive === true) -> bind immutable session -> pull -> merge/repair -> upload missing photos -> upload immutable v2 batches -> acknowledge ONLY uploaded batches -> auto-compact ONLY verified files with zero partialErrors
  CC.syncNowWithGoogleDrive = async (opts = {}) => {
    const { interactive = false, quiet = false, publishInitialLocal = false } = opts || {};
    if (!CC.isGoogleSignedIn()) {
      if (!interactive) {
        const err = new Error('Google Drive session expired — tap Reconnect Google Drive');
        err.code = 'GOOGLE_AUTH_EXPIRED';
        throw err;
      }
      await CC.requestGoogleAccessToken('', CC.cfg.googleEmail || CC.cfg.googleBoundEmail || '');
    }

    const sess = captureDriveSession();
    const report = (msg) => { if (!quiet) statusCb(msg, true); };

    // 1. Always pull & merge first via the single shared pull path (bound to the exact same Drive session)
    const pullRes = await CC.pullFromGoogleDrive({ quiet, skipAccountBindOnEmpty: true, _driveSession: sess });
    if (!pullRes.ok) return pullRes; // e.g., account_mismatch
    assertDriveSession(sess);

    const email = pullRes.email;
    const fileMap = pullRes.listing.map;
    const existingV2Batches = pullRes.listing.v2Batches;
    const allRemoteBatchFiles = Array.isArray(pullRes.listing.allV2BatchFiles) ? pullRes.listing.allV2BatchFiles : Array.from(existingV2Batches.values());
    const legacyDeltaFiles = Array.isArray(pullRes.listing.legacyDeltas) ? pullRes.listing.legacyDeltas : [];
    const existingSnapshotFiles = Array.isArray(pullRes.listing.snapshotFiles) ? pullRes.listing.snapshotFiles : [];
    const existingV2Secrets = pullRes.listing.v2Secrets || new Map();
    const existingV2LibraryFiles = Array.isArray(pullRes.listing.allV2LibraryFiles) ? pullRes.listing.allV2LibraryFiles : [];
    const pullPartialErrors = Array.isArray(pullRes.partialErrors) ? pullRes.partialErrors : [];
    const verifiedIds = pullRes.verifiedFileIds || {
      snapshots: new Set(),
      batches: new Set(),
      libraries: new Set(),
      secrets: new Set(),
      legacyDeltas: new Set()
    };

    if (pullRes.emptyCloud) {
      await CC.queueFullLocalProfileToOutbox(email);
    } else if (!CC.cfg.googleBoundEmail) {
      CC.cfg.googleBoundEmail = email;
      CC.persistCfg();
    }

    // 2. Coalesce redundant queued outbox batches, then atomically snapshot & mark matching-account batches 'uploading' inside ONE readwrite transaction
    await CC.coalesceCloudOutbox();
    assertDriveSession(sess);
    const activeEmailNorm = String(email || '').trim().toLowerCase();
    const batchMatchesActiveAccount = (b) => {
      const bAcct = String(b?.accountEmail || '').trim().toLowerCase();
      return !bAcct || bAcct === activeEmailNorm;
    };

    const batchesToUpload = [];
    await withLocalCommitLock(async () => {
      await CC.idbAtomicWrite(({ metaStore }) => {
        const req = metaStore.get(CLOUD_OUTBOX_KEY);
        req.onsuccess = () => {
          const currentOutbox = Array.isArray(req.result?.value?.queue) ? req.result.value.queue : [];
          if (!currentOutbox.length) return;
          const marked = currentOutbox.map(b => {
            if (batchMatchesActiveAccount(b)) {
              const mb = { ...b, status: 'uploading' };
              batchesToUpload.push(mb);
              return mb;
            }
            return b; // Leave another account's pending batch strictly isolated!
          });
          metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: marked } });
        };
      });
    });

    let uploadedPhotos = 0;
    let uploadedBatches = 0;
    let compactedBatches = 0;
    const uploadedPhotoSet = new Set();
    const uploadedBatchFiles = [];

    const uploadPhotoIfMissing = async (val) => {
      const s = String(val || '');
      if (!s.startsWith('data:image/')) return s;
      const fname = await CC.hashDataUrlToFilename(s);
      if (!fileMap.has(fname) && !uploadedPhotoSet.has(fname)) {
        const blob = dataUrlToBlob(s);
        if (blob) {
          report(`☁️ Uploading photo ${uploadedPhotos + 1}...`);
          const created = await uploadAppDataMultipart(fname, blob, blob.type || 'image/webp', null, sess);
          fileMap.set(fname, { id: created.id, name: fname });
          uploadedPhotoSet.add(fname);
          uploadedPhotos++;
        }
      }
      return `gdrive:${fname}`;
    };

    const dehydrateRecord = async (rec) => {
      const out = { ...rec };
      delete out.id;
      if (out.photo_slots && typeof out.photo_slots === 'object') {
        const extras = [];
        for (const e of (Array.isArray(out.photo_slots.extras) ? out.photo_slots.extras : [])) {
          const ref = await uploadPhotoIfMissing(e);
          extras.push(ref);
        }
        // Keep CRDT extra_added / extra_tombstones keys consistently normalized to deterministic fp_<16hex> keys!
        const normalizeExtraMetaForSync = (mapObj) => {
          const resMap = {};
          if (!mapObj || typeof mapObj !== 'object' || Array.isArray(mapObj)) return resMap;
          for (const [k, v] of Object.entries(mapObj)) {
            if (!k || !v || typeof v !== 'object') continue;
            const nextK = k.startsWith('data:image/') ? CC.getPhotoKey(k) : k;
            if (!nextK) continue;
            const prev = resMap[nextK];
            if (!prev || compareRevMeta(Number(v.ts || 0), String(v.rev || ''), Number(prev.ts || 0), String(prev.rev || '')) > 0) {
              resMap[nextK] = { ...v };
            }
          }
          return resMap;
        };
        out.photo_slots = {
          front: out.photo_slots.front ? await uploadPhotoIfMissing(out.photo_slots.front) : '',
          back: out.photo_slots.back ? await uploadPhotoIfMissing(out.photo_slots.back) : '',
          extras: extras.filter(Boolean),
          extra_added: normalizeExtraMetaForSync(out.photo_slots.extra_added),
          extra_tombstones: normalizeExtraMetaForSync(out.photo_slots.extra_tombstones)
        };
        const derived = CC.deriveThumbsFromSlots(out.photo_slots, out.discogs_thumb || '');
        out.thumbs = derived.thumbs;
        out.thumb_data_url = derived.thumb_data_url;
      } else {
        if (Array.isArray(out.thumbs)) {
          const nextT = [];
          for (const t of out.thumbs) nextT.push(await uploadPhotoIfMissing(t));
          out.thumbs = nextT;
        }
        if (out.thumb_data_url) out.thumb_data_url = await uploadPhotoIfMissing(out.thumb_data_url);
      }
      if (out.spine_thumb_url) out.spine_thumb_url = await uploadPhotoIfMissing(out.spine_thumb_url);
      if (out.spine_source_url) out.spine_source_url = await uploadPhotoIfMissing(out.spine_source_url);
      return out;
    };

    const acknowledgedBatchIds = new Set();

    // Upload each coalesced outbox batch as a NEW immutable ss_v2_batch_<batchId>.json file (POST).
    for (let i = 0; i < batchesToUpload.length; i++) {
      assertDriveSession(sess);
      const batch = batchesToUpload[i];
      const fname = `ss_v2_batch_${batch.batchId}.json`;
      if (existingV2Batches.has(batch.batchId) || fileMap.has(fname)) {
        acknowledgedBatchIds.add(batch.batchId);
        continue;
      }

      const cleanOps = [];
      for (const op of (batch.ops || [])) {
        if (!op || !op.type) continue;
        if (op.type === 'upsert_stash' && op.record) {
          cleanOps.push({ ...op, record: await dehydrateRecord(op.record) });
        } else {
          cleanOps.push(op);
        }
      }

      report(`☁️ Uploading sync batch ${i + 1}/${batchesToUpload.length}...`);
      const payload = {
        formatVersion: 2,
        batchId: batch.batchId,
        createdAt: Number(batch.createdAt || Date.now()),
        deviceId: batch.deviceId || CC.getDeviceId(),
        ops: cleanOps
      };
      const created = await uploadAppDataMultipart(
        fname,
        new Blob([JSON.stringify(payload)], { type: 'application/json' }),
        'application/json',
        null,
        sess
      );
      if (!created?.id) {
        throw new Error(`Failed to confirm upload of ${fname}`);
      }
      fileMap.set(fname, { id: created.id, name: fname });
      uploadedBatchFiles.push({ id: created.id, name: fname, batchId: batch.batchId });
      acknowledgedBatchIds.add(batch.batchId);
      uploadedBatches++;
    }

    // Dedicated Music Library sync file (ss_v2_library_<batchId>.json):
    // Snapshots unique pending-library token inside ONE readonly transaction before upload and clears it ONLY if unchanged after upload (C05).
    // Deletes old library files ONLY when pull had ZERO partialErrors and each file was verified readable (C03).
    let uploadedLibrary = false;
    let uploadedLibFileId = '';
    try {
      const libSnap = await readDriveSnapshotState();
      const curSp = libSnap.spotify ? CC.normalizeMusicLibraryProfile(libSnap.spotify) : null;
      const snapshotPendingToken = libSnap.pendingLibToken || '';
      const hasLocalLibrary = Boolean(
        curSp && (
          (Array.isArray(curSp.importedSources) && curSp.importedSources.length > 0) ||
          Object.keys(curSp.deletedSourceIds || {}).length > 0
        )
      );
      const shouldUploadLibrary = Boolean(
        snapshotPendingToken ||
        CC.cfg.libraryDirty ||
        (hasLocalLibrary && (existingV2LibraryFiles.length === 0 || publishInitialLocal)) ||
        (existingV2LibraryFiles.length > 1 && hasLocalLibrary)
      );
      if (shouldUploadLibrary && curSp) {
        assertDriveSession(sess);
        report('☁️ Uploading music library sync file...');
        const libBatchId = CC.newBatchId();
        const libName = `ss_v2_library_${libBatchId}.json`;
        const libPayload = {
          formatVersion: 2,
          batchId: libBatchId,
          deviceId: CC.getDeviceId(),
          libraryUpdatedAt: Number(curSp.libraryUpdatedAt || Date.now()),
          serviceSettings: curSp.serviceSettings || {},
          importedSources: Array.isArray(curSp.importedSources) ? curSp.importedSources : [],
          deletedSourceIds: curSp.deletedSourceIds || {}
        };
        const libCreated = await uploadAppDataMultipart(
          libName,
          new Blob([JSON.stringify(libPayload)], { type: 'application/json' }),
          'application/json',
          null,
          sess
        );
        if (libCreated?.id) {
          uploadedLibrary = true;
          uploadedLibFileId = libCreated.id;
          let stillPendingAfterUpload = false;
          await withLocalCommitLock(async () => {
            await CC.idbAtomicWrite(({ metaStore }) => {
              const req = metaStore.get(MUSIC_LIBRARY_PENDING_KEY);
              req.onsuccess = () => {
                const liveTok = String(req.result?.value?.token || '');
                if (!liveTok || liveTok === snapshotPendingToken) {
                  metaStore.delete(MUSIC_LIBRARY_PENDING_KEY);
                } else {
                  stillPendingAfterUpload = true;
                }
              };
            });
          });
          CC.cfg.libraryDirty = stillPendingAfterUpload;
          CC.persistCfg();
          // C03: Delete ONLY verified-readable older library files when pull had zero partialErrors!
          if (pullPartialErrors.length === 0) {
            for (const oldLib of existingV2LibraryFiles) {
              if (oldLib?.id && oldLib.id !== libCreated.id && verifiedIds.libraries.has(oldLib.id)) {
                await deleteAppDataFile(oldLib.id, sess);
              }
            }
          }
        }
      }
    } catch (libErr) {
      if (libErr?.code === 'GOOGLE_SESSION_CHANGED' || libErr?.code === 'GOOGLE_AUTH_EXPIRED') throw libErr;
      console.warn('Library sync upload deferred:', libErr?.message || libErr);
    }

    // Separate secrets batch (ON by default, opt-out in Settings #2).
    // NEVER upload unverified or invalid Gemini keys or Discogs tokens!
    const safeSec = CC.buildSafeSecretsForUpload();
    const safeSecretsObj = safeSec.secrets;
    const hasAnyVerifiedSecretToUpload = safeSec.hasAnyVerifiedSecret;
    const hasUploadableSecretField = Object.keys(safeSecretsObj).length > 0;
    const shouldUploadSecrets = Boolean(
      CC.cfg.googleSyncSecrets && hasUploadableSecretField && (
        CC.cfg.secretsDirty ||
        uploadedBatches > 0 ||
        publishInitialLocal ||
        (existingV2Secrets.size === 0 && hasAnyVerifiedSecretToUpload)
      )
    );
    let uploadedSecrets = false;
    if (shouldUploadSecrets) {
      assertDriveSession(sess);
      if (!Number(CC.cfg.secretsUpdatedAt || 0)) {
        CC.touchSecretsUpdatedAt();
        CC.persistCfg();
      }
      const secretsStamp = Number(CC.cfg.secretsUpdatedAt || 0);
      const secBatchId = CC.newBatchId();
      const secBlob = new Blob([JSON.stringify({
        formatVersion: 2,
        batchId: secBatchId,
        secretsUpdatedAt: secretsStamp,
        cfgUpdatedAt: Number(CC.cfg.cfgUpdatedAt || secretsStamp),
        secrets: safeSecretsObj
      })], { type: 'application/json' });
      const secCreated = await uploadAppDataMultipart(`ss_v2_secrets_${secBatchId}.json`, secBlob, 'application/json', null, sess);
      if (secCreated?.id) {
        uploadedSecrets = true;
        if (Number(CC.cfg.secretsUpdatedAt || 0) === secretsStamp) {
          CC.cfg.secretsDirty = false;
          CC.persistCfg();
        }
        // C03: Clean up ONLY verified-readable older secrets files when pull had zero partialErrors
        if (pullPartialErrors.length === 0) {
          for (const oldSec of existingV2Secrets.values()) {
            if (oldSec?.id && oldSec.id !== secCreated.id && verifiedIds.secrets.has(oldSec.id)) {
              await deleteAppDataFile(oldSec.id, sess);
            }
          }
        }
      }
    }

    // 3. Atomically acknowledge ONLY uploaded batchIds inside ONE readwrite transaction, preserving ANY batch queued mid-upload or from another tab!
    let remainingQueue = [];
    let finalStashCount = 0;
    let localAppliedIdsAfterUpload = {};
    await withLocalCommitLock(async () => {
      await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
        readMetaInTx(metaStore, [CLOUD_OUTBOX_KEY, CLOUD_META_KEY], (m) => {
          const latestOutbox = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue : [];
          const remaining = latestOutbox.filter(b => !acknowledgedBatchIds.has(b.batchId));
          const v = m[CLOUD_META_KEY] || {};
          const syncMeta = {
            appliedBatchIds: Object.assign({}, v.appliedBatchIds || {}),
            conflicts: Array.isArray(v.conflicts) ? v.conflicts : [],
            deviceId: v.deviceId || CC.getDeviceId()
          };
          acknowledgedBatchIds.forEach(bid => { syncMeta.appliedBatchIds[bid] = Date.now(); });
          localAppliedIdsAfterUpload = Object.assign({}, syncMeta.appliedBatchIds);

          metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: remaining } });
          metaStore.put({ key: CLOUD_META_KEY, value: syncMeta });
          remainingQueue = remaining;
        });
        const cntReq = stashStore.getAll();
        cntReq.onsuccess = () => { finalStashCount = (cntReq.result || []).length; };
      });
      CC.setPendingCloudChanges(remainingQueue.length);
    });

    // 4. Safe Google Drive Auto-Compaction (C03):
    // ONLY compacts & deletes when pullRes had ZERO partialErrors, reading local state inside ONE readonly transaction (readDriveSnapshotState),
    // and ONLY deleting remote batches/snapshots/deltas that were verified readable in this pull (or uploaded in this run)!
    let uploadedSnapFileId = '';
    const nextCompactedSet = new Set(Array.isArray(pullRes.compactedBatchIds) ? pullRes.compactedBatchIds : []);
    if (pullPartialErrors.length === 0) {
      try {
        const priorCompacted = new Set(Array.isArray(pullRes.compactedBatchIds) ? pullRes.compactedBatchIds : []);
        const uploadedBatchIdSet = new Set(uploadedBatchFiles.map(b => b.id));
        const uncompactedBatchFiles = [];
        const seenFileIds = new Set();
        [...allRemoteBatchFiles, ...uploadedBatchFiles].forEach(bf => {
          if (!bf?.id || seenFileIds.has(bf.id)) return;
          seenFileIds.add(bf.id);
          const isVerified = uploadedBatchIdSet.has(bf.id) || verifiedIds.batches.has(bf.id);
          if (isVerified && !priorCompacted.has(bf.batchId)) {
            uncompactedBatchFiles.push(bf);
          }
        });

        const verifiedSnapshots = existingSnapshotFiles.filter(sf => sf?.id && verifiedIds.snapshots.has(sf.id));
        const verifiedLegacyDeltas = legacyDeltaFiles.filter(df => df?.id && verifiedIds.legacyDeltas.has(df.id));
        const shouldCompact = uncompactedBatchFiles.length >= 5 || verifiedSnapshots.length >= 2;

        if (shouldCompact) {
          assertDriveSession(sess);
          report(`☁️ Compacting ${uncompactedBatchFiles.length} Drive batch(es) into 1 snapshot...`);
          // C03: Single readonly transaction snapshot of all IDB state
          const snapState = await readDriveSnapshotState();
          const latestStash = snapState.stash;
          const latestDeleted = snapState.deleted;
          const latestAliases = snapState.aliases;
          const latestSpRaw = snapState.spotify;
          const latestDiscogsIdx = snapState.discogsIdx;

          // Keep snapshot lean: store compact Taste Profile metadata (heavy CSV library lives in ss_v2_library_*.json!)
          const compactTasteProfile = latestSpRaw ? {
            tasteDna: latestSpRaw.tasteDna || '',
            tasteProfileOrigin: latestSpRaw.tasteProfileOrigin || 'manual',
            tasteManualSeed: latestSpRaw.tasteManualSeed || '',
            dnaDraftedLibrarySig: latestSpRaw.dnaDraftedLibrarySig || '',
            softSpots: '',
            dnaUpdatedAt: Number(latestSpRaw.dnaUpdatedAt || 0),
            libraryUpdatedAt: Number(latestSpRaw.libraryUpdatedAt || 0)
          } : null;

          const dehydratedStash = [];
          for (const rec of latestStash) {
            dehydratedStash.push(await dehydrateRecord(rec));
          }
          const snapPrefs = { cfgUpdatedAt: Number(CC.cfg.cfgUpdatedAt || Date.now()) };
          PREF_KEYS.forEach(k => { snapPrefs[k] = CC.cfg[k]; });

          const includedBatchIds = uncompactedBatchFiles.map(b => b.batchId).filter(Boolean);
          includedBatchIds.forEach(bid => nextCompactedSet.add(bid));
          const nextCompactedIds = Array.from(nextCompactedSet);
          const snapBatchId = CC.newBatchId();
          const snapName = `ss_v2_snapshot_${snapBatchId}.json`;
          const snapPayload = {
            formatVersion: 2,
            snapshotId: snapBatchId,
            createdAt: Date.now(),
            deviceId: CC.getDeviceId(),
            stash: dehydratedStash,
            tombstones: latestDeleted,
            sync_id_aliases: latestAliases,
            spotify_profile: compactTasteProfile,
            discogs_index: latestDiscogsIdx,
            prefs: snapPrefs,
            compactedBatchIds: nextCompactedIds
          };

          // Upload new immutable snapshot first and confirm created.id BEFORE deleting any old files
          const snapCreated = await uploadAppDataMultipart(
            snapName,
            new Blob([JSON.stringify(snapPayload)], { type: 'application/json' }),
            'application/json',
            null,
            sess
          );
          if (snapCreated?.id) {
            uploadedSnapFileId = snapCreated.id;
            const safeBatchesToDelete = uncompactedBatchFiles.filter(bf => bf?.batchId && nextCompactedSet.has(bf.batchId));
            const filesToDelete = [
              ...safeBatchesToDelete,
              ...verifiedSnapshots.filter(sf => sf?.id && sf.id !== snapCreated.id),
              ...verifiedLegacyDeltas
            ];
            const deletedIds = new Set();
            for (const df of filesToDelete) {
              if (!df?.id || deletedIds.has(df.id)) continue;
              deletedIds.add(df.id);
              const okDel = await deleteAppDataFile(df.id, sess);
              if (okDel) compactedBatches++;
            }
          }
        }
      } catch (compactErr) {
        if (compactErr?.code === 'GOOGLE_SESSION_CHANGED' || compactErr?.code === 'GOOGLE_AUTH_EXPIRED') throw compactErr;
        console.warn('Drive auto-compaction deferred:', compactErr?.message || compactErr);
      }
    }

    // 5. Post-Upload Verification Pull: if another device concurrently uploaded a batch, library, or snapshot mid-upload,
    // run 1 automatic follow-up pull+merge pass so both devices finish strictly converged!
    let finalPullRes = pullRes;
    if (uploadedBatches > 0 || uploadedLibrary || uploadedSecrets || compactedBatches > 0) {
      try {
        assertDriveSession(sess);
        const postList = await listAppDataFiles(sess);
        if (postList.storageStats) {
          CC.cfg.googleStorageStats = postList.storageStats;
        }
        const knownOldLibIds = new Set(existingV2LibraryFiles.map(f => f.id));
        if (uploadedLibFileId) knownOldLibIds.add(uploadedLibFileId);
        const knownOldSnapIds = new Set(existingSnapshotFiles.map(f => f.id));
        if (uploadedSnapFileId) knownOldSnapIds.add(uploadedSnapFileId);

        const hasUnappliedConcurrentBatch = Array.from(postList.v2Batches.values()).some(bf =>
          !localAppliedIdsAfterUpload[bf.batchId] && !nextCompactedSet.has(bf.batchId)
        );
        const hasConcurrentLibrary = (postList.allV2LibraryFiles || []).some(lf => lf?.id && !knownOldLibIds.has(lf.id));
        const hasConcurrentSnapshot = (postList.snapshotFiles || []).some(sf => sf?.id && !knownOldSnapIds.has(sf.id));

        if (hasUnappliedConcurrentBatch || hasConcurrentLibrary || hasConcurrentSnapshot) {
          report('☁️ Merging concurrent remote update...');
          const followup = await CC.pullFromGoogleDrive({ quiet, skipAccountBindOnEmpty: true, _prefetchedListing: postList, _driveSession: sess });
          if (followup?.ok) {
            finalPullRes = followup;
            finalStashCount = followup.stashCount ?? finalStashCount;
          }
        }
      } catch (verifyErr) {
        if (verifyErr?.code === 'GOOGLE_SESSION_CHANGED' || verifyErr?.code === 'GOOGLE_AUTH_EXPIRED') throw verifyErr;
        console.warn('Post-upload verification pull skipped:', verifyErr?.message || verifyErr);
      }
    }

    assertDriveSession(sess);
    CC.cfg.googleLastSyncAt = Date.now();
    CC.persistCfg();

    return {
      ok: true,
      status: finalPullRes.partialErrors?.length ? 'partial' : 'synced',
      email,
      hasRemoteSecrets: Boolean(finalPullRes.hasRemoteSecrets || shouldUploadSecrets),
      stashCount: finalStashCount,
      mergedDuplicateCount: finalPullRes.mergedDuplicateCount || 0,
      discogsCopyCount: finalPullRes.discogsCopyCount || 0,
      repairSummary: finalPullRes.repairSummary || '',
      appliedBatches: (pullRes.appliedBatches || 0) + (finalPullRes !== pullRes ? (finalPullRes.appliedBatches || 0) : 0),
      uploadedBatches,
      uploadedLibrary,
      compactedBatches,
      uploadedPhotos,
      downloadedPhotos: (pullRes.downloadedPhotos || 0) + (finalPullRes !== pullRes ? (finalPullRes.downloadedPhotos || 0) : 0),
      remainingPending: remainingQueue.length,
      conflicts: finalPullRes.conflicts || [],
      partialErrors: finalPullRes.partialErrors || [],
      spotifyProfile: finalPullRes.spotifyProfile || null,
      discogsCollectionIndex: finalPullRes.discogsCollectionIndex || null
    };
  };

  // Alias for backward compatibility
  CC.syncWithGoogleDrive = CC.syncNowWithGoogleDrive;

  // Danger Zone: Wipe ALL files in Google Drive appDataFolder for the signed-in account, then sign out
  CC.wipeAllGoogleDriveAppData = async () => {
    const sess = captureDriveSession();
    statusCb('🗑️ Listing Google Drive appDataFolder files...', true);
    const listing = await listAppDataFiles(sess);
    const allFiles = Array.isArray(listing.allFiles) ? listing.allFiles : Array.from(listing.map.values());
    let deletedCount = 0;
    const seen = new Set();
    for (let i = 0; i < allFiles.length; i++) {
      const f = allFiles[i];
      if (!f?.id || seen.has(f.id)) continue;
      seen.add(f.id);
      statusCb(`🗑️ Deleting cloud file ${deletedCount + 1}/${allFiles.length}...`, true);
      const ok = await deleteAppDataFile(f.id, sess);
      if (ok) deletedCount++;
    }
    CC.signOutGoogle();
    return { ok: true, deletedCount };
  };

  // Clean Google Account Switch: clears ONLY local browser data (Stash, meta, local keys/settings),
  // NEVER touches the previous account's cloud backup, keeps the new OAuth token, and binds newEmail cleanly!
  CC.wipeLocalForAccountSwitch = async (newEmail = '') => {
    const cleanEmail = String(newEmail || '').trim().toLowerCase();
    const keepTheme = CC.cfg.theme || 'dark';
    await withLocalCommitLock(async () => {
      try {
        await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
          stashStore.clear();
          metaStore.clear();
        });
      } catch (_) {}

      // Clear local caches & pending ledgers (NEVER touch GDRIVE_SESSION_KEY so new OAuth token stays live!)
      try {
        localStorage.removeItem(CC.CLOUD_DIRTY_KEY);
        localStorage.removeItem('cratecheck_pending_discogs_v1');
      } catch (_) {}

      CC.releaseDetailCache.clear();
      CC.invalidateDiscogsCache('all');
      CC.clearVgSuggestionsBlocked();

      Object.assign(CC.cfg, {
        theme: keepTheme,
        geminiKey: '',
        geminiModel: 'gemini-3.5-flash-lite',
        geminiPaidTier: false,
        geminiKeyVerified: false,
        geminiKeyInvalid: false,
        discogsToken: '',
        discogsUser: '',
        discogsTokenInvalid: false,
        discogsSellerEnabled: null,
        discogsFolderId: '1',
        discogsCustomFolderRule: '',
        discogsFolders: [{ id: 1, name: 'Uncategorized' }],
        discogsFields: { media: 1, sleeve: 2, notes: 3 },
        discogsLastSyncAt: 0,
        fetchVgSuggestions: false,
        secretsDirty: false,
        secretsUpdatedAt: 0,
        libraryDirty: false,
        cfgUpdatedAt: 0,
        googleLastLoadAt: 0,
        googleLastSyncAt: 0,
        googleBoundEmail: cleanEmail,
        googleEmail: cleanEmail,
        googleStorageStats: null
      });
      CC.setPendingCloudChanges(0);
      CC.persistCfg();
    });
    return { ok: true, email: cleanEmail };
  };

  // Danger Zone: Wipe ALL local IndexedDB stores, localStorage/sessionStorage keys, and app caches
  CC.wipeAllLocalData = async () => {
    await withLocalCommitLock(async () => {
      try {
        await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
          stashStore.clear();
          metaStore.clear();
        });
      } catch (_) {}
      try {
        const toClear = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && /^(cratecheck_|softspot_)/i.test(k)) toClear.push(k);
        }
        toClear.forEach(k => { try { localStorage.removeItem(k); } catch (_) {} });
      } catch (_) {}
      try {
        const sClear = [];
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k && /^(cratecheck_|softspot_)/i.test(k)) sClear.push(k);
        }
        sClear.forEach(k => { try { sessionStorage.removeItem(k); } catch (_) {} });
      } catch (_) {}
      try {
        if ('caches' in window && typeof caches.keys === 'function') {
          const keys = await caches.keys();
          await Promise.all(keys.filter(k => /^(softspot|cratecheck)/i.test(k)).map(k => caches.delete(k)));
        }
      } catch (_) {}
    });
    return { ok: true };
  };

  // Deterministic legacy fallback ID for pre-sync_id backups (immutable identity fields only so editing notes/grades never creates duplicates)
  function computeLegacyFingerprintSyncId(rec) {
    const raw = [
      CC.norm(rec?.artist || ''),
      CC.norm(rec?.title || ''),
      CC.norm(rec?.format || ''),
      CC.norm(rec?.catno || ''),
      String(rec?.year || '').trim(),
      String(Number(rec?.created_at || 0)),
      String(Number(rec?.discogs_id || 0)),
      String(Number(rec?.discogs_instance_id || 0))
    ].join('|');
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < raw.length; i++) {
      const c = raw.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (c + i);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return `legacy_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
  }
  CC.computeLegacyFingerprintSyncId = computeLegacyFingerprintSyncId;

  // Atomic, idempotent JSON backup restore inside ONE readwrite IndexedDB transaction:
  // merges by canonical sync_id (or deterministic legacy_<hash> for pre-sync_id backups) via mergeStashRecordsDeterministic
  // preserving original rev/updated_at/field_revs, merges deleted_sync_ids & sync_id_aliases, dedupes Discogs copies,
  // and merges spotifyProfile by syncedAt/dnaUpdatedAt.
  CC.importJsonBackupAtomic = async (data) => withLocalCommitLock(async () => {
    const incomingStash = Array.isArray(data?.stash) ? data.stash : [];
    const incomingDeleted = (data?.deleted_sync_ids && typeof data.deleted_sync_ids === 'object' && !Array.isArray(data.deleted_sync_ids))
      ? data.deleted_sync_ids
      : {};
    const incomingAliases = (data?.sync_id_aliases && typeof data.sync_id_aliases === 'object' && !Array.isArray(data.sync_id_aliases))
      ? data.sync_id_aliases
      : {};
    const incomingSpotify = (data?.spotifyProfile && typeof data.spotifyProfile === 'object')
      ? data.spotifyProfile
      : null;
    const backupSource = String(
      data?.deviceId ||
      data?.sourceId ||
      data?.backupSource ||
      data?.spotifyProfile?.accountId ||
      data?.discogsUser ||
      data?.cfg?.discogsUser ||
      ''
    ).trim().toLowerCase();
    const backupSourceHash = backupSource ? hashString64Hex(backupSource) : '';

    let totalStashCount = 0;
    let changedStashCount = 0;
    let mergedSpotifyOut = null;
    let pendingCount = 0;

    await CC.idbAtomicWrite(({ stashStore, metaStore }) => {
      const allReq = stashStore.getAll();
      allReq.onsuccess = () => {
        const liveRows = Array.isArray(allReq.result) ? allReq.result : [];
        readMetaInTx(metaStore, ['deleted_sync_ids', SYNC_ID_ALIASES_KEY, 'spotify_profile', CLOUD_OUTBOX_KEY], (m) => {
          const liveDeleted = Object.assign({}, m.deleted_sync_ids || {});
          const liveAliases = Object.assign({}, m[SYNC_ID_ALIASES_KEY] || {});
          const liveSpotify = m.spotify_profile || null;
          const liveQueue = Array.isArray(m[CLOUD_OUTBOX_KEY]?.queue) ? m[CLOUD_OUTBOX_KEY].queue.slice() : [];

          // 1. Merge aliases
          let mergedAliases = mergeAliasMaps(liveAliases, incomingAliases);

          // 2. Merge tombstones (newest timestamp wins per canonical sync_id)
          const mergedDeleted = {};
          const foldDel = (rawSid, entry) => {
            const cSid = resolveCanonicalSyncId(rawSid, mergedAliases);
            if (!cSid) return;
            const nextTs = normTombstoneTs(entry);
            const prevTs = normTombstoneTs(mergedDeleted[cSid]);
            if (nextTs > prevTs) mergedDeleted[cSid] = typeof entry === 'object' ? { ...entry } : { ts: nextTs };
          };
          Object.entries(liveDeleted).forEach(([k, v]) => foldDel(k, v));
          Object.entries(incomingDeleted).forEach(([k, v]) => foldDel(k, v));

          // 3. Index live stash by canonical sync_id AND by deterministic legacy fingerprint (preserving occurrence index for distinct copies)
          const bySyncId = new Map();
          const legacyFpToSyncId = new Map();
          const liveFpCounts = new Map();
          const liveSnapshotJsonBySid = new Map();
          liveRows.forEach(r => {
            const copy = { ...r };
            const baseFp = computeLegacyFingerprintSyncId(copy);
            const occ = (liveFpCounts.get(baseFp) || 0) + 1;
            liveFpCounts.set(baseFp, occ);
            const occFp = occ > 1 ? `${baseFp}#${occ}` : baseFp;
            if (!copy.sync_id) copy.sync_id = occFp;
            copy.sync_id = resolveCanonicalSyncId(copy.sync_id, mergedAliases);
            if (!legacyFpToSyncId.has(occFp)) legacyFpToSyncId.set(occFp, copy.sync_id);
            if (String(copy.sync_id).startsWith('legacy_') && !legacyFpToSyncId.has(copy.sync_id)) {
              legacyFpToSyncId.set(copy.sync_id, copy.sync_id);
            }
            const noId = { ...copy };
            delete noId.id;
            liveSnapshotJsonBySid.set(copy.sync_id, JSON.stringify(noId));
            if (bySyncId.has(copy.sync_id)) {
              const prev = bySyncId.get(copy.sync_id);
              const res = CC.mergeStashRecordsDeterministic(prev, copy);
              bySyncId.set(copy.sync_id, { ...res.merged, id: prev.id });
            } else {
              bySyncId.set(copy.sync_id, copy);
            }
          });

          // 4. Merge incoming stash preserving original rev / updated_at / field_revs / _fieldMeta
          //    For legacy backups lacking sync_id: anchor identity on original row id (legacy_orig_id) + source/created_at
          //    before falling back to deterministic fingerprint + occurrence index (#2, #3, ...).
          const findLiveByLegacyOrigId = (origId, rawItem) => {
            const origStr = String(origId);
            const rawCreated = Number(rawItem?.created_at || 0);
            const rawDiscogsId = Number(rawItem?.discogs_id || 0);
            const rawCatNorm = CC.norm(rawItem?.catno || '');
            const rawFmtNorm = CC.norm(rawItem?.format || '');
            for (const existing of bySyncId.values()) {
              if (existing?.legacy_orig_id === undefined || existing?.legacy_orig_id === null) continue;
              if (String(existing.legacy_orig_id) !== origStr) continue;
              if (rawCreated > 0) {
                if (Number(existing.created_at || 0) === rawCreated) return existing.sync_id;
              } else {
                const sameDiscogs = rawDiscogsId > 0 && Number(existing.discogs_id || 0) === rawDiscogsId;
                const sameCatFmt = Boolean(rawCatNorm && CC.norm(existing.catno || '') === rawCatNorm && CC.norm(existing.format || '') === rawFmtNorm);
                if (sameDiscogs || sameCatFmt) return existing.sync_id;
              }
            }
            return '';
          };

          const incomingFpCounts = new Map();
          for (const rawItem of incomingStash) {
            if (!rawItem || typeof rawItem !== 'object') continue;
            const origId = (rawItem.id !== undefined && rawItem.id !== null && String(rawItem.id).trim() !== '') ? rawItem.id : null;
            const imp = { ...rawItem };
            delete imp.id;
            const baseFp = computeLegacyFingerprintSyncId(imp);
            const occ = (incomingFpCounts.get(baseFp) || 0) + 1;
            incomingFpCounts.set(baseFp, occ);
            const occFp = occ > 1 ? `${baseFp}#${occ}` : baseFp;
            if (!imp.sync_id) {
              if (origId !== null) {
                imp.legacy_orig_id = origId;
                if (backupSource) imp.legacy_source = backupSource;
                if (backupSourceHash) {
                  imp.sync_id = `legacy_src_${backupSourceHash}_id_${String(origId)}`;
                } else {
                  const matchedSid = findLiveByLegacyOrigId(origId, rawItem);
                  if (matchedSid) {
                    imp.sync_id = matchedSid;
                  } else if (Number(rawItem.created_at || 0) > 0) {
                    imp.sync_id = `legacy_id_${String(origId)}_c_${Number(rawItem.created_at)}`;
                  } else {
                    imp.sync_id = legacyFpToSyncId.get(occFp) || occFp;
                  }
                }
              } else {
                imp.sync_id = legacyFpToSyncId.get(occFp) || occFp;
              }
            }
            imp.sync_id = resolveCanonicalSyncId(imp.sync_id, mergedAliases);
            if (!legacyFpToSyncId.has(occFp)) legacyFpToSyncId.set(occFp, imp.sync_id);
            if (!imp.photo_slots) imp.photo_slots = CC.normalizePhotoSlots(imp);
            const impDerived = CC.deriveThumbsFromSlots(imp.photo_slots, imp.discogs_thumb || '');
            imp.thumbs = impDerived.thumbs;
            imp.thumb_data_url = impDerived.thumb_data_url;
            if (!imp.field_revs || typeof imp.field_revs !== 'object') imp.field_revs = {};
            if (!imp.created_at) imp.created_at = Number(imp.updated_at || 0);

            const delTs = normTombstoneTs(mergedDeleted[imp.sync_id]);
            const impTs = Number(imp.updated_at || imp.created_at || 0);
            if (delTs > 0 && delTs >= impTs) continue;

            if (bySyncId.has(imp.sync_id)) {
              const existing = bySyncId.get(imp.sync_id);
              const res = CC.mergeStashRecordsDeterministic(existing, imp);
              const nextRec = { ...res.merged, sync_id: imp.sync_id };
              if (existing.id !== undefined) nextRec.id = existing.id;
              if (nextRec.legacy_orig_id === undefined && imp.legacy_orig_id !== undefined) nextRec.legacy_orig_id = imp.legacy_orig_id;
              if (nextRec.legacy_source === undefined && imp.legacy_source !== undefined) nextRec.legacy_source = imp.legacy_source;
              bySyncId.set(imp.sync_id, nextRec);
            } else {
              const canonical = CC.mergeStashRecordsDeterministic(imp, imp).merged;
              canonical.sync_id = imp.sync_id;
              if (imp.legacy_orig_id !== undefined) canonical.legacy_orig_id = imp.legacy_orig_id;
              if (imp.legacy_source !== undefined) canonical.legacy_source = imp.legacy_source;
              bySyncId.set(imp.sync_id, canonical);
            }
          }

          // 5. Dedupe any duplicate Discogs copies deterministically
          const repair = CC.dedupeAndMergeStashRecords(Array.from(bySyncId.values()), mergedAliases);
          mergedAliases = repair.aliases;
          const finalRows = repair.records.filter(r => {
            const delTs = normTombstoneTs(mergedDeleted[r.sync_id]);
            const recTs = Number(r.updated_at || r.created_at || 0);
            return !(delTs > 0 && delTs >= recTs);
          });

          // Determine IDs to remove (deduped or newly tombstoned)
          const survivingIds = new Set(finalRows.map(r => r.id).filter(id => id !== undefined && id !== null));
          const idsToDelete = new Set(repair.duplicateLocalIdsToDelete || []);
          liveRows.forEach(r => {
            if (r.id !== undefined && r.id !== null && !survivingIds.has(r.id)) {
              idsToDelete.add(r.id);
            }
          });

          // Persist changed/new rows & collect outbox ops ONLY for rows that actually changed
          const ops = [];
          idsToDelete.forEach(delId => stashStore.delete(delId));
          finalRows.forEach(r => {
            const noId = { ...r };
            delete noId.id;
            const nextJson = JSON.stringify(noId);
            const prevJson = liveSnapshotJsonBySid.get(r.sync_id);
            if (nextJson !== prevJson) {
              stashStore.put(r);
              ops.push({ type: 'upsert_stash', sync_id: r.sync_id, record: noId });
              changedStashCount++;
            }
          });

          // Queue any newly imported tombstones
          Object.entries(mergedDeleted).forEach(([sid, entry]) => {
            if (normTombstoneTs(entry) > normTombstoneTs(liveDeleted[sid])) {
              ops.push({ type: 'delete_stash', sync_id: sid, deleted: entry });
            }
          });

          // 6. Merge spotifyProfile via deterministic CRDT (library) + dnaUpdatedAt (Taste Profile)
          let nextSpotify = liveSpotify ? CC.normalizeMusicLibraryProfile(liveSpotify) : null;
          let spotifyChanged = false;
          let libraryChanged = false;
          if (incomingSpotify) {
            const normInc = CC.normalizeMusicLibraryProfile(incomingSpotify);
            if (!nextSpotify) {
              nextSpotify = CC.rebuildMusicLibraryIndex(normInc);
              spotifyChanged = true;
              libraryChanged = Boolean(nextSpotify.importedSources?.length || Object.keys(nextSpotify.deletedSourceIds || {}).length);
            } else {
              const prevJson = JSON.stringify({
                dna: nextSpotify.tasteDna,
                orig: nextSpotify.tasteProfileOrigin,
                seed: nextSpotify.tasteManualSeed,
                sig: nextSpotify.dnaDraftedLibrarySig,
                src: nextSpotify.importedSources,
                del: nextSpotify.deletedSourceIds,
                svc: nextSpotify.serviceSettings
              });
              const crdtLib = CC.mergeMusicLibrariesDeterministic(nextSpotify, normInc);
              let base = {
                ...nextSpotify,
                serviceSettings: crdtLib.serviceSettings,
                importedSources: crdtLib.importedSources,
                deletedSourceIds: crdtLib.deletedSourceIds,
                libraryUpdatedAt: crdtLib.libraryUpdatedAt,
                syncedAt: Math.max(Number(nextSpotify.syncedAt || 0), Number(crdtLib.libraryUpdatedAt || 0))
              };
              const incDna = Number(normInc.dnaUpdatedAt || 0);
              const curDna = Number(nextSpotify.dnaUpdatedAt || 0);
              if (incDna > curDna) {
                base.tasteDna = normInc.tasteDna || '';
                base.tasteProfileOrigin = normInc.tasteProfileOrigin || 'manual';
                base.tasteManualSeed = normInc.tasteManualSeed || '';
                base.dnaDraftedLibrarySig = normInc.dnaDraftedLibrarySig || '';
                base.softSpots = normInc.softSpots || '';
                base.dnaUpdatedAt = incDna;
              }
              base = CC.rebuildMusicLibraryIndex(base);
              const nextJson = JSON.stringify({
                dna: base.tasteDna,
                orig: base.tasteProfileOrigin,
                seed: base.tasteManualSeed,
                sig: base.dnaDraftedLibrarySig,
                src: base.importedSources,
                del: base.deletedSourceIds,
                svc: base.serviceSettings
              });
              if (nextJson !== prevJson) {
                nextSpotify = base;
                spotifyChanged = true;
                libraryChanged = Boolean(base.importedSources?.length || Object.keys(base.deletedSourceIds || {}).length);
              }
            }
          }
          if (spotifyChanged && nextSpotify) {
            metaStore.put({ key: 'spotify_profile', value: nextSpotify });
            ops.push({
              type: 'taste_profile',
              tasteDna: nextSpotify.tasteDna || '',
              tasteProfileOrigin: nextSpotify.tasteProfileOrigin || 'manual',
              tasteManualSeed: nextSpotify.tasteManualSeed || '',
              dnaDraftedLibrarySig: nextSpotify.dnaDraftedLibrarySig || '',
              softSpots: '',
              dnaUpdatedAt: Number(nextSpotify.dnaUpdatedAt || Date.now())
            });
            if (libraryChanged) {
              CC.cfg.libraryDirty = true;
              CC.persistCfg();
            }
          }

          metaStore.put({ key: 'deleted_sync_ids', value: mergedDeleted });
          metaStore.put({ key: SYNC_ID_ALIASES_KEY, value: mergedAliases });

          if (ops.length > 0) {
            liveQueue.push({
              batchId: CC.newBatchId(),
              accountEmail: CC.cfg.googleBoundEmail || CC.cfg.googleEmail || '',
              createdAt: Date.now(),
              deviceId: CC.getDeviceId(),
              status: 'queued',
              ops
            });
            metaStore.put({ key: CLOUD_OUTBOX_KEY, value: { queue: liveQueue } });
          }

          totalStashCount = finalRows.length;
          mergedSpotifyOut = nextSpotify;
          pendingCount = liveQueue.length;
        });
      };
    });

    CC.setPendingCloudChanges(pendingCount);
    return {
      totalStashCount,
      changedStashCount,
      spotifyProfile: mergedSpotifyOut,
      pendingCount
    };
  });

  window.CC = CC;
})();
