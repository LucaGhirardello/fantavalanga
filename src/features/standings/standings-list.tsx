import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { usePanelStyle } from '@/components/panel';
import { Appear } from '@/components/appear';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { openTeamCard, openTeamPoints } from '@/features/team-card/open';
import { TeamPhoto } from '@/features/team-photo/team-photo';
import { useTeamPhotos } from '@/features/team-photo/use-team-photos';
import { useTheme } from '@/hooks/use-theme';
import { shownTeamName, useBlocks, type Blocks } from '@/features/block/blocks';

import type { StandingRow } from './api';

interface StandingsListProps {
  rows: StandingRow[];
  myTeamId: number | null;
  /** Label next to the first team, e.g. "Re della giornata" (with a crown). */
  king?: string;
  /** Positions gained or lost since the last round (D1), by team. */
  changes?: Map<number, number>;
  /** Extra control at the end of a row (e.g. "Togli" for the league admin). */
  action?: (row: StandingRow) => ReactNode;
  /** Holding a row down (the league admin's "Rimuovi dalla lega", 23/11/2026). */
  onLongPress?: (row: StandingRow) => void;
  /** Something under a row (the admin's "Rimuovi dalla lega" after holding it down). */
  below?: (row: StandingRow) => ReactNode;
  /** Nobody has points yet (23/11/2026): only the teams, no position and no points. */
  plain?: boolean;
}

/** The standings: your row highlighted, arrows with the change, rows sliding to their new place. */
export function StandingsList({ rows: all, myTeamId, king, changes, action, onLongPress, below, plain }: StandingsListProps) {
  const rows = masked(all, useBlocks());
  const panel = usePanelStyle();
  const reduceMotion = useReducedMotion();
  const photos = useTeamPhotos(rows.map((r) => r.team_id));
  return (
    <View style={[styles.list, ...panel]}>
      {rows.map((row, index) => (
        // Rows sliding to their new place: not on Android, where a tap on a row did not open
        // the team card in the app (build 8, 11/12/2026) and the moving layer is the suspect.
        <Animated.View key={row.team_id} layout={reduceMotion || Platform.OS === 'android' ? undefined : LinearTransition.springify().damping(20)}>
          <Appear index={index}>
            <StandingRowView
              row={row}
              mine={row.team_id === myTeamId}
              king={king && row.rank === 1 ? king : undefined}
              change={changes?.get(row.team_id) ?? 0}
              separator={index > 0}
              action={action?.(row)}
              onLongPress={onLongPress ? () => onLongPress(row) : undefined}
              plain={plain}
              photo={photos.get(row.team_id) ?? null}
            />
            {below?.(row)}
          </Appear>
        </Animated.View>
      ))}
    </View>
  );
}

export function StandingRowView({
  row,
  mine,
  king,
  change,
  separator,
  action,
  photo,
  onLongPress,
  plain,
}: {
  row: StandingRow;
  mine: boolean;
  king?: string;
  change: number;
  separator?: boolean;
  action?: ReactNode;
  photo?: string | null;
  onLongPress?: () => void;
  plain?: boolean;
}) {
  const theme = useTheme();
  const t = strings.standings;
  return (
    // Tap: the team card (line-up of the round in play). Holding it down is only for the league admin.
    <Pressable
      accessibilityRole="button"
      onPress={() => openTeamCard(row.team_id, plain ? undefined : row.rank, plain ? undefined : row.points)}
      {...(onLongPress ? { onLongPress, delayLongPress: 500 } : {})}
      style={[
        styles.row,
        separator && { borderTopColor: theme.backgroundSelected, borderTopWidth: StyleSheet.hairlineWidth },
        mine && { backgroundColor: theme.backgroundSelected },
      ]}
      accessible
      accessibilityHint={strings.teamCard.open(row.team_name)}
      accessibilityLabel={plain ? row.team_name : t.rowLabel(row.rank, row.team_name, row.points, change, mine)}>
      {!plain && (
        <>
          <ThemedText type="smallBold" style={styles.rank}>
            {row.rank}
          </ThemedText>
          <Change value={change} />
        </>
      )}
      <TeamPhoto url={photo} name={row.team_name} size={32} />
      <View style={styles.flex}>
        <ThemedText type={mine ? 'smallBold' : 'small'} numberOfLines={1}>
          {king ? '👑 ' : ''}
          {row.team_name}
        </ThemedText>
        {(mine || king) && (
          <ThemedText type="footnote" themeColor="textSecondary">
            {[king ?? null, mine ? t.you : null].filter(Boolean).join(' · ')}
          </ThemedText>
        )}
      </View>
      {/* Tap on the points: the team's points race by race (Luca, 14/12/2026). */}
      {!plain && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.points.open(row.team_name)}
          onPress={() => openTeamPoints(row.team_id, row.team_name)}
          hitSlop={8}
          style={styles.pointsTap}>
          <ThemedText type="smallBold" style={styles.pointsText}>
            {t.points(row.points)}
          </ThemedText>
        </Pressable>
      )}
      {action}
    </Pressable>
  );
}

