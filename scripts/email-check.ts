// Checks that the sign-in emails really leave (custom SMTP on Supabase, docs/EMAIL.md):
//   1. length of the one-time code Supabase generates (the app's field takes 6 to 8 digits);
//      asked through the admin API, sends no email;
//   2. sends EMAIL_CHECK_COUNT real sign-in emails to the demo account (DEMO_EMAIL, an
//      address of Luca's), 65 seconds apart: more than 2 in a row prove that the old
//      limit of 2 emails an hour is gone.
// Prints OK or the exact error for each step; never prints the address, the code or
// the link. Run from GitHub: Actions → "Email check" → Run workflow.
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? '';
const secret = process.env.SUPABASE_SECRET_KEY ?? '';
const anon = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
const email = (process.env.DEMO_EMAIL ?? '').trim().toLowerCase();
const count = Math.min(Math.max(Number(process.env.EMAIL_CHECK_COUNT ?? 3) || 0, 0), 5);
// Supabase lets one address ask for a new email only every 60 seconds.
const GAP_MS = 65_000;
if (!url || !secret || !anon) throw new Error('Missing Supabase settings');
if (!email.includes('@')) throw new Error('Set the secret DEMO_EMAIL');

const admin = createClient(url, secret, { auth: { persistSession: false } });
const visitor = createClient(url, anon, { auth: { persistSession: false } });

async function main() {
  let failures = 0;

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  const otpLength = link?.properties?.email_otp?.length ?? 0;
  if (linkError) {
    failures++;
    console.log(`ERROR code length: ${linkError.status ?? ''} ${linkError.code ?? ''} ${linkError.message}`);
  } else if (otpLength >= 6 && otpLength <= 8) {
    console.log(`OK    code length: ${otpLength} digits`);
  } else {
    failures++;
    console.log(`ERROR code length: ${otpLength} digits, the app takes 6 to 8 (Supabase → Authentication → Sign In / Providers → Email → Email OTP Length)`);
  }

  let sent = 0;
  for (let i = 1; i <= count; i++) {
    // Also before the first one: the code asked above counts as a request for this address.
    await new Promise((resolve) => setTimeout(resolve, GAP_MS));
    // Like the app's "Mandami il codice", for an account that already exists.
    const { error } = await visitor.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) {
      failures++;
      console.log(`ERROR email ${i} of ${count}: ${error.status ?? ''} ${error.code ?? ''} ${error.message}`);
      // 429 = a limit (hourly or per address); anything else = the email service refused.
      break;
    }
    sent++;
    console.log(`OK    email ${i} of ${count}: accepted by the email service`);
  }

  console.log(`\n${sent} of ${count} emails sent to the demo address.`);
  if (failures > 0) {
    console.log(`${failures} check(s) failed.`);
    process.exit(1);
  }
  console.log('All checks passed.');
}

void main();
