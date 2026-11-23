import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { raceTitle } from '@/features/admin/race-label';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime } from '@/lib/format';
import { supabase } from '@/lib/supabase';

import { DAY, lockLevel, ringParts } from './lock-level';
import type { TeamState } from './team-context';

const t = strings.lock;
const SIZE = 92;
const STROKE = 8;
/** The ring is full a week before the lock and empties until then. */
const RING_SPAN = 7 * DAY;

export function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

/** Countdown to the round's lock as a ring that empties, with the first race; a padlock that closes at the lock. */
export function LockRing({ round, editable, unlockAt }: { round: NonNullable<TeamState['round']>; editable: boolean; unlockAt: string | null }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const now = useNow(15_000);
  const lockAt = Date.parse(round.lock_at);
  const left = lockAt - now;
  const level = editable ? lockLevel(left) : 'locked';
  // Red only for the last hour (urgent); a locked round is a normal state, not an error (UX 18/11).
  const color = level === 'last' ? theme.danger : level === 'locked' ? theme.textSecondary : level === 'soon' ? theme.warning : theme.accent;
  const parts = ringParts(left);

  // The next race that has not started yet (P14, 23/11: "Prossima gara" with a countdown).
  const loadNext = useCallback(async () => {
    const { data } = await supabase
      .from('races')
      .select('location, discipline, gender, race_date, start_time')
      .neq('status', 'cancelled')
      .gte('start_time', new Date().toISOString())
      .order('start_time')
      .limit(1);
    return data?.[0] ?? null;
  }, []);
  const { data: firstRace } = useAsync(loadNext, { refreshOnFocus: true });
  const msToRace = firstRace?.start_time ? Date.parse(firstRace.start_time) - now : 0;
  const toRace = msToRace >= 60_000 ? ringParts(msToRace) : null;

  // The padlock snaps shut when the round locks.
  const shut = useSharedValue(level === 'locked' ? 1 : 0);
  useEffect(() => {
    const target = level === 'locked' ? 1 : 0;
    shut.set(reduceMotion ? target : withSequence(withTiming(target, { duration: 260 }), withTiming(target, { duration: 0 })));
  }, [level, shut, reduceMotion]);
  const lockStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - shut.value) * -3 }, { scale: 1 + shut.value * 0.1 }] }));

  const r = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * r;
  const fraction = level === 'locked' ? 0 : Math.max(0, Math.min(1, left / RING_SPAN));
  const closes = formatDateTime(round.lock_at);
  const label =
    level === 'locked'
      ? t.lockedLabel(unlockAt ? formatDateTime(unlockAt) : null)
      : t.ringLabel(parts.days, parts.hours, parts.minutes, closes);

  return (
    <Card style={styles.card} accessible accessibilityRole="timer" accessibilityLabel={label}>
      <View style={styles.ring}>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} stroke={theme.backgroundSelected} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={r}
            stroke={color}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - fraction)}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <View style={styles.middle}>
          {level === 'locked' ? (
            <Animated.View style={lockStyle}>
              <Ionicons name="lock-closed" size={30} color={color} />
            </Animated.View>
          ) : (
            <>
              <ThemedText type="smallBold" style={[styles.big, { color }]}>
                {parts.days > 0 ? `${parts.days}g ${parts.hours}h` : `${parts.hours}h ${parts.minutes}m`}
              </ThemedText>
              {parts.days > 0 && (
                <ThemedText type="caption" themeColor="textSecondary">
                  {parts.minutes}m
                </ThemedText>
              )}
            </>
          )}
        </View>
      </View>
      <View style={styles.text}>
        {/* No "Giornata N" (P14, 23/11): what you can do, and until when. */}
        {level === 'locked' ? (
          <ThemedText type="smallBold">{t.locked}</ThemedText>
        ) : (
          <>
            <ThemedText type="smallBold">{t.canEditUntil}</ThemedText>
            <ThemedText type="small" style={{ color: level === 'normal' ? theme.text : color }}>
              {closes}
            </ThemedText>
          </>
        )}
        {level === 'locked' && unlockAt && (
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.reopens(formatDateTime(unlockAt))}
          </ThemedText>
        )}
        {firstRace && (
          <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={2}>
            {t.nextRace(raceTitle(firstRace), toRace ? t.inTime(toRace.days, toRace.hours, toRace.minutes) : null)}
          </ThemedText>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  ring: {
    width: SIZE,
    height: SIZE,
  },
  middle: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  big: {
    fontSize: 16,
    lineHeight: 20,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
