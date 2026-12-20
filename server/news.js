import { XMLParser } from 'fast-xml-parser';
import { fetchText } from './http.js';
import { ttlCache } from './cache.js';

const parser = new XMLParser({ ignoreAttributes: true });

export function parseRss(xml) {
  const channel = parser.parse(xml)?.rss?.channel ?? {};
  const raw = channel.item ? [].concat(channel.item) : [];
  return raw.slice(0, 8).map((it) => {
    const full = String(it.title ?? '');
    const cut = full.lastIndexOf(' - ');
    const title = cut > 0 ? full.slice(0, cut) : full;
    const source = (typeof it.source === 'string' && it.source) || (cut > 0 ? full.slice(cut + 3) : '');
    const d = new Date(it.pubDate);
    const link = String(it.link ?? '');
    return { title, source, link: /^https?:\/\//i.test(link) ? link : '', time: isNaN(d) ? null : d.toISOString() };
  });
}

const cached = ttlCache(async (q) => {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;
  return parseRss(await fetchText(url));
}, 15 * 60 * 1000);

export const getNews = (q) => cached(q.toLowerCase().trim(), q);
