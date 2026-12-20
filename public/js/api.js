import { forecastUrl, batchUrl, toCurrent, summarize } from '/shared/forecast.js';
import { rankAll } from '/shared/rank.js';

async function get(path) {
  const res = await fetch(path);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || body.reason || `Request failed (${res.status})`);
  return body;
}
const qs = (o) => new URLSearchParams(o).toString();

// Weather comes straight from Open-Meteo in the visitor's browser (each visitor has their own quota).
async function rank(entries) {
  const weathers = [];
  for (let i = 0; i < entries.length; i += 50) {
    const j = await get(batchUrl(entries.slice(i, i + 50)));
    weathers.push(...[].concat(j).map(toCurrent));
  }
  return rankAll(entries, weathers);
}

export const api = {
  search: (q) => get(`/api/search?${qs({ q })}`),
  weather: async (lat, lon) => summarize(await get(forecastUrl(lat, lon))),
  bihar: async () => rank(await get('/api/bihar')),
  state: async (name) => {
    const s = await get(`/api/state/${encodeURIComponent(name)}`);
    return { ...s, items: await rank(s.entries) };
  },
  places: (lat, lon) => get(`/api/places?${qs({ lat, lon })}`),
  news: (q) => get(`/api/news?${qs({ q })}`),
};
