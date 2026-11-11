import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const SPRING = { damping: 18, stiffness: 420, mass: 0.6 } as const;

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Size while pressed (S5: 97%). */
  pressedScale?: number;
}

/**
 * A Pressable that shrinks a little with a spring while touched (S5).
 * With "Reduce motion" on, it only fades.
 */
export function PressableScale({ style, pressedScale = 0.97, onPressIn, onPressOut, ...rest }: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);
  const animated = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: 1 - pressed.value * 0.35 }
      : { transform: [{ scale: 1 - pressed.value * (1 - pressedScale) }] },
  );
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        pressed.set(reduceMotion ? withTiming(1, { duration: 80 }) : withSpring(1, SPRING));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.set(reduceMotion ? withTiming(0, { duration: 160 }) : withSpring(0, SPRING));
        onPressOut?.(e);
      }}
      style={[style, animated]}
    />
  );
}
