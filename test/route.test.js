import test from 'node:test';
import assert from 'node:assert/strict';
import { route, latLon, bad } from '../server/route.js';

function fakeRes() {
  const res = { code: 200, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}
const req = { path: '/api/x', query: {} };

test('success sends JSON', async () => {
  const res = fakeRes();
  await route(Promise.resolve(), async () => ({ ok: 1 }))(req, res);
  assert.deepEqual([res.code, res.body], [200, { ok: 1 }]);
});
test('bad input gives 400, upstream failure gives 502', async () => {
  const r1 = fakeRes();
  await route(Promise.resolve(), () => { throw bad('nope'); })(req, r1);
  assert.deepEqual([r1.code, r1.body], [400, { error: 'nope' }]);
  const r2 = fakeRes();
  await route(Promise.resolve(), async () => { throw new Error('503 from news.google.com'); })(req, r2);
  assert.equal(r2.code, 502);
});
test('latLon validates', () => {
  assert.deepEqual(latLon({ lat: '25.6', lon: '85.1' }), { lat: 25.6, lon: 85.1 });
  assert.throws(() => latLon({ lat: 'abc', lon: '1' }), (e) => e.status === 400);
  assert.throws(() => latLon({ lat: '95', lon: '1' }), (e) => e.status === 400);
});
