// Sends the push notifications due now (SPEC 5b, F1), after each FIS import.
// What to send is decided by src/push/plan.ts; this file reads the data, signs
// with the VAPID keys kept in Supabase Vault and records what went out.

import type { SupabaseClient } from '@supabase/supabase-js';
import webpush from 'web-push';

import type { Database } from '@/lib/database.types';
import { planPushes, romeDate, type PushPrefs, type PushUser } from '@/push/plan';
import { must } from '@/sync/recompute';

type Db = SupabaseClient<Database>;
const DEFAULT_PREFS: PushPrefs = { lock: true, results: true, start: false };
const DAY = 86_400_000;

export async function sendPushes(db: Db, season: string, note: (line: string) => void) {
  const subs = must(await db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth'), 'read subscriptions');
  if (subs.length === 0) return;
  const keys = await db.rpc('push_keys');
  const key = keys.data?.[0];
  if (keys.error || !key?.public_key || !key.private_key) {
    note(`  ! push: keys not available (${keys.error?.message ?? 'run the Push setup workflow'})`);
    return;
  }
  webpush.setVapidDetails('https://fantavalanga.expo.app', key.public_key, key.private_key);

  const now = Date.now();
  const today = romeDate(now);
  const yesterday = romeDate(now - DAY);
  const rounds = must(await db.from('rounds').select('id, number, lock_at').eq('season', season), 'read rounds');
  const number = new Map(rounds.map((r) => [r.id, r.number]));
  const races = must(
    await db
      .from('races')
      .select('id, round_id, race_date, start_time, location, discipline, gender, status')
      .in('round_id', rounds.map((r) => r.id))
      .in('race_date', [yesterday, today]),
    'read races',
  ).map((r) => ({ ...r, round_number: number.get(r.round_id) ?? 0 }));
  const raceIds = races.map((r) => r.id);
  const [startList, results, scores] = raceIds.length
    ? await Promise.all([
        db.from('race_start_list').select('race_id, athlete_id, bib').in('race_id', raceIds),
        db.from('race_results').select('race_id, athlete_id, rank, status').in('race_id', raceIds),
        db.from('athlete_race_scores').select('race_id, athlete_id, total').in('race_id', raceIds),
      ]).then(([a, b, c]) => [must(a, 'read start lists'), must(b, 'read results'), must(c, 'read scores')] as const)
    : [[], [], []];
  const totals = new Map(scores.map((s) => [`${s.race_id}:${s.athlete_id}`, s.total]));

  // The round of the latest race already started or run (yesterday or today): whose lineup counts.
  const latest = [...races].sort((a, b) => b.race_date.localeCompare(a.race_date))[0];
  const round = latest ? rounds.find((r) => r.id === latest.round_id) : undefined;

  const userIds = [...new Set(subs.map((s) => s.user_id))];
  const [prefs, teams, log] = await Promise.all([
    db.from('push_prefs').select('user_id, lock, results, start').in('user_id', userIds),
    db.from('teams').select('id, user_id, name, first_round_id').eq('season', season).in('user_id', userIds),
    db.from('push_log').select('user_id, kind, ref, sent_at').in('user_id', userIds).gte('sent_at', new Date(now - 3 * DAY).toISOString()),
  ]).then(([a, b, c]) => [must(a, 'read push prefs'), must(b, 'read teams'), must(c, 'read push log')] as const);

  const teamIds = teams.map((t) => t.id);
  // Members also outside race days: the day-before reminder needs the changes made.
  const members = teamIds.length
    ? must(await db.from('team_members').select('team_id, athlete_id, from_round, to_round').in('team_id', teamIds), 'read team members')
    : [];
  const teamRounds =
    round && teamIds.length
      ? must(await db.from('team_rounds').select('team_id, captain_id').eq('round_id', round.id).in('team_id', teamIds), 'read captains')
      : [];
  const athleteIds = [...new Set(members.map((m) => m.athlete_id))];
  const athletes = athleteIds.length
    ? must(await db.from('athletes').select('id, first_name, last_name').in('id', athleteIds), 'read athletes')
    : [];

  const startOfToday = Date.parse(`${today}T00:00:00Z`) - 2 * 3_600_000; // safe side of midnight in Italy
  const users: PushUser[] = userIds.map((userId) => {
    const team = teams.find((t) => t.user_id === userId);
    const p = prefs.find((x) => x.user_id === userId);
    const mine = log.filter((l) => l.user_id === userId);
    const lineup =
      team && round
        ? members
            .filter(
              (m) =>
                m.team_id === team.id &&
                (number.get(m.from_round) ?? 0) <= round.number &&
                (m.to_round === null || (number.get(m.to_round) ?? 0) > round.number),
            )
            .map((m) => m.athlete_id)
        : [];
    return {
      userId,
      prefs: p ? { lock: p.lock, results: p.results, start: p.start } : DEFAULT_PREFS,
      teamName: team?.name ?? '',
      firstRound: team?.first_round_id ? (number.get(team.first_round_id) ?? null) : null,
      lineup,
      captainId: team ? (teamRounds.find((r) => r.team_id === team.id)?.captain_id ?? null) : null,
      // Athletes entering the lineup in each round: in the rounds after the first, the changes used.
      changes: team
        ? members
            .filter((m) => m.team_id === team.id)
            .reduce<Record<number, number>>((acc, m) => {
              const n = number.get(m.from_round) ?? 0;
              acc[n] = (acc[n] ?? 0) + 1;
              return acc;
            }, {})
        : {},
      sentToday: mine.filter((l) => l.kind !== 'start' && Date.parse(l.sent_at) >= startOfToday && romeDate(Date.parse(l.sent_at)) === today).length,
      sent: new Set(mine.map((l) => `${l.kind}:${l.ref}`)),
    };
  });

  const messages = planPushes({
    now,
    rounds,
    races,
    startList,
    results: results.map((r) => ({ ...r, total: totals.get(`${r.race_id}:${r.athlete_id}`) ?? null })),
    athletes: new Map(athletes.map((a) => [a.id, a])),
    users: users.filter((u) => u.teamName !== ''),
  });

  let sent = 0;
  let gone = 0;
  for (const m of messages) {
    // Recorded first: if two imports overlap, only one of them sends.
    const logged = await db.from('push_log').insert({ user_id: m.userId, kind: m.kind, ref: m.ref }).select('user_id');
    if (logged.error || logged.data.length === 0) continue;
    const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: `${m.kind}:${m.ref}` });
    for (const s of subs.filter((x) => x.user_id === m.userId)) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: m.kind === 'start' ? 600 : 12 * 3600,
          urgency: m.kind === 'start' ? 'high' : 'normal',
        });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        // The browser dropped the subscription (app removed, permission revoked).
        if (status === 404 || status === 410) {
          await db.from('push_subscriptions').delete().eq('id', s.id);
          gone++;
        } else note(`  ! push to a device failed (${status ?? (e instanceof Error ? e.message : e)})`);
      }
    }
  }
  if (messages.length > 0 || gone > 0) note(`push: ${messages.length} notifications, ${sent} delivered${gone ? `, ${gone} old devices removed` : ''}`);
}
