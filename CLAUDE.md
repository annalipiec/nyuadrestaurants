# CLAUDE.md

Guidance for Claude Code sessions working in this repo.

## Project

AD Bites (formerly "NYUAD Eats") — a PWA for NYU Abu Dhabi students to discover affordable
restaurants near campus: shuttle directions, must-try dishes, and community tips. App name, icons,
and theme colors live in `index.html` and `client/vite.config.ts`'s PWA manifest — if the brand
changes again, update both together.

## Structure

```
client/   Vite + React + TypeScript PWA (the active frontend)
server/   Express + SQLite API from an earlier iteration of this project
```

`client/` was rebuilt from scratch as a TypeScript PWA, then wired up to `server/`'s API (see
"Backend integration" below). Both must be running for the app to work in dev — `server/` on `:4000`,
`client/` via `vite dev` (proxies `/api` to `:4000`).

## Backend integration

- `client/vite.config.ts` proxies `/api` → `http://localhost:4000` in dev. In production (Vercel) the
  same Express app is served from the same origin at `/api` (see "Deployment" below), so the client's
  relative `/api` base URL works unchanged everywhere.
- The server's DB layer (`server/src/db/index.js`) uses `@libsql/client`, **async** — every query is
  `await db.get/all/run(sql, ...args)` (or one object of `@named` args), plus `db.transaction(fn)`.
  `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` set → hosted Turso DB; unset → local file
  `server/data/nyuad-eats.db`. `ready()` creates tables and seeds demo data if `restaurants` is empty;
  `app.js` awaits it before any route runs.
- `client/src/api/` is the typed API layer: `client.ts` (axios instance + JWT token storage in
  `localStorage`, key `nyuad_eats_token`), `types.ts` (mirrors server response shapes — keep in sync
  with `server/src/routes/*.js`), `restaurants.ts`, `auth.ts`, `shuttles.ts`.
- Auth: `src/context/AuthContext.tsx` holds the current `User` and exposes `signup`/`login`/`logout`/
  `verifyEmail`/`resendVerification`. Mirrors the server's nyu.edu-only signup + email
  verification. Codes are emailed via Gmail SMTP (`server/src/utils/email.js`); only in local dev
  with no `SMTP_USER`/`SMTP_PASS` does the API return `dev_verification_code`, which
  `VerifyEmailScreen` then shows on screen. 5 wrong tries cancel a code; resend has a 60s cooldown.
- Dishes: "Add a dish" on the restaurant detail screen (`AddDishForm`, same login + verified-email
  gate as tips) → `POST /api/restaurants/:id/dishes`. Server trims/collapses the name (≤80 chars),
  price optional 0–1000 AED, and rejects case-insensitive duplicates per restaurant with 409.
- Restaurant suggestions: verified students submit via `/suggest` (`SuggestRestaurantScreen`, tap-to-pin
  `LocationPicker` map or pasted coordinates) → `POST /api/restaurants`, stored with `verified = 0`.
  **Unverified restaurants are hidden everywhere** (list, cuisines, detail, posting dishes/tips) except
  to their submitter (`GET /api/restaurants/mine`, shown on Profile) and admins. Admins = emails in the
  `ADMIN_EMAILS` env var (comma-separated; `server/src/utils/admin.js`, `user.is_admin`); they get an
  email per suggestion and approve/reject at `/admin` (`AdminScreen`, `server/src/routes/admin.js` —
  reject deletes, and only pending rows can be deleted). Admins' own submissions go live immediately.
  Server validation (shared, `server/src/utils/restaurantInput.js`): Abu Dhabi bounding box, price
  1–1000, case-insensitive duplicate names → 409; max 5 pending per student.
