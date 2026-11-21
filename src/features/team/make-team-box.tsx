import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { selectionHaptic } from '@/lib/haptics';

import { TEAM_STYLES, type TeamStyle } from './make-team';

const t = strings.makeTeam;

interface Props {
  open: boolean;
  label: string;
  onOpen: () => void;
  onClose: () => void;
  onStyle: (style: TeamStyle) => void;
  /** Shown at the bottom of the open box (the ready-made teams on the women page). */
  extra?: React.ReactNode;
}

/**
 * "Fammi una squadra" (A5) under the filters, as quiet as the search field (Luca, 21/11):
 * making the team yourself comes first. Tapped, the same box opens with the three styles,
 * so it is clear they belong to it; the cross closes it.
 */
export function MakeTeamBox({ open, label, onOpen, onClose, onStyle, extra }: Props) {
  const theme = useTheme();
  if (!open) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          selectionHaptic();
          onOpen();
        }}
        style={({ pressed }) => [styles.box, styles.closed, { backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
        <Ionicons name="shuffle" size={18} color={theme.textSecondary} />
        <ThemedText style={styles.label}>{label}</ThemedText>
        <Ionicons name="chevron-down" size={16} color={theme.textSecondary} />
      </Pressable>
    );
  }
  return (
    <View style={[styles.box, styles.openBox, { backgroundColor: theme.backgroundElement }]} accessibilityLiveRegion="polite">
      <View style={styles.head}>
        <Ionicons name="shuffle" size={18} color={theme.textSecondary} />
        <View style={styles.flex}>
          <ThemedText style={styles.label}>{label}</ThemedText>
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.how}
          </ThemedText>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t.close} hitSlop={10} onPress={onClose} style={styles.close}>
          <Ionicons name="close" size={20} color={theme.textSecondary} />
        </Pressable>
      </View>
      {TEAM_STYLES.map((s) => (
        <Pressable
          key={s}
          accessibilityRole="button"
          onPress={() => onStyle(s)}
          style={({ pressed }) => [styles.option, { borderTopColor: theme.backgroundSelected }, pressed && styles.pressed]}>
          <View style={styles.flex}>
            <ThemedText type="smallBold">{t.styles[s]}</ThemedText>
            <ThemedText type="footnote" themeColor="textSecondary">
              {t.styleText[s]}
            </ThemedText>
          </View>
          <Ionicons name="chevron-forward" size={16} color={theme.textSecondary} />
        </Pressable>
      ))}
      {extra}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: Radius.small + 2,
    paddingHorizontal: Spacing.three - 4,
  },
  closed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
  },
  openBox: {
    paddingBottom: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
  label: {
    flex: 1,
    fontSize: 17,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch + Spacing.two,
  },
  close: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch + Spacing.two,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
  },
});
