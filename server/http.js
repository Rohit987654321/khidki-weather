const HEADERS = { 'User-Agent': 'khidki-weather-demo/1.0' };

async function get(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res;
}
export const fetchJson = async (url) => (await get(url)).json();
export const fetchText = async (url) => (await get(url)).text();
