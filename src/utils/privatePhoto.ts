interface PhotoDependencies {
  getAccessToken: () => Promise<string | null>;
  downloadStorage: (bucket: string, path: string) => Promise<Blob>;
  origin: () => string;
  fetchImpl?: typeof fetch;
}

export function createPrivatePhotoLoader({ getAccessToken, downloadStorage, origin, fetchImpl = fetch }: PhotoDependencies) {
  return async (source: string, signal?: AbortSignal): Promise<Blob> => {
    const token = await getAccessToken();
    if (!token) throw new Error('Masuk terlebih dahulu untuk melihat foto.');
    const url = new URL(source, origin());
    const storage = url.protocol === 'storage:'
      ? { bucket: url.hostname, path: decodeURIComponent(url.pathname.slice(1)) }
      : (() => {
        const match = url.pathname.match(/^\/storage\/v1\/object\/(?:public|authenticated)\/([^/]+)\/(.+)$/);
        return match ? { bucket: match[1], path: decodeURIComponent(match[2]) } : null;
      })();
    if (storage) {
      if (!['equipment-photos', 'attendance-photos'].includes(storage.bucket)) throw new Error('Lokasi foto tidak didukung.');
      return downloadStorage(storage.bucket, storage.path);
    }
    const drive = url.origin === origin() && url.pathname === '/api/attendance-photo';
    if (!drive && !source.startsWith('data:image/')) throw new Error('Lokasi foto tidak didukung.');
    const response = await fetchImpl(source, { cache: 'no-store', signal, ...(drive ? { headers: { Authorization: `Bearer ${token}` } } : {}) });
    if (!response.ok) throw new Error(response.status === 401 ? 'Sesi berakhir. Silakan masuk lagi.' : response.status === 404 ? 'Foto tidak tersedia atau sudah dihapus dari penyimpanan.' : 'Foto belum bisa dimuat. Coba lagi.');
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) throw new Error('File foto tidak valid untuk diunduh.');
    return blob;
  };
}
