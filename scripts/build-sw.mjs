// Runs after `expo export`. Writes dist/sw.js with the list of files the app needs offline.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => relative('dist', join(f.parentPath, f.name)).split(sep).join('/'))
  .filter((f) => f !== 'sw.js' && !f.startsWith('ocr/') && !f.endsWith('.map') && !/^(\+not-found|_sitemap)/.test(f))
  .sort();

const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join('dist', f)));
const version = hash.digest('hex').slice(0, 12);

const urls = files.map((f) => (f.endsWith('.html') ? `/${f.slice(0, -5)}`.replace(/\/index$/, '/') : `/${f}`));

writeFileSync('dist/sw.js', readFileSync('scripts/sw.template.js', 'utf8').replace('__VERSION__', version).replace('__URLS__', JSON.stringify(urls)));
console.log(`sw.js: ${urls.length} files, version ${version}`);
