import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTeam } from '@/features/team/team-context';
import { loadPeriods, loadStandings, type StandingKind } from '@/features/standings/api';
import { monthLabel } from '@/features/standings/periods';
import { StandingsList } from '@/features/standings/standings-list';
import { useAsync } from '@/hooks/use-async';

const t = strings.standings;
const KINDS: { kind: StandingKind; label: string }[] = [
  { kind: 'general', label: t.general },
  { kind: 'round', label: t.round },
  { kind: 'month', label: t.month },
  { kind: 'worlds', label: t.worlds },
];

/** General, round, month and World Championship standings (readable without signing in). */
export default function StandingsScreen() {
  const { state } = useTeam();
  const periods = useAsync(loadPeriods, { refreshOnFocus: true });
  const [kind, setKind] = useState<StandingKind>('general');
  const [round, setRound] = useState<number | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  if (periods.error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={periods.reload} />
      </Message>
    );
  }
  if (!periods.data) return <Message />;

  const { rounds, months } = periods.data;
  const roundNumber = round ?? rounds.at(-1)?.number ?? null;
  const monthValue = month ?? months.at(-1) ?? null;
  const ref = kind === 'round' ? roundNumber : kind === 'month' ? monthValue : null;

  return (
    <Screen>
      <View style={styles.wrap}>
        {KINDS.map((k) => (
          <Chip key={k.kind} label={k.label} selected={kind === k.kind} onPress={() => setKind(k.kind)} />
        ))}
      </View>
      {kind === 'round' && rounds.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.wrap}>
          {rounds.map((r) => (
            <Chip key={r.id} label={t.roundLabel(r.number)} selected={roundNumber === r.number} onPress={() => setRound(r.number)} />
          ))}
        </ScrollView>
      )}
      {kind === 'month' && months.length > 0 && (
        <View style={styles.wrap}>
          {months.map((m) => (
            <Chip key={m} label={monthLabel(m)} selected={monthValue === m} onPress={() => setMonth(m)} />
          ))}
        </View>
      )}
      <Standings
        key={`${kind}:${ref}`}
        kind={kind}
        ref_={ref}
        myTeamId={state?.team?.id ?? null}
        king={kind === 'round' ? t.kingRound : kind === 'month' ? t.kingMonth : undefined}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {t.tieBreak}
      </ThemedText>
    </Screen>
  );
}

interface StandingsProps {
  kind: StandingKind;
  ref_: number | string | null;
  myTeamId: number | null;
  king?: string;
}

function Standings({ kind, ref_, myTeamId, king }: StandingsProps) {
  const load = useCallback(() => loadStandings(kind, ref_), [kind, ref_]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });
  if (error) {
    return (
      <View style={styles.block}>
        <ThemedText>{t.loadError}</ThemedText>
        <Button label={strings.athletes.retry} variant="secondary" onPress={reload} />
      </View>
    );
  }
  if (!data) return <ThemedText type="small">{strings.admin.loading}</ThemedText>;
  if (data.length === 0) return <ThemedText>{kind === 'worlds' ? t.worldsEmpty : t.empty}</ThemedText>;
  return <StandingsList rows={data} myTeamId={myTeamId} king={king} />;
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  block: {
    gap: Spacing.two,
  },
});
