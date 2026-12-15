# TODO

## v0.5.0

- [x] Sun and Moon markers (issue #17): `showSunMarker` and
      `showMoonMarker`, both off by default. The sun is
      `mdi:white-balance-sunny` at the subsolar point. The moon is the
      near side from NASA's CGI Moon Kit (a 3 KB JPEG inline in the
      bundle, made by `scripts/make-moon-texture.py`) at the sublunar
      point, with a see-through shadow on the side away from the Sun.
      Moon position and lit fraction agree with JPL Horizons to 0.25°
      and 0.01 (`test/fixtures/horizons/`). A glyph on the map edge is
      drawn at both edges. With both off, the card's pixels match
      0.4.0, and so does its DOM, except one wrapper around markers.
- [x] Fix: where a page makes the map fill a screen of another
      shape (`wallpaper.html`), the home marker and location markers
      were up to ~80 px off their map points. Markers, Sun and Moon
      now sit in one layer that has the svg's map box.
- [x] Sun and Moon toggles in the Customize panel: on by default on
      geoclock.world, off in the Chrome extension (`sun=0|1`,
      `moon=0|1` in the URL). Share links from the extension always
      include both.
- [x] Mac app: Sun and Moon toggles (global and per display, off by
      default): Mac v0.4.0-alpha, with card 0.5.0-beta1.
- [x] Beta `v0.5.0-beta1`, merged to `main` so geoclock.world
      deploys it at `/v0.5.0-beta1/`.
