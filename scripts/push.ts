// Sends the push notifications due now (SPEC 5b, F1), after each FIS import.
// What to send is decided by src/push/plan.ts; this file reads the data, signs
// with the VAPID keys kept in Supabase Vault and records what went out.

import type { SupabaseClient } from '@supabase/supabase-js';
import webpush from 'web-push';

import { SITE_ORIGIN } from '@/constants/site';
import type { Database } from '@/lib/database.types';
import { planPushes, romeDate, type PushMessage, type PushPrefs, type PushUser } from '@/push/plan';
import { must, readAll } from '@/sync/recompute';

type Db = SupabaseClient<Database>;
const DEFAULT_PREFS: PushPrefs = { lock: true, results: true, start: false };
const DAY = 86_400_000;

/** Runs `work` on every item, `limit` at a time (thousands of devices, L4/L5). */
export async function eachLimited<T>(items: T[], limit: number, work: (item: T) => Promise<void>) {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await work(item);
    }
  });
  await Promise.all(runners);
}

const group = <T, K>(list: T[], key: (x: T) => K) => {
  const map = new Map<K, T[]>();
  for (const x of list) {
    const k = key(x);
    const arr = map.get(k);
    if (arr) arr.push(x);
    else map.set(k, [x]);
  }
  return map;
};

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
type ExpoTicket = { status: 'ok' | 'error'; details?: { error?: string } };

/** Sends to the phone apps through Expo, 100 messages per request (Expo's limit). */
async function sendExpo(messages: { to: string; title: string; body: string; data: Record<string, string> }[]) {
  const gone: string[] = [];
  let ok = 0;
  const failed: string[] = [];
  const batches: (typeof messages)[] = [];
  for (let i = 0; i < messages.length; i += 100) batches.push(messages.slice(i, i + 100));
  await eachLimited(batches, 4, async (batch) => {
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(batch.map((m) => ({ ...m, sound: 'default', channelId: 'default' }))),
      });
      const json = (await res.json()) as { data?: ExpoTicket[]; errors?: { message: string }[] };
      if (!res.ok || !json.data) {
        failed.push(json.errors?.[0]?.message ?? `HTTP ${res.status}`);
        return;
      }
      json.data.forEach((t, i) => {
        if (t.status === 'ok') ok++;
        else if (t.details?.error === 'DeviceNotRegistered') gone.push(batch[i].to);
        else failed.push(t.details?.error ?? 'error');
      });
    } catch (e) {
      failed.push(e instanceof Error ? e.message : String(e));
    }
  });
  return { ok, gone, failed };
}

export type Subscription = Awaited<ReturnType<typeof readSubscriptions>>[number];

/** Every device that allowed notifications. */
export async function readSubscriptions(db: Db) {
  // Page by page: Supabase gives at most 1000 rows per request.
  // The expo_token column arrives with a migration: until it is applied, browsers only.
  return readAll(
    (from, to) => db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth, expo_token').order('id').range(from, to),
    'read subscriptions',
  ).catch(async () =>
    (
      await readAll(
        (from, to) => db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth').order('id').range(from, to),
        'read subscriptions',
      )
    ).map((s) => ({ ...s, expo_token: null as string | null })),
  );
}

