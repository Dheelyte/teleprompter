// Generates src/features/preferences/licenses.json from the app's runtime
// dependencies (name, version, licence, homepage). Run from the repo root: node scripts/gen-licenses.js
const fs = require('fs');
const path = require('path');

const root = path.resolve('.');
const pkg = require(path.join(root, 'package.json'));
const out = [];
for (const name of Object.keys(pkg.dependencies).sort()) {
  try {
    const p = require(path.join(root, 'node_modules', name, 'package.json'));
    const license =
      typeof p.license === 'string' ? p.license : (p.license && p.license.type) || 'See package';
    const repo = typeof p.repository === 'string' ? p.repository : p.repository && p.repository.url;
    out.push({
      name,
      version: p.version,
      license,
      url: p.homepage || (repo || '').replace(/^git\+/, '').replace(/\.git$/, ''),
    });
  } catch {
    out.push({ name, version: '?', license: 'Unknown', url: '' });
  }
}
fs.writeFileSync(
  path.join(root, 'src/features/preferences/licenses.json'),
  JSON.stringify(out, null, 2) + '\n',
);
console.log(`${out.length} packages`);
