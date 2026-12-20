import express from 'express';
import { fileURLToPath } from 'node:url';
import { BIHAR } from '../data/bihar.js';
import { parsePlace } from '../shared/parse.js';
import { resolveAll, coordsOf, search, findState } from './geocode.js';
import { route as wrap, latLon, bad } from './route.js';
import { getPlaces } from './places.js';
import { getNews } from './news.js';

const PORT = process.env.PORT || 3000;
const app = express();
const ready = resolveAll().then((c) => console.log(`[startup] ${Object.values(c).filter(Boolean).length} places located`));

app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
// Map and 3D libraries are served locally so the demo does not depend on a CDN.
app.use('/vendor/maplibre', express.static(fileURLToPath(new URL('../node_modules/maplibre-gl/dist', import.meta.url))));
// Scoring, ranking and forecast parsing run in the browser too.
app.use('/shared', express.static(fileURLToPath(new URL('../shared', import.meta.url))));
app.use('/vendor/three', express.static(fileURLToPath(new URL('../node_modules/three/build', import.meta.url))));

const route = (fn) => wrap(ready, fn);

// Places to rank, with coordinates. The browser fetches their weather from Open-Meteo itself:
// hosted servers share an IP address, which Open-Meteo's free limit blocks (HTTP 429).
const located = (entries) => entries.filter((e) => e.lat != null);

const biharEntries = () => located(BIHAR.map((d) => ({ name: d.district, ...coordsOf(`geo:${d.district}`), landmarks: d.landmarks })));

const stateEntries = (s) => located(s.places.map((p) => ({ name: parsePlace(p).name, ...coordsOf(`wiki:${parsePlace(p).wiki}`), landmarks: [p] })));

app.get('/api/search', route((req) => search(String(req.query.q ?? ''))));
app.get('/api/bihar', route(() => biharEntries()));
app.get('/api/state/:name', route(async (req) => {
  const s = findState(req.params.name);
  if (!s) throw Object.assign(new Error('Unknown state'), { status: 404 });
  const center = coordsOf(`wiki:${s.capital}`);
  return { state: s.state, center, entries: s.state === 'Bihar' ? biharEntries() : stateEntries(s) };
}));
app.get('/api/places', route((req) => { const { lat, lon } = latLon(req.query); return getPlaces(lat, lon); }));
app.get('/api/news', route((req) => {
  const q = String(req.query.q ?? '').trim();
  if (!q) throw bad('q is required');
  return getNews(q);
}));

app.listen(PORT, () => console.log(`Khidki running at http://localhost:${PORT}`));
