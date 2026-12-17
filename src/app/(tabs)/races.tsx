import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { usePanelStyle } from '@/components/panel';
import { Appear } from '@/components/appear';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { PressableScale } from '@/components/pressable-scale';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { WIDE_FLAGS } from '@/constants/flags.generated';
import { SCENES } from '@/grafica/sfondi.generated';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { loadCalendar, type CalendarRace } from '@/features/races/api';
import { eventDates, groupEvents } from '@/features/races/events';
import { usePullRefresh } from '@/components/pull-refresh';
import { useAsync } from '@/hooks/use-async';
import { selectionHaptic } from '@/lib/haptics';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime, formatWeekday } from '@/lib/format';
import { isoToRomeTime } from '@/lib/rome-time';

const t = strings.calendar;
const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

type Round = Awaited<ReturnType<typeof loadCalendar>>[number];
/** One stop of the tour: a venue in a round, with its races (Sölden, sat 24 and sun 25). */
type Stop = { key: string; round: Round; location: string; country: string; from: string; to: string; races: CalendarRace[] };

const CARD_WIDTH = 160;
const CARD_GAP = Spacing.two;
const DISCIPLINES = ['SL', 'GS', 'SG', 'DH'] as const;

const disciplineOf = (race: CalendarRace) => strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
const genderOf = (race: CalendarRace) => strings.genders[race.gender as 'M' | 'F']?.toLowerCase() ?? race.gender;
const timeOf = (race: CalendarRace) =>
  race.start_time ? (race.run2_time ? t.twoRuns(isoToRomeTime(race.start_time), isoToRomeTime(race.run2_time)) : isoToRomeTime(race.start_time)) : null;

/** The stop to show first: the first one not over yet (Italian date), or the last. */
function currentStopIndex(stops: Stop[], today: string) {
  const i = stops.findIndex((s) => s.to >= today && s.races.some((r) => r.status !== 'completed' && r.status !== 'cancelled'));
  return i === -1 ? Math.max(0, stops.length - 1) : i;
}

/**
 * The season stop by stop (P15, prova del 23/11): one card per venue (Sölden, Levi…),
 * side by side; inside, its races. The filter above (Slalom, Gigante, SuperG, Discesa,
 * Donne, Uomini) keeps only those races. Tapping a card puts its venue behind the page.
 */
