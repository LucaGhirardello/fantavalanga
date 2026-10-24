import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { AthleteList } from '@/features/athletes/athlete-list';
import { useAthletes } from '@/features/athletes/use-athletes';
import { addBlock, TEAM_SIZE } from '@/features/team/rules';
import { useTeam } from '@/features/team/team-context';
import { BudgetBar, LineupSlots } from '@/features/team/team-summary';

/** Athlete picker: the price list with an "add" button that respects budget and 3+3. */
export default function PickScreen() {
  const { draft, add, remove } = useTeam();
  const { athletes } = useAthletes();

  // Keep the order in which athletes were picked, so slots fill left to right.
  const lineup = useMemo(() => {
    const byId = new Map(athletes.map((a) => [a.id, a]));
    return draft.athleteIds.flatMap((id) => byId.get(id) ?? []);
  }, [athletes, draft.athleteIds]);

  return (
    <AthleteList
      header={
        <>
          <BudgetBar lineup={lineup} />
          <LineupSlots lineup={lineup} onRemove={remove} />
        </>
      }
      action={(athlete) => {
        const block = addBlock(lineup, athlete);
        // Fixed-width column, so prices line up whatever the button or label is.
        return (
          <View style={styles.action}>
            {block ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.blocked}>
                {strings.team.pick.blocked[block]}
              </ThemedText>
            ) : (
              <Chip
                label={strings.team.pick.add}
                selected
                onPress={() => {
                  add(athlete.id);
                  if (lineup.length + 1 >= TEAM_SIZE) router.back();
                }}
              />
            )}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  action: {
    width: 96,
    alignItems: 'center',
  },
  blocked: {
    textAlign: 'center',
  },
});
