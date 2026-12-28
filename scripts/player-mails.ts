// Sends the two automatic emails to new players (Luca, 27/12/2026), with the notification to
// those who allowed them. Runs after each FIS import ("FIS sync" workflow), by day only.
//   npx tsx scripts/player-mails.ts          the emails due now
//   npx tsx scripts/player-mails.ts --test   both emails, only to the demo address (DEMO_EMAIL)
// Needs the secret BREVO_MAIL_KEY (a Brevo API key); without it nothing is sent.
// The log is public: never print addresses, names or ids.

import { createClient } from '@supabase/supabase-js';

import { LEGAL, strings } from '@/constants/strings';
import type { Database } from '@/lib/database.types';
import { isMailHour, playerMail, playerPush, type PlayerMailKind } from '@/mail/player-mails';
import { must } from '@/sync/recompute';

import { deliver, readSubscriptions } from './push';

/** Brevo's free plan sends 300 emails a day, sign-in codes included: leave most of them to the codes. */
const MAX_A_DAY = 100;
const KEY = (process.env.BREVO_MAIL_KEY ?? '').trim();

/** 'refused' = surely not sent; 'unknown' = no answer, it may have left. */
async function send(to: string, kind: PlayerMailKind, token: string): Promise<{ state: 'sent' | 'refused' | 'unknown'; why?: string }> {
  const mail = playerMail(kind, token, process.env.MAIL_IMAGES || undefined);
  let res: Response;
  try {
    res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: strings.appName, email: 'noreply@fantavalanga.com' },
        replyTo: { email: LEGAL.contact, name: strings.appName },
        to: [{ email: to }],
        subject: mail.subject,
        htmlContent: mail.html,
        textContent: mail.text,
        headers: { 'List-Unsubscribe': `<${mail.stop}>, <mailto:${LEGAL.contact}?subject=Stop%20mail>` },
        tags: [`player-${kind}`],
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { state: 'unknown', why: 'no answer' };
  }
  if (res.ok) return { state: 'sent' };
  // Only the code: Brevo's message can repeat the address.
  const code = ((await res.json().catch(() => ({}))) as { code?: string }).code ?? '';
  return { state: res.status >= 500 ? 'unknown' : 'refused', why: `${res.status} ${code}`.trim() };
}

async function test() {
  const to = (process.env.DEMO_EMAIL ?? '').trim();
  if (!KEY || !to.includes('@')) throw new Error('Set the secrets BREVO_MAIL_KEY and DEMO_EMAIL');
  let failed = 0;
  for (const kind of ['team', 'league'] as const) {
    const r = await send(to, kind, '00000000-0000-0000-0000-000000000000');
    console.log(`${r.state === 'sent' ? 'OK   ' : 'ERROR'} test email "${kind}": ${r.state} ${r.why ?? ''}`);
    if (r.state !== 'sent') failed++;
  }
  if (failed) process.exit(1);
}

async function main() {
  if (!KEY) return console.log('player emails: no BREVO_MAIL_KEY, nothing sent');
  if (!isMailHour(Date.now())) return console.log('player emails: only by day');
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error('Missing Supabase settings');
  const db = createClient<Database>(url, secret, { auth: { persistSession: false } });

  const [latest] = must(await db.from('rounds').select('season').order('season', { ascending: false }).limit(1), 'read season');
  const due = must(await db.rpc('due_player_mails', { p_season: latest.season }), 'read due emails');
  const day = await db.from('player_mails').select('user_id', { count: 'exact', head: true }).gte('sent_at', new Date(Date.now() - 86_400_000).toISOString());
  if (day.error) throw new Error(`count emails: ${day.error.message}`);
  const batch = due.slice(0, Math.max(0, MAX_A_DAY - (day.count ?? 0)));

  const sent: { userId: string; kind: PlayerMailKind }[] = [];
  let problem = '';
  for (const { user_id, email, kind: k } of batch) {
    const kind = k as PlayerMailKind;
    // Marked first: an overlapping run cannot send it twice.
    const token = must(await db.rpc('claim_player_mail', { p_user: user_id, p_kind: kind }), 'claim email');
    if (!token) continue;
    const r = await send(email, kind, token);
    if (r.state === 'sent') {
      sent.push({ userId: user_id, kind });
      continue;
    }
    problem = r.why ?? r.state;
    // Surely not sent: due again at the next run. A wrong address (400) stays marked, or it would block the queue.
    if (r.state === 'refused' && !problem.startsWith('400')) {
      await db.from('player_mails').delete().eq('user_id', user_id).eq('kind', kind);
      break; // the key or the daily limit: the others would fail too
    }
  }
  if (sent.length > 0) {
    const subs = await readSubscriptions(db);
    const messages = sent.map(({ userId, kind }) => ({ userId, kind: 'notice' as const, ref: `mail:${kind}`, ...playerPush(kind) }));
    await deliver(db, messages.filter((m) => subs.some((s) => s.user_id === m.userId)), subs, console.log);
  }
  console.log(`player emails: ${sent.length} sent, ${due.length - batch.length} left for tomorrow`);
  if (problem) {
    console.log(`::warning::player emails: Brevo refused at least one (${problem})`);
    process.exitCode = 1;
  }
}

void (process.argv.includes('--test') ? test() : main()).catch((e) => {
  console.log(`::error::player emails: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
});
