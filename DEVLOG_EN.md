# Development Log (DEVLOG) — DEV-04 Idea Orbit (3D Word-Chain & Micro-Module Ideation Galaxy)

This English changelog tracks every release from `v0.1.0` through `v0.15.1` for international collaborators, portfolio visitors, and GitHub publication.

---

## [v0.15.1] — 2026-12-14 (Fix Orbit Slider Drag Hijack & Pause Glow, Right-Click Word Edit/Delete & Full Figma Sync)

### Fixes & Improvements
- **Fixed Orbit Slider Drag Conflict**:
  - Set `.slider-card` `draggable = false` by default and enable drag reordering exclusively while pressing the `⋮⋮` drag handle, allowing smooth angle slider dragging without moving the entire card.
- **Fixed Pause/Play Button Active Highlight**:
  - Updated `syncMotionControlUI()` so `#btn-pause-drift` lights up with its amber active state only when paused (`!state.orbitAnimPlaying`), staying neutral during active playback.
- **Safe Right-Click Context Menu on 3D Word Chips**:
  - Added `#node-context-menu` on right-click (`contextmenu`) of any `.node-label`, offering `✎ Edit Word` and `🗑 Delete Word` (preventing accidental single-click deletions while keeping at least 1 word per track).
- **Updated Figma Design File (`BWPYV4YjgHmq4vb04J79Rs`)**:
  - Rebuilt Page 1 (`Start Hub`, `Workspace`, `Projector` across Desktop / iPad / Mobile) and Page 2 (all 12 standalone popovers & modals including Guide, Import Picker, Sheet CRUD, Orbit Quick-Add, and Node Context Menu).

---

## [v0.15.0] — 2026-12-14 (Unified Single-Sheet 4-Preset Templates, Guide Modal, Import Picker, Full CRUD Sheet & 3D Orbit Quick-Add)

### New Features & Improvements
- **Unified Single-Sheet Format & 4 Start Hub Presets (`繁體中文` / `日本語` / `English` / `Trilingual Mix`)**:
  - Standardized `.xlsx` (Excel / Apple Numbers / Google Sheets) and `.csv` templates and exports into a single-sheet layout (Row 1 = category headers, Row 2+ = words). Single-language packs require zero `/` delimiters and omit extra `_Languages` / `_Guide` tabs.
  - Added 4 language presets on the Start Hub for instant launch or template download (`?preset=zh|ja|en|multi`). When loaded with a single-language bank, the workspace auto-hides multi-language word toggles for a cleaner HUD while remaining backward-compatible with legacy multi-tab workbooks.
- **Dedicated `📖 Guide` Modal & Orbit Search**:
  - Moved instructions out of spreadsheets into a mobile-friendly 3-tab Guide modal (`Quick Start`, `Sheet Format`, `CRUD & AI`) accessible from both the Start Hub and Workspace top dock (`?`).
  - Added `#orbit-search-input` inside the `◎ Orbits` popover to filter large category sets instantly.
- **Import Category Picker**:
  - Uploading `.xlsx`/`.csv` or loading a Google Sheet now opens a searchable checklist with per-column word counts and previews so users can select specific categories and choose `Replace` or `Append & Merge`.
- **Full CRUD Spreadsheet Editor (`📊 Sheet View`)**:
  - Added live row/column search, inline column header renaming, per-row deletion (`🗑`), `+ Add Column`, column deletion, and contextual `✨` AI fill buttons on column headers when BYOK Gemini API is enabled.
- **Double-Click 3D Orbit Quick-Add & Contextual AI**:
  - Added invisible thickened hitbox tori (`hitboxMesh`) on 3D orbits for smooth hover highlight and `dblclick` quick-add popover positioning (paired with a `+` button on every orbit slider card and contextual `✨ AI Fill` when API Key is enabled).

---

## [v0.14.0] — 2026-12-14 (Hover `Combos`, Sheet Double-Click Insert, Merge Import, Per-Ring Random Sampling & Clean Excel Tabs)

### New Features & Fixes
- **Hover-to-Peek + Click-to-Pin on `✦ Combos`**:
  - Hovering over `#btn-dock-combos` or `#floating-combos-card` on desktop now opens the floating combos panel seamlessly (matching `Topic`, `Orbits`, and `Settings`), while clicking pins/unpins it.
