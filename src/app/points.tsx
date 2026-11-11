import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { EmptyState, SnowcatScene } from '@/features/pixel/empty-states';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import type { AthleteRoundView, RoundView } from '@/features/points/breakdown';
import { loadTeamPoints } from '@/features/points/load-points';
import { useTeam } from '@/features/team/team-context';
import { useAsync } from '@/hooks/use-async';
import { useAuth } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';

const t = strings.points;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export default function PointsScreen() {
  const { session } = useAuth();
  const { state } = useTeam();
  const teamId = state?.team?.id ?? null;

  if (!session) {
    return (
      <Message text={t.loginNeeded}>
        <Button label={strings.login.button} onPress={() => router.push('/login')} />
      </Message>
    );
  }
  if (!state) return <Message />;
  if (teamId === null) return <Message text={t.noTeam} />;
  return <TeamPoints teamId={teamId} />;
}

function TeamPoints({ teamId }: { teamId: number }) {
  const load = useCallback(() => loadTeamPoints(teamId), [teamId]);
  // Points change after every import: reload when the tab is shown again.
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });
  const [open, setOpen] = useState<number | null>(null);

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const label = (code: string) => strings.scoreCodes[code] ?? data.juryLabels[code] ?? code;

  return (
    <Screen>
      <ThemedText type="subtitle">{t.season(data.total)}</ThemedText>
      {data.updatedAt && (
        <ThemedText type="small" themeColor="textSecondary">
          {t.updated(formatDateTime(data.updatedAt))}
        </ThemedText>
      )}
      {data.rounds.length === 0 && <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />}
      {data.rounds.map((round) => (
        <RoundCard
          key={round.roundId}
          round={round}
          open={open === round.roundId || (open === null && round === data.rounds[0])}
          onToggle={() => setOpen(open === round.roundId ? -1 : round.roundId)}
          label={label}
        />
      ))}
    </Screen>
  );
}

interface RoundCardProps {
  round: RoundView;
  open: boolean;
  onToggle: () => void;
  label: (code: string) => string;
}

function RoundCard({ round, open, onToggle, label }: RoundCardProps) {
  return (
    <Card onPress={onToggle} style={styles.round}>
      <View style={styles.line}>
        <ThemedText type="smallBold" style={styles.flex}>
          {t.round(round.number)}
        </ThemedText>
        <ThemedText type="smallBold">{t.roundPoints(round.points)}</ThemedText>
      </View>
      {open && (
        <>
          {round.provisional && (
            <ThemedText type="small" themeColor="textSecondary">
              {t.provisional}
            </ThemedText>
          )}
          {round.athletes.map((a) => (
            <AthleteLines key={a.athleteId} athlete={a} label={label} />
          ))}
        </>
      )}
    </Card>
  );
}

function AthleteLines({ athlete, label }: { athlete: AthleteRoundView; label: (code: string) => string }) {
  const role = athlete.role === 'captain' ? ` (${t.captain})` : '';
  return (
    <View style={styles.athlete}>
      <View style={styles.line}>
        <ThemedText type="smallBold" style={styles.flex}>
          {athlete.name}
          {role}
        </ThemedText>
        <ThemedText type="smallBold">
          {athlete.doubled ? `${athlete.points} ${t.doubled} = ` : ''}
          {athlete.total}
        </ThemedText>
      </View>
      {!athlete.started && athlete.races.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {t.notStarted}
        </ThemedText>
      )}
      {athlete.races.map((race) => (
        <Pressable
          key={race.raceId}
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/race', params: { id: String(race.raceId) } })}
          style={styles.race}>
          <View style={styles.line}>
            <ThemedText type="small" style={styles.flex}>
              {race.label} · {race.rank !== null ? `${race.rank}°` : strings.resultStatus[race.status] || race.status}
            </ThemedText>
            <ThemedText type="small">{race.total}</ThemedText>
          </View>
          {race.items.map((item, i) => (
            <ThemedText key={i} type="small" themeColor="textSecondary">
              {label(item.code)} {signed(item.points)}
            </ThemedText>
          ))}
        </Pressable>
      ))}
      {athlete.double > 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {label('DOUBLE')} {signed(athlete.double)}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  round: {
    gap: Spacing.two,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  athlete: {
    gap: Spacing.half,
    paddingTop: Spacing.two,
  },
  race: {
    paddingLeft: Spacing.three,
  },
});
