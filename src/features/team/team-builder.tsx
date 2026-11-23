// Pieces of the step-by-step team screen: athlete slots, captain choice, step bar.

import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import type { ListedAthlete } from '@/features/athletes/filter';
import { useTheme } from '@/hooks/use-theme';
import { photoUrl } from '@/lib/photos';
import { FLAGS } from '@/constants/flags.generated';

const t = strings.team.builder;

const initials = (a: ListedAthlete) => `${a.first_name[0] ?? ''}${a.last_name[0] ?? ''}`.toUpperCase();

export function Avatar({ athlete, size = 40 }: { athlete: ListedAthlete; size?: number }) {
  const theme = useTheme();
  const uri = photoUrl(athlete.photo_path);
  const frame = { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.backgroundSelected, borderColor: theme.accent };
  // Photo from Wikimedia Commons when there is one (paused for now), otherwise the
  // flag of the athlete's nation (decided by Luca, 06/11/2026), otherwise the initials.
  const flag = FLAGS[athlete.nation];
  if (uri || flag) {
    return (
      <View
        style={[styles.avatar, frame, styles.photoFrame]}
        accessibilityLabel={uri ? undefined : athlete.nation}>
        <Image
          source={uri ? { uri } : flag}
          style={{ width: size, height: size }}
          contentFit="cover"
          transition={uri ? 150 : 0}
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  }
  return (
    <View style={[styles.avatar, frame]}>
      <ThemedText type="smallBold" style={{ color: theme.highlight, fontSize: Math.max(12, size * 0.32) }}>
        {initials(athlete)}
      </ThemedText>
    </View>
  );
}

/** Credits shown as a big number with the currency below, like a price tag. */
export function Price({ value }: { value: number }) {
  const theme = useTheme();
  return (
    <View style={styles.price}>
      <ThemedText type="smallBold" style={[styles.priceValue, { color: theme.highlight }]}>
        {value}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.priceUnit}>
        {strings.athletes.credits}
      </ThemedText>
    </View>
  );
}

interface SlotProps {
  athlete: ListedAthlete | null;
  gender: 'M' | 'F';
  editable: boolean;
  onSelect: () => void;
  onRemove: (id: number) => void;
  /** "Capitano" badge. */
  badge?: string | null;
}