- Editing restaurants (admins only): "✎ Edit restaurant" on the detail screen (and "Edit details
  first" on pending suggestions) → `/restaurants/:id/edit` (`EditRestaurantScreen`), which reuses
  `components/RestaurantForm.tsx` (the same form as `/suggest`, plus description + shuttle-stop picker
  when given `stops`) → `PUT /api/admin/restaurants/:id` (full update; stop id or `"auto"` = nearest).
  "Remove from AD Bites" → `DELETE /api/admin/restaurants/:id/remove`, which deletes the restaurant
  **and its dishes, dish likes and tips explicitly in a transaction** — FK cascades are not relied on.
  (`DELETE /api/admin/restaurants/:id` without `/remove` is the reject-a-pending-suggestion route.)
  `description` is shown on the detail screen when set.
- Tip "vibe tags": `NYUAD_PHRASE_GROUPS` in `server/src/constants.js` (26 tags in 5 groups; `GET /api/phrases`
  returns `groups` + flat `phrases`), rendered as `<optgroup>`s in the tip form. The server rejects tags
  not in the list — keep the original 8 strings verbatim so older tips still match.
- **Restaurant tags = the vibe tags from its tips** (no separate tag table). The API returns
  `top_tags` (top 3 by count) per restaurant, shown as chips in `RestaurantRow`; the detail screen
  computes up to 5 from its loaded tips (`tagCounts()`) so a new tip's tag appears instantly, and its
  "+ Add a tag" button just opens the tip form. Explore search (`q`) also matches tags.
- **Known gap**: liking a dish calls `POST /api/dishes/:id/like`, but `GET /api/restaurants/:id`
  doesn't return whether *this* user already liked each dish — so the heart always starts unfilled
  client-side, even if you'd liked it in a previous session. Fix requires a server change (join against
  `dish_likes` for the current user) if this needs to be accurate.
- "Saved" is **localStorage only** (`src/context/SavedContext.tsx`, key
  `nyuad_eats_saved_restaurant_ids`) — there is no backend endpoint for it, and `SavedScreen` works by
  fetching *all* restaurants and filtering client-side (no "get restaurants by id" endpoint exists).
  Don't assume saves sync across devices/browsers.
- `restaurants.getting_there_note` (nullable TEXT) holds a human-written transport description (e.g.
  "WTC stop + 10 min walk") — prefer this over the computed `nearest_shuttle_stop.distance_m`
  (a straight-line haversine estimate) wherever both might be shown; see `RestaurantDetailScreen.tsx`'s
  "Getting there" card and `RestaurantRow.tsx`'s footer for the pattern (`note || computed fallback`).

## Routing

`react-router-dom`, `BrowserRouter` set up in `main.tsx`. Four bottom-nav tabs share chrome via
`MainTabsLayout` (nested under one `<Route>` in `App.tsx`, rendered via `<Outlet/>`), plus standalone
routes outside that layout:

- `/` — `MapScreen`: real Leaflet map + pins only, **no list** — this is the default landing tab.
  Also renders the shuttle route/stop overlay (toggle checkbox, bottom-left) — see "Shuttle data"
  below.
- `/explore` — `ExploreListScreen`: search + list only, **no map**. Shares row rendering
  (`RestaurantRow.tsx`) and styles (`RestaurantList.css`) with `SavedScreen`.
- `/saved` — `SavedScreen`: restaurants saved via `SavedContext`, same row component.
- `/profile` — `ProfileScreen`: account info + log out when signed in; login/signup prompt otherwise.
- `/restaurants/:id` — `RestaurantDetailScreen` (outside `MainTabsLayout`, no bottom nav): real
  restaurant data, dish likes, reviews ("tips"). The back button does `navigate(-1)`, not a fixed
  route, so it returns wherever the user came from. Renders in one of two visual modes (see
  "Map-stays-visible overlay" below) — don't assume it always has the illustrated header.
- `/login`, `/signup`, `/verify-email` — auth screens, styled to match (`AuthScreens.css`), gate the
  write actions (reviews, dishes, new restaurants need a verified email; dish likes just need login).

**If you add a new screen that links to a restaurant** (a 5th tab, etc.), pass
`state={{ backgroundLocation: location }}` the same way the existing tabs do, or it'll fall back to
the full-page (non-overlay) render instead of the sheet-over-content one.

### Map-stays-visible overlay

