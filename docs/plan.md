# Khidki Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local Node site where searching an Indian place flies a 3D satellite map there, a live-weather "window glass" layer sits on top, and panels show ranked best-to-visit places, Wikipedia place cards and recent news.

**Architecture:** Express server (`server/`) wraps Open-Meteo, Wikipedia and Google News RSS behind `/api/*` with an in-memory TTL cache; static frontend (`public/`) uses MapLibre GL for the map and Three.js for the glass shader. Pure logic (scoring, RSS parsing, caching) is unit-tested with `node:test`.

**Tech Stack:** Node 22 (ESM), Express 4, fast-xml-parser, MapLibre GL JS 4 (CDN), Three.js r160 (CDN ESM).

**Spec:** `docs/design.md`

## Global Constraints
- No API keys, no billing; free services only (Open-Meteo, Wikipedia REST/Action API, Google News RSS, Esri World Imagery, AWS Terrarium DEM).
- Run with `npm install` then `npm start` → http://localhost:3000. Tests: `npm test`.
- English only. Name: "Khidki". No database.
- Any upstream failure → that endpoint returns `{ error: string }` with HTTP 502; the UI shows a small "unavailable" line and other panels keep working.
- Wikipedia photos are labelled "Photo: Wikimedia" (not presented as recent).

## Review Focus
1. Search text that matches nothing (e.g. "asdfgh") → "No place found in India" message, camera does not move.
2. Search for a state name ("Kerala") vs a district ("Muzaffarpur") vs a Bihar district → state shows state ranking; district shows district weather + places.
3. Google News / Wikipedia down or slow (>8 s) → fetch timeout, 502, panel shows "unavailable"; map + weather still work.
4. Open-Meteo returns fog code 45/48 at night → glass shows fog + night tint together (not one overriding the other).
5. Startup geocoding misses a name → that entry is skipped with a console warning, not a crash.

---

## File Structure
```
package.json
server/index.js       Express app + routes
server/cache.js       ttlCache(fn, ms)
server/http.js        fetchJson/fetchText with 8 s timeout
server/score.js       comfortScore, placeKindFor, reasonText
server/weather.js     getWeather, getWeatherBatch
server/geocode.js     resolveAll (startup) + search
server/news.js        parseRss, getNews
server/places.js      getPlaces (curated + Wikipedia)
data/bihar.js         38 districts → landmarks [{name, tag}]
data/states.js        36 states/UTs → destinations [{name, tag}]
data/coords.json      generated cache (gitignored)
public/index.html
public/css/style.css
public/js/api.js      thin fetch wrappers
public/js/map.js      initMap, flyToPlace, setPins
public/js/glass.js    initGlass(canvas), setWeather({code, isDay})
public/js/ui.js       render weather card, ranking strip, place cards, news
public/js/app.js      wiring: search → api → map + glass + ui
test/*.test.js
```

### Task 1: Scaffold + scoring logic
**Files:** Create `package.json`, `server/score.js`, `test/score.test.js`
**Produces:** `comfortScore({temp, apparent, humidity, wind, precipProb, code}) -> number 0..100`; `placeKindFor(w) -> 'indoor'|'outdoor'`; `reasonText(placeName, w) -> string`.
- [ ] Step 1: tests — `comfortScore({temp:24,apparent:24,humidity:50,wind:8,precipProb:0,code:0}) >= 85`; same with `temp:42` → `< 40`; with `code:45` (fog) lower than clear by ≥ 15; `precipProb:90` → `placeKindFor` = `'indoor'`; `temp:40` → `'indoor'`; pleasant → `'outdoor'`; `reasonText('Rajgir', {temp:22,code:0})` contains `"22°"` and `"Rajgir"`.
- [ ] Step 2: `npm test` → FAIL (module missing).
- [ ] Step 3: implement. Score starts 100; subtract `|temp−23|*4` outside 18–28; humidity >70 → −(h−70)/2; wind >25 → −(w−25); precipProb → −precipProb*0.4; codes 45/48 → −20; 95–99 → −40; clamp 0..100.
- [ ] Step 4: `npm test` → PASS. Commit.

