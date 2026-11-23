import { usePathname } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext } from 'react';
import { StyleSheet, View, type ScrollViewProps } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useChrome } from '@/components/chrome';
import { useGlass } from '@/grafica/glass';
import { OnScene } from '@/grafica/on-scene';
import { SceneBackdrop } from '@/grafica/scene-backdrop';
import { Snowball } from '@/components/snowball';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { webBlur } from '@/lib/web-style';

const BAR_HEIGHT = 44;
/** Height of the large title block; past it the small title shows in the bar. */
const LARGE_TITLE = 52;
/** Space above and below the large title of the tabs (Luca, 23/11: the same both sides). */
export const TITLE_SPACE = Spacing.three - Spacing.one;

interface ScreenProps extends ScrollViewProps {
  /**
   * Large title (S2) for screens without a navigator header (the tabs): it
   * shrinks into a translucent bar when the page scrolls.
   */
  title?: string;
  /** Button next to the large title and in the bar (e.g. an icon). */
  headerRight?: React.ReactNode;
  /** Fixed at the bottom, outside the scrolling content. */
  footer?: React.ReactNode;
  /** No page colour and no scene: the screen draws its own background (the Team screen, H1). */
  transparent?: boolean;
  /** In the tabs: show this scene instead of this week's (the venue of the race chosen in the standings). */
  scene?: string | null;
  /** Fixed above the scrolling content (the team editor's skiers, Luca 18/11): only what is below scrolls. */
  top?: React.ReactNode;
}

/** Scrollable page with the content centered and limited in width. */
/**
 * Every page over this week's scene (UX 18/11: one style in the whole app). In the tabs the
 * layout already gives the glass palette; elsewhere (pages opened from the tabs, the price
 * list, the rules…) the page brings the scene and the glass itself. The admin pages stay plain.
 */
function useOwnScene(transparent?: boolean) {
  const chrome = useChrome();
  const glass = useGlass();
  const path = usePathname();
  return !chrome && !glass && !transparent && !path.startsWith('/admin');
}

export function Screen(props: ScreenProps) {
  const own = useOwnScene(props.transparent);
  return own ? (
    <OnScene>
      <ScreenBody {...props} />
    </OnScene>
  ) : (
    <ScreenBody {...props} />
  );
}

function ScreenBody({ children, contentContainerStyle, title, headerRight, footer, transparent, scene, top: fixedTop, ...rest }: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const chrome = useChrome();
  const scrollY = useSharedValue(0);
  const lastY = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    const y = e.contentOffset.y;
    scrollY.set(y);
    if (chrome) {
      // Shrink the tab bar when scrolling down, bring it back when scrolling up.
      if (y < 40 || lastY.value - y > 8) {
        if (chrome.compact.value !== 0) chrome.compact.set(withTiming(0, { duration: 220 }));
      } else if (y - lastY.value > 8) {
        if (chrome.compact.value !== 1) chrome.compact.set(withTiming(1, { duration: 220 }));
      }
      if (Math.abs(y - lastY.value) > 8) lastY.set(y);
    }
  });

  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [LARGE_TITLE - 16, LARGE_TITLE], [0, 1], Extrapolation.CLAMP),
  }));
  const smallTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [LARGE_TITLE - 6, LARGE_TITLE + 6], [0, 1], Extrapolation.CLAMP),
  }));
  // Pulling down grows the large title a little, as on iOS.
  const largeTitleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(scrollY.value, [-120, 0], [1.12, 1], Extrapolation.CLAMP) }],
  }));

  // Under a transparent navigator header (pages opened from the tabs): start below it.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  // P4 (prova del 23/11): the large title starts just under the status bar; the small bar
  // that appears while scrolling keeps its own height.
  // Same space above and below the large title (Luca, 23/11): 12 and 12.
  const top = title ? insets.top + TITLE_SPACE : headerHeight;
  const barTop = title ? insets.top + BAR_HEIGHT : headerHeight;
  const bottom = (chrome ? chrome.bottomSpace : insets.bottom) + Spacing.three;

  return (
    <ThemedView style={[styles.container, transparent && styles.transparent]}>
      {/* In the tabs: this week's scene behind the page (H2, all tabs since 16/11). */}
      {chrome && !transparent && <SceneBackdrop shade={0.3} sceneKey={scene} />}
      {fixedTop && <View style={styles.fixedTop}>{fixedTop}</View>}
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingTop: top, paddingBottom: footer ? Spacing.three : bottom }, contentContainerStyle]}
        {...rest}>
        {title && (
          <View style={styles.largeTitleRow}>
            <Animated.View style={[styles.flex, styles.largeTitleOrigin, largeTitleStyle]}>
              <ThemedText type="title" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
                {title}
              </ThemedText>
            </Animated.View>
            {headerRight}
          </View>
        )}
        {children}
      </Animated.ScrollView>
      {title && (
        <View pointerEvents="box-none" style={[styles.bar, { height: barTop, paddingTop: insets.top }]}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: theme.bar, borderBottomColor: theme.barBorder }, styles.barFill, webBlur, barStyle]}
          />
          <Animated.View style={[styles.smallTitle, smallTitleStyle]} pointerEvents="none">
            <ThemedText type="smallBold" style={styles.smallTitleText} numberOfLines={1} importantForAccessibility="no">
              {title}
            </ThemedText>
          </Animated.View>
        </View>
      )}
      {footer && <View style={{ paddingBottom: bottom - Spacing.three }}>{footer}</View>}
    </ThemedView>
  );
}

/** Full-page message (or the snowball while loading when no text is given). */
export function Message(props: { text?: string; children?: React.ReactNode }) {
  const own = useOwnScene();
  return own ? (
    <OnScene>
      <MessageBody {...props} />
    </OnScene>
  ) : (
    <MessageBody {...props} />
  );
}

function MessageBody({ text, children }: { text?: string; children?: React.ReactNode }) {
  const chrome = useChrome();
  return (
    <ThemedView style={[styles.container, styles.center]}>
      {chrome && <SceneBackdrop shade={0.3} />}
      <View style={styles.message}>
        {text ? <ThemedText>{text}</ThemedText> : <View style={styles.center}><Snowball /></View>}
        {children}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  transparent: {
    backgroundColor: 'transparent',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  largeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    // The content gap is 16: 4 less below the title, so 12 like above.
    marginBottom: -(Spacing.three - TITLE_SPACE),
    minHeight: LARGE_TITLE - Spacing.three,
  },
  largeTitleOrigin: {
    transformOrigin: 'left center',
  },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
  },
  barFill: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  smallTitle: {
    height: BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.five * 2,
  },
  smallTitleText: {
    fontSize: 17,
  },
  fixedTop: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  message: {
    width: '100%',
    maxWidth: 420,
    padding: Spacing.four,
    gap: Spacing.three,
  },
});
