import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { EmptyState, SnowcatScene } from '@/features/empty/empty-states';
import { ThemedText } from '@/components/themed-text';
import { FLAGS } from '@/constants/flags.generated';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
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
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
/** A darker panel than the other cards: here there are many small numbers to read over the scene (Luca, 02/12). */
const PANEL = 'rgba(12, 26, 54, 0.82)';
const GOLD = '#E0B23A';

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
  return <PointsView data={data} open={open} setOpen={setOpen} />;
}

type PointsData = Awaited<ReturnType<typeof loadTeamPoints>>;

export function PointsView({ data, open, setOpen }: { data: PointsData; open: number | null; setOpen: (round: number) => void }) {
  const label = (code: string) => strings.scoreCodes[code] ?? data.juryLabels[code] ?? code;

  return (
    <Screen>
      {/* The season total first, big (as the number on the Team screen). */}
      <View style={styles.hero} accessible accessibilityLabel={`${data.total} ${t.seasonLabel(data.total)}`}>
        <ThemedText style={styles.heroNumber}>{data.total}</ThemedText>
        <ThemedText type="smallBold">{t.seasonLabel(data.total)}</ThemedText>
        {data.updatedAt && (
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.updated(formatDateTime(data.updatedAt))}
          </ThemedText>
        )}
      </View>

      {data.bonuses.length > 0 && (
        <Card style={{ backgroundColor: PANEL }}>
          <ThemedText type="smallBold">{t.bonusTitle}</ThemedText>
          {data.bonuses.map((b) => (
            <View key={b.id} style={styles.line}>
              <ThemedText type="small" style={styles.flex}>
                {b.reason}
              </ThemedText>
              <Points value={b.points} />
            </View>
          ))}
        </Card>
      )}
      {data.rounds.length === 0 && <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />}
      {data.rounds.map((round) => (
        <RoundCard
          key={round.roundId}
          round={round}
          open={open === round.roundId || (open === null && round === data.rounds[0])}
          onToggle={() => setOpen(open === round.roundId || (open === null && round === data.rounds[0]) ? -1 : round.roundId)}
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

/** One block of races: the header opens and closes it; inside, one row per athlete, best first. */
function RoundCard({ round, open, onToggle, label, evidence }: RoundCardProps) {
  return (
    <View style={styles.round}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? t.hideDetail : t.showDetail}
        onPress={onToggle}
        style={styles.roundHead}>
        {/* The dates of the races, no "giornata" (P14, 23/11). */}
        <ThemedText type="smallBold" style={styles.flex}>
          {t.roundDates(eventDates(round.from, round.to))}
        </ThemedText>
        <ThemedText style={styles.roundPoints}>{t.roundPoints(round.points)}</ThemedText>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color="#FFFFFF" />
      </Pressable>
      {open && (
        <>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/story', params: { round: String(round.number) } })}
            style={styles.storyButton}>
            <Ionicons name="play" size={14} color="#FFFFFF" />
            <ThemedText type="footnote" style={styles.bold}>
              {strings.story.title}
            </ThemedText>
          </Pressable>
          {round.athletes.map((a) => (
            <AthleteBlock key={a.athleteId} athlete={a} label={label} evidence={evidence} />
          ))}
        </>
      )}
    </View>
  );
}

function AthleteBlock({ athlete, label, evidence }: { athlete: AthleteRoundView; label: (code: string) => string; evidence: Record<string, string> }) {
  const captain = athlete.role === 'captain';
  return (
    <View style={styles.athlete}>
      <View style={styles.line}>
        <Flag nation={athlete.nation} />
        <View style={[styles.flex, styles.nameRow]}>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.shrink}>
            {athlete.name}
          </ThemedText>
          {captain && (
            <View style={styles.captain}>
              <ThemedText type="caption" style={styles.captainText}>
                {t.captainBadge}
              </ThemedText>
            </View>
          )}
        </View>
        <Points value={athlete.total} big />
      </View>

      {athlete.doubled && (
        <ThemedText type="footnote" style={[styles.indent, { color: GOLD }]}>
          {t.captainMath(athlete.points, athlete.total)}
        </ThemedText>
      )}
      {!athlete.started && athlete.races.length === 0 && (
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.indent}>
          {t.notStarted}
        </ThemedText>
      )}

      {athlete.races.map((race) => {
        const result = race.rank !== null ? `${race.rank}°` : strings.resultStatus[race.status] || race.status;
        // The position points are already the number on the right, and a malus that is the
        // result itself ("Non arrivato") is already written: only the extras get a label.
        const extras = race.items.filter((item) => item.code !== 'BASE' && item.code !== race.status);
        return (
          <View key={race.raceId} style={styles.race}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t.openRace(`${race.label}, ${result}, ${signed(race.total)}`)}
              onPress={() => router.push({ pathname: '/race', params: { id: String(race.raceId) } })}
              style={styles.raceRow}>
              <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={1} style={styles.flex}>
                {race.label}
              </ThemedText>
              <ThemedText type="footnote" style={[styles.result, race.rank === null && styles.resultWord]} numberOfLines={1}>
                {result}
              </ThemedText>
              <Points value={race.total} />
            </Pressable>
            {extras.length > 0 && (
              <View style={styles.labels}>
                {extras.map((item, i) => (
                  <PointsLabel
                    key={i}
                    code={item.code}
                    text={label(item.code)}
                    points={item.points}
                    kind={labelKind(item.code, item.points)}
                    raceId={race.raceId}
                    url={evidence[`${race.raceId}:${athlete.athleteId}:${item.code}`]}
                  />
                ))}
              </View>
            )}
          </View>
        );
      })}

      {athlete.double > 0 && (
        <View style={[styles.race, styles.raceRow]}>
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.flex}>
            {label('DOUBLE')}
          </ThemedText>
          <Points value={athlete.double} />
        </View>
      )}
    </View>
  );
}

