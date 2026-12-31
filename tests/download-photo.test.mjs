import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';

const { outputText } = ts.transpileModule(readFileSync(new URL('../src/utils/downloadPhoto.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { downloadAttendancePhoto } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const entry = { name: 'Ayu / Putri', day: '2027-01-01', photoUrl: '/api/attendance-photo?id=test_photo' };
const readPhoto = async url => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('Foto tidak tersedia atau sudah dihapus');
  return response.blob();
};

test('save photo fetches fresh image bytes and starts a download with a safe filename', async context => {
  const calls = [];
  const link = { style: {}, click() { calls.push('click'); }, remove() { calls.push('remove'); } };
  const previousDocument = globalThis.document; const previousWindow = globalThis.window;
  globalThis.document = { createElement: () => link, body: { appendChild: () => calls.push('append') } };
  globalThis.window = { setTimeout: callback => { callback(); return 1; } };
  context.after(() => { globalThis.document = previousDocument; globalThis.window = previousWindow; });
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, entry.photoUrl); assert.equal(options.cache, 'no-store');
    return new Response(new Blob(['photo-bytes'], { type: 'image/webp' }));
  });
  context.mock.method(URL, 'createObjectURL', () => 'blob:photo-test');
  const revoke = context.mock.method(URL, 'revokeObjectURL', () => {});
  await downloadAttendancePhoto(entry, readPhoto);
  assert.equal(link.href, 'blob:photo-test');
  assert.equal(link.download, 'Ayu  Putri_DDD_2027-01-01.webp');
  assert.deepEqual(calls, ['append', 'click', 'remove']);
  assert.equal(revoke.mock.calls[0].arguments[0], 'blob:photo-test');
});

test('deleted photo is not downloaded as an error response', async context => {
  context.mock.method(globalThis, 'fetch', async () => new Response('not found', { status: 404 }));
  await assert.rejects(downloadAttendancePhoto(entry, readPhoto), /tidak tersedia atau sudah dihapus/);
});

test('HTML or JSON returned instead of an image cannot be saved as a photo', async context => {
  context.mock.method(globalThis, 'fetch', async () => new Response('<html>error</html>', { headers: { 'Content-Type': 'text/html' } }));
  await assert.rejects(downloadAttendancePhoto(entry, readPhoto), /File foto tidak valid/);
});