- **Double-Click Row Creation & Data-First Sheet Tabs**:
  - Updated `#sheet-modal` so data tabs appear first and `_Languages` last (matching exported `.xlsx` sheets), and added double-click-anywhere (plus bottom ghost row & last-row `Enter`) row insertion with automatic input focus and `IMG:` preservation.
- **Replace vs. Append & Merge Word Bank Import (`mergeWordBanks`)**:
  - Added an **Import Mode** segmented toggle (`Replace (New)` vs. `Append & Merge`) in `#io-modal` so uploaded `.xlsx`/`.csv` files or Google Sheets can either replace the workspace or merge cleanly into existing/new categories without duplicates.
- **Per-Ring Display Limit (`8 / 12 / 15`) with Random Sampling**:
  - Added **`Max Words / Ring`** in `⚙` Settings (default `12`, selectable `8 / 12 / 15`). Keeps the full underlying word bank intact for editing and export while randomly sampling up to the chosen limit onto each 3D orbit (and re-sampling on Spin).
- **Unified Clean Excel Tab Naming**:
  - Simplified exported & template `.xlsx` tab names in `backend/xlsx_service.py` to clean primary titles (`核心維度`, `質感風格`, `視角時空`, `_Languages`, `_Guide`) across both templates and exports.

---

## [v0.13.2] — 2026-12-14 (Fix Normal-Mode Control Bar `pointer-events` Pass-Through & Full E2E Browser QA)

### Fixes & Verification
- **Fixed Unclickable Workspace Play/Speed Bar**:
  - Added `pointer-events: auto; touch-action: manipulation;` to `.free-drift-controls` in `frontend/css/style.css` so clicks and drags are no longer swallowed by `.stage-hud-bottom` (`pointer-events: none`) into `#orbit-canvas`.
- **Full Browser E2E QA Passed (`1440×900`, 0 Console Errors)**:
  - Verified live orbit animation via `#btn-pause-drift` (`0° → 48°`) and speed slider drag (`2.0x`) in `3D Orbit` and `Flat Orbit`.
  - Verified Universal Projector Mode displays all **8 enabled elements** across `3d`, `flat`, and `free` modes and syncs speed settings (`1.8x`) back to workspace cleanly.

---

## [v0.13.1] — 2026-12-14 (Normal Mode Speed Slider Fix & Embedded Speed Bar in Projector Settings)

### Fixes
- **Activated Speed Slider Across All Normal Workspace Modes (`3D Orbit` & `Flat Orbit`)**:
  - Fixed `#free-speed-slider` so dragging above `0.0x` automatically sets `state.orbitAnimPlaying = true` in `3d`/`flat` modes (and `false` when dragged to `0.0x`), matching `Free Drift` behavior seamlessly.
- **Full Play/Pause + Speed Bar Inside Projector Mode Settings**:
  - Upgraded the Projector `⚙` settings popover from a simple on/off switch to an embedded control bar (`#proj-pause-anim`, `#proj-speed-slider`, `#proj-speed-value`) synced bi-directionally with workspace speed controls via `syncSpeedDisplay()`.

---

## [v0.13.0] — 2026-12-14 (Universal 3-Mode Projector & Kinetic Orbit Animation for 3D / Flat / Free)

### Architecture & New Features
- **3 Core Modes + Universal Fullscreen Projector Mode**:
  - Consolidated `.mode-segmented` down to the 3 core structural modes (**`3D Orbit`**, **`Flat Orbit`**, **`Free Drift`**) and separated **`⛶ Projector`** into its own launch pill beside them so users can launch Projector Mode directly from **any** of the 3 modes without forcing a mode reset.
  - Added **View Mode selector (`#proj-mode-select`)** and **Kinetic Animation toggle (`#toggle-proj-anim`)** inside the Projector Mode `⚙` settings popover to switch smoothly across all 3 modes or pause/resume motion while remaining in fullscreen projection.
- **Kinetic Orbit Animation & Callouts Across All 3 Modes**:
  - Extended `animate()` so unlocked rings in **`3D Orbit`** and **`Flat Orbit`** rotate smoothly with gentle alternating angular velocities when workspace Play Animation or Projector Mode animation is active, continuously updating `+Z` alignments, beams, Nippon Colors, and combo cards.
  - Made `#free-drift-controls` (Play/Pause button + `0.0x–2.5x` speed slider) available across all 3 modes (`▶ Play / ⏸ Pause` for `3d` / `flat`, `⏸ Pause / ▶ Resume` for `free`).
  - Upgraded `renderProjectorCallouts()` and `computeNearestClusterFor()` so `3D Orbit`, `Flat Orbit`, and both `Free Drift` link modes draw a clean single SVG callout polyline and scrollable checklist card supporting all 6–8 enabled elements (removing the previous 5-item cap).

