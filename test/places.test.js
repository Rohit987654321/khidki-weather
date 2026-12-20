import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlaces } from '../server/places.js';

test('a failed Wikipedia lookup is not cached: the next request retries it', async () => {
  const realFetch = globalThis.fetch;
  let geoCalls = 0;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('list=geosearch')) {
      geoCalls++;
      if (geoCalls === 1) return new Response('busy', { status: 429 });
      return new Response(JSON.stringify({ query: { geosearch: [
        { title: 'Kuthira Malika', lat: 8.483, lon: 76.944, dist: 120 },
        { title: 'Napier Museum', lat: 8.509, lon: 76.955, dist: 900 },
      ] } }), { status: 200 });
    }
    return new Response(JSON.stringify({ extract: 'x', thumbnail: { source: 'https://upload.wikimedia.org/a.jpg' } }), { status: 200 });
  };
  try {
    const first = await getPlaces(8.4855, 76.9492);
    assert.equal(first.length, 0); // Wikipedia busy, no curated places loaded in this test
    const second = await getPlaces(8.4855, 76.9492);
    assert.equal(second.length, 2);
  } finally {
    globalThis.fetch = realFetch;
  }
});
