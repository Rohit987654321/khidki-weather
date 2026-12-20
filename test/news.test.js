import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRss } from '../server/news.js';

const xml = `<?xml version="1.0"?><rss><channel><title>x</title>
<item><title>Cold wave grips Patna - Times of India</title><link>https://a.example/1</link><pubDate>Sat, 19 Dec 2026 08:00:00 GMT</pubDate><source url="https://toi">Times of India</source></item>
<item><title>Rajgir festival opens - Hindustan Times</title><link>https://a.example/2</link><pubDate>Fri, 18 Dec 2026 08:00:00 GMT</pubDate><source url="https://ht">Hindustan Times</source></item>
</channel></rss>`;

test('parses items and splits source from title', () => {
  const items = parseRss(xml);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Cold wave grips Patna');
  assert.equal(items[0].source, 'Times of India');
  assert.equal(items[0].link, 'https://a.example/1');
  assert.ok(items[0].time.startsWith('2026-12-19'));
});

test('empty channel gives empty list', () => {
  assert.deepEqual(parseRss('<rss><channel><title>x</title></channel></rss>'), []);
});

test('caps at 8 items', () => {
  const many = '<rss><channel>' + '<item><title>t - s</title><link>l</link><pubDate>Fri, 18 Dec 2026 08:00:00 GMT</pubDate></item>'.repeat(12) + '</channel></rss>';
  assert.equal(parseRss(many).length, 8);
});

test('links that are not http(s) are dropped', () => {
  const bad = '<rss><channel><item><title>x - y</title><link>javascript:alert(1)</link><pubDate>Fri, 18 Dec 2026 08:00:00 GMT</pubDate></item></channel></rss>';
  assert.equal(parseRss(bad)[0].link, '');
});