Opening a restaurant from any tab (a map pin, a list row) does **not** navigate away from that tab —
`RestaurantDetailScreen` instead slides up as a bottom sheet on top of it (and on top of the bottom
nav), dimmed backdrop behind, the tab still fully mounted and interactive-state-preserved underneath
(zoom/pan/search query survive opening and closing the sheet). This is react-router's standard
"background location" modal pattern, implemented in `App.tsx`:

- Every `<Link>` that opens a restaurant passes `state={{ backgroundLocation: location }}` (see
  `MapScreen.tsx`, `RestaurantRow.tsx` — used by both `ExploreListScreen` and `SavedScreen`).
- `App.tsx` renders the main `<Routes>` (including the `MainTabsLayout` nested routes) using that
  `backgroundLocation` when present, so it keeps showing whichever tab you were on instead of
  switching to the restaurant route, then renders a **second** `<Routes>` for just the restaurant
  route, wrapped in `DetailOverlay` (fixed backdrop + dismiss-on-backdrop-click), on top of everything
  — including the bottom nav, which `DetailOverlay`'s `z-index` covers.
- `RestaurantDetailScreen` takes an `embedded` prop for this: `embedded` skips the illustrated
  `MapHeaderGraphic` header entirely (the real map behind it already shows the location) and shows a
  lightweight close/share control row at the top of the sheet instead; the sheet becomes
  height-constrained (`max-height: 88vh`) and scrolls internally rather than using page scroll.
- **A direct visit to `/restaurants/:id`** (a shared link, a page refresh while on that route) has no
  `backgroundLocation` in its router state, so it falls through to a plain, non-embedded, full-page
  render — the original illustrated-header standalone screen. This is intentional: there's no map
  mounted to show as a backdrop in that case.
- If you add a new place that links to a restaurant, remember to pass `backgroundLocation` the same
  way, or it'll fall back to the full-page (non-overlay) render instead of the sheet-over-map one.

### Shuttle data

- `server/src/db/seed.js` seeds 5 **real, confirmed** stops (WTC, Al Wahda, Mamsha, Galleria Mall,
  Louvre) at real coordinates. There are no placeholder stops/restaurants left — the seed data is the
  team's real 10-restaurant list (name, cuisine, exact lat/lng, real avg price per person, and a
  human-written `getting_there_note` like "WTC stop + 10 min walk"). Fields the team didn't supply
  (description, must-try dishes, neighborhood/address) are left null/empty rather than invented —
  that's what "Add a restaurant"/dish/review in the app is for once students start using it. Galleria
  Mall and Louvre stops are seeded but currently unused by any restaurant (none of the 10 are near
  them yet) — that's expected, not a bug.
- **Shuttle routes + timetable live in `server/src/data/shuttleSchedule.js`, not the DB.** It holds
  `REAL_STOPS` (the 5 stops with confirmed coordinates; seed.js inserts them), the 4 routes from NYUAD's
  printed schedule (effective Oct 7, 2026) with every trip's times in the printed column order
  (`DEP stop0, ARR stop1, DEP stop1, …, ARR last`; `null` = "–"), and the weekly religious services.
  New semester's schedule → edit that file and push; no DB change. "Central Souk" on the schedule
  is the `WTC stop`. `GET /api/shuttles` serves it with DB stop ids attached and hides routes outside
  their `validFrom`/`validUntil` (Abu Dhabi date).
- Timetable stops with `stop: null` (Spinneys St. Regis, Yas Mall, Miza HQ, Corniche, Marina Mall,
  Harley St.) have **no coordinates yet** — they show in the timetable but not on the map. To map
  one, add it to `REAL_STOPS` (a new seed row; run `npm run resync` on an existing DB) and set its key.
- Every shuttle starts/ends at `NYUAD_CAMPUS` (24.5236, 54.4339 — the team-confirmed campus pickup
  point), drawn on the map as its own stop pin.
