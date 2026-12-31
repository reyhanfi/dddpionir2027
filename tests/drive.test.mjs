import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAttendanceHandler } from '../api/attendance-photo.mjs';

const userId = '12345678-1234-4234-8234-123456789abc';
const driveId = 'ddd_file_1234567890';
const env = { SUPABASE_URL: 'https://project.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'server-key', GOOGLE_DRIVE_FOLDER_ID: 'folder-123', GOOGLE_DRIVE_CLIENT_ID: 'client', GOOGLE_DRIVE_CLIENT_SECRET: 'secret', GOOGLE_DRIVE_REFRESH_TOKEN: 'refresh' };
const bytes = Buffer.alloc(20);
bytes.write('RIFF'); bytes.writeUInt32LE(12, 4); bytes.write('WEBP', 8);
const body = { playerId: 'spoofed-id', name: 'Spoofed', subdivision: 'DOKUM', day: '2027-01-01', photoUrl: `data:image/webp;base64,${bytes.toString('base64')}` };
const response = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
function res() { return { statusCode: 0, headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(value) { this.body = value; } }; }
function req(overrides = {}) { return { method: 'POST', headers: { authorization: 'Bearer user-token', host: 'ddd.test', origin: 'https://ddd.test' }, body, ...overrides }; }
function setup({ commitFails = false, existing = false, existingCount = null, folder = 'folder-123', serverEnv = env, databaseError = null, trashed = false } = {}) {
  const calls = [];
  const count = existingCount ?? (existing ? 1 : 0);
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, ...options });
    if (url.endsWith('/auth/v1/user')) return response({ id: userId });
    if (url.includes('/member_profiles?')) return response([{ id: userId, name: 'Ayu', subdivision: 'DESIGN' }]);
    if (url.includes('/attendance_entries?')) return databaseError ? response(databaseError.body, databaseError.status) : response(Array.from({ length: count }, () => ({ photo_drive_id: driveId, slot: 1 })));
    if (url.includes('oauth2.googleapis.com/token')) return response({ access_token: 'google-token', expires_in: 3600 });
    if (url.includes('upload/drive')) return response({ id: driveId });
    if (url.includes('/rpc/submit_drive_attendance')) return commitFails ? response({ error: 'db unavailable' }, 503) : response(driveId);
    if (options.method === 'DELETE') return new Response(null, { status: 204 });
    if (url.includes('?fields=parents')) return response({ parents: [folder], mimeType: 'image/webp', trashed });
    if (url.includes('?alt=media')) return new Response(bytes);
    throw new Error(`Unexpected test request: ${url}`);
  };
  return { calls, handler: createAttendanceHandler({ env: serverEnv, fetchImpl, now: () => new Date('2026-12-31T17:10:00Z') }) };
}

test('Drive upload uses signed-in profile instead of identity supplied by the browser', async () => {
  const { handler, calls } = setup(); const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 200);
  const commit = JSON.parse(calls.find(c => c.url.includes('/rpc/')).body);
  assert.equal(commit.p_player_id, userId); assert.equal(commit.p_name, 'Ayu'); assert.equal(commit.p_subdivision, 'DESIGN');
  const upload = calls.find(c => c.url.includes('upload/drive'));
  assert.ok(upload.body.includes(Buffer.from('image/webp')));
  assert.ok(upload.body.includes(Buffer.from('folder-123')));
  assert.ok(!String(result.body).includes('google-token'));
});
test('missing login cannot upload to Drive', async () => {
  const { handler, calls } = setup(); const result = res(); await handler(req({ headers: { host: 'ddd.test' } }), result);
  assert.equal(result.statusCode, 401); assert.equal(calls.length, 0);
});

test('foto Drive tidak dapat dibaca tanpa login walau ID foto diketahui', async () => {
  const { handler, calls } = setup({ existing: true }); const result = res();
  await handler(req({ method: 'GET', headers: { host: 'ddd.test' }, query: { id: driveId } }), result);
  assert.equal(result.statusCode, 401); assert.equal(calls.length, 0);
});
test('date validation uses WIB and rejects backdated attendance before Drive upload', async () => {
  const { handler, calls } = setup(); const result = res(); await handler(req({ body: { ...body, day: '2026-12-31' } }), result);
  assert.equal(result.statusCode, 400); assert.ok(!calls.some(c => c.url.includes('googleapis.com')));
});
test('JPEG disguised as WebP is rejected', async () => {
  const { handler, calls } = setup(); const result = res(); await handler(req({ body: { ...body, photoUrl: `data:image/webp;base64,${Buffer.from('not a webp photo at all').toString('base64')}` } }), result);
  assert.equal(result.statusCode, 400); assert.ok(!calls.some(c => c.url.includes('upload/drive')));
});
test('a second attendance photo on the same day is uploaded to Drive', async () => {
  const { handler, calls } = setup({ existing: true }); const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 200); assert.equal(JSON.parse(result.body).saved, true);
  assert.ok(calls.some(c => c.url.includes('upload/drive')));
});
test('attendance photo upload is capped at 3 per day', async () => {
  const { handler, calls } = setup({ existingCount: 3 }); const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 409);
  assert.match(JSON.parse(result.body).error, /Batas 3 foto/);
  assert.ok(!calls.some(c => c.url.includes('upload/drive')));
});
test('a failed database commit cleans up only the newly created Drive file', async () => {
  const { handler, calls } = setup({ commitFails: true }); const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 503);
  assert.equal(calls.find(c => c.method === 'DELETE').url, `https://www.googleapis.com/drive/v3/files/${driveId}`);
});
test('Drive reads never expose unrelated files outside the dedicated attendance folder', async () => {
  const { handler, calls } = setup({ existing: true, folder: 'unrelated' }); const result = res();
  await handler(req({ method: 'GET', query: { id: driveId } }), result);
  assert.equal(result.statusCode, 404); assert.ok(!calls.some(c => c.url.includes('alt=media')));
});
test('registered Drive photo is served as WebP without browser or CDN caching', async () => {
  const { handler } = setup({ existing: true }); const result = res(); await handler(req({ method: 'GET', query: { id: driveId } }), result);
  assert.equal(result.statusCode, 200); assert.equal(result.headers['Content-Type'], 'image/webp'); assert.deepEqual(result.body, bytes);
  assert.equal(result.headers['Cache-Control'], 'private, no-store');
});