---

## [v0.12.0] — 2026-12-11 (Phase 2 Responsive Spatial Floating HUD: Top Icon Dock, Floating Combos & Unified Bottom Dock)

### Architecture & New Features
- **Full-Bleed 3D Canvas & Spatial Floating HUD (Side Panel Removed)**:
  - Removed the fixed right sidebar so the 3D WebGL stage spans 100% of `.app-shell` (`position: fixed; inset: 0; height: 100dvh;`) across Desktop, iPad, and Mobile, eliminating bottom viewport clipping.
- **Top Icon Dock (`✎ Topic`, `◎ Orbits`, `✦ Combos`, `⚙ Settings`)**:
  - Grouped Topic editing/saving, Category Orbits & Sheet/I/O tools, and Settings into sleek frosted-glass icon triggers in the top bar.
  - Supports **hover-to-peek** (on pointer devices) + **click-to-pin** on desktop, and responsive full-width scrollable glass overlays (`max-height: calc(100dvh - 165px)`) on iPad and phones.
- **Floating Translucent Live Combos HUD**:
  - Desktop (`>= 1024px`) displays a semi-transparent floating HUD card (`#floating-combos-card`) docked on the right (toggleable via `✦ Combos` or `✕`), while tablets/phones (`< 1024px`) start collapsed to prioritize the 3D scene until tapped.
- **Centered Unified Bottom Dock & Toggleable `#ring-legend`**:
  - Consolidated `✦ Spin`, all 4 view modes, Backdrop menu, BGM menu, and Reset View into `#stage-bottom-dock` with responsive mobile wrapping and `>= 34–40px` touch targets.
  - Added **Bottom Ring Legend** (`#toggle-ring-legend`) in `⚙` Settings (persisted to `localStorage`) so `#ring-legend` can be toggled on or off anytime.
- **Touch Gesture Isolation**:
  - Restricted `touch-action: none` to `#orbit-canvas` while applying `touch-action: pan-y` and `overscroll-behavior: contain` inside scrollable HUD cards and dock popovers.

---

## [v0.11.1] — 2026-12-11 (Phase 1 Hotfix: iPad / Mobile `100dvh` Viewport & Independent Orbit Scroll)

### Fixes
- **Dynamic Viewport (`100dvh`) & Safe-Area Bottom Margins**:
  - Added `viewport-fit=cover` in `frontend/index.html` and replaced rigid `100vh` layout heights in `frontend/css/style.css` (`.start-screen`, `.app-shell`, `.stage-pane`, projector overlay, and tablet/mobile media queries) with `100dvh` plus `min-height: 0`.
  - Added `env(safe-area-inset-bottom)` padding/offsets to `.stage-hud-bottom`, `.projector-controls-cluster`, `.start-screen`, and `.control-panel` so bottom controls stay cleanly inside iPad Safari's visible viewport.
- **Independent Vertical Scrolling for Control Panel & `#orbit-sliders`**:
  - Added `min-height: 0`, `-webkit-overflow-scrolling: touch`, `overscroll-behavior: contain`, and `.panel-section, .panel-footer { flex-shrink: 0; }` on `.control-panel` to prevent Safari flex collapse/clipping.
  - Made `.sliders-stack` (`#orbit-sliders`) an independent vertical scroll container (`max-height: clamp(190px, 34dvh, 380px); overflow-y: auto;`) and tuned the `981px–1180px` tablet landscape sidebar width to `376px`.

---

## [v0.11.0] — 2026-12-10 (Google Sheet Ordering Fix, 8-Ring Word Bank, Start Hub BGM & Bilingual Docs)

### Fixes & New Features
- **Google Sheet Sheet-Order Fix & Guide Guard**:
  - Updated `backend/xlsx_service.py` so **data category sheets (Sheets `1..N`) are exported FIRST**, while `_Languages` and `_Guide_使用說明` move to the end. Pasting a shared Google Sheet link without `#gid=` now loads actual vocabulary data instead of the instruction tab.
  - Added guide-header detection inside `parse_csv_bytes()` and fallback `&sheet=` retry URLs in `frontend/js/dataLoader.js`.
