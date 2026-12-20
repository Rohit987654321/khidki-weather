import test from 'node:test';
import assert from 'node:assert/strict';
import { toCurrent, summarize, forecastUrl, batchUrl } from '../shared/forecast.js';
import { rankAll } from '../shared/rank.js';

const hours = Array.from({ length: 16 }, (_, i) => `2026-12-20T${String(8 + i).padStart(2, '0')}:00`);
const json = {
  current: { time: '2026-12-20T09:15', temperature_2m: 14.2, apparent_temperature: 12.9, relative_humidity_2m: 91, wind_speed_10m: 4.1, weather_code: 45, is_day: 1 },
  hourly: {
    time: hours,
    //                       08  09  10  11 ... 20  21 (13h after 09:00 = 22:00 at index 14)
    precipitation_probability: [99, 10, 30, 20, 0, 0, 0, 0, 0, 0, 0, 0, 40, 0, 95, 0],
    temperature_2m: hours.map(() => 15),
    weather_code: hours.map(() => 45),
  },
  daily: { time: ['2026-12-20'], weather_code: [45], temperature_2m_max: [20], temperature_2m_min: [9], sunrise: ['2026-12-20T06:30'], sunset: ['2026-12-20T17:05'] },
};

test('toCurrent maps Open-Meteo fields; rain chance is the max over the next 12 hours', () => {
  assert.deepEqual(toCurrent(json), { temp: 14.2, apparent: 12.9, humidity: 91, wind: 4.1, code: 45, isDay: true, precipProb: 40 });
});

test('toCurrent copes with missing hourly data', () => {
  assert.equal(toCurrent({ current: json.current }).precipProb, 0);
});

test('summarize adds the indoor/outdoor call the server ranks with', () => {
  const s = summarize(json);
  assert.equal(s.kind, 'outdoor');
  assert.equal(summarize({ ...json, current: { ...json.current, temperature_2m: 2, apparent_temperature: 0, weather_code: 73 } }).kind, 'indoor');
  assert.equal(s.daily.length, 1);
  assert.equal(s.hourly[0].time, '2026-12-20T09:00');
});

test('Open-Meteo addresses: one place, and many places in one request', () => {
  const one = new URL(forecastUrl(25.6123, 85.1456));
  assert.equal(one.host, 'api.open-meteo.com');
  assert.equal(one.searchParams.get('latitude'), '25.61');
  assert.equal(one.searchParams.get('timezone'), 'Asia/Kolkata');
  assert.match(one.searchParams.get('daily'), /temperature_2m_max/);
  const many = new URL(batchUrl([{ lat: 25.6, lon: 85.1 }, { lat: 24.79, lon: 85 }]));
  assert.equal(many.searchParams.get('latitude'), '25.6,24.79');
  assert.equal(many.searchParams.get('longitude'), '85.1,85');
});

test('rankAll ranks entries best first using one weather reading each', () => {
  const nice = { temp: 23, apparent: 23, humidity: 50, wind: 5, precipProb: 0, code: 0, isDay: true };
  const foggy = { ...nice, code: 45 };
  const out = rankAll([{ name: 'A', lat: 1, lon: 1, landmarks: ['outdoor:X'] }, { name: 'B', lat: 2, lon: 2, landmarks: ['outdoor:Y'] }], [foggy, nice]);
  assert.deepEqual(out.map((r) => r.name), ['B', 'A']);
});
