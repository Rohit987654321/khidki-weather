// Express handler wrapper: waits for startup, sends JSON, maps errors to HTTP codes
// (400 bad input, 404 unknown, 502 an outside service failed).
export const route = (ready, fn) => async (req, res) => {
  try { await ready; res.json(await fn(req)); }
  catch (e) { console.warn(`[${req.path}] ${e.message}`); res.status(e.status ?? 502).json({ error: e.message }); }
};

export const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

export function latLon(q) {
  const lat = Number(q.lat), lon = Number(q.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw bad('lat and lon are required numbers');
  return { lat, lon };
}
