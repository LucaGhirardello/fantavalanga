import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Appear } from '@/components/appear';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { PressableScale } from '@/components/pressable-scale';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { WIDE_FLAGS } from '@/constants/flags.generated';
import { SCENES } from '@/grafica/sfondi.generated';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { loadCalendar, type CalendarRace } from '@/features/races/api';
import { groupEvents } from '@/features/races/events';
import { usePullRefresh } from '@/components/pull-refresh';
import { useAsync } from '@/hooks/use-async';
import { selectionHaptic } from '@/lib/haptics';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime, formatWeekday } from '@/lib/format';
import { isoToRomeTime } from '@/lib/rome-time';

const t = strings.calendar;
const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

type Round = Awaited<ReturnType<typeof loadCalendar>>[number];
type Item = { race: CalendarRace; round: Round };

const CARD_WIDTH = 148;
const CARD_GAP = Spacing.two;

const disciplineOf = (race: CalendarRace) => strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
const genderOf = (race: CalendarRace) => strings.genders[race.gender as 'M' | 'F']?.toLowerCase() ?? race.gender;
const timeOf = (race: CalendarRace) =>
  race.start_time ? (race.run2_time ? t.twoRuns(isoToRomeTime(race.start_time), isoToRomeTime(race.run2_time)) : isoToRomeTime(race.start_time)) : null;

/** The race to show first: the first one from today on (Italian date) not finished, or the last. */
function currentRaceIndex(items: Item[], today: string) {
  const i = items.findIndex(({ race }) => race.race_date >= today && race.status !== 'completed' && race.status !== 'cancelled');
  return i === -1 ? Math.max(0, items.length - 1) : i;
}

/**
 * The season race by race (Luca, 21/11: "per gare, non per giornate"): a row of cards,
 * one per race, each with the picture of its venue; tapping one puts that venue's scene
 * behind the whole page. Below, the chosen race and the other races at the same venue.
 */
export default function CalendarScreen() {
  const { data, error, reload } = useAsync(loadCalendar, { refreshOnFocus: true });
  const refresh = usePullRefresh(reload);
  const [chosen, setChosen] = useState<number | null>(null);
  const strip = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const items = useMemo<Item[]>(() => (data ?? []).flatMap((round) => round.races.map((race) => ({ race, round }))), [data]);
  const current = currentRaceIndex(items, todayInItaly());
  const scrollTo = (i: number, animated: boolean) =>
    strip.current?.scrollTo({ x: Math.max(0, i * (CARD_WIDTH + CARD_GAP) - Spacing.three), animated });
  // Bring the next race into view once, when the calendar arrives.
  const ready = items.length > 0;
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => strip.current?.scrollTo({ x: Math.max(0, current * (CARD_WIDTH + CARD_GAP) - Spacing.three), animated: false }), 0);
    return () => clearTimeout(id);
  }, [ready, current]);

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const index = items.findIndex((it) => it.race.id === chosen);
  const shownIndex = index === -1 ? current : index;
  const item = items[shownIndex];
  const pick = (raceId: number, scroll = false) => {
    selectionHaptic();
    setChosen(raceId);
    if (scroll) scrollTo(items.findIndex((it) => it.race.id === raceId), true);
  };

  return (
    <Screen title={strings.tabs.races} refreshControl={refresh} scene={item ? sceneKeyOfRace(item.race) : null}>
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t.racesLabel}
        style={styles.strip}
        contentContainerStyle={styles.stripContent}>
        {items.map((it, i) => (
          <RaceCard key={it.race.id} race={it.race} selected={i === shownIndex} next={i === current} onPress={() => pick(it.race.id)} />
        ))}
      </ScrollView>
      {items.length === 0 && <ThemedText themeColor="textSecondary">{t.noRaces}</ThemedText>}
      {item && <RaceFocus key={item.race.id} item={item} onPick={(id) => pick(id, true)} />}
      {/* "Aggiungi al calendario" is in Profile, next to the notifications (UX 18/11). */}
    </Screen>
  );
}

/** One race in the strip: the venue's picture with its flag, the race, the place and the day. */
function RaceCard({ race, selected, next, onPress }: { race: CalendarRace; selected: boolean; next: boolean; onPress: () => void }) {
  const theme = useTheme();
  const cancelled = race.status === 'cancelled';
  const title = `${disciplineOf(race)} ${race.gender === 'F' ? 'F' : 'M'}`;
  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={t.raceCardLabel(`${disciplineOf(race)} ${genderOf(race)}`, race.location, formatWeekday(race.race_date))}
      onPress={onPress}
      style={[styles.raceCard, { backgroundColor: theme.backgroundElement, borderColor: selected ? '#FFFFFF' : 'transparent' }]}>
      <View style={styles.thumb}>
        <Image source={SCENES[sceneKeyOfRace(race)].image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="center" accessibilityIgnoresInvertColors />
        <View style={styles.thumbFlags}>
          <Flag country={race.country} />
        </View>
      </View>
      <View style={styles.cardHead}>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.cardDate}>
          {formatWeekday(race.race_date).toUpperCase()}
        </ThemedText>
        {next && <View style={[styles.nowDot, { backgroundColor: '#FFFFFF' }]} accessibilityLabel={t.next} />}
      </View>
      <ThemedText type="smallBold" numberOfLines={1} style={cancelled && styles.strike}>
        {title}
      </ThemedText>
      <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={1}>
        {race.location}
      </ThemedText>
    </PressableScale>
  );
}

