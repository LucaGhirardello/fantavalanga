import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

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
import { eventDates, groupEvents, type RaceEvent } from '@/features/races/events';
import { currentRoundIndex } from '@/features/races/race-detail';
import { usePullRefresh } from '@/components/pull-refresh';
import { useAsync } from '@/hooks/use-async';
import { selectionHaptic } from '@/lib/haptics';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime, formatWeekday } from '@/lib/format';
import { isoToRomeTime } from '@/lib/rome-time';

const t = strings.calendar;
const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

type Round = Awaited<ReturnType<typeof loadCalendar>>[number];

const CARD_WIDTH = 132;
const CARD_GAP = Spacing.two;

/**
 * The season as a row of round cards, all the same colour, each with the flags of
 * its venues (SPEC 5b, B7); below, the races of the chosen round in Italian time.
 */
export default function CalendarScreen() {
  const { data, error, reload } = useAsync(loadCalendar, { refreshOnFocus: true });
  const refresh = usePullRefresh(reload);
  const [chosen, setChosen] = useState<number | null>(null);
  // The venue whose scene is behind the page: the first of the chosen round, or the one tapped.
  const [venue, setVenue] = useState<string | null>(null);
  const strip = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const current = data ? currentRoundIndex(data, todayInItaly()) : 0;
  // Bring the current round into view once, when the calendar arrives.
  const ready = data !== null && data !== undefined;
  useEffect(() => {
    if (!ready) return;
    const x = Math.max(0, current * (CARD_WIDTH + CARD_GAP) - Spacing.three);
    const id = setTimeout(() => strip.current?.scrollTo({ x, animated: false }), 0);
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

  const index = chosen ?? current;
  const round = data[index];
  // The whole screen takes the scene of the chosen round's venue (Luca, 21/11): Sölden,
  // Levi, Gurgl… change the background as you pick them.
  const events = round ? groupEvents(round.races) : [];
  const shown = events.find((e) => e.key === venue) ?? events[0];
  const backdrop = shown ? sceneKeyOf(shown) : null;

  return (
    <Screen title={strings.tabs.races} refreshControl={refresh} scene={backdrop}>
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t.roundsLabel}
        style={styles.strip}
        contentContainerStyle={styles.stripContent}>
        {data.map((r, i) => (
          <RoundCard
            key={r.id}
            round={r}
            selected={i === index}
            current={i === current}
            onPress={() => {
              selectionHaptic();
              setChosen(i);
              setVenue(null);
            }}
          />
        ))}
      </ScrollView>
      {round && <RoundRaces key={round.id} round={round} shown={shown?.key ?? null} onVenue={setVenue} />}
      {/* "Aggiungi al calendario" is in Profile, next to the notifications (UX 18/11). */}
    </Screen>
  );
}

/** One round in the strip: number, flags, venues, dates. Same colour for every round. */
function RoundCard({ round, selected, current, onPress }: { round: Round; selected: boolean; current: boolean; onPress: () => void }) {
  const theme = useTheme();
  const events = groupEvents(round.races);
  const venues = events.map((e) => e.location).join(', ');
  const dates = events.length > 0 ? eventDates(events[0].from, events[events.length - 1].to) : eventDates(round.start_date, round.end_date);
  // The scene of each venue as a small picture at the top of the card (B7 of 16/11):
  // weeks with two or three places show them side by side, each with its flag.
  const places = events.length > 0 ? events.slice(0, 3) : [];
  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={t.roundCardLabel(round.number, venues, dates)}
      onPress={onPress}
      style={[styles.roundCard, { backgroundColor: theme.backgroundElement, borderColor: selected ? theme.accent : 'transparent' }]}>
      <View style={styles.thumb}>
        {places.length === 0 ? (
          <Image source={SCENES.normale.image} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
        ) : (
          places.map((e, i) => (
            <View key={e.key} style={[styles.thumbPart, i > 0 && styles.thumbDivider]}>
              <Image source={sceneOf(e).image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="center" accessibilityIgnoresInvertColors />
              <View style={styles.thumbFlags}>
                <Flag country={e.country} />
              </View>
            </View>
          ))
        )}
      </View>
      <View style={styles.roundHead}>
        <ThemedText type="caption" themeColor={selected ? 'accent' : 'textSecondary'} style={styles.roundNumber}>
          {t.roundShort(round.number).toUpperCase()}
        </ThemedText>
        {current && <View style={[styles.nowDot, { backgroundColor: theme.accent }]} accessibilityLabel={t.now} />}
      </View>
      <ThemedText type="smallBold" numberOfLines={2} style={styles.venues}>
        {venues || '–'}
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {dates}
      </ThemedText>
    </PressableScale>
  );
}

/** The scene of a venue (its first race not cancelled; "normale" without one). */
function sceneKeyOf(event: RaceEvent<CalendarRace>) {
  const race = event.races.find((r) => r.status !== 'cancelled') ?? event.races[0];
  return race?.sfondo && SCENES[race.sfondo] ? race.sfondo : 'normale';
}
function sceneOf(event: RaceEvent<CalendarRace>) {
  return SCENES[sceneKeyOf(event)];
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

/** The races of the chosen round, grouped by venue; tapping a venue puts its scene behind the page. */
function RoundRaces({ round, shown, onVenue }: { round: Round; shown: string | null; onVenue: (key: string) => void }) {
  const events = groupEvents(round.races);
  return (
    <View style={styles.round}>
      <View>
        <ThemedText type="subtitle" accessibilityRole="header">
          {t.roundShort(round.number)}
        </ThemedText>
        {round.lock_at && (
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.lockAt(formatDateTime(round.lock_at))}
          </ThemedText>
        )}
      </View>
      {events.length === 0 && <ThemedText themeColor="textSecondary">{t.noRaces}</ThemedText>}
      {events.map((event, i) => (
        <Appear key={event.key} index={i}>
          <EventCard event={event} selected={events.length > 1 && event.key === shown} onPress={events.length > 1 ? () => onVenue(event.key) : undefined} />
        </Appear>
      ))}
    </View>
  );
}

function EventCard({ event, selected, onPress }: { event: RaceEvent<CalendarRace>; selected: boolean; onPress?: () => void }) {
  const badge = event.worlds ? t.worldsBadge : event.finals ? t.finalsBadge : null;
  // No picture inside the card any more: the venue's scene is the whole background (21/11).
  return (
    <Card style={[styles.event, selected && styles.eventSelected]}>
      <Pressable
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        onPress={() => {
          selectionHaptic();
          onPress?.();
        }}
        style={styles.eventHead}>
        <Flag country={event.country} large />
        <View style={styles.flex}>
          <ThemedText type="smallBold" style={styles.venue} numberOfLines={1}>
            {event.location}
          </ThemedText>
          <ThemedText type="footnote" themeColor="textSecondary">
            {[eventDates(event.from, event.to), badge].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>
      </Pressable>
      {event.races.map((race) => (
        <RaceLine key={race.id} race={race} />
      ))}
    </Card>
  );
}

function RaceLine({ race }: { race: CalendarRace }) {
  const theme = useTheme();
  const cancelled = race.status === 'cancelled';
  const discipline = strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
  const time = race.start_time
    ? race.run2_time
      ? t.twoRuns(isoToRomeTime(race.start_time), isoToRomeTime(race.run2_time))
      : isoToRomeTime(race.start_time)
    : null;
  const status = cancelled ? t.cancelled : race.status === 'completed' ? (race.results_official ? t.official : t.provisional) : null;
  return (
    <PressableScale
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/race', params: { id: String(race.id) } })}
      style={[styles.raceLine, { borderTopColor: theme.backgroundSelected }]}>
      <View style={styles.flex}>
        <ThemedText type="smallBold" themeColor={cancelled ? 'textSecondary' : 'text'} style={cancelled && styles.strike}>
          {discipline} {strings.genders[race.gender as 'M' | 'F']?.toLowerCase() ?? race.gender}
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
  roundCard: {
    width: CARD_WIDTH,
    minHeight: 150,
    borderRadius: Radius.card,
    borderWidth: 2,
    padding: Spacing.two,
    gap: Spacing.one,
    overflow: 'hidden',
  },
  thumb: {
    height: 52,
    marginHorizontal: -Spacing.two,
    marginTop: -Spacing.two,
    marginBottom: Spacing.half,
    flexDirection: 'row',
  },
  thumbPart: {
    flex: 1,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  thumbDivider: {
    borderLeftWidth: 2,
    borderLeftColor: '#FFFFFF',
  },
  thumbFlags: {
    flexDirection: 'row',
    gap: Spacing.one,
    padding: Spacing.one + 2,
  },
  roundHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roundNumber: {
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
  round: {
    gap: Spacing.three,
  },
  event: {
    gap: 0,
    paddingBottom: Spacing.one,
    overflow: 'hidden',
  },
  eventSelected: {
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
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
