import { DailyCompletion } from '../utils/daily';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ddd-attendance', 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('photos_v2')) {
        db.createObjectStore('photos_v2', { keyPath: ['playerId', 'day', 'slot'] });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Penyimpanan foto tidak tersedia. Izinkan penyimpanan browser lalu coba lagi.'));
  });
}

function getAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readonly').objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Foto absen gagal dimuat. Coba lagi.'));
  });
}

export async function readLocalAttendance(): Promise<DailyCompletion[]> {
  const db = await openDatabase();
  try {
    const current = await getAll<DailyCompletion>(db, 'photos_v2');
    const legacy = db.objectStoreNames.contains('photos') ? await getAll<DailyCompletion>(db, 'photos') : [];
    const seen = new Set(current.map(entry => `${entry.playerId}|${entry.day}|${entry.slot ?? 1}`));
    return [
      ...current,
      ...legacy
        .filter(entry => !seen.has(`${entry.playerId}|${entry.day}|1`))
        .map(entry => ({ ...entry, slot: 1, id: entry.id || `${entry.playerId}-${entry.day}-1` })),
    ];
  } finally { db.close(); }
}

export async function saveLocalAttendance(entry: DailyCompletion) {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('photos_v2', 'readwrite');
      tx.objectStore('photos_v2').add(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(new Error(tx.error?.name === 'ConstraintError' ? 'Slot foto ini sudah terisi. Muat ulang lalu coba lagi.' : 'Foto belum tersimpan. Penyimpanan browser mungkin penuh; coba lagi.'));
      tx.onabort = () => reject(new Error('Foto belum tersimpan. Coba muat ulang atau periksa ruang penyimpanan browser.'));
    });
  } finally { db.close(); }
}