/** The chosen race, big, with its link to start list and results; then the other races at the same venue. */
function RaceFocus({ item, onPick }: { item: Item; onPick: (raceId: number) => void }) {
  const { race, round } = item;
  const cancelled = race.status === 'cancelled';
  const status = cancelled ? t.cancelled : race.status === 'completed' ? (race.results_official ? t.official : t.provisional) : null;
  const badge = race.is_world_champs ? t.worldsBadge : race.is_finals ? t.finalsBadge : null;
  const venue = groupEvents(round.races).find((e) => e.races.some((r) => r.id === race.id));
  const others = venue ? venue.races.filter((r) => r.id !== race.id) : [];
  return (
    <View style={styles.focus}>
      <Appear index={0}>
        <Card style={styles.event}>
          <View style={styles.eventHead}>
            <Flag country={race.country} large />
            <View style={styles.flex}>
              <ThemedText type="smallBold" style={[styles.venue, cancelled && styles.strike]} numberOfLines={2}>
                {disciplineOf(race)} {genderOf(race)}
              </ThemedText>
              <ThemedText type="footnote" themeColor="textSecondary">
                {[race.location, badge].filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
          </View>
          <ThemedText type="small">{[formatWeekday(race.race_date), timeOf(race) ?? t.estimated].join(' · ')}</ThemedText>
          {status && (
            <ThemedText type="footnote" themeColor="textSecondary">
              {status}
            </ThemedText>
          )}
          {round.lock_at && (
            <ThemedText type="footnote" themeColor="textSecondary">
              {t.lockAt(formatDateTime(round.lock_at))}
            </ThemedText>
          )}
          <View style={styles.focusButton}>
            <Button
              label={race.status === 'completed' ? t.results : t.startList}
              variant="secondary"
              onPress={() => router.push({ pathname: '/race', params: { id: String(race.id) } })}
            />
          </View>
        </Card>
      </Appear>
      {others.length > 0 && (
        <Appear index={1}>
          <Card style={styles.event}>
            <ThemedText type="smallBold">{t.sameVenue(race.location)}</ThemedText>
            {others.map((r) => (
              <RaceLine key={r.id} race={r} onPress={() => onPick(r.id)} />
            ))}
          </Card>
        </Appear>
      )}
    </View>
  );
}

/** The scene of a race's venue ("normale" without one). */
function sceneKeyOfRace(race: CalendarRace) {
  return race.sfondo && SCENES[race.sfondo] ? race.sfondo : 'normale';
}

function Flag({ country, large }: { country: string; large?: boolean }) {
  const theme = useTheme();
  const flag = WIDE_FLAGS[country];
  const size = large ? styles.flagLarge : styles.flagSmall;
  if (!flag) {
    return (
      <View style={[size, styles.flagBox, { backgroundColor: theme.backgroundSelected }]}>
        <ThemedText type="caption">{country}</ThemedText>
      </View>
    );
  }
  return <Image source={flag} style={[size, styles.flagBox, { borderColor: theme.barBorder }]} contentFit="cover" accessibilityLabel={country} />;
}

function RaceLine({ race, onPress }: { race: CalendarRace; onPress: () => void }) {
  const theme = useTheme();
  const cancelled = race.status === 'cancelled';
  const discipline = disciplineOf(race);
  const time = timeOf(race);
  const status = cancelled ? t.cancelled : race.status === 'completed' ? (race.results_official ? t.official : t.provisional) : null;
  return (
    <PressableScale
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.raceLine, { borderTopColor: theme.backgroundSelected }]}>
      <View style={styles.flex}>
        <ThemedText type="smallBold" themeColor={cancelled ? 'textSecondary' : 'text'} style={cancelled && styles.strike}>
          {discipline} {genderOf(race)}
        </ThemedText>
        <ThemedText type="footnote" themeColor="textSecondary">
          {[formatWeekday(race.race_date), time, status].filter(Boolean).join(' · ')}
        </ThemedText>
      </View>
      <ThemedText themeColor="textSecondary">›</ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // The strip runs to the edges of the screen, past the page's side padding.
  strip: {
    marginHorizontal: -Spacing.three,
    flexGrow: 0,
  },
  stripContent: {
    paddingHorizontal: Spacing.three,
    gap: CARD_GAP,
  },
  raceCard: {
    width: CARD_WIDTH,
    minHeight: 140,
    borderRadius: Radius.card,
    borderWidth: 2,
    padding: Spacing.two,
    gap: Spacing.one,
    overflow: 'hidden',
  },
  thumb: {
    height: 58,
    marginHorizontal: -Spacing.two,
    marginTop: -Spacing.two,
    marginBottom: Spacing.half,
    flexDirection: 'row',
  },
  thumbFlags: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: Spacing.one,
    padding: Spacing.one + 2,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardDate: {
    fontWeight: 700,
    letterSpacing: 0.4,
  },
  nowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  flags: {
    flexDirection: 'row',
    gap: Spacing.one,
    minHeight: 21,
  },
  flagBox: {
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flagSmall: {
    width: 28,
    height: 21,
  },
  flagLarge: {
    width: 44,
    height: 33,
  },
  venues: {
    flexGrow: 1,
  },
  focus: {
    gap: Spacing.three,
  },
  focusButton: {
    marginTop: Spacing.two,
  },
  event: {
    gap: 0,
    paddingBottom: Spacing.one,
    overflow: 'hidden',
  },
  eventHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingBottom: Spacing.two + Spacing.one,
  },
  venue: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: 700,
  },
  raceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch + Spacing.two,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
});