/** Points with their sign, green above zero and red below. */
function Points({ value, big }: { value: number; big?: boolean }) {
  const theme = useTheme();
  const color = value < 0 ? theme.danger : big ? theme.text : value > 0 ? theme.success : theme.textSecondary;
  return (
    <ThemedText style={[big ? styles.bigPoints : styles.points, { color }]}>{big ? (value < 0 ? `−${-value}` : String(value)) : signed(value)}</ThemedText>
  );
}

function Flag({ nation }: { nation?: string }) {
  const flag = nation ? FLAGS[nation] : undefined;
  if (!flag) return <View style={styles.flag} />;
  return <Image source={flag} style={styles.flag} contentFit="cover" accessibilityLabel={nation} />;
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
  heroNumber: {
    fontSize: 64,
    lineHeight: 70,
    fontWeight: 800,
    fontVariant: ['tabular-nums'],
  },
  round: {
    borderRadius: Radius.card,
    backgroundColor: PANEL,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  roundHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch + 8,
  },
  roundPoints: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: 800,
    fontVariant: ['tabular-nums'],
  },
  storyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    marginBottom: Spacing.one,
  },
  bold: {
    fontWeight: 600,
  },
  athlete: {
    gap: Spacing.one,
    paddingVertical: Spacing.three - Spacing.one,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  shrink: {
    flexShrink: 1,
  },
  flex: {
    flex: 1,
  },
  flag: {
    width: 24,
    height: 24,
    borderRadius: 12,
    overflow: 'hidden',
  },
  captain: {
    backgroundColor: GOLD,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.two,
    paddingVertical: 1,
  },
  captainText: {
    color: '#1A1A1A',
    fontWeight: 700,
  },
  bigPoints: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: 800,
    minWidth: 48,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  indent: {
    // Under the name, aligned with it (flag 24 + gap 8).
    marginLeft: 32,
  },
  race: {
    marginLeft: 32,
    gap: Spacing.one,
  },
  raceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 28,
  },
  result: {
    minWidth: 34,
    textAlign: 'right',
    fontWeight: 700,
  },
  resultWord: {
    fontWeight: 400,
  },
  points: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: 700,
    minWidth: 48,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  labels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
});
