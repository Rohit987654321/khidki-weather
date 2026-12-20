import test from 'node:test';
import assert from 'node:assert/strict';
import { BIHAR } from '../data/bihar.js';
import { STATES } from '../data/states.js';
import { parsePlace } from '../shared/parse.js';

const TAGS = new Set(['outdoor', 'indoor', 'water', 'hill']);

test('Bihar has exactly 38 unique districts, each with >=2 tagged landmarks', () => {
  assert.equal(BIHAR.length, 38);
  assert.equal(new Set(BIHAR.map((d) => d.district)).size, 38);
  for (const d of BIHAR) {
    assert.ok(d.hq, d.district);
    assert.ok(d.landmarks.length >= 2, d.district);
    for (const l of d.landmarks) assert.ok(TAGS.has(parsePlace(l).tag), `${d.district}: ${l}`);
  }
});

test('36 states/UTs, each with >=5 tagged destinations', () => {
  assert.equal(STATES.length, 36);
  assert.equal(new Set(STATES.map((s) => s.state)).size, 36);
  for (const s of STATES) {
    assert.ok(s.capital, s.state);
    assert.ok(s.places.length >= 5, s.state);
    for (const p of s.places) assert.ok(TAGS.has(parsePlace(p).tag), `${s.state}: ${p}`);
  }
});

test('parsePlace splits tag, wiki title and display name', () => {
  assert.deepEqual(parsePlace('hill:Rajgir'), { tag: 'hill', wiki: 'Rajgir', name: 'Rajgir' });
  assert.deepEqual(parsePlace('indoor:Deo, Bihar'), { tag: 'indoor', wiki: 'Deo, Bihar', name: 'Deo' });
  assert.deepEqual(parsePlace('outdoor:Vaishali (ancient city)'), { tag: 'outdoor', wiki: 'Vaishali (ancient city)', name: 'Vaishali' });
});
