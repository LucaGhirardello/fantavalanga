import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { LANG_NAMES, LANGS } from './index';
import { LangFlag } from './lang-flag';
import { useLanguage } from './language';
import type { Lang } from './locale';

/**
 * The flag of the current language at the top of the page (Luca, 17/12/2026): a tap opens the
 * list of languages, each with its flag and its name in that language.
 */
export function LanguageButton({ size = 30 }: { size?: number }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);

  const choose = (l: Lang) => {
    setOpen(false);
    // After the list is closed: a new language draws every screen again.
    if (l !== lang) setTimeout(() => setLang(l), 0);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${strings.language.change}: ${LANG_NAMES[lang]}`}
        hitSlop={10}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.button, { borderColor: theme.ice }, pressed && styles.pressed]}>
        <LangFlag lang={lang} size={size} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel={strings.sheet.close}>
          <View style={[styles.card, { marginTop: insets.top + Spacing.six }]}>
            <ThemedText type="smallBold" style={[styles.heading, styles.muted]}>
              {strings.language.title.toUpperCase()}
            </ThemedText>
            {LANGS.map((l, i) => {
              const on = l === lang;
              return (
                <Pressable
                  key={l}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => choose(l)}
                  style={({ pressed }) => [
                    styles.row,
                    i > 0 && styles.divider,
                    pressed && styles.rowPressed,
                  ]}>
                  <LangFlag lang={l} size={28} />
                  <ThemedText style={[styles.name, styles.white, on && styles.bold]}>
                    {LANG_NAMES[l]}
                  </ThemedText>
                  {on && <Ionicons name="checkmark" size={22} color={theme.ice} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { borderWidth: 2, borderRadius: 999, padding: 1 },
  pressed: { opacity: 0.6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.45)', alignItems: 'center', paddingHorizontal: Spacing.three },
  // Always night blue with white text, on any scene or theme.
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 18,
    borderCurve: 'continuous',
    paddingVertical: Spacing.two,
    overflow: 'hidden',
    backgroundColor: '#0E2240',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  white: { color: '#FFFFFF' },
  muted: { color: 'rgba(255, 255, 255, 0.6)' },
  divider: { borderTopColor: 'rgba(255, 255, 255, 0.12)', borderTopWidth: StyleSheet.hairlineWidth },
  rowPressed: { backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  heading: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 2 },
  name: { flex: 1 },
  bold: { fontWeight: 700 },
});
