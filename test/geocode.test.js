import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveAll } from '../server/geocode.js';

test('known misses are remembered: a warm cache makes no network calls', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'khidki-'));
  const file = join(dir, 'coords.json');
  // Start from the shipped cache, with every still-missing key recorded as a known miss.
  const real = JSON.parse(await readFile(new URL('../data/coords.json', import.meta.url), 'utf8'));
  await writeFile(file, JSON.stringify(real));
  let calls = 0;
  const realFetch = globalThis.fetch;
  // Every service answers "not found".
  globalThis.fetch = async (url) => {
    calls++;
    const body = String(url).includes('wikidata') ? { entities: {} } : String(url).includes('wikipedia') ? { query: { pages: [] } } : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    await resolveAll(file);          // first run: asks about unknown names, records the misses
    calls = 0;
    await resolveAll(file);          // second run: everything is known (found or missing)
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a network failure is not remembered as a miss', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'khidki-'));
  const file = join(dir, 'coords.json');
  await writeFile(file, '{}');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  try {
    await resolveAll(file);
    const saved = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(Object.values(saved).filter((v) => v === null).length, 0);
  } finally {
    globalThis.fetch = realFetch;
  }
});
