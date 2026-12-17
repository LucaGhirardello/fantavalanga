import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, MaxContentWidth } from '@/constants/theme';
import { useTourTarget, type TourStep } from '@/features/tour/tour-context';
import { SCENE_BASE } from '@/grafica/scene-backdrop';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface TabMeta {
  icon: IconName;
  iconActive: IconName;
  tour: TourStep;
}

/** Height of the bar without the bottom safe area (Apple: 49 points plus room for the pill). */
export const TAB_BAR_HEIGHT = 58;

/**
 * The tab bar docked at the bottom, as in Apple's guidelines (Luca, 24/11: the floating
 * capsule let the lists run under it and touched Android's buttons). Opaque, night blue as
 * the brand (11/12; it was the colour of this week's scene), with a hairline on top; the pages end above it. Under it the
 * phone's safe area: on iPhone the bar's colour continues under the home indicator, on
 * Android the band of the system buttons is dark, so the tabs never touch them.
 * The active tab has an ice blue pill centered on its icon and label (night blue on it): one pill for the whole
 * bar, sliding to the tab just chosen (Luca, 01/12: with a pill per tab, the old one fading
 * out and the new one fading in showed two bubbles at once).
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, meta }: BottomTabBarProps & { meta: Record<string, TabMeta> }) {
  const insets = useSafeAreaInsets();
  const color = NIGHT;
  const systemBand = Platform.OS === 'android' ? SCENE_BASE : color;
  const [rowWidth, setRowWidth] = useState(0);

  return (
    <View style={{ backgroundColor: systemBand, paddingBottom: insets.bottom }}>
      <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: color }]}>
        <View style={styles.row} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
          {rowWidth > 0 && <Pill index={state.index} count={state.routes.length} rowWidth={rowWidth} />}
          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const options = descriptors[route.key].options;
            const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? route.name);
            const m = meta[route.name];
            const onPress = () => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            };
            return (
              <Tab
                key={route.key}
                label={label}
                icon={focused ? m.iconActive : m.icon}
                tour={m.tour}
                focused={focused}
                onPress={onPress}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

/** The single light pill behind the active tab; it slides when the tab changes. */
function Pill({ index, count, rowWidth }: { index: number; count: number; rowWidth: number }) {
  const reduceMotion = useReducedMotion();
  const tabWidth = (rowWidth - ROW_PADDING * 2) / count;
  const x = useSharedValue(ROW_PADDING + index * tabWidth);
  useEffect(() => {
    x.set(withTiming(ROW_PADDING + index * tabWidth, { duration: reduceMotion ? 0 : 220 }));
  }, [index, tabWidth, x, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View pointerEvents="none" style={[styles.pill, { width: tabWidth - PILL_INSET * 2 }, style]} />;
}

interface TabProps {
  label: string;
  icon: IconName;
  tour: TourStep;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

function Tab({ label, icon, tour, focused, onPress, onLongPress }: TabProps) {
  // The guided tour lights up the whole tab (icon and label), so its circle is centered.
  const { ref, onLayout } = useTourTarget(tour);
  const color = focused ? NIGHT : 'rgba(255, 255, 255, 0.78)';
  return (
    <Pressable
      ref={ref}
      onLayout={onLayout}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tab}>
      <Ionicons name={icon} size={24} color={color} />
      {/* The label spans the whole tab and shrinks only if it really does not fit: on Android
          its own measured width came out too narrow for the brand font, cutting even short
          names ("Leg...", "Ga...", Luca 16/12). */}
      <ThemedText
        type="caption"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        maxFontSizeMultiplier={1.2}
        style={[styles.label, { color, fontFamily: focused ? BrandFonts.semibold : BrandFonts.medium }]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const NIGHT = '#0E2240';
const ICE = '#8FD3F4';
const ROW_PADDING = 4;
const PILL_INSET = 3;

const styles = StyleSheet.create({
  bar: {
    height: TAB_BAR_HEIGHT,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.3)',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 560),
    alignSelf: 'center',
    paddingHorizontal: ROW_PADDING,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 44,
  },
  // Centered in the active tab: the same space on every side of the icon and label.
  pill: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    left: PILL_INSET,
    borderRadius: 999,
    backgroundColor: ICE,
  },
  label: {
    alignSelf: 'stretch',
    textAlign: 'center',
    paddingHorizontal: 2,
    fontSize: 11,
    lineHeight: 14,
  },
});
