// Position changes in the general standings (SPEC 5b, D1): where each team was
// before the last round, from its points minus the points of the last round.

export interface RankedRow {
  team_id: number;
  points: number;
  last_round_points: number;
  rank: number;
}

/** Positions gained (+) or lost (−) since the round before; 0 when nothing to compare. */
export function rankChanges(rows: RankedRow[]): Map<number, number> {
  const before = [...rows]
    .map((r) => ({ id: r.team_id, points: r.points - r.last_round_points, now: r.rank }))
    // Same points before: keep today's order, so ties do not show fake moves.
    .sort((a, b) => b.points - a.points || a.now - b.now);
  const changes = new Map<number, number>();
  let rank = 0;
  let prevPoints: number | null = null;
  before.forEach((r, i) => {
    if (r.points !== prevPoints) rank = i + 1;
    prevPoints = r.points;
    changes.set(r.id, rows.length > 1 && rows.some((x) => x.last_round_points !== 0) ? rank - r.now : 0);
  });
  return changes;
}
