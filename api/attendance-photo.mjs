// Vercel server function: credentials and Drive files never pass through the client.
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const MAX_BYTES = 2 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILE_ID = /^[A-Za-z0-9_-]{10,200}$/;
function todayWib(now) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type).value).join('-');
}
function fail(status, message) { return Object.assign(new Error(message), { status }); }
async function databaseFailure(response) {
  let code = '';
  try {
    const data = await response.json();
    if (typeof data.code === 'string' && /^[A-Z0-9]{5,12}$/.test(data.code)) code = data.code;
  } catch { /* Never expose raw upstream responses, query details, or credentials. */ }
  const suffix = code ? ` [${code}]` : '';
  if (code === '42501') return fail(503, `Izin server ke tabel absen belum lengkap. Jalankan ulang attendance-drive.sql terbaru.${suffix}`);
  if (['PGRST202', 'PGRST204', 'PGRST205', '42703', '42P01', '42883'].includes(code)) return fail(503, `Struktur database absen belum lengkap. Jalankan ulang attendance-drive.sql terbaru pada project yang dipakai web.${suffix}`);
  if (response.status === 401 || response.status === 403) return fail(503, `Supabase menolak akses server. Periksa Secret key dan project URL sendiri, lalu restart server.${suffix}`);
  return fail(503, `Catatan absen belum tersimpan. Coba lagi; jika berulang, laporkan kode error ini.${suffix || ` [HTTP ${response.status}]`}`);
}
function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function createAttendanceHandler({ env = process.env, fetchImpl = fetch, now = () => new Date() } = {}) {
  let token = null;
  const metadataCache = new Map();
  const METADATA_TTL = 5 * 60 * 1000;
  const serverKey = () => env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  async function googleToken() {
    if (token && token.expires > Date.now() + 60000) return token.value;
    const response = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: env.GOOGLE_DRIVE_CLIENT_ID, client_secret: env.GOOGLE_DRIVE_CLIENT_SECRET, refresh_token: env.GOOGLE_DRIVE_REFRESH_TOKEN, grant_type: 'refresh_token' }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw fail(503, 'Koneksi Google Drive belum siap. Hubungi pengelola.');
    const data = await response.json();
    if (!data.access_token) throw fail(503, 'Akses Drive belum tersedia.');
    token = { value: data.access_token, expires: Date.now() + (data.expires_in || 3600) * 1000 };
    return token.value;
  }
  async function database(path, options = {}) {
    const key = serverKey();
    const response = await fetchImpl(`${env.SUPABASE_URL || env.VITE_SUPABASE_URL}/rest/v1/${path}`, {
      ...options, headers: {
        apikey: key,
        // Modern secret keys are opaque API keys, not JWT bearer tokens.
        ...(key?.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }),
        'Content-Type': 'application/json', ...options.headers,
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw await databaseFailure(response);
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }
  async function removeNewFile(id, accessToken) {
    // Only remove files this request just created, if metadata commit failed or another request won.
    try { await fetchImpl(`${DRIVE}/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10000) }); }
    catch { /* A temporary orphan can be cleaned up in the dedicated Drive folder. */ }
  }
  async function driveMetadata(id, accessToken) {
    const hit = metadataCache.get(id);
    if (hit && hit.expires > Date.now()) return hit.value;
    const response = await fetchImpl(`${DRIVE}/${id}?fields=parents,mimeType,trashed&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw fail(404, 'Foto tidak tersedia di Drive.');
    const file = await response.json();
    const value = { parents: file.parents, mimeType: file.mimeType, trashed: file.trashed };
    metadataCache.set(id, { value, expires: Date.now() + METADATA_TTL });
    if (metadataCache.size > 200) metadataCache.delete(metadataCache.keys().next().value);
    return value;
  }
  return async function handler(req, res) {
    if (!['GET', 'POST'].includes(req.method)) { res.setHeader('Allow', 'GET, POST'); return json(res, 405, { error: 'Metode tidak didukung.' }); }
    try {
      if (!(env.SUPABASE_URL || env.VITE_SUPABASE_URL) || !serverKey() || !env.GOOGLE_DRIVE_FOLDER_ID || !env.GOOGLE_DRIVE_CLIENT_ID || !env.GOOGLE_DRIVE_CLIENT_SECRET || !env.GOOGLE_DRIVE_REFRESH_TOKEN) {
        throw fail(503, 'Integrasi Drive belum dikonfigurasi. Lengkapi environment server sesuai docs/drive-attendance.md.');
      }
      if (serverKey().startsWith('sb_publishable_')) throw fail(503, 'Server memerlukan Secret key Supabase, bukan Publishable key. Hubungi pengelola.');
      const origin = req.headers?.origin;
      const allowed = env.ATTENDANCE_ALLOWED_ORIGIN;
      if (req.method === 'POST' && origin && (allowed ? origin !== allowed : new URL(origin).host !== req.headers?.host)) throw fail(403, 'Kirim absen melalui website DDD.');
      const bearer = req.headers?.authorization;
      if (!bearer?.startsWith('Bearer ')) throw fail(401, 'Masuk terlebih dahulu untuk mengakses foto absen.');
      const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
      // GET requests do not depend on the Drive token for auth; prepare it in parallel.
      const driveTokenPromise = req.method === 'GET' ? googleToken() : null;
      if (driveTokenPromise) driveTokenPromise.catch(() => {});
      const authResponse = await fetchImpl(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: serverKey(), Authorization: bearer }, signal: AbortSignal.timeout(20000) });
      if (!authResponse.ok) throw fail(401, 'Sesi berakhir. Silakan masuk lagi.');
      const user = await authResponse.json();
      if (!UUID.test(user.id || '')) throw fail(401, 'Sesi akun tidak valid.');
      if (req.method === 'GET') {
        const id = String(req.query?.id || '');
        if (!FILE_ID.test(id)) throw fail(400, 'ID foto tidak valid.');
        const [profiles, entries, accessToken] = await Promise.all([
          database(`member_profiles?id=eq.${encodeURIComponent(user.id)}&select=id,name,subdivision&limit=1`),
          database(`attendance_entries?photo_drive_id=eq.${encodeURIComponent(id)}&select=photo_drive_id&limit=1`),
          driveTokenPromise,
        ]);
        if (!profiles?.length) throw fail(400, 'Lengkapi profil akun terlebih dahulu.');
        if (!entries?.length) throw fail(404, 'Foto tidak ditemukan.');
        const file = await driveMetadata(id, accessToken);
        if (file.trashed || file.mimeType !== 'image/webp' || !file.parents?.includes(env.GOOGLE_DRIVE_FOLDER_ID)) throw fail(404, 'Foto tidak ditemukan.');
        const image = await fetchImpl(`${DRIVE}/${id}?alt=media&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(20000) });
        if (!image.ok) throw fail(502, 'Foto gagal dimuat dari Drive.');
        const declared = Number(image.headers?.get?.('content-length') || 0);
        if (declared > MAX_BYTES) throw fail(413, 'Foto melebihi batas ukuran.');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        if (image.body && typeof image.body.getReader === 'function' && typeof res.write === 'function' && typeof res.on === 'function') {
          const reader = image.body.getReader();
          let size = 0;
          try {
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              size += value.byteLength;
              if (size > MAX_BYTES) throw fail(413, 'Foto melebihi batas ukuran.');
              if (!res.write(Buffer.from(value.buffer, value.byteOffset, value.byteLength))) {
                await new Promise((resolve, reject) => {
                  res.once('drain', resolve);
                  res.once('error', reject);
                });
              }
            }
            res.end();
            return;
          } catch (streamError) {
            try { res.destroy?.(streamError); } catch { /* Connection already closed. */ }
            return;
          }
        }
        const bytes = Buffer.from(await image.arrayBuffer());
        if (bytes.length > MAX_BYTES) throw fail(413, 'Foto melebihi batas ukuran.');
        return res.end(bytes);
      }
      const profiles = await database(`member_profiles?id=eq.${encodeURIComponent(user.id)}&select=id,name,subdivision&limit=1`);
      if (!profiles?.length) throw fail(400, 'Lengkapi profil akun terlebih dahulu.');
      if (Number(req.headers?.['content-length'] || 0) > 2801000) throw fail(413, 'Foto terlalu besar.');
      let body;
      try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { throw fail(400, 'Data absen tidak valid.'); }
      const { day, photoUrl } = body || {};
      const playerId = user.id;
      const { name, subdivision } = profiles[0];
      if (!UUID.test(playerId || '') || typeof name !== 'string' || !name.trim() || name.trim().length > 40 || !['DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'].includes(subdivision)) throw fail(400, 'Nama atau subdivisi tidak valid.');
      if (day !== todayWib(now())) throw fail(400, 'Absen hanya untuk hari ini (WIB).');
      if (typeof photoUrl !== 'string' || photoUrl.length > 2800000 || !/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(photoUrl)) throw fail(400, 'Foto harus berformat WebP.');
      const bytes = Buffer.from(photoUrl.split(',')[1], 'base64');
      if (bytes.length < 20 || bytes.length > MAX_BYTES || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP' || bytes.readUInt32LE(4) + 8 !== bytes.length) throw fail(400, 'File WebP tidak valid atau terlalu besar.');
      const existing = await database(`attendance_entries?player_id=eq.${encodeURIComponent(playerId)}&day=eq.${day}&select=slot`);
      if ((existing?.length || 0) >= 3) throw fail(409, 'Batas 3 foto absen per hari sudah tercapai.');
      const accessToken = await googleToken();
      const boundary = `ddd_${crypto.randomUUID()}`;
      const metadata = { name: `${day}_${subdivision}_${playerId}_${crypto.randomUUID()}.webp`, parents: [env.GOOGLE_DRIVE_FOLDER_ID], mimeType: 'image/webp', appProperties: { source: 'ddd-attendance', playerId, day, subdivision } };
      const payload = Buffer.concat([
        Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: image/webp\r\n\r\n`),
        bytes, Buffer.from(`\r\n--${boundary}--\r\n`),
      ]);
      const upload = await fetchImpl('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id&supportsAllDrives=true', {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` }, body: payload, signal: AbortSignal.timeout(20000),
      });
      if (!upload.ok) throw fail(502, 'Foto gagal disimpan di Drive. Periksa koneksi atau ruang penyimpanan Drive.');
      const { id } = await upload.json();
      if (!FILE_ID.test(id || '')) throw fail(502, 'Drive tidak mengembalikan ID foto yang valid.');
      try {
        const savedId = await database('rpc/submit_drive_attendance', { method: 'POST', body: JSON.stringify({ p_player_id: playerId, p_name: name.trim(), p_subdivision: subdivision, p_day: day, p_drive_id: id }) });
        if (savedId !== id) throw fail(409, 'Batas 3 foto absen per hari sudah tercapai.');
      } catch (err) {
        // Check whether a timed-out commit actually succeeded before removing its photo.
        try {
          const committed = await database(`attendance_entries?player_id=eq.${encodeURIComponent(playerId)}&day=eq.${day}&select=photo_drive_id`);
          if (committed?.some?.(row => row.photo_drive_id === id)) return json(res, 200, { saved: true });
          await removeNewFile(id, accessToken);
        } catch { /* Unknown commit state: preserve the file rather than break an attendance entry. */ }
        throw err;
      }
      return json(res, 200, { saved: true });
    } catch (err) { return json(res, err.status || 500, { error: err.status ? err.message : 'Absen belum tersimpan. Coba lagi setelah koneksi stabil.' }); }
  };
}
export default createAttendanceHandler();
