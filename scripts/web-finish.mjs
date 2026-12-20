// Finishes the web export so it installs like an app from the phone's home
// screen (manifest + iOS tags) and works on GitHub Pages (404 fallback).
// Usage: node scripts/web-finish.mjs dist /forge-app
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir = 'dist', base = ''] = process.argv.slice(2);
copyFileSync('assets/images/icon.png', join(dir, 'icon.png'));
writeFileSync(
  join(dir, 'manifest.json'),
  JSON.stringify(
    {
      name: 'FORGE',
      short_name: 'FORGE',
      description: 'GAA off-season training',
      start_url: `${base}/`,
      scope: `${base}/`,
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#111315',
      theme_color: '#111315',
      icons: [{ src: `${base}/icon.png`, sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
    },
    null,
    2,
  ),
);
const index = join(dir, 'index.html');
let html = readFileSync(index, 'utf8');
if (!html.includes('rel="manifest"')) {
  html = html.replace(
    '</head>',
    `<link rel="manifest" href="${base}/manifest.json"><link rel="apple-touch-icon" href="${base}/icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="FORGE"><meta name="theme-color" content="#111315"></head>`,
  );
}
writeFileSync(index, html);
copyFileSync(index, join(dir, '404.html')); // deep links and refreshes on GitHub Pages
writeFileSync(join(dir, '.nojekyll'), ''); // serve the _expo folder as-is
console.log('web build finished in', dir);
