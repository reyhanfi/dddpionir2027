import { readFileSync, existsSync, statSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const { outputText } = ts.transpileModule(readFileSync(new URL('../src/assets/hero-images.generated.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { heroImages } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('every responsive hero variant exists and retains an original source image', () => {
  for (const [name, image] of Object.entries(heroImages)) {
    assert.ok(existsSync(new URL(`../src/assets/hero/${name}`, import.meta.url)), name);
    assert.ok(image.width > 0 && image.height > 0);
    assert.ok(image.variants.length >= 1);
    for (const variant of image.variants) {
      assert.ok(existsSync(new URL(`../public${variant.url}`, import.meta.url)), variant.url);
      assert.ok(variant.width <= image.width);
    }
  }
});
test('HTML discovers the same responsive first hero image before JavaScript and account loading', () => {
  const preload = html.match(/<link[^>]+as="image"[^>]+>/)?.[0];
  assert.ok(preload);
  assert.match(preload, /fetchpriority="high"/);
  for (const variant of heroImages['foto 1.webp'].variants) assert.ok(preload.includes(`${variant.url} ${variant.width}w`));
});
test('small-screen hero, logo and favicon use lightweight derivatives', () => {
  assert.ok(statSync(new URL('../public/media/hero/foto-1-480.webp', import.meta.url)).size < 40000);
  assert.ok(statSync(new URL('../public/media/hero/foto-1-720.webp', import.meta.url)).size < 60000);
  assert.ok(statSync(new URL('../public/media/ddd-logo.webp', import.meta.url)).size < 10000);
  assert.ok(statSync(new URL('../public/favicon-ddd.png', import.meta.url)).size < 4096);
});