test('trashed Drive files are not served or downloaded', async () => {
  const { handler, calls } = setup({ existing: true, trashed: true }); const result = res();
  await handler(req({ method: 'GET', query: { id: driveId } }), result);
  assert.equal(result.statusCode, 404);
  assert.equal(result.headers['Cache-Control'], 'no-store');
  assert.ok(!calls.some(call => call.url.includes('alt=media')));
});
test('Drive setup failure is explicit and makes no external requests', async () => {
  const result = res(); const handler = createAttendanceHandler({ env: {}, fetchImpl: () => { throw new Error('Must not call'); } });
  await handler(req(), result); assert.equal(result.statusCode, 503); assert.match(JSON.parse(result.body).error, /belum dikonfigurasi/);
});
test('foreign-origin attendance submission is rejected', async () => {
  const { handler, calls } = setup(); const result = res(); await handler(req({ headers: { host: 'ddd.test', origin: 'https://unrelated.test', authorization: 'Bearer user-token' } }), result);
  assert.equal(result.statusCode, 403); assert.equal(calls.length, 0);
});

test('modern secret key works without a legacy key and preserves the user JWT for Auth', async () => {
  const serverEnv = { ...env, SUPABASE_SERVICE_ROLE_KEY: undefined, SUPABASE_SECRET_KEY: 'sb_secret_test_placeholder' };
  const { handler, calls } = setup({ serverEnv }); const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 200);
  const databaseCalls = calls.filter(call => call.url.includes('/rest/v1/'));
  assert.ok(databaseCalls.length > 0);
  for (const call of databaseCalls) {
    assert.equal(call.headers.apikey, serverEnv.SUPABASE_SECRET_KEY);
    assert.equal(call.headers.Authorization, undefined);
  }
  const auth = calls.find(call => call.url.endsWith('/auth/v1/user'));
  assert.equal(auth.headers.apikey, serverEnv.SUPABASE_SECRET_KEY);
  assert.equal(auth.headers.Authorization, 'Bearer user-token');
});

test('modern secret key takes priority when both variable names are configured', async () => {
  const { handler, calls } = setup({ existing: true, serverEnv: { ...env, SUPABASE_SECRET_KEY: 'sb_secret_new_placeholder' } });
  const result = res(); await handler(req(), result); assert.equal(result.statusCode, 200);
  assert.equal(calls.find(call => call.url.includes('/rest/v1/')).headers.apikey, 'sb_secret_new_placeholder');
});

test('legacy service role retains its JWT bearer header', async () => {
  const { handler, calls } = setup({ existing: true }); const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 200);
  const database = calls.find(call => call.url.includes('/rest/v1/'));
  assert.equal(database.headers.apikey, 'server-key');
  assert.equal(database.headers.Authorization, 'Bearer server-key');
});

test('publishable keys cannot be configured as server admin keys', async () => {
  const { handler, calls } = setup({ serverEnv: { ...env, SUPABASE_SECRET_KEY: 'sb_publishable_test_placeholder' } });
  const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 503); assert.equal(calls.length, 0);
});

test('database permission errors identify the missing grant without exposing upstream details', async () => {
  const { handler } = setup({ databaseError: { status: 403, body: { code: '42501', message: 'raw-private-details', details: 'raw-private-query' } } });
  const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 503);
  assert.match(JSON.parse(result.body).error, /Izin server.*42501/);
  assert.ok(!result.body.includes('raw-private'));
});

test('missing Drive column returns a migration error distinct from a bad server key', async () => {
  const { handler } = setup({ databaseError: { status: 400, body: { code: '42703', message: 'raw-private-details' } } });
  const result = res(); await handler(req(), result);
  assert.equal(result.statusCode, 503);
  assert.match(JSON.parse(result.body).error, /Struktur database.*42703/);
  assert.ok(!result.body.includes('raw-private'));
});