- Map lines **follow real roads**: `server/src/data/shuttlePaths.json`, generated by
  `npm run shuttle-paths` (`server/scripts/build-shuttle-paths.mjs`) from OSRM driving routes through
  each route's mapped stops in order, then simplified. **Re-run it and commit the JSON whenever a
  route's stops or a stop's coordinates change** — the API compares the stored `waypoints` and falls
  back to straight lines for any route whose stops no longer match (`follows_roads: false`).
  The path is a driving approximation, not the bus's GPS track. The DB `shuttle_routes` table is
  legacy and unused.
- Time logic is `client/src/utils/shuttleTimes.ts` (Abu Dhabi time via `Intl`, `stopSummary()` = next
  bus from campus + last bus back). Used by the map stop popups, the restaurant detail screen (under
  the getting-there card) and `/shuttles` (`ShuttleScheduleScreen`, standalone route, no bottom nav).
- `MapScreen.tsx` renders routes as solid `Polyline`s (skipping routes with no mapped stops) and stops as a distinct marker
  (`shuttleStopIcon.ts`, white circle + bus glyph) behind a checkbox toggle, bottom-left. Restaurant
  pins (`restaurantMarkerIcon.ts`) render after them so they sit visually on top. Restaurant pins are
  **round country flags** picked from the cuisine (then the name) by `client/src/utils/cuisineFlag.ts`
  (keyword stem → ISO code; first-listed cuisine wins, e.g. "Lebanese/Palestinian" → Lebanon); no
  match → the plain purple teardrop. Flag SVGs come from the `flag-icons` package and only the codes
  in that file's `import.meta.glob` brace list are bundled — add new codes to both lists. Flags are
  `<img>`s, not CSS `url('…')`: Vite inlines small SVGs as data URIs with quotes that broke the CSS. Leaflet's popup
  bubble is themed via `.map-screen .leaflet-popup-content-wrapper` (it's hard-coded white otherwise,
  which made popup text invisible in dark mode), and popup text classes are prefixed with
  `.leaflet-popup-content` to beat Leaflet's own `p`/`a` styles.
- **Gotcha that already happened once**: a long `TileLayer` `attribution` string wraps onto 2+ lines
  on a phone-width viewport, and Leaflet's attribution control (`z-index: 1000` by default) then
  physically overlaps and intercepts clicks on anything positioned near the bottom of the map (caught
  by a Playwright test failing with "`.leaflet-control-attribution` intercepts pointer events", not by
  eyeballing a screenshot). Keep the Esri attribution short (`"Tiles © Esri"`, the minimum Esri
  requires) and give any bottom-positioned overlay control a `z-index` above 1000 as a second line of
  defense.

Single source of truth: `client/src/styles/tokens.css`. CSS custom properties switch automatically
on `prefers-color-scheme` — there is no manual theme toggle. If one gets added later, it should still
read/write these same token names so this file stays the one place colors are defined.

| Token | Light | Dark |
|---|---|---|
| `--color-text` | `#1a022a` | `#ffffff` |
| `--color-text-muted` | `#4e057e` | `#cdb5dd` |
| `--color-accent` | `#57068c` | `#ab83c6` |
| `--color-accent-strong` | `#681f98` | `#57068c` |
| `--color-surface` | `#ffffff` | `#1a022a` |
| `--color-card` | `#f1e9f7` | `#2b0346` |
| `--color-border` | `#cdb5dd` | `#4e057e` |
| `--color-map-land` | `#f3eef7` | `#2b0346`* |
| `--color-map-water` | `#cdb5dd` | `#4e057e`* |
| `--color-on-accent` | `#ffffff` | `#ffffff` (same in both) |
| `--color-scrim` | `rgba(26,2,42,.45)` | same (same in both) |

\* Dark-mode map colors were never specified in the original design spec (only light-mode values were
given). The dark values above are a placeholder guess, not confirmed. **Before building the map
screen, confirm real dark-mode map land/water colors** and update both `tokens.css` and this table.

**Rules for any new UI:**
- Never hardcode a hex color in a component. Reference the CSS custom property
  (`var(--color-accent)`, etc.) so light/dark both stay correct automatically.
- If a new semantic color is needed, add it to `tokens.css` under both the `:root` block and the
  `prefers-color-scheme: dark` block, and add a row to the table above.
