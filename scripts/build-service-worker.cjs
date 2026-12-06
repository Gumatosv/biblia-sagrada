const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const build = path.resolve(root, process.argv[2] || 'build');
if (![path.join(root, 'build'), path.join(root, 'build-public')].includes(build)) throw new Error('Pasta de build inválida.');
const manifest = JSON.parse(fs.readFileSync(path.join(build, 'asset-manifest.json'), 'utf8'));
const assets = [...new Set([
  '/index.html', '/manifest.json',
  '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/icon-maskable.png',
  ...Object.values(manifest.files).filter(file => !file.endsWith('.map') && !file.endsWith('/bible-nvi.json')),
])].sort();
// Preserve the original source locally, but disable NVI in every generated build.
const legacyBible = path.join(build, 'bible-nvi.json');
if (fs.existsSync(legacyBible)) fs.unlinkSync(legacyBible);
if (assets.some(file => !file.startsWith('/') || file.startsWith('//') || file.includes('..'))) {
  throw new Error('O build PWA requer publicação na raiz de um domínio.');
}
const hash = crypto.createHash('sha256');
for (const file of assets) hash.update(fs.readFileSync(path.join(build, file.slice(1))));
const template = fs.readFileSync(path.join(root, 'public/service-worker.js'), 'utf8');
hash.update(template);
const version = hash.digest('hex').slice(0, 16);
fs.writeFileSync(path.join(build, 'service-worker.js'), template
  .replace('__BUILD_ID__', version).replace('__PRECACHE_MANIFEST__', JSON.stringify(assets)));
console.log(`PWA: ${assets.length} arquivos preparados para leitura offline (${version}).`);
