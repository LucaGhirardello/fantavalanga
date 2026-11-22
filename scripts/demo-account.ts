// Demo account for the App Store and Google Play reviewers (L3): they cannot receive
// the sign-in email, so they get an email + password. Both are GitHub secrets
// (DEMO_EMAIL, DEMO_PASSWORD) and are written only in the stores' review notes, never
// in the repository. Creates or updates the account, then (through the app's own rules)
// a complete team with a captain and a league. Run: Actions → "Demo account".
import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

const url = process.env.SUPABASE_URL ?? '';
const secret = process.env.SUPABASE_SECRET_KEY ?? '';
const anon = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
const email = (process.env.DEMO_EMAIL ?? '').trim().toLowerCase();
const password = process.env.DEMO_PASSWORD ?? '';
if (!url || !secret || !anon) throw new Error('Missing Supabase settings');
if (!email.includes('@') || password.length < 12) throw new Error('Set the secrets DEMO_EMAIL and DEMO_PASSWORD (at least 12 characters)');

const admin = createClient<Database>(url, secret, { auth: { persistSession: false } });

async function main() {
  // 1. The account, confirmed, with the password (updated if it exists already).
  const list = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = list.data?.users.find((u) => u.email?.toLowerCase() === email);
  if (existing) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true });
    if (error) throw new Error(`update demo user: ${error.message}`);
    console.log('demo account: password updated');
  } else {
    const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error(`create demo user: ${error.message}`);
    console.log('demo account: created');
  }

  // 2. Signed in as the demo user: team, lineup and league with the app's own rules.
  const user = createClient<Database>(url, anon, { auth: { persistSession: false } });
  const signed = await user.auth.signInWithPassword({ email, password });
  if (signed.error) throw new Error(`sign in: ${signed.error.message}`);

  const state = await user.rpc('my_team_state');
  if (state.error) throw new Error(`team state: ${state.error.message}`);
  const team = (state.data as { team: { id: number } | null; lineup?: unknown[] | null; editable?: boolean }) ?? { team: null };
  if (!team.team) {
    const created = await user.rpc('create_team', { p_name: 'Squadra Demo' });
    if (created.error) throw new Error(`create team: ${created.error.message}`);
    console.log('team: created');
  }
  const now = (await user.rpc('my_team_state')).data as { lineup?: { athlete_id: number }[] | null; editable?: boolean };
  if ((now.lineup ?? []).length !== 6) {
    if (!now.editable) {
      console.log('team: lineup not saved now (the round is locked): run again after it reopens');
    } else {
      // The most popular affordable athletes: 3 women and 3 men within 100.
      const athletes = (await admin.from('athletes').select('id, gender, price, popularity').eq('active', true).lte('price', 16).order('popularity', { ascending: false })).data ?? [];
      const ids = [...athletes.filter((a) => a.gender === 'F').slice(0, 3), ...athletes.filter((a) => a.gender === 'M').slice(0, 3)].map((a) => a.id);
      const saved = await user.rpc('save_lineup', { p_athlete_ids: ids, p_captain_id: ids[0], p_vice_id: null as unknown as number });
      if (saved.error) throw new Error(`save lineup: ${saved.error.message}`);
      console.log('team: lineup and captain saved');
    }
  }

  const leagues = await user.rpc('my_leagues');
  if (!leagues.error && Array.isArray(leagues.data) && leagues.data.length === 0) {
    const league = await user.rpc('create_league', { p_name: 'Lega Demo' });
    console.log(league.error ? `league: not created (${league.error.message})` : 'league: created');
  } else console.log('league: already there');
  // What the account holds (no email in the log): it must not be someone's real account.
  const me = (await user.auth.getUser()).data.user;
  const mine = ((await user.rpc('my_team_state')).data as { team: { name: string } | null } | null)?.team;
  const role = me ? (await admin.from('profiles').select('role').eq('user_id', me.id).maybeSingle()).data?.role : null;
  const myLeagues = await user.rpc('my_leagues');
  console.log(`account: created ${me?.created_at?.slice(0, 10)}, team "${mine?.name ?? '-'}", role ${role ?? 'user'}, leagues: ${Array.isArray(myLeagues.data) ? (myLeagues.data as { name: string }[]).map((l) => l.name).join(', ') : '-'}`);
  if (role === 'admin') console.log('WARNING: this is an ADMIN account. Use a separate address for the reviewers.');
  await user.auth.signOut();
  console.log('Done. Email and password stay in the GitHub secrets: copy them only into the review notes of the stores.');
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
