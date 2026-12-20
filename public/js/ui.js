const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function sky(code) {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
  if (code >= 95) return 'Thunderstorm';
  return 'Mixed';
}
const DAY = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' });

export function renderWeather(place, w) {
  const c = w.current;
  const hours = w.hourly.filter((_, i) => i % 3 === 0).slice(0, 8)
    .map((h) => `<div>${esc(h.time.slice(11, 16))}<b>${Math.round(h.temp)}°</b></div>`).join('');
  const days = w.daily.map((d) => `<div><span>${esc(DAY.format(new Date(d.date + 'T12:00:00+05:30')))}</span><span>${esc(sky(d.code))}</span><span>${Math.round(d.max)}° / ${Math.round(d.min)}°</span></div>`).join('');
  $('weather').innerHTML = `
    <div class="w-place">${esc(place.name)}${place.state && place.state !== place.name ? ', ' + esc(place.state) : ''}</div>
    <div class="w-temp">${Math.round(c.temp)}°</div>
    <div class="w-sky">${esc(sky(c.code))}${c.isDay ? '' : ' night'}</div>
    <div class="w-facts">
      <span>Feels like<b>${Math.round(c.apparent)}°</b></span>
      <span>Humidity<b>${c.humidity}%</b></span>
      <span>Wind<b>${Math.round(c.wind)} km/h</b></span>
      <span>Rain, next 24h<b>${c.precipProb}%</b></span>
    </div>
    <div class="w-hours">${hours}</div>
    <div class="w-days">${days}</div>`;
}

const scoreColor = (s) => (s >= 75 ? '#9be7a1' : s >= 50 ? '#ffc87a' : '#ff8a7a');

export function renderRanking(title, items, onClick) {
  $('rankTitle').textContent = title;
  const el = $('ranking');
  el.innerHTML = '';
  if (!items.length) { el.innerHTML = '<span class="muted">No places to rank.</span>'; return; }
  for (const it of items) {
    const b = document.createElement('button');
    b.className = 'rank';
    b.innerHTML = `<span class="score" style="background:${scoreColor(it.score)}">${it.score}</span>
      <span><div class="r-name">${esc(it.name)} · ${it.temp}°</div><div class="r-why">${esc(it.reason)}</div></span>`;
    b.title = it.reason;
    b.addEventListener('click', () => onClick(it));
    el.append(b);
  }
}

// kind = 'indoor' | 'outdoor' from the current weather; matching places get a "good now" badge.
export function renderPlaces(items, kind, onClick) {
  const el = $('places');
  el.innerHTML = '';
  if (!items.length) { el.innerHTML = '<span class="muted">No well-known places found nearby.</span>'; return; }
  for (const p of items) {
    const good = p.tag !== 'nearby' && (kind === 'indoor' ? p.tag === 'indoor' : p.tag !== 'indoor');
    const c = document.createElement('button');
    c.className = 'card' + (good ? ' good' : '');
    if (p.image) c.style.backgroundImage = `url("${p.image.replace(/"/g, '%22')}")`;
    c.title = p.extract || p.name;
    c.innerHTML = `<span class="tag">${good ? 'Good now' : esc(p.tag)}</span>
      <span class="c-text"><div class="c-name">${esc(p.name)}</div><div class="c-meta">${p.km} km away</div></span>`;
    c.addEventListener('click', () => onClick(p));
    el.append(c);
  }
}

const AGO = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
function ago(iso) {
  if (!iso) return '';
  const h = Math.round((new Date(iso) - Date.now()) / 3600000);
  return Math.abs(h) < 24 ? AGO.format(h, 'hour') : AGO.format(Math.round(h / 24), 'day');
}

export function renderNews(items) {
  const el = $('newsList');
  if (items === null) { el.innerHTML = '<p class="muted">News unavailable right now.</p>'; return; }
  if (!items.length) { el.innerHTML = '<p class="muted">No recent news for this place.</p>'; return; }
  el.innerHTML = items.map((n) => `<a href="${esc(n.link)}" target="_blank" rel="noopener">
    <div class="n-title">${esc(n.title)}</div><div class="n-meta">${esc(n.source)} · ${esc(ago(n.time))}</div></a>`).join('');
}

export function setLoading(id, text) { $(id).innerHTML = `<p class="muted">${esc(text)}</p>`; }

let toastTimer;
export function showMessage(text) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}
