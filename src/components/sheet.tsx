import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useNavigation } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Glass } from '@/grafica/glass';
import { useScene } from '@/grafica/scene-context';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/constants/strings';

const SPRING = { damping: 26, stiffness: 260, mass: 0.8 } as const;

interface SheetProps {
  title?: string;
  children: React.ReactNode;
}

/**
 * Details in a panel that slides up from the bottom (S4), always full screen (Luca, 02/12:
 * no more half-height panels); dragging the handle down closes it.
 * Used by routes presented as transparent modals.
 */
/** Background of the bottom sheets (a deep blue, under the glass palette). */
const SHEET_BG = '#1B3460';

export function Sheet({ title, children }: SheetProps) {
  const theme = useTheme();
  const scene = useScene();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const full = height - insets.top - Spacing.two;
  const stops = { full: 0, closed: full };
  const y = useSharedValue(stops.closed);

  // Runs on the JavaScript thread. The gesture (a worklet on the UI thread) must receive it
  // from here: a function created inside a worklet and handed to scheduleOnRN throws on the
  // UI thread, and iOS then closes the app (TestFlight crash of build 6, 02/12/2026).
  // Only once, even if the close button and a drag both end at the same time: once the
  // panel has gone back, its screen is no longer the focused one.
  const navigation = useNavigation();
  const dismiss = useCallback(() => {
    if (!navigation.isFocused()) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [navigation]);

  const move = useCallback(
    (to: number, after?: () => void) => {
      'worklet';
      const done = (finished?: boolean) => {
        'worklet';
        if (finished && after) scheduleOnRN(after);
      };
      // Closing is a quick slide: waiting for a spring to settle feels slow.
      y.set(reduceMotion || after ? withTiming(to, { duration: reduceMotion ? 180 : 240 }, done) : withSpring(to, SPRING, done));
    },
    [y, reduceMotion],
  );

  const close = useCallback(() => move(stops.closed, dismiss), [move, stops.closed, dismiss]);

  useEffect(() => {
    move(stops.full);
    // Opening only once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = useSharedValue(0);
  const pan = Gesture.Pan()
    .onBegin(() => {
      start.set(y.value);
    })
    .onUpdate((e) => {
      y.set(Math.max(0, start.value + e.translationY));
    })
    .onEnd((e) => {
      // Down past a quarter of the screen (or a quick flick) closes; otherwise back up.
      const projected = y.value + e.velocityY * 0.15;
      if (projected > stops.closed / 4) move(stops.closed, dismiss);
      else move(stops.full);
    });

  const panelStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: interpolate(y.value, [0, stops.closed], [1, 0], 'clamp') }
      : { transform: [{ translateY: y.value }] },
  );
  const shadeStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, stops.closed], [1, 0], 'clamp') }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.shade }, shadeStyle]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={strings.sheet.close} onPress={close} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        // Dark blue with the glass palette, like the rest of the app (UX 18/11).
        style={[styles.panel, { height: full, backgroundColor: SHEET_BG }, panelStyle]}>
        <Glass tint={scene.info.glass}>
        <GestureDetector gesture={pan}>
          <View style={styles.head} accessibilityHint={strings.sheet.handleHint}>
            <View style={[styles.handle, { backgroundColor: '#FFFFFF' }]} />
            <View style={styles.titleRow}>
              <ThemedText type="smallBold" style={[styles.title, { color: '#FFFFFF' }]} numberOfLines={1} accessibilityRole="header">
                {title ?? ''}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.sheet.close}
                onPress={close}
                hitSlop={8}
                style={[styles.closeButton, { backgroundColor: 'rgba(255, 255, 255, 0.18)' }]}>
                <Ionicons name="close" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </GestureDetector>
        <View style={[styles.body, { paddingBottom: 0 }]}>{children}</View>
        </Glass>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    borderTopLeftRadius: Radius.card + 4,
    borderTopRightRadius: Radius.card + 4,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -4 },
    elevation: 16,
  },
  head: {
    paddingTop: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
    alignItems: 'center',
    gap: Spacing.one,
  },
  handle: {
    width: 36,
    height: 5,
    borderRadius: 3,
    opacity: 0.5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MinTouch - 8,
    width: '100%',
  },
  title: {
    flex: 1,
    fontSize: 17,
    textAlign: 'center',
    paddingLeft: 30,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
});
