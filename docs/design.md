# Khidki — a "look out the window" weather site for Bihar & India

Date: 2026-12-20 · Status: draft, awaiting approval

## Intent (why)
A college/portfolio project that shows how AI can be used to build a website. The
demo moment matters most: searching a place should feel like flying there and then
looking at its live weather through a real window — not like reading a dashboard.

## Goals
1. **3D fly-in**: search "Patna" (or any Indian district/state) → camera flies across
   a 3D satellite map with terrain and tilts down onto the place.
2. **Window effect**: a full-screen glass layer over the map driven by *live* weather —
   raindrops running down the glass, fog/haze, snow (hill states), sun glare, night tint.
3. **Bihar first**: live weather for all 38 districts at once, ranked by how pleasant
   they are to visit *right now*; tourist places for the chosen district.
4. **All of India**: search any state or district → live weather + the best-suited
   tourist destinations in that state for current conditions.
5. **Places with photos**: tourist spots near the location, with Wikipedia photo + summary.
6. **Recent news** side panel for the searched place.

## Non-goals
- Places outside India. User accounts, saved favourites. A database.
- Truly *recent* photos (no free source) — Wikimedia photos are used and labelled as such.
- Pixel-perfect phone layout (laptop/projector demo is the target; phone should not break).

## Anti-goals (failure even if it "works")
- Looks like a generic card-grid weather dashboard.
- The demo dies when one outside service fails — every panel must degrade gracefully
  (show "news unavailable", keep map + weather working).

## Constraints
- Free services only, no API keys, no billing.
- Runs locally with `npm install` then `npm start`, opened at http://localhost:3000.
- Node.js v22 (installed).

## Approaches considered
- **A. Frontend only** (GNews key in browser): simplest to run, but key is exposed and
  news stops at 100 requests/day.
- **B. Frontend + small Node server** — **chosen by user.** Server fetches news from
  Google News RSS without a key, batches the 38-district weather call, caches results.
  More reliable in a live demo and shows a frontend + backend split.
- **C. React + Cesium/Google photorealistic 3D tiles**: most realistic, but needs a
  Google Cloud billing account and is heavy. Rejected.

## Design

### Stack (my calls)
- **Server**: Node + Express, `fast-xml-parser` for news RSS. In-memory cache, no DB.
- **Frontend**: plain HTML/CSS/JS served by Express (no build step).
- **Map**: MapLibre GL JS — Esri World Imagery satellite tiles + free terrain DEM
  (AWS Terrarium tiles) for real 3D hills; `flyTo` with pitch ~60° and slow rotation.
- **Window effect**: Three.js full-screen shader layer above the map (pointer-events off).

### Data sources
| Need | Source |
|---|---|
| Live weather, 7-day forecast | Open-Meteo forecast API (multi-coordinate batch for 38 districts) |
| Search / coordinates | Open-Meteo geocoding (country IN) + bundled lists below |
| Tourist places + photos | Bundled curated lists + Wikipedia GeoSearch & page summaries |
| News | Google News RSS search, `"<place> Bihar"` / `"<place> India"`, en-IN |

Bundled data (names only; server geocodes once at startup and caches coordinates to
`data/coords.json`):
- 38 Bihar districts, each with 2–5 curated landmarks tagged `outdoor` / `indoor` /
  `water` / `hill` (e.g. Gaya → Mahabodhi Temple, Nalanda → Nalanda ruins, Rajgir
  glass bridge, West Champaran → Valmiki Tiger Reserve).
- 36 states/UTs, each with ~6–10 well-known tourist destinations, same tags.

### "Best place right now" score
Comfort score 0–100 from current + next 24h: temperature near 18–28 °C, low rain chance,
moderate wind, humidity, and fog/cold-wave penalty. Tags then pick the *kind* of place:
rain or heat → indoor (museums, temples); pleasant → outdoor/hill/water. Each suggestion
shows a one-line reason, e.g. "22 °C and clear — good day for the Rajgir ropeway."

### Server endpoints
- `GET /api/search?q=` → matching districts/states/places with coordinates
- `GET /api/weather?lat=&lon=` → current + hourly + 7-day
- `GET /api/bihar` → all 38 districts with weather + score (cache 10 min)
- `GET /api/state/:name` → that state's destinations with weather + score (cache 10 min)
- `GET /api/places?lat=&lon=` → curated + Wikipedia nearby places with photos (cache 1 day)
- `GET /api/news?q=` → up to 8 headlines: title, source, time, link (cache 15 min)

### Screen
```
┌────────────────────────────────────────────────────────────────┐
│ [ Search Bihar or anywhere in India… ]            12:40  Patna │
│                                                                │
│        3D satellite map, tilted, behind window glass           │ News ▸
│        (raindrops / fog / glare over everything)               │ headline
│                                                                │ headline
│  ┌ 18° Fog ───────────┐                                        │ headline
│  │ feels 16° · hum 88%│        ● Golghar   ● Patna Museum      │
│  └────────────────────┘        (3D pins on the map)            │
│ ─ Best in Bihar right now ─ Rajgir 24° ▸ Gaya 23° ▸ Nalanda …  │
│ ─ Places ─ [photo card] [photo card] [photo card]  (scroll)    │
└────────────────────────────────────────────────────────────────┘
```
- First load: whole-India view, then flies to Bihar and shows the Bihar ranking.
- Clicking a ranked district or a place card flies the camera there.
- Window effect changes when weather changes; a small toggle turns it off for readability.

### Window effect mapping (WMO weather codes)
clear → soft sun glare, slight dust; clouds → dim + drifting shadow; fog/haze (45, 48,
common in Bihar winters) → frosted/blurred glass with breath fog in corners; drizzle/rain
→ drops that slide and leave trails; thunderstorm → rain + lightning flashes; snow → flakes
+ frost at edges; night (`is_day=0`) → darker glass, map dimmed.

## My calls (please check)
- Name "Khidki" (Hindi for window) — easy to change.
- No database: caching in memory is enough; a DB would add setup without adding value.
- English only.

## Left to the builder
File layout, exact shader look, animation timings, colours/typography (dark, cinematic).
