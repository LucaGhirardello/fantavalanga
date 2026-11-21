// Sends a test notification to every device of the admins (Luca), to check that
// push notifications arrive. Run from GitHub: Actions → "Push test" → Run workflow.

import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

import { SITE_ORIGIN } from '@/constants/site';
import type { Database } from '@/lib/database.types';
import { must } from '@/sync/recompute';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

async function main() {
  const keys = must(await db.rpc('push_keys'), 'read keys')[0];
  if (!keys?.public_key || !keys.private_key) throw new Error('No keys: run the Push setup workflow');
  webpush.setVapidDetails(SITE_ORIGIN, keys.public_key, keys.private_key);
  const admins = must(await db.from('profiles').select('user_id').eq('role', 'admin'), 'read admins').map((p) => p.user_id);
  const subs = must(await db.from('push_subscriptions').select('id, endpoint, p256dh, auth, expo_token').in('user_id', admins), 'read devices');
  console.log(`${subs.length} admin devices with notifications on`);
  const title = '⛷️ Avviso di prova';
  const body = 'Se leggi questo, gli avvisi di FantaValanga funzionano.';
  // Phone apps: Expo's push service.
  const phones = subs.filter((s) => s.expo_token);
  if (phones.length > 0) {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(phones.map((s) => ({ to: s.expo_token, title, body, data: { url: '/profile' }, sound: 'default', channelId: 'default' }))),
    });
    console.log(`  app (${phones.length}): ${res.status} ${JSON.stringify(await res.json())}`);
  }
  for (const s of subs) {
    if (!s.endpoint || !s.p256dh || !s.auth) continue;
    try {
      const res = await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body, url: '/profile', tag: 'test' }),
        { TTL: 600 },
      );
      console.log(`  ${new URL(s.endpoint).host}: ${res.statusCode} OK`);
    } catch (e) {
      console.log(`  ${new URL(s.endpoint).host}: failed ${(e as { statusCode?: number }).statusCode ?? (e instanceof Error ? e.message : e)}`);
    }
  }
}

void main();
