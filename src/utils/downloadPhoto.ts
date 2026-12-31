import type { DailyCompletion } from './daily';

export async function downloadAttendancePhoto(entry: DailyCompletion, loadPhoto: (url: string) => Promise<Blob>) {
  const blob = await loadPhoto(entry.photoUrl);
  if (!blob.type.startsWith('image/')) throw new Error('File foto tidak valid untuk diunduh.');
  const extension = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpg' : 'img';
  const name = entry.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim().slice(0, 60) || 'DDD';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}_DDD_${entry.day}.${extension}`;
  link.style.display = 'none';
  document.body.appendChild(link);
  try { link.click(); }
  finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