### Task 2: Cache, HTTP, news parsing
**Files:** `server/cache.js`, `server/http.js`, `server/news.js`, `test/cache.test.js`, `test/news.test.js`
**Produces:** `ttlCache(fn, ms) -> (key, ...args) => Promise`; `fetchJson(url)`, `fetchText(url)` (8 s AbortSignal.timeout, throw on !ok); `parseRss(xml) -> [{title, source, link, time}]` (max 8); `getNews(q)`.
- [ ] Tests: cache calls `fn` once for two calls with same key within ttl, twice after ttl (use ms=20 + sleep 30); `parseRss` on a 2-item fixture returns titles with the " - Source" suffix stripped into `source`; empty `<channel>` → `[]`.
- [ ] Implement; Google News URL: `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`, cache 15 min. PASS. Commit.

### Task 3: Data, geocoding, weather, places, routes
**Files:** `data/bihar.js`, `data/states.js`, `server/geocode.js`, `server/weather.js`, `server/places.js`, `server/index.js`, `test/data.test.js`
**Produces:** endpoints exactly as in spec (`/api/search`, `/api/weather`, `/api/bihar`, `/api/state/:name`, `/api/places`, `/api/news`). Ranking item shape: `{name, lat, lon, temp, code, isDay, score, kind, reason, place}`.
- [ ] Test: `bihar.js` has exactly 38 districts, each ≥2 landmarks with tag in `outdoor|indoor|water|hill`; `states.js` has 36 entries each ≥5 destinations.
- [ ] Geocode via `https://geocoding-api.open-meteo.com/v1/search?name=…&count=5&countryCode=IN`; prefer result whose `admin1` matches state; cache to `data/coords.json`; misses warn and skip.
- [ ] Weather: Open-Meteo forecast with `current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&hourly=precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia/Kolkata&forecast_days=7`; batch = comma-joined lat/lon in one request (chunks of 50).
- [ ] Places: curated landmarks for the district/state + Wikipedia geosearch (`list=geosearch&gsradius=10000&gslimit=10`) then `prop=pageimages|extracts&exintro&explaintext&exsentences=2&pithumbsize=480`.
- [ ] Verify: `npm start`, then `curl localhost:3000/api/bihar | head -c 400` shows 38 ranked items; `/api/news?q=Patna` returns headlines; `/api/search?q=asdfgh` → `[]`. Commit.

### Task 4: Map + UI shell
**Files:** `public/index.html`, `public/css/style.css`, `public/js/api.js`, `public/js/map.js`, `public/js/ui.js`, `public/js/app.js`
**Produces:** `initMap(el) -> map`; `flyToPlace(map, {lat, lon, zoom})` (pitch 60, bearing drift, 4 s); `setPins(map, [{name, lat, lon}])`; ui `renderWeather`, `renderRanking(items, onClick)`, `renderPlaces`, `renderNews`, `showMessage`.
- [ ] Layout per spec sketch; dark cinematic styling; India view on load, then fly to Bihar and show Bihar ranking.
- [ ] Verify in browser: search "Patna" flies + fills all panels; "Kerala" shows state ranking; "asdfgh" shows message. Commit.

### Task 5: Window glass effect
**Files:** `public/js/glass.js`, modify `public/js/app.js`
**Produces:** `initGlass(canvas)`, `setWeather({code, isDay})`, `setEnabled(bool)`.
- [ ] Full-screen Three.js plane with fragment shader: uniforms `uRain`, `uFog`, `uSnow`, `uSun`, `uNight`, `uFlash`, `uTime`; rain = sliding drops with trails (refraction offset of a blurred copy isn't available over a DOM map, so drops are drawn as lit highlights + dark rims); fog = noise frost + vignette; mapping per spec table; layers combine (fog + night).
- [ ] Toggle button "Window on/off". Verify each mode via `?fx=rain|fog|snow|storm|clear|night` debug param. Commit.

### Task 6: Polish + README
- [ ] Loading states, error lines, attribution (Esri, OpenStreetMap, Open-Meteo, Wikipedia, Google News), README with run steps. Final run-through of Review Focus list. Commit.
