// After `expo export -p web` (single-page output), copy index.html to one HTML
// file per screen (login.html, pick.html, ...), so that opening or reloading a
// link such as /pick on the hosting works instead of showing "not found".
// Usage: node scripts/web-routes.mjs dist
import { copyFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const distDir = process.argv[2] ?? 'dist';
const appDir = 'src/app';

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const routes = walk(appDir)
  .map((file) => relative(appDir, file).replace(/\.tsx?$/, '').split(sep))
  .filter((parts) => !parts.some((p) => p.startsWith('_') || p.startsWith('+') || p.includes('[')))
  .map((parts) => parts.filter((p) => !/^\(.*\)$/.test(p)))
  .filter((parts) => parts.length > 0 && !(parts.length === 1 && parts[0] === 'index'))
  .map((parts) => ({
    route: (parts.at(-1) === 'index' ? parts.slice(0, -1) : parts).join('/'),
    index: parts.at(-1) === 'index',
  }));

for (const { route, index } of routes) {
  // Nested routes (e.g. admin/bonus) become admin/bonus.html inside their folder;
  // index routes (admin/index) get both admin.html and admin/index.html.
  const targets = [join(distDir, `${route}.html`), ...(index ? [join(distDir, route, 'index.html')] : [])];
  for (const target of targets) {
    mkdirSync(join(target, '..'), { recursive: true });
    copyFileSync(join(distDir, 'index.html'), target);
    console.log(`/${route} -> ${relative(distDir, target)}`);
  }
}
