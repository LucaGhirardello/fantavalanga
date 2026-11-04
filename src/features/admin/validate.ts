/** Same limits as the database checks on jury_bonus_types. */
export function validBonusType(e: { code: string; label: string; points: string }): boolean {
  const points = Number(e.points);
  const label = e.label.trim();
  return (
    /^[A-Z][A-Z0-9_]*$/.test(e.code) &&
    label.length >= 2 &&
    label.length <= 60 &&
    Number.isInteger(points) &&
    points >= 1 &&
    points <= 15
  );
}
