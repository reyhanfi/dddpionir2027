import { DailyCompletion } from '../utils/daily';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ddd-attendance', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('photos', { keyPath: ['playerId', 'day'] });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Penyimpanan foto tidak tersedia. Izinkan penyimpanan browser lalu coba lagi.'));
  });
}

export async function readLocalAttendance(): Promise<DailyCompletion[]> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('photos', 'readonly').objectStore('photos').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Foto absen gagal dimuat. Coba lagi.'));
    });
  } finally { db.close(); }
}

export async function saveLocalAttendance(entry: DailyCompletion) {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').add(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(new Error(tx.error?.name === 'ConstraintError' ? 'Kamu sudah absen hari ini. Muat ulang untuk melihat fotonya.' : 'Foto belum tersimpan. Penyimpanan browser mungkin penuh; coba lagi.'));
      tx.onabort = () => reject(new Error('Foto belum tersimpan. Coba muat ulang atau periksa ruang penyimpanan browser.'));
    });
  } finally { db.close(); }
}
