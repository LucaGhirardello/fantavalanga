import { Platform, type ViewStyle } from 'react-native';

/** Frosted-glass blur behind translucent bars, on the web (the phone apps use their own). */
export const webBlur: ViewStyle =
  Platform.OS === 'web' ? ({ backdropFilter: 'saturate(180%) blur(20px)', WebkitBackdropFilter: 'saturate(180%) blur(20px)' } as ViewStyle) : {};