- [x] Beta `v0.5.0-beta2`: tap actions and clock color (issue #23).
- [x] Final 0.5.0, with the editor hover-layer change below.
- [x] Mac app v0.4.1-alpha, with card 0.5.0.
- [x] Fix (issue #20): geoclock.world fullscreen showed only black
      since 0.2.11. The card's inline-size containment gives it no
      intrinsic width, so the page's `width: auto` made it 0 px wide.
      The page now sets the letterbox width, as the Chrome extension
      does. With the hour band off, the windowed map no longer has a
      black strip below it.
- [x] Dev dependencies: cleared all 12 Dependabot alerts (vite,
      vitest, terser and others; none ship in the bundle). A short
      copy step in `rollup.config.mjs` replaces `rollup-plugin-copy`.
      The built `dist/` is byte-identical.
- [x] Tap actions on markers (issue #23): `home_tap_action` and a
      per-marker `tap_action`, run by HA's own handler (`hass-action`
      event), so navigate, more-info, url, perform-action and assist
      all work. The editor uses HA's action picker. A marker with an
      action takes the tap on its 36 px halo and is a keyboard button.
      Unset, the DOM is as before.
- [x] Clock text color and panel (issue #23): `clockColor` (also
      `--geo-clock-color`) for the clock and the date, and opt-in
      `clockBackdrop`, a dark panel behind them. One color can't fix
      the reporter's case: the map's bottom edge is Antarctica, white
      in December daylight and dark at night.
- [ ] Chrome extension 0.5.0 to the store (also brings the 0.4.0
      24-hour option).
- [x] Final 0.5.0: remove the beta notes from the README "What it
      does" list.
- [x] Editor: zone popups need the hover layer. Turning on "Show
      hover popup" also turns on "Show time-zone hover layer", and pins
      unset offset bands so they do not appear too. Turning the layer
      off leaves the popup on (marker popups do not need the layer),
      and a note under the popup switch tells why zone popups stop.
      Editor only: the card can't imply it, because the popup defaults
      to on and would turn the layer back on for everyone who turned it
      off.

## v0.4.0

0.3.0 shipped to geoclock.world only (never tagged for HACS); its
`/v0.3.0/` path is immutable, so these changes ship as 0.4.0.

- [x] Beta `v0.4.0-beta1` (from `issue-13-24h-clock`).
- [x] Beta `v0.4.0-beta2` (editor and light-theme fixes).
- [x] Final 0.4.0.
- [x] Default catalog: hacs/default PR 15737 merged 2026-12-14. The
      README badge says Default, and the install steps start with a
      search, as the HACS reviewer asked.
- [ ] Chrome extension: rebuild from 0.4.0 (24-hour option) and upload
      to the store.
- [ ] README Configuration: the `dayBrightness` (0.5..2.0) and
      `nightContrast` (0.5..3.0) ranges disagree with the card and the
      editor, which accept 0–5.
- [x] Visual editor: every field is `ha-selector` (or native). HA removed
      `ha-textfield` (2026.5: 8 fields drew blank) and `ha-formfield`
      (2026.11: switches lost their labels). Checked in HA 2026.12.0 and
      2026.3.4 testbeds; `test/editor-elements.test.ts` allows only
      `ha-selector` and `ha-expansion-panel`.
- [x] Light themes: the readout, date and zone popup took the theme's
      dark text color over the dark map. Card text is now `#fff`
      (`test/card-text-color.test.ts`).
- [x] Robustness + perf: cached `Intl.DateTimeFormat` (`src/intl.ts`);
      `hass` updates that change no watched entity or home config skip
      render (`src/hass-change.ts`); renamed IANA zones (Europe/Kyiv…)
      fall back to the legacy name on old ICU, and an unknown zone no
      longer blanks the card; enclave holes in IANA polygons are honored
      for hover and lookup; colors pass `CSS.supports`; one IANA load in
      flight at a time. Web: planner caret/aria-expanded follow the
      restored open state; adding "My location" re-renders at once.
- [x] 24-hour clock (issue #13): `timeFormat: auto | 12 | 24` forces
      `hourCycle` on the readout, marker times, popups, and numbers the
      hour band 0–23. `auto` follows the HA profile "Time format" only
      when it is 12 or 24 (its language/system modes leave the locale
      in charge, so default output is unchanged). HA visual editor
      select; web/extension Customize panel "Time" select + `time=`
      URL param. Extension needs a rebuild + store upload to get it.
- [x] README install section for the HA Marketplace (2026.11+), HACS
      (2026.10 and earlier) and resources managed in YAML.
- [x] HACS validation workflow (`.github/workflows/hacs.yml`): every
      push, nightly, and by hand. No `pull_request` trigger, because a
      fork PR is checked against the fork.

## v0.3.0

- [x] Meeting planner on geoclock.world: 48 h heat strip under the map
      (96 half-hour cells; tiers green = everyone in work hours,
      yellow = everyone awake 7–21, red = someone asleep — worst
      participant wins), best-window chips, datetime probe, checkbox
      participants ("You" + markers; a resolved "my location" auto
      marker replaces "You"). Scrub/probe time-travels the whole card.
- [x] Card API for the planner: public `previewNow` property (cheap
      full time-travel — no setConfig, tz caches survive; centerLon
      pinned in sun mode so scrubbing doesn't slide the map),
      `resolvedMarkers`/`tzReady` getters, `geoclock-tz-ready` event,
      and bundle-exported scoring helpers (`src/meeting-plan.ts`:
      DST-aware `zoneOffsetMinutes`, `scoreInstant/Range`,
      `bestWindows`) with unit tests.
- [x] `initWebConfig()` now returns `{ getMarkers, isRemembered,
      subscribe }` for sibling page modules.
- [ ] Chrome extension: adopt the planner (build.sh copy + newtab.js
      wiring) if it earns its keep on the demo.
- [x] geoclock.world is an installable PWA with full offline support:
      sw.js (third ASSET_BASE pin, CI-checked in deploy + PR
      workflows) precaches the ~3 MB core at install and backfills
      the remaining monthly imagery in the background (resumable);
      allowlist-only fetch handling keeps wallpaper.html and
      cross-origin (Nominatim) untouched. manifest.webmanifest +
      icon PNGs (scripts/generate-icons.sh from assets/icon-*.svg),
      header "Install app" button, offline badge, offline-aware
      geocode error. Silent updates via versioned cache swap.
      Header CTA relabeled "macOS Wallpaper" (was "Get the Mac app").
- [x] Post-deploy check: `curl -sI https://geoclock.world/manifest.webmanifest`
      serves `application/manifest+json` (and sw.js `text/javascript`)
      — R2's MIME guessing did the right thing, no workflow change
      needed. Verified 2026-09-22.

## v0.2.10

- [x] Full-project code review (card, web, extension, CI) — fixes below.
- [x] Robustness: invalid `locale` or non-numeric config values can no
      longer break the card (Intl probe in setConfig; finite-number
      guards so NaN never reaches clamp()/setInterval). A failed
      timezone-JSON fetch retries on the next setConfig instead of
      caching the rejection forever. Backward clock steps repaint the
      map immediately.
- [x] Perf: tz polygon layers wrapped in Lit `guard()` — hover/hass
      churn no longer re-maps ~540 SVG templates per render. Hover
      highlight now survives the ~2-min polygon rebuilds (tzid compare).
- [x] Parity: `locale` + `showTimezoneRegions` now in the HA visual
      editor; `locale` added to the web/extension Customize panel
      (URL `locale=` param + localStorage). Editor tz-line color picker
      preserves the default 18% alpha on first touch.
- [x] Web: opening a shared link no longer overwrites the viewer's
      saved panel config. Extension "Copy share link" now emits a
      geoclock.world URL (was a dead chrome-extension:// one).
      wallpaper.html `?cfg=` handles base64 `+`/base64url and no longer
      double-decodes; concurrent `geoclockConfigure()` calls can't fire
      a stale `geoclock-ready`.
- [x] CI: immutable-path guard now covers every dist/ file (was JS
      only); site sync gets `Cache-Control: no-cache`; versioned assets
      upload before the HTML that pins them; PR test workflow (ci.yml);
      release.yml asserts tag == package.json version; dropped the .gz
      release asset (HACS was installing it as junk).
- [x] Housekeeping: sanitizers extracted to `src/config-utils.ts` with
      unit tests; README documents day/night marker colors; docs/web
      README rewritten to match the automated deploy; fetch-imagery.sh
      works on Linux (ImageMagick fallback).
- [ ] Deferred from review: `sortByVisualArea` re-parses ~1 MB of path
      data per rebuild (cache per tzid); per-pointermove
      getBoundingClientRect outside rAF; editor can't unset day/night
      marker colors once touched (YAML-only to clear).

## Stage 1 — minimum viable visual

- [x] Project scaffold (rollup, ts, vitest, hacs.json)
- [x] Solar math (`sun.ts`) with tests
- [x] Terminator polygon (`terminator.ts`) with tests
- [x] Equirectangular projection (`projection.ts`) with tests
- [x] Lit element with SVG mask + feathered terminator
- [x] Local time + UTC + date readout
- [x] NASA Blue/Black Marble fetch script
- [x] First in-Home-Assistant test
- [x] HACS metadata polish + first tagged release (v0.1.x, v0.2.x shipped)

## Stage 2 — time-zone affordances

- [x] Hour band across the top: 1..12 numbers per 15° column, noon/midnight highlighted
- [x] Tick marks at 15° intervals
- [x] CSS theming hooks (`--geo-tz-*`)
- [x] Recenter the map on the antimeridian (Geochron-style: Pacific in the middle, dateline at center)
- [x] Real political time-zone boundary overlay (Natural Earth 10m, simplified to ~62 KB via mapshaper)
- [x] Tick on seconds (default `updateInterval: 1`)
- [ ] Dateline indicator (`Friday ◀ ▶ Thursday`) — now feasible since the dateline runs through the center; deferred for user feedback first

## Stage 3 — decisions deferred to here

- [x] Monthly Blue Marble variant (auto-pick by current month) — 24 frames (start + mid each month) shipped via day-image.ts
- [ ] Better terminator: WebGL/canvas with sun-elevation alpha + tinted twilight
- [x] Bundling strategy: imagery ships alongside the JS bundle in dist/, copied by HACS / manual install
- [x] Location pins (config + HA zones) — `markers:` array with per-marker label + color, always-visible or hover label modes
- [x] Configurable main-clock time source (home/device/entity, default `home`) — **breaking change** in 0.2.0: pre-0.2.0 cards behaved like `device`
- [ ] Optional: alternate projection (Mercator)
- [x] Lovelace visual config editor

## Quality / housekeeping (ongoing)

- [ ] Add a render snapshot test using JSDOM to lock in SVG output for fixed timestamps
- [x] Storybook-ish demo page in `dev/` for local visual iteration without HA (dev/index.html with sliders)
- [x] CI: GitHub Actions running `npm test` and `npm run build` (ci.yml on PRs + release.yml + deploy-site.yml)
- [x] Optimize IANA timezone lookup performance via 4-decimal coordinates caching (v0.2.3)
- [x] Fix out-of-bounds wrapped longitudes in timezone polygon searches (v0.2.3)
- [x] Retain and preserve custom alpha transparency in Lovelace visual color editor pickers (v0.2.3)

## v0.2.9

- [x] Localized timezone names + new `locale` config option. The long
      zone-name formatter no longer hardcodes en-US, so the hover popup's
      timezone name localizes (e.g. "heure d'été du Pacifique" under fr).
      The optional `locale` (BCP-47) overrides the browser default and is
      threaded through every formatter — popup name, clock readout, marker
      times, offset-band fallback — so a set locale is consistent. Unset =
      follow the viewer's browser language. YAML-only (not in the editor).

## v0.2.8

- [x] Web demo fullscreen now LETTERBOXES instead of cropping to
      full-bleed. The markers are an HTML overlay positioned by
      percentage of the frame, which only aligns with the SVG map when
      the frame keeps the viewBox aspect ratio; the old slice/crop path
      made markers drift. The card publishes its aspect ratio as
      `--geo-frame-ar` so `setCardFullBleed()` can fit the frame to the
      viewport (`min(100vh, 100vw / AR)`), centered with black bars.

## v0.2.7

- [x] Split the timezone overlay into two independently-toggleable layers:
      new `showTimezoneRegions` flag controls the colored vertical offset
      bands; `showTimezoneBoundaries` now gates only the IANA hover/identify
      popup. `showTimezoneRegions` defaults to `showTimezoneBoundaries`, so
      existing HA configs and the visual editor are unchanged. The
      geoclock.world demo groups the bands with the hour band ("Hour & zone
      bands" toggle) and reserves the timezone toggle for the popup.
- [x] Hover popups self-dismiss after 30s of no pointer movement (a parked
      cursor never fires pointerleave, so the popup would otherwise stick).
- [x] Hide the demo's Customize button + slide-out panel in fullscreen
      (the panel lives outside the fullscreen `.stage` and can't overlay it).

## v0.2.6

- [x] Day/night marker colors (opt-in): per-marker `dayColor`/`nightColor`
      + card-level `markerDayColor`/`markerNightColor`; each dot recolors
      live as the terminator crosses its location (matches the wallpaper
      app). Exposed in the visual editor and YAML. Existing single-color
      cards unchanged.
- [x] geoclock.world config panel: slide-out "Customize" — set center
      (sun / fixed longitude / your location), add markers by place name
      (Nominatim) or geolocation, day/night marker colors, and toggle the
      hour band / TZ boundaries / UTC line. Round-trips through readable
      URL params (History API) for shareable links + opt-in localStorage.
- [x] Refactor the HA-impedance-matching (expandShortcuts) + mount helpers
      out of wallpaper.html into a shared headless module
      (geoclock-config.js) imported by both web pages.

## v0.2.5 (stable)

- [x] Ultrawide / letterbox rendering: night mask, twilight glow, hour band,
      and TZ boundaries wrap-tile across the seam so they fill displays wider
      than the 2048×1068 viewBox (fullscreen + wallpaper use cases)
- [x] Render performance: memoized terminator geometry, rAF-throttled hover,
      quantized TZ re-projection (0.5° threshold), `<use>`-ref wrap copies
      instead of duplicated subtrees, non-reactive TZ polygon fields (no
      double render)
- [x] Work around WebKit filtered-mask viewport clip (night layer truncating
      with a hard edge that moved with aspect-fit mode)
- [x] Coarsen + cap the IANA tz cache (~1 km keys, 512-entry bound) so moving
      device_trackers can't grow it unbounded
- [x] Restrict `imageryBase` to http(s)/page-scheme (config can arrive from a
      URL param on the demo page)
- [x] Editor: NaN guard on number fields, twilight-color hex normalization,
      corrected brightness/contrast ranges and entity-fallback help text
- [x] Short weekday in marker times ("Wed" not "Wednesday")
- [x] Deploy hygiene: CI enforces ASSET_BASE pins match package.json and
      refuses to overwrite an immutable versioned path with changed content
