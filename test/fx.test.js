import test from 'node:test';
import assert from 'node:assert/strict';
import { fxFor, fxPreset, neutralFx } from '../public/js/fx.js';

test('fog at night keeps both fog and night', () => {
  const f = fxFor({ code: 45, isDay: false });
  assert.equal(f.fog, 1);
  assert.equal(f.night, 1);
});
test('clear day is sunny, clear night is not', () => {
  assert.equal(fxFor({ code: 0, isDay: true }).sun, 1);
  assert.equal(fxFor({ code: 0, isDay: true }).night, 0);
  assert.equal(fxFor({ code: 0, isDay: false }).sun, 0);
});
test('rain codes give rain and no sun', () => {
  const f = fxFor({ code: 63, isDay: true });
  assert.ok(f.rain > 0.5);
  assert.equal(f.sun, 0);
  assert.ok(fxFor({ code: 51, isDay: true }).rain < f.rain, 'drizzle is lighter than rain');
});
test('thunderstorm gives storm and heavy rain', () => {
  const f = fxFor({ code: 95, isDay: true });
  assert.equal(f.storm, 1);
  assert.equal(f.rain, 1);
});
test('snow codes give snow', () => {
  assert.equal(fxFor({ code: 73, isDay: true }).snow, 1);
});
test('humid clear air gives light haze', () => {
  const f = fxFor({ code: 1, isDay: true, humidity: 92 });
  assert.ok(f.fog > 0 && f.fog < 1);
  assert.equal(fxFor({ code: 1, isDay: true, humidity: 50 }).fog, 0);
});
test('debug presets', () => {
  assert.equal(fxPreset('rain').rain, 1);
  assert.equal(fxPreset('night').night, 1);
  assert.equal(fxPreset('storm').storm, 1);
  assert.equal(fxPreset('nonsense'), null);
});

test('neutral effect when weather is unknown: no weather, night by Indian clock', () => {
  const n = neutralFx(22);
  assert.equal(n.night, 1);
  assert.equal(n.rain + n.fog + n.snow + n.sun + n.storm, 0);
  assert.equal(neutralFx(12).night, 0);
});
