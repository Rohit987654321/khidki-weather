async function get(path) {
  const res = await fetch(path);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}
const qs = (o) => new URLSearchParams(o).toString();

export const api = {
  search: (q) => get(`/api/search?${qs({ q })}`),
  weather: (lat, lon) => get(`/api/weather?${qs({ lat, lon })}`),
  bihar: () => get('/api/bihar'),
  state: (name) => get(`/api/state/${encodeURIComponent(name)}`),
  places: (lat, lon) => get(`/api/places?${qs({ lat, lon })}`),
  news: (q) => get(`/api/news?${qs({ q })}`),
};
