import { fetchJson } from './http.js';
import { ttlCache } from './cache.js';
import { coordsOf } from './geocode.js';
import { BIHAR } from '../data/bihar.js';
import { STATES } from '../data/states.js';
import { parsePlace } from '../shared/parse.js';

const NOISE = /(railway|station|junction|halt|school|college|university|constituency|assembly|block|district|airport|hospital|institute|bank|stadium|road|police|court|office|panchayat|vidhan|lok sabha|ward|bus|company|limited|division|region|metropolitan|crossing|municipal|circle)/i;

export function km(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function curated() {
  const seen = new Map();
  const add = (s) => { const p = parsePlace(s); const c = coordsOf(`wiki:${p.wiki}`); if (c && !seen.has(p.wiki)) seen.set(p.wiki, { ...p, ...c }); };
  BIHAR.forEach((d) => d.landmarks.forEach(add));
  STATES.forEach((s) => s.places.forEach(add));
  return [...seen.values()];
}

const summary = ttlCache(async (title) => {
  const j = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
  return { extract: j.extract ?? '', image: j.thumbnail?.source ?? null, url: j.content_urls?.desktop?.page ?? null };
}, 24 * 60 * 60 * 1000);

// Wikipedia places near a point. Failures are not cached, so a busy Wikipedia is retried next time.
const geosearch = ttlCache(async (lat, lon) => {
  const j = await fetchJson(`https://en.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&list=geosearch&gscoord=${lat}%7C${lon}&gsradius=10000&gslimit=30`);
  return j.query?.geosearch ?? [];
}, 24 * 60 * 60 * 1000);

// Not cached as a whole: its pieces (geosearch, summaries) are, and only when they succeed.
async function places(lat, lon) {
  const here = { lat, lon };
  const near = curated().map((p) => ({ ...p, km: km(here, p) })).filter((p) => p.km <= 60).sort((a, b) => a.km - b.km).slice(0, 6);
  let geo = [];
  try {
    geo = (await geosearch(`${lat.toFixed(2)},${lon.toFixed(2)}`, lat, lon))
      .filter((g) => !NOISE.test(g.title) && !near.some((n) => n.wiki === g.title))
      .map((g) => ({ tag: 'nearby', wiki: g.title, name: g.title.replace(/\s*\(.*\)$/, ''), lat: g.lat, lon: g.lon, km: g.dist / 1000 }));
  } catch (e) { console.warn(`[places] geosearch: ${e.message}`); }
  const list = [...near, ...geo].slice(0, 12);
  const withInfo = await Promise.all(list.map(async (p) => {
    try { return { ...p, ...(await summary(p.wiki)) }; } catch { return { ...p, extract: '', image: null, url: null }; }
  }));
  // Curated first, then places that have a photo.
  return withInfo.sort((a, b) => (a.tag === 'nearby') - (b.tag === 'nearby') || !a.image - !b.image || a.km - b.km)
    .map((p) => ({ ...p, km: Math.round(p.km * 10) / 10 }));
}

export const getPlaces = (lat, lon) => places(+lat.toFixed(3), +lon.toFixed(3));
