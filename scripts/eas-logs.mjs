// Prints the log of the latest EAS build for a platform (used by the "EAS build"
// workflow, action logs): the phase where it stopped and its last lines, so a failed
// build can be diagnosed without opening expo.dev.
// Input: the JSON of `eas build:list --limit 1 --platform <p> --json` on stdin.
let input = '';
for await (const chunk of process.stdin) input += chunk;
const [build] = JSON.parse(input);
if (!build) {
  console.log('No builds.');
  process.exit(0);
}
console.log(`${build.platform} ${build.buildProfile} ${build.status} ${build.appVersion}(${build.appBuildVersion ?? ''}) ${build.id}`);
if (build.error) console.log(`error: ${build.error.errorCode ?? ''} ${build.error.message}`);

const lines = [];
for (const url of build.logFiles ?? []) {
  const res = await fetch(url);
  if (!res.ok) {
    console.log(`log file: HTTP ${res.status}`);
    continue;
  }
  for (const raw of (await res.text()).split('\n')) {
    if (!raw.trim()) continue;
    try {
      const entry = JSON.parse(raw);
      lines.push({ phase: entry.phase ?? '', msg: String(entry.msg ?? '').trimEnd() });
    } catch {
      lines.push({ phase: '', msg: raw });
    }
  }
}
const phases = [...new Set(lines.map((l) => l.phase).filter(Boolean))];
console.log(`phases: ${phases.join(' > ')}`);
// The phase that stopped the build: the last one before the closing phases.
const CLOSING = new Set(['ON_BUILD_ERROR_HOOK', 'ON_BUILD_SUCCESS_HOOK', 'ON_BUILD_COMPLETE_HOOK', 'UPLOAD_BUILD_ARTIFACTS', 'FAIL_BUILD', 'COMPLETE_BUILD']);
const failed = phases.filter((p) => !CLOSING.has(p)).at(-1);
const shown = lines.filter((l) => l.phase === failed).slice(-150);
console.log(`\n--- last ${shown.length} lines of ${failed} ---`);
for (const l of shown) console.log(l.msg);
