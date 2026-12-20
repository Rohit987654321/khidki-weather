import test from 'node:test';
import assert from 'node:assert/strict';
import { pickLandmark, rankEntry } from '../shared/rank.js';

const lm = ['outdoor:Golghar', 'indoor:Bihar Museum', 'water:Ganges'];

test('indoor weather picks an indoor landmark', () => {
  assert.equal(pickLandmark(lm, 'indoor').name, 'Bihar Museum');
});
test('outdoor weather picks the first non-indoor landmark', () => {
  assert.equal(pickLandmark(lm, 'outdoor').name, 'Golghar');
});
test('falls back to first landmark when no tag matches', () => {
  assert.equal(pickLandmark(['outdoor:Golghar'], 'indoor').name, 'Golghar');
});
test('rankEntry builds the ranking item shape', () => {
  const w = { temp: 24, apparent: 24, humidity: 50, wind: 5, precipProb: 0, code: 0, isDay: true };
  const r = rankEntry({ name: 'Patna', lat: 25.6, lon: 85.1, landmarks: lm }, w);
  assert.equal(r.name, 'Patna');
  assert.equal(r.place, 'Golghar');
  assert.equal(r.kind, 'outdoor');
  assert.ok(r.score >= 85);
  assert.match(r.reason, /Golghar/);
  assert.deepEqual(Object.keys(r).sort(), ['code', 'isDay', 'kind', 'lat', 'lon', 'name', 'place', 'reason', 'score', 'temp'].sort());
});
