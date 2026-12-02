// Checks a built iPhone app before it goes to TestFlight (02/12: builds 4 and 5 closed at
// launch with "DYLD Symbol missing": a prebuilt Expo framework asked another framework
// of the app for a function that version did not have).
// For every binary of the app (the app itself and Frameworks/*.framework), reads which
// symbols it takes from which library (llvm-objdump --dyld-info) and, for the libraries
// that are inside the app, checks that the library really exports each of them.
// Usage: node scripts/ipa-check.mjs path/to/FantaValanga.app   (exit 1 if anything is missing)
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const appDir = process.argv[2];
if (!appDir || !existsSync(appDir)) throw new Error('Usage: node scripts/ipa-check.mjs path/to/App.app');
const OBJDUMP = process.env.LLVM_OBJDUMP ?? 'llvm-objdump';
const NM = process.env.LLVM_NM ?? 'llvm-nm';
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });

// Binaries inside the app: name -> path.
const binaries = new Map();
const main = basename(appDir).replace(/\.app$/, '');
binaries.set(main, join(appDir, main));
const fwDir = join(appDir, 'Frameworks');
if (existsSync(fwDir)) {
  for (const entry of readdirSync(fwDir)) {
    if (!entry.endsWith('.framework')) continue;
    const name = entry.replace(/\.framework$/, '');
    const path = join(fwDir, entry, name);
    if (existsSync(path)) binaries.set(name, path);
  }
}

const exported = new Map();
const exportsOf = (name) => {
  if (!exported.has(name)) {
    const out = run(NM, ['-gU', '--defined-only', binaries.get(name)]);
    exported.set(name, new Set(out.split('\n').map((l) => l.trim().split(/\s+/).at(-1)).filter(Boolean)));
  }
  return exported.get(name);
};

let missing = 0;
let checked = 0;
for (const [name, path] of binaries) {
  const out = run(OBJDUMP, ['--macho', '--dyld-info', path]);
  for (const line of out.split('\n')) {
    // "... bind   0x0    ExpoModulesCore    _$s15ExpoModulesCore..." (weak imports may be absent)
    if (/\(weak/.test(line)) continue;
    const m = line.match(/\sbind\s+\S+\s+(\S+)\s+(\S+)\s*$/);
    if (!m) continue;
    const [, lib, symbol] = m;
    if (lib === name || !binaries.has(lib)) continue; // system libraries, or itself
    checked += 1;
    if (!exportsOf(lib).has(symbol)) {
      missing += 1;
      console.log(`MISSING  ${name} needs ${symbol} from ${lib}`);
    }
  }
}
console.log(`${binaries.size} binaries, ${checked} links between the app's own libraries checked, ${missing} missing`);
if (missing) process.exitCode = 1;
