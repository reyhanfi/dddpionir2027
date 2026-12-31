// Run locally: node --env-file=.env.local scripts/create-drive-folder.mjs
// Creates an app-owned folder compatible with the narrow drive.file OAuth scope.
const required = ['GOOGLE_DRIVE_CLIENT_ID', 'GOOGLE_DRIVE_CLIENT_SECRET', 'GOOGLE_DRIVE_REFRESH_TOKEN'];
if (required.some(key => !process.env[key])) throw new Error('Lengkapi kredensial Drive di .env.local terlebih dahulu.');
const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: process.env.GOOGLE_DRIVE_CLIENT_ID, client_secret: process.env.GOOGLE_DRIVE_CLIENT_SECRET, refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN, grant_type: 'refresh_token' }),
});
if (!tokenResponse.ok) throw new Error('OAuth Drive gagal. Periksa kredensial dan refresh token.');
const token = await tokenResponse.json();
const folderResponse = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
  method: 'POST', headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'DDD — Foto Absen', mimeType: 'application/vnd.google-apps.folder' }),
});
if (!folderResponse.ok) throw new Error('Folder gagal dibuat. Pastikan Drive API aktif dan OAuth memiliki scope drive.file.');
const folder = await folderResponse.json();
console.log(`Folder siap. Simpan di environment server: GOOGLE_DRIVE_FOLDER_ID=${folder.id}`);
