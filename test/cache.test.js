import test from 'node:test';
import assert from 'node:assert/strict';
import { ttlCache } from '../server/cache.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('same key within ttl calls fn once', async () => {
  let calls = 0;
  const get = ttlCache(async (x) => { calls++; return x * 2; }, 20);
  assert.equal(await get('a', 2), 4);
  assert.equal(await get('a', 2), 4);
  assert.equal(calls, 1);
  await sleep(30);
  await get('a', 2);
  assert.equal(calls, 2);
});

test('failed calls are not cached', async () => {
  let calls = 0;
  const get = ttlCache(async () => { calls++; throw new Error('down'); }, 1000);
  await assert.rejects(get('k'));
  await assert.rejects(get('k'));
  assert.equal(calls, 2);
});