/** Green arrow up, red arrow down, nothing when unchanged. */
function Change({ value }: { value: number }) {
  const theme = useTheme();
  if (value === 0) return <View style={styles.change} />;
  const up = value > 0;
  return (
    <View style={styles.change}>
      <Ionicons name={up ? 'caret-up' : 'caret-down'} size={12} color={up ? theme.success : theme.danger} />
      <ThemedText type="caption" style={{ color: up ? theme.success : theme.danger, fontWeight: 600 }}>
        {Math.abs(value)}
      </ThemedText>
    </View>
  );
}

/** Teams of players you blocked keep their place and points, with a neutral name. */
function masked(rows: StandingRow[], blocks: Blocks): StandingRow[] {
  if (blocks.teams.size === 0) return rows;
  return rows.map((r) => (blocks.teams.has(r.team_id) ? { ...r, team_name: shownTeamName(blocks, r.team_id, r.team_name) } : r));
}

const PODIUM_HEIGHTS = [96, 70, 52];
const MEDALS = ['🥇', '🥈', '🥉'];

/** The first three on a podium that rises when the standings open (D1). */
export function Podium({ rows, myTeamId }: { rows: StandingRow[]; myTeamId: number | null }) {
  const top = masked(rows.slice(0, 3), useBlocks());
  const photos = useTeamPhotos(top.map((r) => r.team_id));
  if (top.length === 0) return null;
  // Second, first, third, like a real podium.
  const order = [1, 0, 2].filter((i) => i < top.length);
  return (
    <View style={styles.podium} accessibilityRole="summary" accessibilityLabel={strings.standings.podiumLabel(top.map((r) => r.team_name))}>
      {order.map((i, pos) => (
        <Step key={top[i].team_id} row={top[i]} place={i} delay={pos * 120} mine={top[i].team_id === myTeamId} photo={photos.get(top[i].team_id) ?? null} />
      ))}
    </View>
  );
}

function Step({ row, place, delay, mine, photo }: { row: StandingRow; place: number; delay: number; mine: boolean; photo: string | null }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const h = useSharedValue(reduceMotion ? PODIUM_HEIGHTS[place] : 0);
  useEffect(() => {
    if (!reduceMotion) h.set(withDelay(delay, withSpring(PODIUM_HEIGHTS[place], { damping: 14, stiffness: 140 })));
  }, [h, delay, place, reduceMotion]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={strings.teamCard.open(row.team_name)}
      onPress={() => openTeamCard(row.team_id, row.rank, row.points)}
      style={styles.step}>
      <View>
        <TeamPhoto url={photo} name={row.team_name} size={place === 0 ? 52 : 44} />
        <ThemedText style={styles.medal}>{MEDALS[place]}</ThemedText>
      </View>
      <ThemedText type={mine ? 'smallBold' : 'footnote'} numberOfLines={2} style={styles.stepName}>
        {row.team_name}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.points.open(row.team_name)}
        onPress={() => openTeamPoints(row.team_id, row.team_name)}
        hitSlop={8}
        style={styles.pointsTap}>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.pointsText}>
          {strings.standings.points(row.points)}
        </ThemedText>
      </Pressable>
      <Animated.View style={[styles.block, { backgroundColor: theme.backgroundSelected, borderColor: place === 0 ? '#F2B21B' : 'transparent', borderWidth: place === 0 ? 2 : 0 }, style]}>
        <ThemedText type="smallBold" style={{ color: place === 0 ? '#F2B21B' : theme.text }}>
          {place + 1}
        </ThemedText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 48,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  rank: {
    width: 28,
    textAlign: 'center',
  },
  change: {
    width: 26,
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
  // The points open the race-by-race detail: underlined dotted, like a link (14/12/2026).
  pointsTap: {
    minHeight: 32,
    justifyContent: 'center',
  },
  pointsText: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
  },
  podium: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  step: {
    flex: 1,
    maxWidth: 120,
    alignItems: 'center',
    gap: 2,
  },
  medal: {
    position: 'absolute',
    right: -8,
    bottom: -6,
    fontSize: 20,
    lineHeight: 24,
  },
  stepName: {
    textAlign: 'center',
  },
  block: {
    width: '100%',
    marginTop: Spacing.one,
    borderTopLeftRadius: Radius.small,
    borderTopRightRadius: Radius.small,
    alignItems: 'center',
    paddingTop: Spacing.two,
    overflow: 'hidden',
  },
});
