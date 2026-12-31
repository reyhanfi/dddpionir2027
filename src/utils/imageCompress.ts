/**
 * Compresses an uploaded/captured image file in the browser using Canvas
 * so mobile camera shots (5-12MB) fit cleanly into localStorage / fast uploads.
 */
export function compressImageFile(
  file: File,
  maxWidth = 960,
  quality = 0.72,
  mimeType: 'image/jpeg' | 'image/webp' = 'image/jpeg',
  square = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid'));
      img.onload = () => {
        const srcSize = Math.min(img.width, img.height);
        const sx = square ? (img.width - srcSize) / 2 : 0;
        const sy = square ? (img.height - srcSize) / 2 : 0;
        const sw = square ? srcSize : img.width;
        const sh = square ? srcSize : img.height;

        let width = sw;
        let height = sh;
        const scale = Math.min(1, maxWidth / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung konversi foto. Coba browser lain.'));
          return;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
        const compressed = canvas.toDataURL(mimeType, quality);
        if (!compressed.startsWith(`data:${mimeType};base64,`)) {
          reject(new Error('Browser tidak mendukung format foto yang diminta. Coba Chrome atau Safari terbaru.'));
          return;
        }
        resolve(compressed);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