export async function sendPushes(db: Db, season: string, note: (line: string) => void) {
  const subs = await readSubscriptions(db);
  if (subs.length === 0) return;

  const now = Date.now();
  const today = romeDate(now);
  const yesterday = romeDate(now - DAY);
  const rounds = must(await db.from('rounds').select('id, number, lock_at').eq('season', season), 'read rounds');
  const number = new Map(rounds.map((r) => [r.id, r.number]));
  const races = must(
    await db
      .from('races')
      .select('id, round_id, race_date, start_time, run2_time, location, discipline, gender, status')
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

  // Everything read by season or by date, never with lists of thousands of ids.
  const since = new Date(now - 3 * DAY).toISOString();
  const [prefs, teams, log] = await Promise.all([
    readAll((from, to) => db.from('push_prefs').select('user_id, lock, results, start').order('user_id').range(from, to), 'read push prefs'),
    readAll((from, to) => db.from('teams').select('id, user_id, name, first_round_id').eq('season', season).order('id').range(from, to), 'read teams'),
    readAll(
      (from, to) => db.from('push_log').select('user_id, kind, ref, sent_at').gte('sent_at', since).order('sent_at').range(from, to),
      'read push log',
    ),
  ]);
  // Notices for the teams (extra snowflakes from the admin, 23/11/2026) of the last 3 days.
  // Before the migration the table does not exist: no notices.
  const noticeRows = await db.from('team_notices').select('id, team_id, kind, amount, total').gte('created_at', since);
  const noticesByTeam = group(noticeRows.error ? [] : noticeRows.data, (n) => n.team_id);
  // Open reports and blocks for the admins (25/12/2026). Before the migration the function
  // does not exist: no alert.
  const alertRows = await db.rpc('moderation_alert');
  const alertByUser = new Map((alertRows.error ? [] : (alertRows.data ?? [])).map((a) => [a.user_id, a]));
  // Members also outside race days: the day-before reminder needs the changes made.
  const members = await readAll(
    (from, to) =>
      db
        .from('team_members')
        .select('team_id, athlete_id, from_round, to_round, teams!inner(season)')
        .eq('teams.season', season)
        .order('id')
        .range(from, to),
    'read team members',
  );
  const teamRounds = round
    ? await readAll(
        (from, to) =>
          db
            .from('team_rounds')
            .select('team_id, captain_id, teams!inner(season)')
            .eq('teams.season', season)
            .eq('round_id', round.id)
            .order('team_id')
            .range(from, to),
        'read captains',
      )
    : [];
  const athleteIds = [...new Set(members.map((m) => m.athlete_id))];
  const athletes = athleteIds.length
    ? must(await db.from('athletes').select('id, first_name, last_name').in('id', athleteIds), 'read athletes')
    : [];

  const teamByUser = new Map(teams.map((t) => [t.user_id, t]));
  const prefsByUser = new Map(prefs.map((p) => [p.user_id, p]));
  const logByUser = group(log, (l) => l.user_id);
  const membersByTeam = group(members, (m) => m.team_id);
  const captainByTeam = new Map(teamRounds.map((r) => [r.team_id, r.captain_id]));
  const userIds = [...new Set(subs.map((s) => s.user_id))];

  const startOfToday = Date.parse(`${today}T00:00:00Z`) - 2 * 3_600_000; // safe side of midnight in Italy
  const users: PushUser[] = userIds.map((userId) => {
    const team = teamByUser.get(userId);
    const p = prefsByUser.get(userId);
    const alert = alertByUser.get(userId);
    const mine = logByUser.get(userId) ?? [];
    const teamMembers = team ? (membersByTeam.get(team.id) ?? []) : [];
    const lineup =
      team && round
        ? teamMembers
            .filter(
              (m) =>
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
      captainId: team ? (captainByTeam.get(team.id) ?? null) : null,
      // Athletes entering the lineup in each round: in the rounds after the first, the changes used.
      changes: teamMembers.reduce<Record<number, number>>((acc, m) => {
        const n = number.get(m.from_round) ?? 0;
        acc[n] = (acc[n] ?? 0) + 1;
        return acc;
      }, {}),
      sentToday: mine.filter((l) => l.kind !== 'start' && Date.parse(l.sent_at) >= startOfToday && romeDate(Date.parse(l.sent_at)) === today).length,
      sent: new Set(mine.map((l) => `${l.kind}:${l.ref}`)),
      notices: team ? (noticesByTeam.get(team.id) ?? []).map((n) => ({ id: n.id, amount: n.amount, total: n.total })) : [],
      moderation: alert ? { latestId: alert.latest_report, open: alert.open_reports } : undefined,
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
  await deliver(db, messages, subs, note);
}

/** Records and sends the messages, each one once (user, kind and ref), to all the user's devices. */
export async function deliver(db: Db, messages: PushMessage[], subs: Subscription[], note: (line: string) => void) {
  if (messages.length === 0) return;
  if (subs.some((s) => s.endpoint)) {
    const keys = await db.rpc('push_keys');
    const key = keys.data?.[0];
    if (keys.error || !key?.public_key || !key.private_key) {
      note(`  ! push: web keys not available (${keys.error?.message ?? 'run the Push setup workflow'})`);
    } else webpush.setVapidDetails(SITE_ORIGIN, key.public_key, key.private_key);
  }

  // Recorded first, 500 at a time: a message already in the log (an overlapping import
  // sent it) comes back as not inserted and is not sent twice.
  const toSend: typeof messages = [];
  for (let i = 0; i < messages.length; i += 500) {
    const chunk = messages.slice(i, i + 500);
    const logged = await db
      .from('push_log')
      .upsert(
        chunk.map((m) => ({ user_id: m.userId, kind: m.kind, ref: m.ref })),
        { onConflict: 'user_id,kind,ref', ignoreDuplicates: true },
      )
      .select('user_id, kind, ref');
    if (logged.error) {
      note(`  ! push log not written (${logged.error.message}): ${chunk.length} notifications skipped`);
      continue;
    }
    const done = new Set(logged.data.map((l) => `${l.user_id}:${l.kind}:${l.ref}`));
    toSend.push(...chunk.filter((m) => done.has(`${m.userId}:${m.kind}:${m.ref}`)));
  }

  const subsByUser = group(subs, (s) => s.user_id);
  let sent = 0;
  let gone = 0;
  const problems = new Map<string, number>();
  const problem = (what: string) => problems.set(what, (problems.get(what) ?? 0) + 1);

  // Browsers: web push, 25 at a time.
  const webJobs = toSend.flatMap((m) =>
    (subsByUser.get(m.userId) ?? [])
      .filter((s) => s.endpoint && s.p256dh && s.auth)
      .map((s) => ({ m, s })),
  );
  await eachLimited(webJobs, 25, async ({ m, s }) => {
    const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url, tag: `${m.kind}:${m.ref}` });
    try {
      await webpush.sendNotification({ endpoint: s.endpoint!, keys: { p256dh: s.p256dh!, auth: s.auth! } }, payload, {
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
      } else problem(`web ${status ?? (e instanceof Error ? e.message : String(e))}`);
    }
  });

  // Phone apps: Expo, 100 per request.
  const expo = toSend.flatMap((m) =>
    (subsByUser.get(m.userId) ?? [])
      .filter((s) => s.expo_token)
      .map((s) => ({ to: s.expo_token!, title: m.title, body: m.body, data: { url: m.url } })),
  );
  if (expo.length > 0) {
    const r = await sendExpo(expo);
    sent += r.ok;
    for (let i = 0; i < r.gone.length; i += 100) await db.from('push_subscriptions').delete().in('expo_token', r.gone.slice(i, i + 100));
    gone += r.gone.length;
    for (const f of r.failed) problem(`app ${f}`);
  }

  note(`push: ${toSend.length} notifications, ${sent} delivered${gone ? `, ${gone} old devices removed` : ''}`);
  for (const [what, n] of problems) note(`  ! push failed ${n}× (${what})`);
}
