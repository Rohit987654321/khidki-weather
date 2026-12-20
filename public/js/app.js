import { api } from './api.js';
import { initMap, flyToPlace, setPins, setTimeOfDay } from './map.js';
import { initGlass } from './glass.js';
import { fxFor, fxPreset, neutralFx } from './fx.js';
import { renderWeather, renderRanking, renderPlaces, renderNews, setLoading, showMessage } from './ui.js';

const map = initMap('map');
window.khidkiMap = map; // handy for debugging in the browser console
const BIHAR_VIEW = { lat: 25.7, lon: 85.6, zoom: 6.9, pitch: 48 };
let rankingState = null; // which state's ranking is on screen
let current = 0; // guards against an older search finishing after a newer one

// ---- clock (IST) ----
const clock = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
const tick = () => { document.getElementById('time').textContent = clock.format(new Date()); };
tick(); setInterval(tick, 15000);

// ---- loading a place ----
const rankingCache = {}; // state -> ranked items (the server caches too; this avoids repaint flicker)

// Shows the ranking strip for a state and resolves to its items (or [] if unavailable).
async function showRanking(state) {
  if (rankingState === state && rankingCache[state]) return rankingCache[state];
  rankingState = state;
  setLoading('ranking', `Checking the weather across ${state}…`);
  try {
    const items = rankingCache[state] ?? (state === 'Bihar' ? await api.bihar() : (await api.state(state)).items);
    rankingCache[state] = items;
    if (rankingState === state) {
      renderRanking(`Best in ${state} right now`, items, (it) => select({ type: 'place', name: it.name, state, lat: it.lat, lon: it.lon }));
    }
    return items;
  } catch (e) {
    if (rankingState === state) setLoading('ranking', 'Ranking unavailable right now.');
    return [];
  }
}

async function select(item) {
  const id = ++current;
  document.getElementById('here').textContent = item.name;
  const isState = item.type === 'state';
  flyToPlace(map, isState ? (item.state === 'Bihar' ? BIHAR_VIEW : { lat: item.lat, lon: item.lon, zoom: 6.4, pitch: 50 }) : { lat: item.lat, lon: item.lon });
  const ranking = item.state ? showRanking(item.state) : Promise.resolve([]);
  const fly = (p) => flyToPlace(map, { lat: p.lat, lon: p.lon, zoom: 14.5, pitch: 66 });
  if (isState) {
    // Whole-state view: pin the best places to visit, not the landmarks of the capital.
    ranking.then((items) => {
      if (id === current) setPins(map, items.slice(0, 8), (it) => select({ type: 'place', name: it.name, state: item.state, lat: it.lat, lon: it.lon }));
    });
  }

  setLoading('newsList', 'Loading news…');
  setLoading('places', 'Finding places nearby…');
  const where = isState ? item.state : `${item.name} ${item.state ?? ''}`.trim();

  // Each panel draws as soon as its own data arrives, so a slow service never holds up the weather.
  const live = () => id === current;
  const weatherP = api.weather(item.lat, item.lon);
  const placesP = api.places(item.lat, item.lon);

  weatherP.then((w) => {
    if (!live()) return;
    const c = w.current;
    renderWeather(isState && item.capital ? { name: item.capital, state: item.state } : item, w);
    setTimeOfDay(map, c.isDay);
    onWeather(c);
  }, () => {
    if (!live()) return;
    setLoading('weather', 'Weather unavailable right now.');
    onWeather(null);
  });

  placesP.then(async (places) => {
    // "Good now" badges need today's indoor/outdoor call; wait briefly for the weather, never fail on it.
    const w = await weatherP.catch(() => null);
    if (!live()) return;
    const kind = w?.kind ?? 'outdoor';
    renderPlaces(places, kind, fly);
    if (!isState) setPins(map, places.filter((p) => p.tag !== 'nearby').slice(0, 8), fly);
  }, () => { if (live()) setLoading('places', 'Places unavailable right now.'); });

  placeNews(where).then((news) => { if (live()) renderNews(news); }, () => { if (live()) renderNews(null); });
}