- **Honest Two-Format Export/Templates & Start Hub BGM Control**:
  - Replaced redundant third format buttons with **`Excel / Numbers (.xlsx)`** and **`Google Sheet / CSV (.csv)`** in both the Start Hub and the `⇄ Import / Export` modal.
  - Added **`🎵 Music`** popover + volume slider in the Start Hub (`#btn-start-bgm-menu` / `#start-bgm-popover` / `#start-bgm-volume`), synced bi-directionally with workspace audio.
- **8-Dimension Galaxy (2–8 Rings), Combo Limit Select (1–6) & "Save As"**:
  - Expanded `frontend/data/words.json` from 5 rings to **8 creative dimensions** (first 5 enabled by default, adding `Lighting`, `Composition`, and `Era` toggleable up to `8 / 8 Rings`).
  - Replaced the `3 / 5` combo cap toggle with a **`1–6`** `<select id="limit-select">` dropdown, and added a **`Save As`** (`#btn-save-project-as`) button alongside overwriting `💾 Save`.
- **Category Language Alignment, Inline 3D Topic Editing & UI Polish**:
  - Moved `#word-lang-switcher` (`ZH / JP / EN`) from Section 1 (Topic) down into Section 3 (Category Orbits), leaving only the borderless enlarged `⚙` button at top-right; fixed `#category-group-tabs` and category toggles to follow the active word-bank language (`state.activeLangs`).
  - Enabled direct click-to-edit on the center 3D **`TOPIC`** label (`.core-inline-input`) synchronized live with `#core-title-input`.
  - Replaced the `#btn-go-home` text glyph with a crisp `20×20px` SVG Home icon; unified button gradients between `⇄ Shuffle Order` and `🎲 Spin`; standardized **`Category Prefix`** labels across Settings & Toolbar; fixed `#0d1428` dark input styling in `#csv-url-input`, `#ai-new-category-input`, `#ai-prompt-input`, and checkboxes; enlarged Projector Mode `⚙` gear button and added Background + BGM selectors inside `#projector-settings-popover`.
- **Bilingual Changelog**:
  - Created complete English **`DEVLOG_EN.md`** (`v0.1.0`–`v0.11.0`) and daily summary **`TODAY_DEVLOG_2026-12-10.md`**.

---

## [v0.10.0] — 2026-12-10 (Google Sheet Auto-Conversion, Streamlined I/O Modal & Projector Settings)

### Fixes & New Features
- **Google Sheet Link Auto-Conversion & Client CORS Fallback**:
  - Added `normalize_google_sheet_candidates()` in `backend/xlsx_service.py` to convert shared `/edit?...` and `/pubhtml` links into `export?format=xlsx`, `gviz/tq?tqx=out:csv`, and `export?format=csv` candidates, with clear permission error feedback if Google returns a login gate.
  - Added same-origin/CORS fallback parsing in `dataLoader.js` and UTF-8 BOM `.csv` template/export endpoints (`/api/wordbank/template.csv`, `/api/wordbank/export.csv`).
- **Streamlined Right Sidebar (I/O Modal & Settings-Hosted AI)**:
  - Compacted the bottom sidebar row to `Word Source + 📊 Sheet View + ⇄ Import / Export`, opening a dark glassmorphic I/O modal for Creative Purpose, Prompt Copy, Note Export, Word Bank Export/Templates, and External Imports.
  - Moved BYOK Gemini AI generation into the top-right `⚙` Settings drawer (default OFF to prevent accidental token usage) with persistent `💾 Save Key` storage.
- **Category Language Sync, Project Overwrite & Visual Refinements**:
  - Updated `getLocalizedRingLabel()` to react to active word-bank languages (`state.activeLangs`) across toggles, orbit sliders, and cards.
  - Localized Nippon Color badge labels by UI language and simplified cards by removing redundant project-title badges; made `saveNamedProject()` overwrite matching project names cleanly.
  - Enlarged `思緒星軌 · Idea Orbit` Start Hub title, centered `DEV-04 · IDEA ORBIT` footer badge, unified icons across all 4 view mode buttons, fixed `<select>` dark styling and responsive `<= 980px` toolbar visibility, illuminated Pause at `0.0x` drift speed, and added Projector Mode `⚙` popover.

