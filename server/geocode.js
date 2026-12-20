import { readFile, writeFile } from 'node:fs/promises';
import { fetchJson } from './http.js';
import { BIHAR } from '../data/bihar.js';
import { STATES } from '../data/states.js';
import { parsePlace } from '../shared/parse.js';

const FILE = new URL('../data/coords.json', import.meta.url);
const WIKI = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2';
let coords = {};

export const coordsOf = (key) => coords[key];

async function geocodeName(name, state) {
  const j = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&countryCode=IN&language=en`, 25000);
  const hits = j.results ?? [];
  const best = hits.find((h) => h.admin1 === state) ?? (state ? null : hits[0]);
  return best ? { lat: best.latitude, lon: best.longitude } : null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One retry after a pause if Wikimedia rate-limits us (HTTP 429).
async function politeJson(url) {
  try { return await fetchJson(url, 25000); }
  catch (e) {
    if (!String(e.message).startsWith('429')) throw e;
    await sleep(5000);
    return fetchJson(url, 25000);
  }
}

// Returns { found: {title: {lat, lon}}, answered: Set of titles Wikipedia actually answered for }.
async function wikiCoords(titles) {
  const found = {};
  const answered = new Set();
  for (let i = 0; i < titles.length; i += 50) {
    const chunk = titles.slice(i, i + 50);
    if (i) await sleep(1000);
    try {
      Object.assign(found, await wikiChunk(chunk));
      chunk.forEach((t) => answered.add(t));
    } catch (e) { console.warn(`[geocode] Wikipedia batch ${i / 50 + 1}: ${e.message}`); }
  }
  return { found, answered };
}

async function wikiChunk(chunk) {
  const found = {};
  const j = await politeJson(`${WIKI}&action=query&redirects=1&prop=coordinates|pageprops&ppprop=wikibase_item|disambiguation&colimit=max&titles=${encodeURIComponent(chunk.join('|'))}`);
  const back = {}; // final title -> original title
  for (const t of chunk) back[t] = t;
  for (const n of j.query?.normalized ?? []) back[n.to] = back[n.from] ?? n.from;
  for (const r of j.query?.redirects ?? []) back[r.to] = back[r.from] ?? r.from;
  const viaWikidata = {}; // Q-id -> original title, for pages whose coordinates live only in Wikidata
  for (const p of j.query?.pages ?? []) {
    const original = back[p.title] ?? p.title;
    const c = p.coordinates?.[0];
    if (c) found[original] = { lat: c.lat, lon: c.lon };
    else if (p.pageprops?.wikibase_item && !('disambiguation' in p.pageprops)) viaWikidata[p.pageprops.wikibase_item] = original;
  }
  Object.assign(found, await wikidataCoords(viaWikidata));
  return found;
}

async function wikidataCoords(idToTitle) {
  const ids = Object.keys(idToTitle);
  if (!ids.length) return {};
  const j = await politeJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${ids.join('|')}`);
  const found = {};
  for (const [id, e] of Object.entries(j.entities ?? {})) {
    const v = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
    if (v) found[idToTitle[id]] = { lat: v.latitude, lon: v.longitude };
  }
  return found;
}

export function allWikiTitles() {
  const t = new Set();
  for (const d of BIHAR) d.landmarks.forEach((l) => t.add(parsePlace(l).wiki));
  for (const s of STATES) { t.add(s.capital); s.places.forEach((p) => t.add(parsePlace(p).wiki)); }
  return [...t];
}

// Resolve coordinates for every bundled name once; cached in data/coords.json.
// A name the services answered "not found" for is saved as null, so later starts skip it.
// A name that failed because of a network error is left out, so it is retried next start.
export async function resolveAll(file = FILE) {
  try { coords = JSON.parse(await readFile(file, 'utf8')); } catch { coords = {}; }
  const known = (key) => key in coords;
  const missingHq = BIHAR.filter((d) => !known(`geo:${d.district}`));
  const hqAnswered = new Set();
  for (let i = 0; i < missingHq.length; i += 3) {
    await Promise.all(missingHq.slice(i, i + 3).map(async (d) => {
      try {
        const c = await geocodeName(d.hq, 'Bihar');
        hqAnswered.add(d.district);
        if (c) coords[`geo:${d.district}`] = c;
      } catch (e) { console.warn(`[geocode] ${d.district}: ${e.message}`); }
    }));
  }
  const hqLeft = missingHq.filter((d) => !coords[`geo:${d.district}`]);
  if (hqLeft.length) {
    const { found, answered } = await wikiCoords(hqLeft.map((d) => d.hq));
    for (const d of hqLeft) {
      if (found[d.hq]) coords[`geo:${d.district}`] = found[d.hq];
      else {
        console.warn(`[geocode] no location for district ${d.district} (${d.hq})`);
        if (hqAnswered.has(d.district) && answered.has(d.hq)) coords[`geo:${d.district}`] = null;
      }
    }
  }
  const missingWiki = allWikiTitles().filter((t) => !known(`wiki:${t}`));
  if (missingWiki.length) {
    const { found, answered } = await wikiCoords(missingWiki);
    for (const t of missingWiki) {
      if (found[t]) coords[`wiki:${t}`] = found[t];
      else if (answered.has(t)) { coords[`wiki:${t}`] = null; console.warn(`[geocode] no Wikipedia coordinates for "${t}"`); }
    }
  }
  try { await writeFile(file, JSON.stringify(coords, null, 1)); }
  catch (e) { console.warn(`[geocode] could not save ${file}: ${e.message}`); }
  return coords;
}

// Free-text search: states, Bihar districts, then any Indian place from Open-Meteo.
export async function search(q) {
  const ql = q.toLowerCase().trim();
  if (!ql) return [];
  const out = [];
  for (const s of STATES) {
    const c = coords[`wiki:${s.capital}`];
    if (c && s.state.toLowerCase().startsWith(ql)) out.push({ type: 'state', name: s.state, state: s.state, capital: parsePlace(`x:${s.capital}`).name, ...c });
  }
  for (const d of BIHAR) {
    const c = coords[`geo:${d.district}`];
    if (c && d.district.toLowerCase().startsWith(ql)) out.push({ type: 'district', name: d.district, state: 'Bihar', ...c });
  }
  if (ql.length >= 2) {
    try {
      const j = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=8&countryCode=IN&language=en`);
      for (const h of j.results ?? []) {
        if (out.some((o) => o.name.toLowerCase() === h.name.toLowerCase())) continue;
        out.push({ type: 'place', name: h.name, state: h.admin1 ?? '', district: h.admin2 ?? '', lat: h.latitude, lon: h.longitude });
      }
    } catch (e) {
      console.warn(`[search] ${e.message}`);
      // Say the search is down rather than pretending the place does not exist.
      if (!out.length) throw Object.assign(new Error('Search is unavailable right now'), { status: 502 });
    }
  }
  return out.slice(0, 8);
}

// 'Kerala', 'kerala' or Open-Meteo's 'National Capital Territory of Delhi' -> the state entry.
export function findState(name) {
  const n = String(name).toLowerCase().trim();
  if (!n) return undefined;
  return STATES.find((s) => s.state.toLowerCase() === n)
    ?? STATES.find((s) => n.includes(s.state.toLowerCase()) || s.state.toLowerCase().includes(n));
}
