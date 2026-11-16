// New rule (Luca, 16/11/2026): a round ("giornata") is a block of races on consecutive
// days, not a calendar week; a day without races starts a new block. This regroups the
// season's races into blocks: rounds already locked or played must stay as they are
// (the script stops otherwise), the later ones get new dates, races and lock times,
// and the missing rounds are added. References to the changed rounds (team lineups,
// captains, leagues) are moved to the round with the same first race day.
// Dry run by default; "-apply" in the script name (the -apply wrapper) writes.
// Run from GitHub: Actions → "DB fix" → "2026-11-16-race-blocks" (check), then
// "2026-11-16-race-blocks-apply".

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { blockOf, raceBlocks } from '@/sync/blocks';
import { roundLockAt } from '@/sync/lock';
import { must } from '@/sync/recompute';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

export async function regroup(apply: boolean) {
  const now = Date.now();
  const season = must(await db.from('rounds').select('season').order('season', { ascending: false }).limit(1), 'read season')[0].season;
  const rounds = must(await db.from('rounds').select('id, number, start_date, end_date, lock_at').eq('season', season).order('number'), 'read rounds');
  const races = must(
    await db.from('races').select('id, round_id, race_date, start_time, status, location').in('round_id', rounds.map((r) => r.id)).order('race_date'),
    'read races',
  );
  const blocks = raceBlocks(races.filter((r) => r.status !== 'cancelled').map((r) => r.race_date));
  const target = new Map(races.map((r) => [r.id, blockOf(blocks, r.race_date) + 1]));
  const number = new Map(rounds.map((r) => [r.id, r.number]));
  console.log(`season ${season}: ${races.length} races, ${rounds.length} rounds now, ${blocks.length} blocks`);

  // Rounds already locked (or played) must be exactly their block.
  const frozen = rounds.filter((r) => r.lock_at && Date.parse(r.lock_at) <= now);
  for (const r of frozen) {
    const moved = races.filter((x) => (x.round_id === r.id) !== (target.get(x.id) === r.number));
    if (moved.length) throw new Error(`round ${r.number} is locked but its races would change: ${moved.map((x) => `${x.race_date} ${x.location}`).join(', ')}`);
  }
  const firstChanged = Math.min(
    ...rounds.filter((r) => races.some((x) => (x.round_id === r.id) !== (target.get(x.id) === r.number))).map((r) => r.number),
    blocks.length + 1,
  );
  console.log(`locked rounds unchanged: ${frozen.map((r) => r.number).join(', ') || 'none'}; first changed round: ${firstChanged}`);

  // Team data pointing at rounds that change: move it to the round of the same first day.
  const changedIds = rounds.filter((r) => r.number >= firstChanged).map((r) => r.id);
  const firstDay = (roundId: number) => races.filter((x) => x.round_id === roundId && x.status !== 'cancelled').map((x) => x.race_date).sort()[0];
  const remap = (roundId: number) => {
    const d = firstDay(roundId) ?? rounds.find((r) => r.id === roundId)!.start_date;
    return blockOf(blocks, d) + 1;
  };
  const [members, teamRounds, leagues] = await Promise.all([
    db.from('team_members').select('id, from_round, to_round').or(`from_round.in.(${changedIds}),to_round.in.(${changedIds})`),
    db.from('team_rounds').select('team_id, round_id').in('round_id', changedIds),
    db.from('leagues').select('id, name, start_round_id').in('start_round_id', changedIds),
  ]).then(([a, b, c]) => [must(a, 'read members'), must(b, 'read team rounds'), must(c, 'read leagues')] as const);
  console.log(`references to changed rounds: ${members.length} lineup rows, ${teamRounds.length} team rounds, ${leagues.length} leagues`);
  for (const l of leagues) console.log(`  league "${l.name}" starts at round ${number.get(l.start_round_id)} → ${remap(l.start_round_id)}`);
  if (teamRounds.length) throw new Error('team rounds exist for rounds that would change: stop and check by hand');

  // The plan.
  for (let i = 0; i < blocks.length; i++) {
    const n = i + 1;
    const rs = races.filter((x) => target.get(x.id) === n);
    const old = rounds.find((r) => r.number === n);
    const lock = roundLockAt(rs);
    const tag = n < firstChanged ? '=' : old ? '~' : '+';
    console.log(`${tag} G${n}\t${blocks[i].start} → ${blocks[i].end}\tlock ${lock}\t${[...new Set(rs.map((x) => x.location))].join(', ')} (${rs.length})`);
  }
  if (!apply) return console.log('dry run: nothing written');

  // Rounds not locked yet: dates from the first to the last race day and the lock time;
  // the missing ones are added (numbers stay 1..N).
  const idOf = new Map(rounds.map((r) => [r.number, r.id]));
  const firstOpen = Math.max(0, ...frozen.map((r) => r.number)) + 1;
  for (let i = firstOpen - 1; i < blocks.length; i++) {
    const n = i + 1;
    const lock = roundLockAt(races.filter((x) => target.get(x.id) === n));
    const row = { start_date: blocks[i].start, end_date: blocks[i].end, lock_at: lock };
    if (idOf.has(n)) must(await db.from('rounds').update(row).eq('id', idOf.get(n)!), `update round ${n}`);
    else {
      const added = must(await db.from('rounds').insert({ season, number: n, ...row }).select('id').single(), `add round ${n}`);
      idOf.set(n, added.id);
    }
  }
  // Leagues and lineups first (they point at round ids, which keep their numbers).
  for (const l of leagues) must(await db.from('leagues').update({ start_round_id: idOf.get(remap(l.start_round_id))! }).eq('id', l.id), 'move league');
  for (const m of members) {
    const patch: { from_round?: number; to_round?: number } = {};
    if (changedIds.includes(m.from_round)) patch.from_round = idOf.get(remap(m.from_round))!;
    if (m.to_round !== null && changedIds.includes(m.to_round)) patch.to_round = idOf.get(remap(m.to_round))!;
    must(await db.from('team_members').update(patch).eq('id', m.id), 'move lineup row');
  }
  // Races into their block.
  for (const x of races) {
    const id = idOf.get(target.get(x.id)!)!;
    if (x.round_id !== id) must(await db.from('races').update({ round_id: id }).eq('id', x.id), 'move race');
  }
  // Rounds left without races (blocks fewer than the old weeks).
  for (const r of rounds.filter((r) => r.number > blocks.length)) must(await db.from('rounds').delete().eq('id', r.id), `delete round ${r.number}`);
  console.log('applied');
}

if (process.argv[1]?.endsWith('2026-11-16-race-blocks.ts')) void regroup(false);
