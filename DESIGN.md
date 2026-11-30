# Soft Spot Design System (`DESIGN.md`)

This document defines the non-negotiable visual identity of **Soft Spot** (v2.5+). Every future revision must preserve these rules unless the owner explicitly requests a redesign.

---

## 1. Geometry — Strict Sharp Corners (`0px`)

- **Default corner radius is `0px` everywhere.**
  - Cards, panels, modals, buttons, inputs, selects, textareas, segmented controls, filter chips, pills, tags, thumbnails, album art, tracklist rows, audio mini-player, global status banner, logos, and scrollbars MUST use `border-radius: 0px`.
  - Never soften or round rectangular UI surfaces (`border-radius: 4px`, `6px`, `8px`, `10px`, `999px` are forbidden on rectangular UI elements).
- **Only functional circular indicators may be `50%`:**
  - `.shutter-btn` (camera shutter button)
  - `.cam-focus-ring` (tap-to-focus viewfinder ring)
  - `.spinner` (loading indicator)

---

## 2. Color System — Pure Neutral Monochrome (Dark & Light Modes)

- **All surfaces and neutral text in BOTH Dark Mode and Light Mode MUST be pure achromatic grayscale (`R === G === B`).**
  - Never tint backgrounds, cards, modals, buttons, inputs, chips, or muted text with blue, indigo, slate, navy, or purple (`#0a0a0b`, `#131316`, `#1c1c21`, `#0f1117`, `#0d1017`, `#142028`, `#171420`, `#94949f`, `#cbd5e1` are strictly forbidden).
- **Dark Mode Surface Ramp (Default — `:root`):**
  - `--bg: #0a0a0a` — Page canvas
  - `--well: #0d0d0d` — Recessed wells, inputs, inset lists, photo trays
  - `--card: #121212` — Primary cards, headers, bottom nav, modals
  - `--card-2: #1a1a1a` — Secondary surfaces, pills, controls, hover states
  - `--card-3: #242424` — Active/selected controls, elevated hover surfaces
  - `--text: #f3f3f3` — Primary text
  - `--text-body: #d4d4d4` — Body copy & helper paragraphs
  - `--muted: #8a8a8a` — Secondary/caption text
  - `--disabled-bg: #161616` / `--disabled-text: #4a4a4a` — Flat recessed disabled buttons
- **Light Mode Surface Ramp (`[data-theme="light"]`):**
  - `--bg: #f5f5f5` — Page canvas
  - `--well: #ebebeb` — Recessed wells, inputs, inset lists, photo trays
  - `--card: #ffffff` — Primary cards, headers, bottom nav, modals
  - `--card-2: #efefef` — Secondary surfaces, pills, controls, hover states
  - `--card-3: #e2e2e2` — Active/selected controls, elevated hover surfaces
  - `--text: #0a0a0a` — Primary text
  - `--text-body: #262626` — Body copy & helper paragraphs
  - `--muted: #5c5c5c` — Secondary/caption text
  - `--disabled-bg: #e8e8e8` / `--disabled-text: #9a9a9a` — Flat recessed disabled buttons
  - Full-bleed photo/camera viewfinders (`#cameraModal`, `#lightboxModal`, `#cropModal`, `#pileFullscreenModal`) stay intentionally dark in both themes.
- **Semantic Accent Discipline:**
  - Semantic tokens (`--accent`, `--green`, `--yellow`, `--red`, `--purple`, `--spotify`) and their theme-tuned WCAG-AA text pairs (`--accent-text`, `--green-text`, `--yellow-text`, `--red-text`, `--purple-text`) are reserved **exclusively** for:
    - Text and status labels (darker `#0369a1`, `#15803d`, `#b45309`, `#b91c1c`, `#7e22ce` in Light Mode)
    - Thin directional status bars (`inset 3px 0 0 <semantic-color>` or `2px` underline/top bar)
    - Primary action buttons / solid badges
    - Keyboard `:focus-visible` outlines and `.pulse-highlight` focus rings
  - **NEVER** wash card, panel, alert, or selected-row backgrounds in tinted blue, navy, purple, green, yellow, or red fills. Selected or alerted containers stay neutral (`--card`, `--card-2`, or `--card-3`) with a crisp left semantic bar.

---

## 3. Brand Assets — `logo/` SVG & Icon Rules

- Official brand artwork lives in `./logo/`:
  - `logo/logo.svg` — Monochrome `#000000` Soft Spot wordmark rendered logo-only in `<header>` (`height: 24px; width: auto`) and Onboarding hero (`width: 120px; height: auto`), flipped cleanly via CSS `filter: invert(1)` in Dark Mode and `filter: none` in Light Mode. Never pair with redundant `"Soft Spot"` header text.
  - `logo/favicon.svg` — Auto-adapting SVG favicon using `@media (prefers-color-scheme: dark)` to switch fill between `#000` (light tabs) and `#fff` (dark tabs).
  - `logo/favicon-32.png`, `logo/apple-touch-icon.png`, `logo/icon-192.png`, `logo/icon-512.png`, `logo/icon-512-maskable.png`, and `logo/google-oauth-120.png` — Static PNG icons for browser tabs, iOS Home Screen, PWA install manifest, and Google Cloud OAuth Branding.

---

## 4. Elevation & Separation — Borderless Tonal Architecture

- **No decorative `1px` perimeter borders** around cards, buttons, pills, inputs, chips, list rows, or modals.
- Separate UI hierarchy using:
  1. Tonal surface steps (`--bg` → `--card` → `--card-2` → `--card-3`, and `--well` for recessed regions)
  2. Generous consistent spacing (`gap`, `padding`, `margin`)
  3. Subtle directional accent bars (`box-shadow: inset 3px 0 0 ...`) for status/selection states
- Exceptions:
  - Camera viewfinder framing overlays / focus ring / shutter ring (functional camera guides)
  - `:focus-visible` keyboard accessibility outlines and transient `.pulse-highlight` guides

---

## 5. Scrollbars — Monochrome on Desktop & Mobile

- Set `color-scheme: dark;` on `:root` and `color-scheme: light;` on `[data-theme="light"]`.
- Style all scrollbars in slim monochrome with `0px` corners:
  - Dark Mode: `scrollbar-color: #2e2e2e #0a0a0a;` (`thumb #2e2e2e`, hover `#444444`, track `#0a0a0a`).
  - Light Mode: `scrollbar-color: #c4c4c4 #f5f5f5;` (`thumb #c4c4c4`, hover `#9e9e9e`, track `#f5f5f5`).

---

## 6. Typography & Layout

- Clean system sans-serif UI (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`), tabular numerals for prices/years/counts, and high-contrast legibility in both themes.
- Consistent spacing rhythm, predictable alignment across Stash grid cards, and zero layout jitter when banners or the audio mini-player appear.
