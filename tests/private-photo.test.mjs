import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';
const { outputText } = ts.transpileModule(readFileSync(new URL('../src/utils/privatePhoto.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
const { createPrivatePhotoLoader } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const origin = () => 'https://ddd.test';

test('foto tidak dikirim atau dimuat tanpa sesi login', async () => {
  const load = createPrivatePhotoLoader({ origin, getAccessToken: async () => null, downloadStorage: () => assert.fail('storage called'), fetchImpl: () => assert.fail('network called') });
  await assert.rejects(load('/api/attendance-photo?id=example'), /Masuk/);
});
test('foto Drive memakai header token tanpa token di URL', async () => {
  const load = createPrivatePhotoLoader({ origin, getAccessToken: async () => 'user-token', downloadStorage: () => assert.fail('storage called'), fetchImpl: async (url, options) => {
    assert.equal(url, '/api/attendance-photo?id=example');
    assert.equal(options.headers.Authorization, 'Bearer user-token');
    assert.equal(options.cache, 'no-store');
    return new Response(new Blob(['photo'], { type: 'image/webp' }));
  } });
  assert.equal((await load('/api/attendance-photo?id=example')).type, 'image/webp');
});
test('token tidak diteruskan ke host foto asing', async () => {
  const load = createPrivatePhotoLoader({ origin, getAccessToken: async () => 'user-token', downloadStorage: () => assert.fail('storage called'), fetchImpl: () => assert.fail('token could leak') });
  await assert.rejects(load('https://other.test/api/attendance-photo?id=example'), /tidak didukung/);
});
test('URL publik Storage lama dan referensi baru diunduh melalui Storage berautentikasi', async () => {
  const paths = [];
  const load = createPrivatePhotoLoader({ origin, getAccessToken: async () => 'user-token', downloadStorage: async (bucket, path) => { paths.push([bucket, path]); return new Blob(['photo']); }, fetchImpl: () => assert.fail('public fetch called') });
  await load('https://project.supabase.co/storage/v1/object/public/equipment-photos/pickup/foto.webp');
  await load('storage://attendance-photos/user/2027-01-01.webp');
  assert.deepEqual(paths, [['equipment-photos', 'pickup/foto.webp'], ['attendance-photos', 'user/2027-01-01.webp']]);
});
