import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { EmptyState, SnowcatScene } from '@/features/empty/empty-states';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { labelKind, type AthleteRoundView, type RoundView } from '@/features/points/breakdown';
import { PointsLabel } from '@/features/points/points-label';
import { loadTeamPoints } from '@/features/points/load-points';
import { useTeam } from '@/features/team/team-context';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import { eventDates } from '@/features/races/events';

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
      {data.bonuses.length > 0 && (
        <Card>
          <ThemedText type="smallBold">{t.bonusTitle}</ThemedText>
          {data.bonuses.map((b) => (
            <ThemedText key={b.id} type="small">
              {b.points > 0 ? `+${b.points}` : b.points} · {b.reason}
            </ThemedText>
          ))}
        </Card>
      )}
      {data.rounds.length === 0 && <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />}
      {data.rounds.map((round) => (
        <RoundCard
          key={round.roundId}
          round={round}
          open={open === round.roundId || (open === null && round === data.rounds[0])}
          onToggle={() => setOpen(open === round.roundId ? -1 : round.roundId)}
          label={label}
          evidence={data.evidence}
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
  evidence: Record<string, string>;
}

function RoundCard({ round, open, onToggle, label, evidence }: RoundCardProps) {
  return (
    <Card onPress={onToggle} style={styles.round}>
      <View style={styles.line}>
        <ThemedText type="smallBold" style={styles.flex}>
          {/* The dates of the races, no "giornata" (P14, 23/11). */}
          {t.roundDates(eventDates(round.from, round.to))}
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
          <ThemedText
            type="linkPrimary"
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/story', params: { round: String(round.number) } })}>
            {strings.story.open(round.number)}
          </ThemedText>
          {round.athletes.map((a) => (
            <AthleteLines key={a.athleteId} athlete={a} label={label} evidence={evidence} />
          ))}
        </>
      )}
    </Card>
  );
}

function AthleteLines({ athlete, label, evidence }: { athlete: AthleteRoundView; label: (code: string) => string; evidence: Record<string, string> }) {
  const theme = useTheme();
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
      {athlete.doubled && (
        <View style={styles.labels}>
          <PointsLabel code="CAPTAIN" text={label('CAPTAIN')} points={athlete.total - athlete.points} kind="captain" />
        </View>
      )}
      {athlete.races.map((race) => (
        <View key={race.raceId} style={styles.race}>
          <View style={styles.line}>
            <ThemedText type="small" style={styles.flex}>
              {race.label} · {race.rank !== null ? `${race.rank}°` : strings.resultStatus[race.status] || race.status}
            </ThemedText>
            {race.provisional && (
              <View style={[styles.provisional, { borderColor: theme.warning }]}>
                <ThemedText type="caption" style={{ color: theme.warning, fontWeight: 600 }}>
                  {t.provisionalTag}
                </ThemedText>
              </View>
            )}
            <ThemedText type="small">{race.total}</ThemedText>
          </View>
          <View style={styles.labels}>
            {race.items.map((item, i) => (
              <PointsLabel
                key={i}
                code={item.code}
                text={label(item.code)}
                points={item.points}
                kind={labelKind(item.code, item.points)}
                rank={race.rank}
                raceId={race.raceId}
                url={evidence[`${race.raceId}:${athlete.athleteId}:${item.code}`]}
              />
            ))}
          </View>
        </View>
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
    gap: Spacing.one,
  },
  labels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  provisional: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 5,
  },
});
