// Remember results of an async function per key for `ms` milliseconds.
// Failures are not remembered, so the next call retries. Expired entries are swept on each new entry.
export function ttlCache(fn, ms) {
  const store = new Map();
  const get = (key, ...args) => {
    const now = Date.now();
    const hit = store.get(key);
    if (hit && hit.until > now) return hit.promise;
    for (const [k, v] of store) if (v.until <= now) store.delete(k);
    const promise = fn(...(args.length ? args : [key]));
    store.set(key, { promise, until: now + ms });
    promise.catch(() => store.delete(key));
    return promise;
  };
  Object.defineProperty(get, 'size', { get: () => store.size });
  return get;
}
