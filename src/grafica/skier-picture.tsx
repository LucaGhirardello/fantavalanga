import { useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { skierSvg, type SkierOptions } from './index';
import { Illustration } from './illustration';

/** The illustrated skier standing still (SPEC 5b, 16/11), `size` points tall. */
export function SkierPicture({ size = 96, style, ...options }: SkierOptions & { size?: number; style?: StyleProp<ViewStyle> }) {
  const { gender, nation, captain, pose } = options;
  const xml = useMemo(() => skierSvg({ gender, nation, captain, pose }), [gender, nation, captain, pose]);
  return <Illustration xml={xml} style={[{ width: (size * 47) / 57, height: size }, style]} />;
}
