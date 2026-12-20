import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveAll, search, findState } from '../server/geocode.js';

const realFetch = globalThis.fetch;
const notFound = async (url) => new Response(JSON.stringify(String(url).includes('wikidata') ? { entities: {} } : String(url).includes('wikipedia') ? { query: { pages: [] } } : {}), { status: 200 });
const offline = async () => { throw new Error('offline'); };

test.before(async () => {
  const dir = await mkdtemp(join(tmpdir(), 'khidki-'));
  const file = join(dir, 'coords.json');
  await writeFile(file, await readFile(new URL('../data/coords.json', import.meta.url), 'utf8'));
  globalThis.fetch = notFound;
  await resolveAll(file);
});
test.after(() => { globalThis.fetch = realFetch; });

test('a state search names its capital, whose weather is shown', async () => {
  globalThis.fetch = notFound;
  const [first] = await search('Kerala');
  assert.equal(first.type, 'state');
  assert.equal(first.capital, 'Thiruvananthapuram');
  const [dl] = await search('Dadra');
  assert.equal(dl.capital, 'Daman');
});

test('a Bihar district search gives a district', async () => {
  globalThis.fetch = notFound;
  const r = await search('Muzaffarpur');
  assert.deepEqual([r[0].type, r[0].state], ['district', 'Bihar']);
});

test('nothing found gives an empty list', async () => {
  globalThis.fetch = notFound;
  assert.deepEqual(await search('asdfgh'), []);
});

test('geocoder down: local matches still work, otherwise a 502 error (not "nothing found")', async () => {
  globalThis.fetch = offline;
  assert.equal((await search('Kerala'))[0].name, 'Kerala');
  await assert.rejects(search('Darjeeling'), (e) => e.status === 502);
});

test('findState matches exact names and Open-Meteo style names', () => {
  assert.equal(findState('West Bengal').state, 'West Bengal');
  assert.equal(findState('kerala').state, 'Kerala');
  assert.equal(findState('National Capital Territory of Delhi').state, 'Delhi');
  assert.equal(findState('Narnia'), undefined);
  assert.equal(findState(''), undefined);
});
