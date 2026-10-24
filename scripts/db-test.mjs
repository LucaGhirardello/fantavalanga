// Runs the SQL rule tests against the linked Supabase database inside a
// transaction that is always rolled back, so nothing is left behind.
// Extra SQL files given as arguments run first (e.g. a migration not pushed yet).
// Usage: npm run db:test [-- extra.sql ...]   (needs `supabase login`/`link`)
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const extras = process.argv.slice(2).map((path) => `-- ${path}\n${read(path)}`);
const tests = readdirSync(new URL('supabase/tests/', root))
  .filter((f) => f.endsWith('.test.sql'))
  .sort()
  .map((f) => `-- ${f}\n${read(`supabase/tests/${f}`)}`);

const out = 'supabase/.temp/db-test.sql';
writeFileSync(new URL(out, root), ['begin;', ...extras, ...tests, 'rollback;', ''].join('\n\n'));

execSync(`npx supabase db query --linked -f ${out}`, { stdio: 'inherit' });
