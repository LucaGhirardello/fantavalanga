import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'footnote' | 'caption' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

// Text follows the phone's text size (Dynamic Type, S8), up to twice the base size.
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const color = theme[themeColor ?? (type === 'linkPrimary' ? 'accent' : 'text')];
  return <Text maxFontSizeMultiplier={2} style={[{ color }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  title: {
    fontSize: TypeScale.largeTitle,
    lineHeight: 41,
    fontWeight: 700,
    letterSpacing: 0.4,
  },
  subtitle: {
    fontSize: TypeScale.title,
    lineHeight: 28,
    fontWeight: 700,
  },
  default: {
    fontSize: TypeScale.body,
    lineHeight: 22,
    fontWeight: 400,
  },
  small: {
    fontSize: TypeScale.callout,
    lineHeight: 20,
    fontWeight: 400,
  },
  smallBold: {
    fontSize: TypeScale.callout,
    lineHeight: 20,
    fontWeight: 600,
  },
  footnote: {
    fontSize: TypeScale.footnote,
    lineHeight: 18,
    fontWeight: 400,
  },
  caption: {
    fontSize: TypeScale.caption,
    lineHeight: 16,
    fontWeight: 400,
  },
  link: {
    fontSize: TypeScale.callout,
    lineHeight: 20,
  },
  linkPrimary: {
    fontSize: TypeScale.callout,
    lineHeight: 20,
    fontWeight: 600,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: TypeScale.caption,
  },
});
