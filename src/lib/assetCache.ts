/**
 * Persistent browser-native asset cache for 3D GLB binaries.
 *
 * Uses the same-origin Cache API (NOT cookies, which cap at 4 KB and bloat every HTTP header)
 * plus an in-memory promise deduplicator so React StrictMode double-mounts and repeat page
 * visits NEVER download the same .glb twice.
 */
const CACHE_NAME = 'kitta-3d-assets-v1';
const memoryPromises = new Map<string, Promise<ArrayBuffer>>();

export function fetchCachedAssetBuffer(url: string): Promise<ArrayBuffer> {
  const existing = memoryPromises.get(url);
  if (existing) return existing.then((b) => b.slice(0));

  const p = (async (): Promise<ArrayBuffer> => {
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await window.caches.open(CACHE_NAME);
        const cached = await cache.match(url);
        if (cached && cached.ok) {
          return await cached.arrayBuffer();
        }
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        // Store a clone persistently in Cache API for instant repeat visits
        await cache.put(url, res.clone());
        return await res.arrayBuffer();
      } catch {
        // Fall through to plain fetch if Cache API is restricted/unavailable
      }
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.arrayBuffer();
  })().catch((err) => {
    memoryPromises.delete(url);
    throw err;
  });

  memoryPromises.set(url, p);
  return p.then((b) => b.slice(0));
}
