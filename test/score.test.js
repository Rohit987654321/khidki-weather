import test from 'node:test';
import assert from 'node:assert/strict';
import { comfortScore, placeKindFor, reasonText } from '../server/score.js';

const nice = { temp: 24, apparent: 24, humidity: 50, wind: 8, precipProb: 0, code: 0 };

test('pleasant weather scores high', () => {
  assert.ok(comfortScore(nice) >= 85);
});
test('heat scores low', () => {
  assert.ok(comfortScore({ ...nice, temp: 42, apparent: 42 }) < 40);
});
test('fog costs at least 15 points', () => {
  assert.ok(comfortScore(nice) - comfortScore({ ...nice, code: 45 }) >= 15);
});
test('score is clamped to 0..100', () => {
  const s = comfortScore({ temp: 50, apparent: 55, humidity: 100, wind: 80, precipProb: 100, code: 99 });
  assert.equal(s, 0);
});
test('rain or heat means indoor, pleasant means outdoor', () => {
  assert.equal(placeKindFor({ ...nice, precipProb: 90 }), 'indoor');
  assert.equal(placeKindFor({ ...nice, temp: 40 }), 'indoor');
  assert.equal(placeKindFor(nice), 'outdoor');
});
test('reason text names place and temperature', () => {
  const r = reasonText('Rajgir', { temp: 22, code: 0 });
  assert.match(r, /Rajgir/);
  assert.match(r, /22°/);
});
