const HEADERS = { 'User-Agent': 'khidki-weather-demo/1.0 (student project; local use)' };

async function get(url, timeoutMs = 8000) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res;
}
export const fetchJson = async (url, timeoutMs) => (await get(url, timeoutMs)).json();
export const fetchText = async (url) => (await get(url)).text();