---

## [v0.9.0] — 2026-12-10 (Looped Acoustic BGM, Single-Line Projector Callouts & Project Library)

### Fixes & New Features
- **High-Quality Looping Acoustic Study BGM (Replacing Old Synth Tones)**:
  - Deployed two 32-second seamlessly looped AAC `.m4a` tracks under `frontend/audio/` (`night_library_piano.m4a` at 60 BPM and `twilight_study.m4a` at 64 BPM) driven by cross-fading `<audio>` channels in `frontend/js/bgmEngine.js`, plus `.m4a` (`audio/mp4`) MIME serving in `run_local.py`.
- **Single-Callout Projector Mode & Unified 4-Mode Switcher**:
  - Consolidated `⛶ Projector` into the 4-mode bottom switcher (`3D Orbits / Flat Disc / Free Drift / Projector`) and restored Start Hub Mode 02 as a future-concept placeholder.
  - Redesigned `renderProjectorCallouts()` to draw a single clean polyline callout from the focus node to one unified orbit checklist card listing the focus + 4 nearest neighbors.
- **Saved Projects Library (`💾 Save`)**:
  - Added project saving next to `#core-title-input` and a **Saved Projects** section on the Start Hub for one-click reload or deletion.
- **UI Consistency & Excel Typography Upgrade**:
  - Styled `#bgm-popover` and `<select>` menus consistently in dark glassmorphism, unified `#btn-shuffle-order` colors with rotating icon feedback, fixed cached word-bank translation via `BUILTIN_RING_I18N`, switched `.xlsx` font to `PingFang TC`, and created a 4-column trilingual `_Guide_使用說明` sheet (`ZH / EN / JP`).

---

## [v0.8.0] — 2026-12-09 (Projector Prototype, Drag-Reorder Orbits, Prompt Builder & Image Thumbnails)

### Fixes & New Features
- **Full-Screen Projector Mode Prototype**:
  - Added distraction-free full-screen drifting canvas with SVG map callout lines and floating word cards (`ESC` or corner button to exit).
- **HUD Refinements & Custom Background Meshes**:
  - Added Start Hub randomized Nippon Colors ambient glow, moved version pill into `⚙` Settings, upgraded Free Drift speed slider (`0x–2.5x`), replaced arrow reordering with `⋮⋮` HTML5 drag handles, upgraded `Sakura Snow` to notched 3D petal geometry, and expanded `Quiet Night Sky` to ~1,800 dual-layer stars.
- **Cross-Discipline Creative Purpose & Zero-Cost Prompt Copy**:
  - Expanded all copy beyond industrial design to illustration, storytelling, product design, and planning via `#purpose-select` + one-click Prompt builder.
- **Excel Dynamic Row Heights & `IMG:` Vector Samples**:
  - Added CJK-aware row height calculation in `xlsx_service.py`, soft slate-blue headers (`#E2E8F0`), `IMG:` thumbnail parsing, and `frontend/samples/*.svg` + standalone `sample_kr_fr_es_with_img.xlsx`.

---

## [v0.7.0] — 2026-12-09 (Spreadsheet Modal Editor, Free Drift Modes & 5-Style Backgrounds)

### Fixes & New Features
- **Free Drift Target Badge & Same-Category Chaining**:
  - Fixed phantom pin bug and replaced red pin emoji with a subtle glowing reticle `◎` shown only on explicit focus lock; added speed controls and `Cross-Ring` ↔ `Same-Category Chain` toggle.
- **5-Mode Background Animation Popover**:
  - Reorganized ambient backgrounds into `Off (Default)`, `Nippon Color Tiles`, `Meteor Shower`, `Quiet Night Sky`, and `Sakura Snow`.
- **In-App Spreadsheet Modal (`📊 Sheet View`)**:
  - Added Excel-style multi-sheet editor to inspect/edit `_Languages` and category tabs, add rows, sync back to 3D, and export `.xlsx`.
- **Beautified `.xlsx` Exports & Button Balance**:
  - Added styled headers, grid borders, zebra striping, AI prompt guide tab, and balanced single-line Shuffle/Spin action buttons.

---

## [v0.6.0] — 2026-12-09 (Containerized FastAPI/Python Backend, Start Hub & Multi-Sheet Excel / BYOK AI)

