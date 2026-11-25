import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { SkierPicture } from '@/grafica/skier-picture';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { isAndroid, markAddToHomeOffered } from '@/features/home-screen/add-to-home';
import { useTheme } from '@/hooks/use-theme';

const t = strings.addToHome;
const ICONS = ['share-outline', 'add-circle-outline', 'checkmark-circle-outline'] as const;

/** Three steps to put the app on the iPhone Home Screen, lit up one after the other (E5). */
export default function AddToHomeScreen() {
  useEffect(markAddToHomeOffered, []);
  return (
    <Sheet title={t.title} startFull>
      <Steps />
    </Sheet>
  );
}

function Steps() {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(reduceMotion ? -1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    const id = setInterval(() => setActive((a) => (a + 1) % 3), 1400);
    return () => clearInterval(id);
  }, [reduceMotion]);

  return (
    <Screen>
      <View style={styles.hero}>
        <SkierPicture gender="F" nation="ITA" size={100} />
        <ThemedText style={styles.center}>{t.why}</ThemedText>
      </View>
      {(typeof navigator !== 'undefined' && isAndroid(navigator.userAgent) ? t.androidSteps : t.steps).map((step, i) => {
        const on = active === i || active === -1;
        return (
          <Animated.View
            key={step}
            entering={reduceMotion ? undefined : FadeIn.delay(i * 150)}
            style={[styles.step, { backgroundColor: theme.backgroundElement, borderColor: on ? theme.accent : 'transparent' }]}>
            <View style={[styles.num, { backgroundColor: on ? theme.accent : theme.backgroundSelected }]}>
              <ThemedText type="smallBold" style={{ color: on ? theme.onAccent : theme.text }}>
                {i + 1}
              </ThemedText>
            </View>
            <ThemedText style={styles.flex}>{step}</ThemedText>
            <Ionicons name={ICONS[i]} size={26} color={on ? theme.accent : theme.textSecondary} />
          </Animated.View>
        );
      })}
      <Button label={t.done} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 2,
  },
  num: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
});
