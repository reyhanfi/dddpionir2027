import { readdirSync, existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServiceWorker } from './pwa-worker.mjs';

const output = resolve('dist');
function walk(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const name = `${prefix}${entry.name}`;
    return entry.isDirectory() ? walk(resolve(directory, entry.name), `${name}/`) : [name];
  });
}
const bundle = walk(resolve(output, 'assets')).map(name => `/assets/${name.split('/').map(encodeURIComponent).join('/')}`);
const uiAssets = [
  '/manifest.webmanifest', '/offline.html', '/favicon-ddd.png', '/media/ddd-logo.webp',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/apple-touch-icon.png',
  '/fonts/dm-sans-variable.woff2',
];
for (const name of uiAssets) {
  if (!existsSync(resolve(output, name.slice(1)))) throw new Error(`PWA asset missing: ${name}`);
}
const precache = [...uiAssets, ...bundle.filter(name => /\.(js|css)$/.test(name))];
const heroAssets = walk(resolve(output, 'media/hero')).map(name => `/media/hero/${name}`);
writeFileSync(resolve(output, 'sw.js'), createServiceWorker({ version: Date.now().toString(36), precache, assets: [...uiAssets, ...bundle, ...heroAssets] }));
console.log(`PWA ready: manifest, app icons, offline page, ${precache.length} public UI assets.`);
