// Cloudflare Pages never uploads folders named "node_modules", and the web export keeps
// the icon fonts (Ionicons) and a few navigation pictures under assets/node_modules/…:
// on fantavalanga.com the icons were missing (Luca, 22/11). This moves that folder to
// assets/nm/ and rewrites the addresses in the built files.
// Usage: npx tsx scripts/flatten-assets.mjs dist
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2];
if (!dist) throw new Error('usage: flatten-assets.mjs <dist>');
const from = join(dist, 'assets', 'node_modules');
if (!existsSync(from)) {
  console.log('no assets/node_modules: nothing to do');
  process.exit(0);
}
renameSync(from, join(dist, 'assets', 'nm'));

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
let files = 0;
for (const file of walk(dist).filter((f) => /\.(js|html|css|json|map)$/.test(f))) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes('/assets/node_modules/')) continue;
  writeFileSync(file, text.replaceAll('/assets/node_modules/', '/assets/nm/'));
  files++;
}
const left = walk(dist).filter((f) => f.includes(`${'node_modules'}`));
if (left.length > 0) throw new Error(`still under node_modules: ${left.slice(0, 3).join(', ')}`);
console.log(`assets/node_modules → assets/nm (${files} files rewritten)`);
