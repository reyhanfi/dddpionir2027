import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';

const { outputText } = ts.transpileModule(readFileSync(new URL('../src/utils/access.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { canAccessLinkSection, canAddLinkSection, mergeSharedLinks, hasSignedInProfile, requireSignedInProfile } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const sections = ['UMUM', 'ALL_DDD', 'DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL', 'JUNDAN'];

test('pengunjung tidak dapat membaca bagian fitur apa pun', () => {
  assert.deepEqual(sections.filter(section => canAccessLinkSection(null, section)), []);
});
test('setiap anggota memperoleh subdivisi sendiri dan All DDD, dengan Info Umum tetap terpisah', () => {
  for (const subdivision of ['DESIGN', 'DEKOR', 'EDITING', 'DOKUM']) {
    const profile = { subdivision, isOrganizer: false };
    assert.deepEqual(sections.filter(section => canAccessLinkSection(profile, section)), ['UMUM', 'ALL_DDD', subdivision]);
  }
});
test('admin dapat membaca semua subdivisi; bagian organizer lama dinonaktifkan', () => {
  assert.deepEqual(sections.filter(section => canAccessLinkSection({ subdivision: 'DESIGN', isOrganizer: true }, section)), sections.filter(section => section !== 'JUNDAN'));
});
test('keluar dari akun langsung menghapus izin kategori privat', () => {
  assert.equal(canAccessLinkSection({ subdivision: 'EDITING', isOrganizer: false }, 'EDITING'), true);
  assert.equal(canAccessLinkSection(null, 'EDITING'), false);
  assert.equal(canAccessLinkSection(null, 'ALL_DDD'), false);
});

test('tautan All DDD lama digabung ke Info Umum tanpa mengubah identitas atau isi', () => {
  const links = [{ id: '1', section: 'ALL_DDD', title: 'Tautan bersama', url: 'https://example.com' }, { id: '2', section: 'EDITING', title: 'Tautan Editing' }];
  const merged = mergeSharedLinks(links);
  assert.equal(merged[0].section, 'UMUM');
  assert.equal(merged[0].id, '1');
  assert.equal(merged[0].title, links[0].title);
  assert.equal(merged[0].url, links[0].url);
  assert.equal(merged[1].section, 'EDITING');
  assert.equal(links[0].section, 'ALL_DDD');
});

test('fitur memerlukan sesi akun dan profil yang cocok, bukan profil/peran lokal saja', () => {
  assert.equal(hasSignedInProfile(null, { id: 'a' }), false);
  assert.equal(hasSignedInProfile({ id: 'a' }, null), false);
  assert.equal(hasSignedInProfile({ id: 'a' }, { id: 'b' }), false);
  assert.equal(hasSignedInProfile({ id: 'a' }, { id: 'a' }), true);
  assert.throws(() => requireSignedInProfile(null, null), /Masuk/);
  assert.throws(() => requireSignedInProfile({ id: 'a' }, { id: 'b' }), /Masuk/);
});

test('pengurus Internal dapat melihat semua subdivisi tanpa memperoleh arsip atau hak admin', () => {
  const internal = { subdivision: 'INTERNAL', isOrganizer: false };
  assert.deepEqual(sections.filter(section => canAccessLinkSection(internal, section)), sections.filter(section => section !== 'JUNDAN'));
  assert.deepEqual(sections.filter(section => canAddLinkSection(internal, section)), ['UMUM', 'ALL_DDD', 'INTERNAL']);
  assert.equal(canAccessLinkSection({ subdivision: 'EDITING', isOrganizer: false }, 'INTERNAL'), false);
  assert.equal(canAddLinkSection(null, 'UMUM'), false);
});

test('bagian Organizer lama tidak dapat dibuka atau ditambah dari UI, termasuk oleh admin', () => {
  const admin = { subdivision: 'INTERNAL', isOrganizer: true };
  assert.equal(canAccessLinkSection(admin, 'JUNDAN'), false);
  assert.equal(canAddLinkSection(admin, 'JUNDAN'), false);
});