### Architecture & New Features
- **Standard Linux Container Architecture**:
  - Structured project into `frontend/` (with iPad PWA `manifest.json`), `backend/` (`main.py` FastAPI, pure-Python `xlsx_service.py`, BYOK `ai_service.py`), `Dockerfile`, `requirements.txt`, and zero-dependency `run_local.py`—ready for Hugging Face Spaces or Render.
- **Start Hub & Multi-Mode Entry**:
  - Added centered entry screen with "Continue Last Session" detection, Thinking Mode selector, built-in templates, `.xlsx`/`.csv` upload, and Google Sheet link import.
- **Multi-Sheet `.xlsx` Word Banks, `i18n.js` & BYOK Gemini Expansion**:
  - Added `_Languages` tab supporting arbitrary language codes (`ZH/JP/EN`, `KR/FR/ES`, etc.), multi-tab category grouping, `i18n.js` single-language UI switching, and optional user-supplied Gemini API key word generation.

---

## [v0.5.0] — 2026-12-09 (Free Drift Mode & Orbit Order Swapping)

### New Features
- **Third 3D Mode: "Free Drift"**:
  - Detached active words into organic 3D spherical drift paths with hover proximity arcs, click-to-lock focus re-linking (`📌`), Pause/Resume, and random capture.
- **Manual Orbit Reordering & Shuffle**:
  - Added `↑`/`↓` ordering controls and random Shuffle (`🔀`) respecting single-control orbit lock states (`🔒/🔓`).

---

## [v0.4.0] — 2026-12-09 (Wider 3D Tilted Rings, Per-Ring Lock, Starfield & Nippon Color Cards)

### Additions & Improvements
- **Expanded 3D Geometry & Flat Reset Fix**:
  - Widened ring tilts (`0° / ±24° / ±44°`) and radii (`4.2 + i * 1.65`) and smoothed camera top-down reset in Flat Disc mode.
- **Per-Ring Lock (`🔒/🔓`), Ambient Modes & Nippon Color Card Themes**:
  - Locked rings stay fixed during Spin; added 3-state ambient backdrop switcher (default Off), Nippon Color card borders/badges, Category Prefix visibility toggle, and unlimited CSV column import.

---

## [v0.3.0] — 2026-12-09 (Himmeli Stella Core, 5-Dimension Trilingual Bank & Minimalist UI)

### Additions & Improvements
- **Himmeli 3D Geometric Star Core & Mode Morphing**:
  - Rebuilt core as intersecting metallic Stella Octangula struts with tilted spatial rings (`0° / ±34° / ±66°`) morphing smoothly to/from Flat Disc mode.
- **5-Dimension Word Bank (`words.json` v3.0.0) & Independent `ZH/JP/EN` Toggles**:
  - Added 30 trilingual entries across 5 dimensions (`Motif`, `Scene`, `Action`, `Craft`, `Mood`), dynamic 2–5 ring toggles, Favorites tab + Markdown export, and simplified card layout.

---

## [v0.2.0] — 2026-12-09 (Nippon Colors Drifting Tiles, Idea Chains & Trilingual Shiritori)

### New Features
- **Nippon Colors Ambient Atmosphere & Multi-Beam Association**:
  - Inspired by `nipponcolors.com`, added 54 translucent drifting traditional color tiles, reactive ambient lighting, primary/extension energy beams, and multi-card Idea Chain list with Favorites and `.md` export.
- **Trilingual Shiritori Word Bank (`words.json` v2.0.0) & External CSV Input**:
  - Added closed 8-word chains in Japanese Shiritori, English Word Chain, and Chinese character-overlap chain plus external CSV parser.

---

## [v0.1.0] — 2026-12-08 (Phase 1 MVP Initial Release)

### New Features
- **Initial Project Scaffolding & 4-Layer 3D Orbit Scene**:
  - Created core web frontend (`index.html`, `css/style.css`, `js/main.js`, `js/dataLoader.js`, `data/words.json`, `DEVLOG.md`) with Three.js icosahedron core, 3 concentric rings (`Ring 1` Shiritori words, `Ring 2` Mechanisms, `Ring 3` Materials), polar star-chart guidelines, and `+Z` alignment indicator.
- **Interactive Orbit Controls & Real-Time Concept Cards**:
  - Implemented 360° drag/zoom camera, clickable 2D projected node labels with shortest-path angular snap, 0°–359° sliders, Spin button, and instant alignment concept cards.
