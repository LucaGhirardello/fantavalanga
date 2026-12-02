// Prints the latest TestFlight crash reports of the app (the ones testers send with
// "Condividi" after "FantaValanga si è bloccato"): device, build, comment and the useful
// part of the crash log (exception, reason, crashed thread). Reads only.
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { asc, findApp } from './asc-api.mjs';

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');

const subs = await asc('GET', `/v1/apps/${app.id}/betaFeedbackCrashSubmissions?limit=3&sort=-createdDate`);
console.log(`Crash reports sent by testers: ${subs.data.length}`);
for (const s of subs.data) {
  const a = s.attributes;
  console.log(`\n=== ${a.createdDate}  ${a.deviceModel ?? ''}  iOS ${a.osVersion ?? '?'}  ${a.buildBundleId ?? ''}`);
  if (a.comment) console.log(`Comment: ${a.comment}`);
  try {
    const log = await asc('GET', `/v1/betaFeedbackCrashSubmissions/${s.id}/crashLog`);
    const text = log.data?.attributes?.logText ?? '';
    const lines = text.split('\n');
    // The header lines that say what happened, then the crashed thread and the
    // exception backtrace (where React Native writes the JavaScript error).
    const keep = lines.filter((l) => /^(Exception|Termination|Triggered by|Application Specific|Crashed Thread|Version|OS Version|Code Type)/.test(l));
    console.log(keep.join('\n'));
    // dyld failures name the missing symbol and library on the lines after the reason.
    const term = lines.findIndex((l) => l.startsWith('Termination Reason'));
    if (term >= 0) console.log(lines.slice(term, term + 8).join('\n'));
    const appInfo = lines.findIndex((l) => l.startsWith('Application Specific Information'));
    if (appInfo >= 0) console.log(lines.slice(appInfo, appInfo + 8).join('\n'));
    for (const marker of ['Last Exception Backtrace', /^Thread \d+ Crashed/]) {
      const i = lines.findIndex((l) => (typeof marker === 'string' ? l.startsWith(marker) : marker.test(l)));
      if (i >= 0) console.log(`\n${lines.slice(i, i + 30).join('\n')}`);
    }
    if (!keep.length && text) console.log(lines.slice(0, 60).join('\n'));
  } catch (e) {
    console.log(`Crash log not available: ${e.message}`);
  }
}
