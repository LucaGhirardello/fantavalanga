import { router } from 'expo-router';
import { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { Appear } from '@/components/appear';
import { Button } from '@/components/button';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { loadCalendar, type CalendarRace } from '@/features/races/api';
import { currentRoundIndex } from '@/features/races/race-detail';
import { eventDates, groupEvents, type RaceEvent } from '@/features/races/events';
import { WIDE_FLAGS } from '@/constants/flags.generated';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatDay, formatWeekday } from '@/lib/format';
import { isoToRomeTime } from '@/lib/rome-time';

const t = strings.calendar;
const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

/** Every round of the season with its races; from the current round on, past ones on request. */
export default function CalendarScreen() {
  const { data, error, reload } = useAsync(loadCalendar, { refreshOnFocus: true });
  const [showPast, setShowPast] = useState(false);

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const first = currentRoundIndex(data, todayInItaly());
  const visible = showPast ? data : data.slice(first);

  return (
    <Screen title={strings.tabs.races}>
      {!showPast && first > 0 && <Button label={t.showPast} variant="secondary" onPress={() => setShowPast(true)} />}
      {visible.map((round) => (
        <View key={round.id} style={styles.round}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {t.round(round.number, formatDay(round.start_date), formatDay(round.end_date)).toUpperCase()}
          </ThemedText>
          {groupEvents(round.races).map((event, index) => (
            <Appear key={event.key} index={index}>
              <EventRow event={event} />
            </Appear>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const GOLD = '#E8C66A';

/** One venue, like a row of the FIS calendar: flag, dates, VENUE, its races. */
function EventRow({ event }: { event: RaceEvent<CalendarRace> }) {
  const theme = useTheme();
  const flag = WIDE_FLAGS[event.country];
  const special = event.worlds ? theme.accent : event.finals ? GOLD : null;
  return (
    <View style={[styles.event, { borderColor: special ?? theme.backgroundSelected }]}>
      <View style={[styles.flag, { backgroundColor: theme.backgroundSelected }]}>
        {flag ? (
          <Image source={flag} style={styles.flagImage} contentFit="cover" accessibilityLabel={event.country} />
        ) : (
          <ThemedText type="smallBold">{event.country}</ThemedText>
        )}
      </View>
      <View style={[styles.eventBody, { backgroundColor: theme.backgroundElement }]}>
        <View style={styles.eventHead}>
          <ThemedText type="small" style={[styles.dates, { color: theme.highlight }]}>
            {eventDates(event.from, event.to)}
          </ThemedText>
          {special && (
            <ThemedText type="small" style={[styles.badge, { color: special }]}>
              {event.worlds ? t.worldsBadge : t.finalsBadge}
            </ThemedText>
          )}
        </View>
        <ThemedText style={styles.venue} numberOfLines={1}>
          {event.location.toUpperCase()}
        </ThemedText>
        {event.races.map((race) => (
          <RaceLine key={race.id} race={race} />
        ))}
      </View>
    </View>
  );
}

function RaceLine({ race }: { race: CalendarRace }) {
  const cancelled = race.status === 'cancelled';
  const discipline = strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
  const details = [
    `${discipline} ${race.gender}`,
    formatWeekday(race.race_date),
    race.start_time ? isoToRomeTime(race.start_time) : null,
    cancelled ? t.cancelled : race.status === 'completed' ? (race.results_official ? t.official : t.provisional) : null,
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/race', params: { id: String(race.id) } })}
      style={({ pressed }) => [styles.raceLine, pressed && styles.pressed]}>
      <ThemedText
        type="small"
        themeColor={cancelled ? 'textSecondary' : 'text'}
        style={[styles.flexText, cancelled && styles.strike]}>
        {details.join(' · ')}
      </ThemedText>
      <ThemedText type="small" themeColor="accent">
        ›
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: {
    gap: Spacing.two,
  },
  event: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 6,
    overflow: 'hidden',
  },
  flag: {
    width: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Always 4:3, centred: tall rows (several races) do not stretch the flag.
  flagImage: {
    width: 76,
    height: 57,
  },
  eventBody: {
    flex: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.half,
  },
  eventHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dates: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 800,
    letterSpacing: 0.5,
  },
  badge: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 800,
    letterSpacing: 1,
  },
  venue: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: 800,
    letterSpacing: 0.3,
  },
  raceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: 2,
  },
  pressed: {
    opacity: 0.6,
  },
  flexText: {
    flex: 1,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
});
