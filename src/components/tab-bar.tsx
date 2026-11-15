import Ionicons from '@expo/vector-icons/Ionicons';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTourTarget, type TourStep } from '@/features/tour/tour-context';
import { useScene } from '@/grafica/scene-context';
import { useTheme } from '@/hooks/use-theme';
import { webBlur } from '@/lib/web-style';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface TabMeta {
  icon: IconName;
  iconActive: IconName;
  tour: TourStep;
}

const FULL = 62;
const SMALL = 48;
const PAD = 5;
const SPRING = { damping: 20, stiffness: 260, mass: 0.7 } as const;

const glass = Platform.OS === 'ios' && isLiquidGlassAvailable();

/**
 * Floating glass capsule with a pill under the active tab (S3). It shrinks
 * (labels hidden) while the page scrolls down.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, meta, compact }: BottomTabBarProps & { meta: Record<string, TabMeta>; compact: SharedValue<number> }) {
  const theme = useTheme();
  const scene = useScene();
  // Race weekends (H2): the bar takes the tint of the weekend's scene.
  const tint = scene.weekend ? scene.info.bar.replace('rgb(', 'rgba(').replace(')', ', 0.82)') : null;
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const tabWidth = width > 0 ? (width - 2 * PAD) / count : 0;

  const pill = useSharedValue(state.index);
  useEffect(() => {
    pill.set(reduceMotion ? withTiming(state.index, { duration: 0 }) : withSpring(state.index, SPRING));
    // A new tab always starts with the full bar.
    compact.set(withTiming(0, { duration: 200 }));
  }, [state.index, pill, compact, reduceMotion]);

  const barStyle = useAnimatedStyle(() => ({ height: interpolate(compact.value, [0, 1], [FULL, SMALL]) }));
  const pillStyle = useAnimatedStyle(() => ({ width: tabWidth, transform: [{ translateX: PAD + pill.value * tabWidth }] }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, Spacing.three) - Spacing.one }]}>
      <Animated.View
        accessibilityRole="tablist"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[styles.bar, { borderColor: theme.barBorder }, barStyle]}>
        {glass ? (
          <GlassView style={StyleSheet.absoluteFill} glassEffectStyle="regular" />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: tint ?? theme.bar }, webBlur]} />
        )}
        {tabWidth > 0 && <Animated.View style={[styles.pill, { backgroundColor: tint ? 'rgba(255, 255, 255, 0.22)' : theme.backgroundSelected }, pillStyle]} />}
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
              color={tint ? (focused ? '#FFFFFF' : 'rgba(255, 255, 255, 0.78)') : focused ? theme.accent : theme.text}
              compact={compact}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}

interface TabProps {
  label: string;
  icon: IconName;
  tour: TourStep;
  focused: boolean;
  color: string;
  compact: SharedValue<number>;
  onPress: () => void;
  onLongPress: () => void;
}

function Tab({ label, icon, tour, focused, color, compact, onPress, onLongPress }: TabProps) {
  const { ref, onLayout } = useTourTarget(tour);
  const labelStyle = useAnimatedStyle(() => ({
    opacity: 1 - compact.value,
    height: interpolate(compact.value, [0, 1], [14, 0]),
  }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tab}>
      <View ref={ref} onLayout={onLayout}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Animated.View style={[styles.labelBox, labelStyle]}>
        <ThemedText type="caption" numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.label, { color, fontWeight: focused ? 600 : 500 }]}>
          {label}
        </ThemedText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
  },
  bar: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 480),
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAD,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  pill: {
    position: 'absolute',
    left: 0,
    top: PAD,
    bottom: PAD,
    borderRadius: Radius.pill,
  },
  tab: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    minHeight: 44,
  },
  labelBox: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
  },
});