// News about weather, travel and events first; plain place news if that is too thin.
async function placeNews(where) {
  const focused = await api.news(`${where} (weather OR tourism OR travel OR festival OR temple OR fog OR rain)`);
  if (focused.length >= 3) return focused;
  const plain = await api.news(where);
  return plain.length > focused.length ? plain : focused;
}

// ---- window glass ----
// ?fx=rain|drizzle|storm|fog|fognight|snow|clear|cloudy|night forces an effect for demos.
let glass = null;
try { glass = initGlass(document.getElementById('glass')); } catch (e) { console.warn('Window effect unavailable:', e.message); }
const forced = fxPreset(new URLSearchParams(location.search).get('fx'));
if (glass && forced) glass.set(forced);
const istHour = () => Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date())) % 24;
// c = current weather, or null when it could not be loaded.
function onWeather(c) {
  if (!glass || forced) return;
  glass.set(c ? fxFor({ code: c.code, isDay: c.isDay, humidity: c.humidity }) : neutralFx(istHour()));
}
const fxBtn = document.getElementById('fxToggle');
if (!glass) fxBtn.hidden = true;
fxBtn.addEventListener('click', () => {
  const on = fxBtn.getAttribute('aria-pressed') !== 'true';
  fxBtn.setAttribute('aria-pressed', String(on));
  fxBtn.textContent = on ? 'Window on' : 'Window off';
  glass?.setEnabled(on);
});

// ---- search ----
const q = document.getElementById('q');
const list = document.getElementById('suggest');
let results = [];
let active = -1;
let debounce;

function drawSuggestions() {
  list.innerHTML = '';
  results.forEach((r, i) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(i === active));
    const where = r.type === 'state' ? 'state' : [r.district, r.state].filter(Boolean).filter((x) => x !== r.name).join(', ');
    li.innerHTML = '<span></span><span class="kind"></span>';
    li.children[0].textContent = r.name;
    li.children[1].textContent = where || r.type;
    li.addEventListener('mousedown', (e) => { e.preventDefault(); choose(r); });
    list.append(li);
  });
  list.hidden = results.length === 0;
}

function choose(r) {
  list.hidden = true;
  q.value = r.name;
  q.blur();
  select(r);
}

// Resolves to a list of places, or null when the search service is down.
async function lookup(text) {
  try { return await api.search(text); } catch { return null; }
}

q.addEventListener('input', () => {
  clearTimeout(debounce);
  const text = q.value.trim();
  if (text.length < 2) { results = []; drawSuggestions(); return; }
  debounce = setTimeout(async () => {
    const r = await lookup(text);
    // Skip if the text changed or the user already picked a place (focus left the box).
    if (q.value.trim() !== text || document.activeElement !== q) return;
    results = r ?? []; active = -1; drawSuggestions();
  }, 250);
});

q.addEventListener('keydown', async (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!results.length) return;
    e.preventDefault();
    active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
    drawSuggestions();
  } else if (e.key === 'Escape') {
    list.hidden = true;
  } else if (e.key === 'Enter') {
    e.preventDefault();
    clearTimeout(debounce);
    const text = q.value.trim();
    if (!text) return;
    const r = active >= 0 ? results : await lookup(text);
    list.hidden = true;
    if (r === null) { showMessage('Search is unavailable right now. Please try again in a moment.'); return; }
    const pick = r[Math.max(active, 0)];
    if (pick) choose(pick); else showMessage(`No place found in India for “${text}”.`);
  }
});
q.addEventListener('blur', () => { list.hidden = true; });

// ---- news panel toggle ----
document.getElementById('newsToggle').addEventListener('click', (e) => {
  const panel = document.getElementById('news');
  panel.classList.toggle('closed');
  e.currentTarget.setAttribute('aria-expanded', String(!panel.classList.contains('closed')));
});

// ---- first load: India from above, then fly down to Bihar ----
// Don't wait for map 'load' (it waits for every terrain tile); a flight can start before that.
setTimeout(() => select({ type: 'state', name: 'Bihar', state: 'Bihar', capital: 'Patna', lat: 25.594, lon: 85.137 }), 1500);
