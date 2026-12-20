import express from 'express';
import { fileURLToPath } from 'node:url';
import { BIHAR } from '../data/bihar.js';
import { STATES } from '../data/states.js';
import { parsePlace } from '../data/parse.js';
import { resolveAll, coordsOf, search } from './geocode.js';
import { getWeather, getWeatherBatch } from './weather.js';
import { getPlaces } from './places.js';
import { getNews } from './news.js';
import { rankEntry } from './rank.js';
import { ttlCache } from './cache.js';

const PORT = process.env.PORT || 3000;
const app = express();
const ready = resolveAll().then((c) => console.log(`[startup] ${Object.values(c).filter(Boolean).length} places located`));

app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
// Map and 3D libraries are served locally so the demo does not depend on a CDN.
app.use('/vendor/maplibre', express.static(fileURLToPath(new URL('../node_modules/maplibre-gl/dist', import.meta.url))));
app.use('/vendor/three', express.static(fileURLToPath(new URL('../node_modules/three/build', import.meta.url))));

const route = (fn) => async (req, res) => {
  try { await ready; res.json(await fn(req)); }
  catch (e) { console.warn(`[${req.path}] ${e.message}`); res.status(e.status ?? 502).json({ error: e.message }); }
};
const bad = (msg) => Object.assign(new Error(msg), { status: 400 });
function latLon(q) {
  const lat = Number(q.lat), lon = Number(q.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw bad('lat and lon are required numbers');
  return { lat, lon };
}

async function rank(entries) {
  const located = entries.filter((e) => e.lat != null);
  const weather = await getWeatherBatch(located);
  return located.map((e, i) => rankEntry(e, weather[i])).sort((a, b) => b.score - a.score);
}

const biharRanking = ttlCache(() => rank(BIHAR.map((d) => ({
  name: d.district, ...coordsOf(`geo:${d.district}`), landmarks: d.landmarks,
}))), 10 * 60 * 1000);

const stateRanking = ttlCache((s) => rank(s.places.map((p) => ({
  name: parsePlace(p).name, ...coordsOf(`wiki:${parsePlace(p).wiki}`), landmarks: [p],
}))), 10 * 60 * 1000);

export function findState(name) {
  const n = String(name).toLowerCase().trim();
  return STATES.find((s) => s.state.toLowerCase() === n)
    ?? STATES.find((s) => n && (n.includes(s.state.toLowerCase()) || s.state.toLowerCase().includes(n)));
}

app.get('/api/search', route((req) => search(String(req.query.q ?? ''))));
app.get('/api/weather', route((req) => { const { lat, lon } = latLon(req.query); return getWeather(lat, lon); }));
app.get('/api/bihar', route(() => biharRanking('bihar')));
app.get('/api/state/:name', route(async (req) => {
  const s = findState(req.params.name);
  if (!s) throw Object.assign(new Error('Unknown state'), { status: 404 });
  const center = coordsOf(`wiki:${s.capital}`);
  const items = s.state === 'Bihar' ? await biharRanking('bihar') : await stateRanking(s.state, s);
  return { state: s.state, center, items };
}));
app.get('/api/places', route((req) => { const { lat, lon } = latLon(req.query); return getPlaces(lat, lon); }));
app.get('/api/news', route((req) => {
  const q = String(req.query.q ?? '').trim();
  if (!q) throw bad('q is required');
  return getNews(q);
}));

app.listen(PORT, () => console.log(`Khidki running at http://localhost:${PORT}`));
