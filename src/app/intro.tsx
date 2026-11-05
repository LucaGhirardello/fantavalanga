import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTour } from '@/features/tour/tour-context';
import { useTheme } from '@/hooks/use-theme';

const t = strings.intro;
const ICONS = ['snow', 'people', 'wallet', 'trophy'] as const;

/** First-visit introduction: a few pages, then "create your team" and the guided tour. */
export default function IntroScreen() {
  const theme = useTheme();
  const { markIntroSeen, start } = useTour();
  const [page, setPage] = useState(0);
  const pages = t.slides.length + 1; // the last page is the "ready?" one
  const slide = t.slides[page];

  function finish(tour: boolean, next: '/' | '/rules' | '/prices' = '/') {
    markIntroSeen();
    if (router.canGoBack()) router.back();
    if (next !== '/') router.push(next);
    if (tour) setTimeout(start, 400);
  }

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <View style={styles.top}>
          <ThemedText type="smallBold">{strings.appName}</ThemedText>
          <Ionicons name="close" size={24} color={theme.text} onPress={() => finish(false)} accessibilityLabel={t.skip} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          {slide ? (
            <>
              <View style={[styles.icon, { backgroundColor: theme.accent }]}>
                <Ionicons name={ICONS[page]} size={40} color={theme.onAccent} />
              </View>
              <ThemedText type="subtitle">{slide.title}</ThemedText>
              {slide.text.map((line) => (
                <ThemedText key={line}>{line}</ThemedText>
              ))}
            </>
          ) : (
            <>
              <ThemedText type="subtitle">{t.finalTitle}</ThemedText>
              <ThemedText>{t.finalText}</ThemedText>
              <Button label={t.createTeam} onPress={() => finish(true)} />
              <Button label={t.skip} variant="secondary" onPress={() => finish(false)} />
              <Card onPress={() => finish(false, '/rules')} style={styles.link}>
                <Ionicons name="book-outline" size={20} color={theme.accent} />
                <ThemedText>{t.rules}</ThemedText>
              </Card>
              <Card onPress={() => finish(false, '/prices')} style={styles.link}>
                <Ionicons name="pricetags-outline" size={20} color={theme.accent} />
                <ThemedText>{t.prices}</ThemedText>
              </Card>
            </>
          )}
        </ScrollView>
        <View style={styles.bottom}>
          <ThemedText
            type="smallBold"
            themeColor={page > 0 ? 'text' : 'textSecondary'}
            style={page === 0 && styles.hidden}
            onPress={() => page > 0 && setPage(page - 1)}>
            ‹ {t.back}
          </ThemedText>
          <View style={styles.dots}>
            {Array.from({ length: pages }, (_, i) => (
              <View
                key={i}
                style={[styles.dot, { backgroundColor: i === page ? theme.accent : theme.backgroundSelected }, i === page && styles.dotActive]}
              />
            ))}
          </View>
          <ThemedText
            type="smallBold"
            themeColor="accent"
            style={page === pages - 1 && styles.hidden}
            onPress={() => page < pages - 1 && setPage(page + 1)}>
            {t.next} ›
          </ThemedText>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.three,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.four,
  },
  hidden: {
    opacity: 0,
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 22,
  },
});