export default function CalendarScreen() {
  const panel = usePanelStyle();
  const { data, error, reload } = useAsync(loadCalendar, { refreshOnFocus: true });
  const refresh = usePullRefresh(reload);
  const [chosen, setChosen] = useState<string | null>(null);
  const [discipline, setDiscipline] = useState<string | null>(null);
  const [gender, setGender] = useState<'F' | 'M' | null>(null);
  const strip = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const keep = (r: CalendarRace) => (!discipline || r.discipline === discipline) && (!gender || r.gender === gender);
  const stops = useMemo<Stop[]>(
    () =>
      (data ?? []).flatMap((round) =>
        groupEvents(round.races).map((e) => ({ key: `${round.id}-${e.key}`, round, location: e.location, country: e.country, from: e.from, to: e.to, races: e.races })),
      ),
    [data],
  );
  const shownStops = stops.filter((s) => s.races.some(keep));
  const current = currentStopIndex(shownStops, todayInItaly());
  const ready = shownStops.length > 0;
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => strip.current?.scrollTo({ x: Math.max(0, current * (CARD_WIDTH + CARD_GAP) - Spacing.three), animated: false }), 0);
    return () => clearTimeout(id);
  }, [ready, current, discipline, gender]);

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const index = shownStops.findIndex((s) => s.key === chosen);
  const stop = shownStops[index === -1 ? current : index];
  const pickFilter = (fn: () => void) => {
    selectionHaptic();
    fn();
    setChosen(null);
  };

  return (
    <Screen title={strings.tabs.races} refreshControl={refresh} scene={stop ? sceneKeyOfRace(stop.races[0]) : null}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.chips}>
        {/* "Tutte" first (Luca, 23/11): no filter, every race. */}
        <Chip
          label={t.allRaces}
          selected={!discipline && !gender}
          onPress={() =>
            pickFilter(() => {
              setDiscipline(null);
              setGender(null);
            })
          }
        />
        {DISCIPLINES.map((d) => (
          <Chip key={d} label={strings.disciplines[d]} selected={discipline === d} onPress={() => pickFilter(() => setDiscipline(discipline === d ? null : d))} />
        ))}
        {(['F', 'M'] as const).map((g) => (
          <Chip key={g} label={g === 'F' ? strings.athletes.women : strings.athletes.men} selected={gender === g} onPress={() => pickFilter(() => setGender(gender === g ? null : g))} />
        ))}
      </ScrollView>
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t.racesLabel}
        style={styles.strip}
        contentContainerStyle={styles.stripContent}>
        {shownStops.map((s, i) => (
          <StopCard
            key={s.key}
            stop={s}
            selected={s.key === stop?.key}
            next={i === current}
            onPress={() => {
              selectionHaptic();
              setChosen(s.key);
            }}
          />
        ))}
      </ScrollView>
      {shownStops.length === 0 && <ThemedText themeColor="textSecondary">{t.noRaces}</ThemedText>}
      {stop && (
        <Appear key={stop.key} index={0}>
          {/* Frosted glass like every other panel (Luca, 23/11: first a light veil, then this). */}
          <View style={[styles.event, ...panel]}>
            <View style={styles.eventHead}>
              <Flag country={stop.country} large />
              <View style={styles.flex}>
                <ThemedText type="smallBold" style={styles.venue} numberOfLines={1}>
                  {stop.location}
                </ThemedText>
                <ThemedText type="footnote" themeColor="textSecondary">
                  {eventDates(stop.from, stop.to)}
                </ThemedText>
              </View>
            </View>
            {stop.races.filter(keep).map((race) => (
              <RaceLine key={race.id} race={race} onPress={() => router.push({ pathname: '/race', params: { id: String(race.id) } })} />
            ))}
            {stop.round.lock_at && (
              <ThemedText type="footnote" themeColor="textSecondary" style={styles.lockLine}>
                {t.lockAt(formatDateTime(stop.round.lock_at))}
              </ThemedText>
            )}
            {/* Late entry (Luca, 17/12/2026): a new team still joins while a race is ahead. */}
            {stop.round.lock_at &&
              Date.parse(stop.round.lock_at) <= Date.now() &&
              stop.races.some((r) => r.status === 'scheduled' && r.start_time && Date.parse(r.start_time) - 3_600_000 > Date.now()) && (
                <ThemedText type="footnote" themeColor="textSecondary">
                  {t.lateEntry}
                </ThemedText>
              )}
          </View>
        </Appear>
      )}
      {/* "Aggiungi al calendario" is in Profile, next to the notifications (UX 18/11). */}
    </Screen>
  );
}

/** One stop in the strip: the venue's picture with its flag, the place and the days. */
function StopCard({ stop, selected, next, onPress }: { stop: Stop; selected: boolean; next: boolean; onPress: () => void }) {
  const panel = usePanelStyle();
  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={`${stop.location}, ${eventDates(stop.from, stop.to)}`}
      // A finger that starts a swipe on a card must not shrink it first (it looked like a jolt
      // at the start of every swipe on Android): the press shows only if the finger stays still.
      unstable_pressDelay={120}
      onPress={onPress}
      style={[styles.raceCard, ...panel, { borderWidth: 2, borderColor: selected ? '#FFFFFF' : 'transparent' }]}>
      <View style={styles.thumb}>
        {/* The small picture made for the cards (scripts/build-scenes.mjs), not the full scene. */}
        <Image
          source={SCENES[sceneKeyOfRace(stop.races[0])].thumb}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={{ top: '36%', left: '50%' }}
          cachePolicy="memory-disk"
          transition={0}
          accessibilityIgnoresInvertColors
        />
        <View style={styles.thumbFlags}>
          <Flag country={stop.country} />
        </View>
      </View>
      <View style={styles.cardHead}>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.cardDate}>
          {eventDates(stop.from, stop.to)}
        </ThemedText>
        {next && <View style={[styles.nowDot, { backgroundColor: '#FFFFFF' }]} accessibilityLabel={t.next} />}
      </View>
      <ThemedText type="smallBold" numberOfLines={1}>
        {stop.location}
      </ThemedText>
      <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={1}>
        {t.raceCount(stop.races.length)}
      </ThemedText>
    </PressableScale>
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
  // A big, tall picture framed on the peaks (Luca, 23/11: "voglio vedere le montagne
  // caratteristiche", e.g. the Sassolungo in Val Gardena; then "più allungati verso il basso").
  thumb: {
    height: 150,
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
  chips: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.one,
  },
  lockLine: {
    paddingTop: Spacing.two,
  },
  event: {
    borderRadius: Radius.card,
    padding: Spacing.three,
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
