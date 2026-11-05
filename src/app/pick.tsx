import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { strings } from '@/constants/strings';
import { AthleteList } from '@/features/athletes/athlete-list';
import type { ListedAthlete } from '@/features/athletes/filter';
import { useAthletes } from '@/features/athletes/use-athletes';
import { canPick, maxAffordablePrice, TEAM_SIZE } from '@/features/team/rules';
import { useTeam } from '@/features/team/team-context';
import { BudgetBar, LineupSlots } from '@/features/team/team-summary';

/**
 * Athlete picker: lists only the athletes that can be bought now (budget, 3+3,
 * and enough credits left for the other empty slots), each with "add".
 */
export default function PickScreen() {
  const { draft, add, remove } = useTeam();
  // Opened from an empty slot: only that gender, and back to the team after one pick.
  const { gender } = useLocalSearchParams<{ gender?: 'M' | 'F' }>();
  const { athletes } = useAthletes();

  // Keep the order in which athletes were picked, so slots fill left to right.
  const lineup = useMemo(() => {
    const byId = new Map(athletes.map((a) => [a.id, a]));
    return draft.athleteIds.flatMap((id) => byId.get(id) ?? []);
  }, [athletes, draft.athleteIds]);

  const available = useCallback((athlete: ListedAthlete) => canPick(lineup, athlete), [lineup]);
  const max = maxAffordablePrice(lineup);
  const t = strings.team.pick;
  // Nothing can be bought at all (as opposed to nothing matching the filters).
  const noneAtAll = max !== null && !athletes.some((a) => canPick(lineup, a));

  return (
    <AthleteList
      header={
        <>
          <BudgetBar lineup={lineup} />
          <LineupSlots lineup={lineup} onRemove={remove} />
        </>
      }
      available={available}
      initialFilters={gender === 'M' || gender === 'F' ? { gender } : undefined}
      note={max !== null ? t.onlyAffordable(max) : undefined}
      emptyText={max === null ? t.teamFull : noneAtAll ? t.noneAffordable : t.noneWithFilters}
      action={(athlete) => (
        <View style={styles.action}>
          <Chip
            label={t.add}
            selected
            onPress={() => {
              add(athlete.id);
              if (gender || lineup.length + 1 >= TEAM_SIZE) router.back();
            }}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  action: {
    width: 96,
    alignItems: 'center',
  },
});