- **`--color-accent` vs `--color-accent-strong` — this distinction matters and is easy to get backwards:**
  - `--color-accent-strong` is for **solid fill backgrounds only** (a filled bar/pill, an icon badge).
    It stays a dark/medium-dark purple in both themes. Pair it with `--color-on-accent` for the
    foreground content on top of it.
  - `--color-accent` is for **foreground content sitting on a surface/card background** — icon colors,
    link text, borders, "ink" in an illustration. It's specifically tuned per theme (dark purple on
    light, light lavender on dark) to stay legible against `--color-surface`/`--color-card`.
  - Using `--color-accent-strong` as a foreground color on a surface/card will look fine in light mode
    and then fail contrast in dark mode (both themes' accent-strong are dark, so dark-on-dark). This
    exact bug has happened **twice** already across `RestaurantDetailScreen`/`ExploreMapScreen` (most
    recently: a reused CSS class for both a review's star rating and its "vibe tag" text) — caught both
    times by screenshotting dark mode, never by the type checker or linter. **Always screenshot both
    themes** when styling anything new, and grep for `color-accent-strong` used as a `color:`/
    `border-color:` (not `background-color:`) before calling a change done.
  - One legitimate exception: a map pin/marker drawn on top of real map tile imagery (not one of our
    surface/card tokens) — see `restaurantMarkerIcon.ts`. There, a single consistent brand-purple pin
    regardless of theme is correct, since the backdrop is external tile imagery, not app chrome.

## Typography

- Font: **Figtree**, loaded as a self-hosted variable font via `@fontsource-variable/figtree`
  (not a Google Fonts `<link>` tag) — this keeps the PWA able to render its UI font offline and
  avoids an external network request at load time. Imported once in `src/styles/globals.css`.
- Use `var(--font-sans)` for font-family.
- Weight range for this product is **400–800** (`--font-weight-min`/`--font-weight-max` in
  `tokens.css` document this as a rule, not a technical constraint — the variable font file itself
  supports 300–900). Don't go lighter than 400 or bolder than 800.

## Touch targets

Every tappable element (buttons, links acting as controls, icon buttons, form inputs) must have a hit
area of at least 44×44px — `--tap-target-min: 44px` in `tokens.css`. Apply the `.tap-target` utility
class from `src/styles/globals.css` (or match its `min-width`/`min-height`/centering behavior) rather
than hardcoding `44px` in component styles.

## PWA setup

Installable PWA via `vite-plugin-pwa` in `client/vite.config.ts` (`registerType: 'autoUpdate'`).

- **Manifest**: name/short_name "AD Bites", `display: standalone`, `start_url`/`scope`/`id` `/`,
  `theme_color: #57068c` (NYU violet), `background_color: #ffffff`. `index.html`'s `theme-color` meta
  must match `theme_color`. The icons' own background is the logo purple `#44296e` (slightly different
  from the theme violet; the splash screen is white with the icon on it).
- **Icons** in `client/public/` — the real "AD Bites" wordmark (white on `#44296e`), not placeholders:
  `pwa-192x192.png`, `pwa-512x512.png`, `maskable-512x512.png` (logo inside the central safe zone),
  `apple-touch-icon.png` (180×180, linked from `index.html`), `favicon.png`. To replace the logo, swap
  these files keeping the same names and sizes.
- **iOS**: `index.html` sets `apple-mobile-web-app-capable`, `-title` "AD Bites", `-status-bar-style`
  `default`, and `viewport-fit=cover`. Safe areas: `#root` is padded with `env(safe-area-inset-*)` in
  `globals.css`; fixed-position UI outside `#root` (the detail sheet in `DetailOverlay`, the floating
  offline pill) adds its own insets. Anything new with `position: fixed` must do the same.
- **Service worker (Workbox, generateSW)**: precaches the app shell (`js, css, html, woff2, png, svg`
  — fonts and bundled flag SVGs included, ~1.2 MB); client routes fall back to `index.html` offline
  (`/api/*` excluded). Runtime caches: `ad-bites-data` = **NetworkFirst** (5 s timeout) for GET
  `/api/restaurants`, `/api/restaurants/:id`, `/api/restaurants/cuisines`, `/api/shuttles`,
  `/api/phrases` — personal/admin endpoints (`/mine`, `/admin`, `/auth`) are deliberately not cached;
  `map-tiles` = **CacheFirst** for Esri tiles (400 max) — the `TileLayer`s use `crossOrigin` so these
  are CORS responses, not opaque ones. Net effect: anything opened once works offline.
- **Offline UX**: `OfflineBanner` (inline strip above the bottom nav on tab screens, floating pill
  elsewhere; `hooks/useOnline.ts`), `LoadError` (friendly "You're offline" / retry card) on Explore,
  Saved and the restaurant page when nothing is cached, and `apiErrorMessage()` turns network failures
  into an offline message for forms. Testing tip: Playwright's `context.setOffline()` does **not** stop
  service-worker fetches in Chromium — stop the servers too, or you'll get false passes.
- **Install instructions**: `/install` (`InstallScreen`) — step-by-step for iPhone/iPad, Android and
  computers, opening the section for the detected device first, plus a one-tap "Install AD Bites"
  button when the browser fires `beforeinstallprompt` (Chrome/Edge/Samsung; never Safari).
  `client/src/utils/install.ts` is imported from `main.tsx` so that event is captured before any
  screen mounts. `InstallHint` card links there from Profile and (dismissible, remembered in
  localStorage) the top of Explore; both hide when running installed (`display-mode: standalone`).
  Headless Playwright never fires `beforeinstallprompt` — dispatch a fake one to test the button.
- `devOptions.enabled: true` so the service worker can be exercised in `npm run dev`, not just in
  builds/previews.
- Screens live in `src/pages/`; see "Routing" above for the current set and how they connect to the
  real API.

## Deployment (Vercel)

- `vercel.json` `headers`: `sw.js`, `registerSW.js`, `manifest.webmanifest`, `index.html` →
  `Cache-Control: no-cache` (so app updates reach installed users); hashed `/assets/*` → one-year
  immutable.
- Deployed as **one Vercel project with Root Directory = repo root** (not `client/`). Config is the
  root `vercel.json`: installs `client/` and `server/` deps separately, builds `client/` to
  `client/dist` (static), and rewrites `/api/*` to `api/index.js` — a serverless function that just
  re-exports `server/src/app.js` (Express app without `listen()`; `server/src/index.js` adds `listen()`
  for local dev). Everything else falls back to `/index.html` for client-side routing.
- The root `package.json` exists only to mark `api/index.js` as ESM and pin Node; it has no deps.
- Vercel env vars required: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_SECRET`, `SMTP_USER`,
  `SMTP_PASS` (Gmail address + Google app password; see `server/src/utils/email.js`), and
  `ADMIN_EMAILS` (who can approve restaurant suggestions; without it nobody can). Currently
  `aml9368@nyu.edu,adbites2026@gmail.com` — the Gmail one can't log in (signup is @nyu.edu only), it just
  receives the new-suggestion emails. Without the Turso
  vars the function would try to write a local SQLite file, which doesn't persist on Vercel.
- A brand-new Turso DB auto-seeds on the first API request (see `ready()` above).
- Live: https://ad-bites.vercel.app — Vercel project `ad-bites` (team `anna-d6f0`). The Turso DB
  (`ad-bites-db`) was provisioned through the Vercel Marketplace, which injects the `TURSO_*` env vars;
  `vercel env pull` writes them to the root `.env.local` (gitignored). Deploy with `vercel deploy --prod`.

## Commands

Both the server and client need to be running for the app to actually work:

```bash
# Terminal 1 — API
cd server
npm install
npm run seed     # optional — the server also creates + seeds server/data/nyuad-eats.db on start
npm run dev      # http://localhost:4000

# Terminal 2 — client
cd client
npm install
npm run dev      # http://localhost:5173 (or next free port), proxies /api to :4000
npm run build    # tsc -b && vite build; also generates the service worker
npm run preview  # serve the production build locally
```
