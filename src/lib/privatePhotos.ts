import { supabase } from './supabase';
import { createPrivatePhotoLoader } from '../utils/privatePhoto';

const MAX_ENTRIES = 80;
const MAX_BYTES = 80 * 1024 * 1024;

const cachedBlobs = new Map<string, Blob>();
const pendingLoads = new Map<string, Promise<Blob>>();
let cachedBytes = 0;
let tokenCache: { value: string; expires: number } | null = null;

function cacheKey(source: string): string | null {
  if (source.startsWith('data:')) return null;
  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const url = new URL(source, origin);
    if (url.pathname === '/api/attendance-photo') {
      const id = url.searchParams.get('id');
      return id ? `drive:${id}` : null;
    }
    return `${url.protocol}//${url.host}${url.pathname}`;
  } catch {
    return null;
  }
}

function remember(key: string, blob: Blob) {
  const previous = cachedBlobs.get(key);
  if (previous) {
    cachedBytes -= previous.size;
    cachedBlobs.delete(key);
  }
  cachedBlobs.set(key, blob);
  cachedBytes += blob.size;
  while (cachedBlobs.size > MAX_ENTRIES || cachedBytes > MAX_BYTES) {
    const oldest = cachedBlobs.keys().next().value as string | undefined;
    if (!oldest) break;
    const evicted = cachedBlobs.get(oldest);
    cachedBlobs.delete(oldest);
    if (evicted) cachedBytes -= evicted.size;
  }
}

export function clearPrivatePhotoCache() {
  cachedBlobs.clear();
  pendingLoads.clear();
  cachedBytes = 0;
  tokenCache = null;
}

const baseLoader = createPrivatePhotoLoader({
  getAccessToken: async () => {
    if (!supabase) return null;
    if (tokenCache && tokenCache.expires > Date.now()) return tokenCache.value;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token ?? null;
    if (token) tokenCache = { value: token, expires: Date.now() + 20000 };
    return token;
  },
  downloadStorage: async (bucket, path) => {
    if (!supabase) throw new Error('Masuk terlebih dahulu.');
    const { data, error } = await supabase.storage.from(bucket).download(path);
    if (error || !data) throw new Error('Foto tidak tersedia atau akses tidak diizinkan.');
    return data;
  },
  origin: () => window.location.origin,
});

export async function loadPrivatePhoto(source: string, _signal?: AbortSignal): Promise<Blob> {
  const key = cacheKey(source);
  if (!key) return baseLoader(source);
  const cached = cachedBlobs.get(key);
  if (cached) {
    cachedBlobs.delete(key);
    cachedBlobs.set(key, cached);
    return cached;
  }
  let pending = pendingLoads.get(key);
  if (!pending) {
    pending = baseLoader(source)
      .then(blob => {
        pendingLoads.delete(key);
        remember(key, blob);
        return blob;
      })
      .catch(error => {
        pendingLoads.delete(key);
        throw error;
      });
    pendingLoads.set(key, pending);
  }
  return pending;
}

export function prefetchPrivatePhoto(source: string) {
  void loadPrivatePhoto(source).catch(() => {});
}
