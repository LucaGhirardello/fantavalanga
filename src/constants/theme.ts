import '@/global.css';

import { Platform } from 'react-native';

// iOS-style look chosen by Luca on 07/11/2026 (SPEC 5b, S1 and S6): light grey
// background with white cards, a dark version that follows the phone (or the
// choice in Profile), one brand color. Red only for errors and maluses, green
// only for points gained.
const Light = {
  text: '#000000',
  textSecondary: '#6C6C70',
  /** Page background. */
  background: '#F2F2F7',
  /** Cards and grouped lists. */
  backgroundElement: '#FFFFFF',
  /** Separators, fills and the selected state. */
  backgroundSelected: '#E3E3E8',
  /** The one brand color (night blue, provisional until the logo): buttons, links, the active tab. */
  accent: '#0E2240',
  onAccent: '#FFFFFF',
  danger: '#D70015',
  success: '#1E8E3E',
  /** Credits and prices: the brand color, so there is only one. */
  highlight: '#0E2240',
  /** Ice blue, the brand's second tone (fills, highlights). */
  ice: '#8FD3F4',
  /** Lock ring under 24 hours. */
  warning: '#C25E00',
  /** Translucent bars (header and tab bar) over the content. */
  bar: 'rgba(249, 249, 251, 0.82)',
  barBorder: 'rgba(0, 0, 0, 0.12)',
  /** Shade behind bottom sheets and the guided tour. */
  shade: 'rgba(0, 0, 0, 0.4)',
} as const;

const Dark = {
  text: '#FFFFFF',
  textSecondary: '#A1A1A8',
  background: '#000000',
  backgroundElement: '#1C1C1E',
  backgroundSelected: '#38383A',
  // Night blue would vanish on black: in dark mode the brand shows as ice blue.
  accent: '#8FD3F4',
  onAccent: '#0E2240',
  danger: '#FF6961',
  success: '#4CD964',
  highlight: '#8FD3F4',
  ice: '#8FD3F4',
  warning: '#FF9F0A',
  bar: 'rgba(22, 22, 24, 0.8)',
  barBorder: 'rgba(255, 255, 255, 0.14)',
  shade: 'rgba(0, 0, 0, 0.6)',
} as const;

export const Colors = {
  light: Light,
  dark: Dark,
} satisfies Record<'light' | 'dark', Record<keyof typeof Light, string>>;

export type ThemeColor = keyof typeof Light;
export type Palette = Record<ThemeColor, string>;

// The phone's own typeface (San Francisco on iPhone, Roboto on Android).
export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/**
 * The brand's font, Fredoka (Luca, 11/12/2026), bundled with the app and loaded in the root
 * layout: only for the wordmark, screen titles and the labels of the tab bar and menus.
 * Body text, lists and numbers keep the phone's typeface. No fontWeight with these: the
 * weight is in the font (a weight on top makes Android fall back to the system font).
 */
export const BrandFonts = {
  medium: 'Fredoka_500Medium',
  semibold: 'Fredoka_600SemiBold',
} as const;

/** Type scale (S1): large title, title, body, callout, footnote, caption. */
export const TypeScale = {
  largeTitle: 34,
  title: 22,
  body: 17,
  callout: 15,
  footnote: 13,
  caption: 12,
} as const;

// An 8-point grid (half steps for fine adjustments).
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  /** Cards, sheets and boxes. */
  card: 18,
  /** Buttons and text fields. */
  control: 16,
  /** Small inner tiles. */
  small: 10,
  pill: 999,
} as const;

/** Smallest touch area (S8). */
export const MinTouch = 44;

export const MaxContentWidth = 800;
