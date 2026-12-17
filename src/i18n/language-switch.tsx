import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { LANG_NAMES, LANGS } from './index';
import { LangFlag } from './lang-flag';
import { useLanguage } from './language';

/**
 * The flags of the languages in a row, for the pages seen before signing in (the landing page
 * and the login); the current one has a ring. Also the flag button at the top and Profilo.
 */
export function LanguageSwitch({ size = 28 }: { size?: number }) {
  const theme = useTheme();
  const { lang, setLang } = useLanguage();
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {LANGS.map((l) => {
        const on = l === lang;
        return (
          <Pressable
            key={l}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={LANG_NAMES[l]}
            hitSlop={6}
            onPress={() => {
              if (!on) setLang(l);
            }}
            style={({ pressed }) => [styles.ring, { borderColor: on ? theme.ice : 'transparent' }, !on && styles.dim, pressed && styles.pressed]}>
            <LangFlag lang={l} size={size} />
          </Pressable>
        );
      })}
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
  ring: { borderWidth: 2, borderRadius: 999, padding: 1 },
  dim: { opacity: 0.75 },
  pressed: { opacity: 0.5 },
});
