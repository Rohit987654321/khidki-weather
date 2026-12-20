import test from 'node:test';
import assert from 'node:assert/strict';
import { toCurrent } from '../server/weather.js';

const json = {
  current: { time: '2026-12-20T09:15', temperature_2m: 14.2, apparent_temperature: 12.9, relative_humidity_2m: 91, wind_speed_10m: 4.1, weather_code: 45, is_day: 1 },
  hourly: { time: ['2026-12-20T08:00', '2026-12-20T09:00', '2026-12-20T10:00', '2026-12-21T12:00'], precipitation_probability: [99, 10, 30, 80] },
};

test('toCurrent maps Open-Meteo fields and takes max rain chance from current hour on', () => {
  assert.deepEqual(toCurrent(json), { temp: 14.2, apparent: 12.9, humidity: 91, wind: 4.1, code: 45, isDay: true, precipProb: 80 });
});

test('toCurrent copes with missing hourly data', () => {
  assert.equal(toCurrent({ current: json.current }).precipProb, 0);
});
