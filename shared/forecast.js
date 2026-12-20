// Open-Meteo forecast addresses and parsing. Shared by the browser (which fetches the weather,
// so each visitor uses their own quota) and the tests. Pure: no fetching here.
import { placeKindFor } from './score.js';

const BASE = 'https://api.open-meteo.com/v1/forecast';
const CURRENT = 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day';
const r2 = (n) => Math.round(n * 100) / 100;

export const forecastUrl = (lat, lon) => `${BASE}?latitude=${r2(lat)}&longitude=${r2(lon)}&current=${CURRENT}`
  + '&hourly=precipitation_probability,temperature_2m,weather_code'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=Asia%2FKolkata&forecast_days=7';

// Current weather for up to ~50 places in one request.
export const batchUrl = (points) => `${BASE}?latitude=${points.map((p) => r2(p.lat)).join(',')}`
  + `&longitude=${points.map((p) => r2(p.lon)).join(',')}&current=${CURRENT}&hourly=precipitation_probability&timezone=Asia%2FKolkata&forecast_days=2`;

export function toCurrent(json) {
  const c = json.current;
  const times = json.hourly?.time ?? [];
  const probs = json.hourly?.precipitation_probability ?? [];
  const start = times.findIndex((t) => t >= c.time.slice(0, 13));
  const next = start < 0 ? [] : probs.slice(start, start + 12); // the next 12 hours: what matters for going out today
  return {
    temp: c.temperature_2m,
    apparent: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    wind: c.wind_speed_10m,
    code: c.weather_code,
    isDay: c.is_day === 1,
    precipProb: next.length ? Math.max(...next.map((p) => p ?? 0)) : 0,
  };
}

// Full forecast for one place, plus the indoor/outdoor call the rankings use.
export function summarize(j) {
  const now = toCurrent(j);
  const start = Math.max(0, j.hourly.time.findIndex((t) => t >= j.current.time.slice(0, 13)));
  return {
    current: now,
    kind: placeKindFor(now),
    hourly: j.hourly.time.slice(start, start + 24).map((t, i) => ({
      time: t, temp: j.hourly.temperature_2m[start + i], code: j.hourly.weather_code[start + i], rain: j.hourly.precipitation_probability[start + i],
    })),
    daily: j.daily.time.map((date, i) => ({
      date, code: j.daily.weather_code[i], max: j.daily.temperature_2m_max[i], min: j.daily.temperature_2m_min[i],
    })),
    sunrise: j.daily.sunrise[0], sunset: j.daily.sunset[0],
  };
}
