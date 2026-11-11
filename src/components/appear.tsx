import { type ViewProps } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

/**
 * Lets a list row slide in with a spring when it first appears (S5), a little
 * after the one above it. With "Reduce motion" on, it only fades in.
 */
export function Appear({ index = 0, style, ...rest }: ViewProps & { index?: number }) {
  const reduceMotion = useReducedMotion();
  // Only the first rows wait, so long lists do not trickle in.
  const delay = Math.min(index, 8) * 30;
  const entering = reduceMotion ? FadeIn.duration(200) : FadeInDown.springify().damping(20).stiffness(220).delay(delay);
  return <Animated.View entering={entering} style={style} {...rest} />;
}
