# Khidki — Bihar & India, through the window

A live-weather website that feels like looking out of a window. Search any place in
India and the camera flies across a 3D satellite map to it, while the "glass" in front
shows the real weather there right now: raindrops running down the pane, fog and haze,
snow, sun glare, lightning, and a darker pane at night.

Built as a project to show how AI can be used to design and build a full website.

## Run it

Needs Node.js 18 or newer.

```bash
npm install
npm start
```

Open http://localhost:3000

Run the tests with `npm test`.

## What it does

- **3D fly-in**: satellite imagery with real terrain; every search flies and tilts the camera to the place, then slowly drifts.
- **Window effect**: a WebGL shader over the map, driven by the live weather code.
- **Best in Bihar right now**: live weather for all 38 districts, ranked by a comfort score
  (temperature, humidity, wind, rain chance over the next 12 hours, fog), each with a suggested landmark. Rainy or
  very hot/cold weather suggests indoor places (museums, temples); pleasant weather suggests outdoor ones.
- **Every state and UT**: search a state (e.g. "Kerala") to rank its best-known destinations the same way.
  Search any district or town to see its weather, places nearby and its state's ranking.
- **Places to see**: curated landmarks plus Wikipedia places nearby, with photos (Wikimedia, not recent photos).
- **Recent news**: headlines for the place from Google News.

### Demo the window effect

Add `?fx=` to the address to force an effect, whatever the real weather is:

`?fx=rain` · `?fx=drizzle` · `?fx=storm` · `?fx=fog` · `?fx=fognight` · `?fx=snow` · `?fx=clear` · `?fx=cloudy` · `?fx=night`

The **Window on/off** button at the top right hides the effect.

## How it is built

```
server/          Node + Express API (no database; results are cached in memory)
  index.js       routes: /api/search, /api/bihar, /api/state/:name, /api/places, /api/news, /health
  geocode.js     finds coordinates for all bundled places once (saved in data/coords.json); search
  places.js      curated + Wikipedia nearby places with photos
  news.js        Google News RSS parsing
shared/          pure code used by both the server and the browser
  score.js       comfort score and "indoor or outdoor today?"
  rank.js        ranks places best-first
  forecast.js    Open-Meteo addresses and parsing
data/            38 Bihar districts and 36 states/UTs with tagged tourist places
public/          the website: MapLibre GL map, Three.js glass shader, plain HTML/CSS/JS
test/            unit tests (node:test)
docs/            design and plan
```

The weather is fetched from Open-Meteo by each visitor's browser, not by the server: hosted servers
share an IP address, and Open-Meteo's free limit blocks shared addresses.

No API keys are needed. Data and imagery: Open-Meteo (weather, geocoding), Wikipedia and Wikidata
(places, photos, coordinates), Google News (headlines), Esri World Imagery (satellite), Mapzen/AWS
Terrarium (terrain).

## Notes

- The first start finds coordinates for every bundled place and saves them to `data/coords.json`.
  That file is included, so normal starts are instant. Delete it to rebuild it (takes about 2 minutes).
- If a news, photo or weather service is down, only that panel says "unavailable"; the rest keeps working.
- A real graphics card gives the smoothest 3D; on slow machines, turn the window effect off.

## Put it online (Render, free)

The repo includes `render.yaml`. Open
https://render.com/deploy?repo=https://github.com/Rohit987654321/khidki-weather
sign in with GitHub, and click **Deploy**. Render gives you a public `https://….onrender.com` address and
redeploys on every push to `main`. On the free plan the site sleeps after 15 minutes without visitors;
the next visit takes about a minute to wake it.
