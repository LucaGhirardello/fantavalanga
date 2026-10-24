import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { AthleteList } from '@/features/athletes/athlete-list';
import { useAthletes } from '@/features/athletes/use-athletes';
import { addBlock, BUDGET, summarizeLineup, TEAM_SIZE } from '@/features/team/rules';
import { useTeam } from '@/features/team/team-context';
import { useTheme } from '@/hooks/use-theme';

/** Athlete picker: the price list with an "add" button that respects budget and 3+3. */
export default function PickScreen() {
  const theme = useTheme();
  const { draft, add } = useTeam();
  const { athletes } = useAthletes();

  const lineup = useMemo(
    () => athletes.filter((a) => draft.athleteIds.includes(a.id)),
    [athletes, draft.athleteIds],
  );
  const summary = summarizeLineup(lineup);

  return (
    <AthleteList
      header={
        <View style={[styles.header, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">{strings.team.budget(summary.spent, BUDGET)}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {strings.team.men(summary.men)} · {strings.team.women(summary.women)}
          </ThemedText>
        </View>
      }
      action={(athlete) => {
        const block = addBlock(lineup, athlete);
        return block ? (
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
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  header: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  blocked: {
    minWidth: 72,
    textAlign: 'center',
  },
});