/** One place in the lineup: the athlete, or "Seleziona…" when empty. */
export function AthleteSlot({ athlete, gender, editable, onSelect, onRemove, badge }: SlotProps) {
  const theme = useTheme();
  if (!athlete) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={!editable}
        onPress={onSelect}
        style={({ pressed }) => [styles.slot, pressed && styles.pressed]}>
        <View style={[styles.emptyIcon, { borderColor: theme.textSecondary }]}>
          <Ionicons name={gender === 'M' ? 'man-outline' : 'woman-outline'} size={20} color={theme.textSecondary} />
        </View>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {t.select(gender).toUpperCase()}
        </ThemedText>
        {editable && <Ionicons name="add-circle" size={26} color={theme.accent} />}
      </Pressable>
    );
  }
  const disciplines = athlete.disciplines
    .map((d) => strings.disciplines[d as keyof typeof strings.disciplines] ?? d)
    .join(', ');
  return (
    <View style={styles.slot}>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push({ pathname: '/athlete', params: { id: String(athlete.id) } })}
        style={styles.slotLink}>
      <Avatar athlete={athlete} />
      <View style={styles.flex}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {athlete.first_name} {athlete.last_name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {athlete.nation}
          {disciplines ? ` · ${disciplines}` : ''}
          {badge ? ' · ' : ''}
          {badge ? <ThemedText type="smallBold" style={{ color: theme.accent }}>{badge}</ThemedText> : null}
        </ThemedText>
      </View>
      </Pressable>
      <Price value={athlete.price} />
      {editable && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t.remove} ${athlete.last_name}`}
          hitSlop={8}
          onPress={() => onRemove(athlete.id)}>
          <Ionicons name="close-circle" size={24} color={theme.textSecondary} />
        </Pressable>
      )}
    </View>
  );
}

/** A group of slots (men or women) in one rounded box, with a title and a counter. */
export function SlotGroup({ title, count, children }: { title: string; count: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.groupWrap}>
      <View style={styles.groupHead}>
        <ThemedText type="smallBold">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {count}
        </ThemedText>
      </View>
      <View style={[styles.group, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
        {children}
      </View>
    </View>
  );
}

/** Captain choice for one athlete (no vice-captain since 06/11/2026). */
export function CaptainRow({
  athlete,
  captain,
  editable,
  onCaptain,
}: {
  athlete: ListedAthlete;
  captain: boolean;
  editable: boolean;
  onCaptain: () => void;
}) {
  const theme = useTheme();
  const toggle = (label: string, on: boolean, onPress: () => void) => (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      disabled={!editable}
      onPress={onPress}
      style={[
        styles.roleButton,
        { borderColor: on ? theme.accent : theme.backgroundSelected, backgroundColor: on ? theme.accent : 'transparent' },
      ]}>
      <ThemedText type="smallBold" style={{ color: on ? theme.onAccent : theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
  return (
    // P12 (prova del 23/11): the whole row chooses the captain, not only the "C".
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: captain }}
      accessibilityLabel={`${strings.team.captain}: ${athlete.first_name} ${athlete.last_name}`}
      disabled={!editable}
      onPress={onCaptain}
      style={styles.slot}>
      <Avatar athlete={athlete} />
      <ThemedText type="smallBold" numberOfLines={1} style={styles.flex}>
        {athlete.first_name} {athlete.last_name}
      </ThemedText>
      {toggle(strings.team.captain, captain, onCaptain)}
    </Pressable>
  );
}

/** Bottom bar: back, step dots, next. */
export function StepBar({
  step,
  steps,
  onBack,
  onNext,
  nextEnabled,
  center,
}: {
  step: number;
  steps: number;
  onBack: () => void;
  onNext: () => void;
  nextEnabled: boolean;
  /** In place of the step dots (the budget bar, to keep the bottom band low). */
  center?: React.ReactNode;
}) {
  const theme = useTheme();
  const last = step === steps - 1;
  return (
    <View style={styles.stepBar}>
      <Pressable accessibilityRole="button" disabled={step === 0} onPress={onBack} style={[styles.stepButton, step === 0 && styles.hidden]}>
        <Ionicons name="chevron-back" size={18} color={theme.text} />
        <ThemedText type="smallBold">{t.back}</ThemedText>
      </Pressable>
      {center ? (
        <View style={styles.center}>{center}</View>
      ) : (
      <View style={styles.dots}>
        {Array.from({ length: steps }, (_, i) => (
          <View
            key={i}
            style={[styles.dot, { backgroundColor: i === step ? theme.accent : theme.backgroundSelected }, i === step && styles.dotActive]}
          />
        ))}
      </View>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={last || !nextEnabled}
        onPress={onNext}
        style={[styles.stepButton, styles.stepNext, last && styles.hidden]}>
        <ThemedText type="smallBold" style={{ color: nextEnabled ? theme.accent : theme.textSecondary }}>
          {t.next}
        </ThemedText>
        <Ionicons name="chevron-forward" size={18} color={nextEnabled ? theme.accent : theme.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  photoFrame: {
    overflow: 'hidden',
  },
  price: {
    alignItems: 'center',
    minWidth: 44,
  },
  priceValue: {
    fontSize: 17,
    lineHeight: 20,
  },
  priceUnit: {
    fontSize: 11,
    lineHeight: 13,
  },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two + Spacing.half,
    paddingHorizontal: Spacing.three,
  },
  pressed: {
    opacity: 0.6,
  },
  slotLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minWidth: 0,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  groupWrap: {
    gap: Spacing.two,
  },
  groupHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.one,
  },
  group: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  roleButton: {
    width: 40,
    height: 34,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  stepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minWidth: 84,
    minHeight: 44,
  },
  stepNext: {
    justifyContent: 'flex-end',
  },
  hidden: {
    opacity: 0,
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  center: {
    flex: 1,
    paddingHorizontal: Spacing.two,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 22,
  },
});
