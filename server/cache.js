// Remember results of an async function per key for `ms` milliseconds.
// Failures are not remembered, so the next call retries.
export function ttlCache(fn, ms) {
  const store = new Map();
  return (key, ...args) => {
    const hit = store.get(key);
    if (hit && hit.until > Date.now()) return hit.promise;
    const promise = fn(...(args.length ? args : [key]));
    store.set(key, { promise, until: Date.now() + ms });
    promise.catch(() => store.delete(key));
    return promise;
  };
}
