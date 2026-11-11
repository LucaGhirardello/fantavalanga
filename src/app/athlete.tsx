import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { raceTitle } from '@/features/admin/race-label';
import { loadAthleteCard } from '@/features/athletes/athlete-detail';
import { Avatar, Price } from '@/features/team/team-builder';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatWeekday } from '@/lib/format';

const t = strings.athleteCard;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** Athlete card: photo with its credits, data, price and this season's points. */
export default function AthleteScreen() {
  return (
    <Sheet title={t.title}>
      <AthleteDetails />
    </Sheet>
  );
}

function AthleteDetails() {
  const theme = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const load = useCallback(() => loadAthleteCard(id), [id]);
  const { data, error, reload } = useAsync(load);

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;
  const { athlete, races, points } = data;
  const name = `${athlete.first_name} ${athlete.last_name}`;
  const disciplines = athlete.disciplines.map((d) => strings.disciplines[d as keyof typeof strings.disciplines] ?? d).join(', ');
  const label = (code: string) => strings.scoreCodes[code] ?? code;

  return (
    <Screen>
      <Stack.Screen options={{ title: name }} />
      <View style={styles.head}>
        <Avatar athlete={athlete} size={140} />
        <ThemedText type="subtitle" style={styles.center}>
          {name}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {athlete.nation}
          {disciplines ? ` · ${disciplines}` : ''}
        </ThemedText>
        {!athlete.active && <ThemedText type="small" themeColor="textSecondary">{t.notActive}</ThemedText>}
      </View>

      {/* Credits required by the photo's license (author, license, source). */}
      {athlete.photo_path && athlete.photo_author ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t.photo(athlete.photo_author)} ·{' '}
          {athlete.photo_license_url ? (
            <ThemedText type="small" themeColor="accent" onPress={() => Linking.openURL(athlete.photo_license_url!)}>
              {athlete.photo_license}
            </ThemedText>
          ) : (
            athlete.photo_license
          )}{' '}
          ·{' '}
          {athlete.photo_page_url ? (
            <ThemedText type="small" themeColor="accent" onPress={() => Linking.openURL(athlete.photo_page_url!)}>
              {t.commons}
            </ThemedText>
          ) : (
            t.commons
          )}{' '}
          ({t.cropped})
        </ThemedText>
      ) : null}

      <View style={styles.stats}>
        <Card style={styles.stat}>
          <ThemedText type="small" themeColor="textSecondary">
            {t.price}
          </ThemedText>
          <Price value={athlete.price} />
        </Card>
        <Card style={styles.stat}>
          <ThemedText type="small" themeColor="textSecondary">
            {t.points}
          </ThemedText>
          <ThemedText type="subtitle" style={{ color: theme.highlight }}>
            {points}
          </ThemedText>
        </Card>
      </View>

      <ThemedText type="smallBold">{t.races}</ThemedText>
      {races.length === 0 && <ThemedText type="small" themeColor="textSecondary">{t.noRaces}</ThemedText>}
      {races.map((r) => (
        <Pressable key={r.raceId} onPress={() => router.push({ pathname: '/race', params: { id: String(r.raceId) } })}>
          <Card style={styles.race}>
            <View style={styles.flex}>
              <ThemedText type="smallBold">{raceTitle(r)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {[formatWeekday(r.date), r.rank !== null ? `${r.rank}°` : strings.resultStatus[r.status] || r.status, ...r.items.filter((i) => i.code !== r.status).map((i) => `${label(i.code)} ${signed(i.points)}`)].join(' · ')}
              </ThemedText>
            </View>
            <ThemedText type="smallBold">{strings.race.points(r.total)}</ThemedText>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  stats: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  race: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
