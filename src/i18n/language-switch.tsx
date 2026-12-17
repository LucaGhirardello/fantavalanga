import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { LANG_NAMES, LANGS } from './index';
import { useLanguage } from './language';

/**
 * Italiano · Deutsch · Ladin, small, for the pages seen before signing in (the landing page
 * and the login): the full picker is in Profilo (17/12/2026).
 */
export function LanguageSwitch() {
  const { lang, setLang } = useLanguage();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {LANGS.map((l, i) => (
        <View key={l} style={styles.item}>
          {i > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              ·
            </ThemedText>
          )}
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: l === lang }}
            hitSlop={8}
            onPress={() => {
              if (l !== lang) setLang(l);
            }}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedText type={l === lang ? 'smallBold' : 'small'} themeColor={l === lang ? undefined : 'textSecondary'}>
              {LANG_NAMES[l]}
            </ThemedText>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.6,
  },
});
