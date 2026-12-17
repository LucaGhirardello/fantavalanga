// The six places of the team with the illustrated skiers (SPEC 5b, A1 of 16/11) and
// the budget as a slope groomed by the snowcat (A4).

import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import type { ListedAthlete } from '@/features/athletes/filter';
import { PER_GENDER, summarizeLineup } from '@/features/team/rules';
import { useTeam } from '@/features/team/team-context';
import { assignSlots } from '@/features/team/slots';
import { Illustration } from '@/grafica/illustration';
import { budgetBar, BUDGET_BAR, SLOT, slotBackground, slotSkier } from '@/grafica/scenes';
import { useTheme } from '@/hooks/use-theme';

const t = strings.team.slots;

interface SlotsProps {
  lineup: ListedAthlete[];
  captainId: number | null;
  editable: boolean;
  onRemove: (id: number) => void;
  /** While "Make me a team" spins the slots (A5). */
  spinning?: boolean[];
  /** Only the women's or the men's three slots (the two pages of the editor). */
  only?: 'F' | 'M';
}

/** Width of one slot: three in a row, at most 104 points (Luca, 18/11: not smaller). */
function useSlotWidth() {
  const { width } = useWindowDimensions();
  const content = Math.min(width, MaxContentWidth) - Spacing.three * 2;
  return Math.min(104, Math.floor((content - Spacing.two * 2) / 3));
}

/** Three slots for the women and three for the men. */
export function SkierSlots({ lineup, captainId, editable, onRemove, spinning, only }: SlotsProps) {
  const memory = useRef<(number | null)[]>(Array(PER_GENDER * 2).fill(null));
  // eslint-disable-next-line react-hooks/refs -- the previous assignment is only a memory between renders
  const slots = assignSlots(memory.current, lineup);
  useEffect(() => {
    memory.current = slots;
  });
  const byId = new Map(lineup.map((a) => [a.id, a]));
  const group = (gender: 'F' | 'M', offset: number) => (
    // No "DONNE"/"UOMINI" label (Luca, 18/11): pink and blue skiers and the page title say it.
    <View style={styles.group}>
      <View style={styles.row}>
        {Array.from({ length: PER_GENDER }, (_, i) => {
          const id = slots[offset + i];
          const athlete = id === null ? null : (byId.get(id) ?? null);
          return (
            <Slot
              key={i}
              index={offset + i}
              gender={gender}
              athlete={athlete}
              captain={!!athlete && athlete.id === captainId}
              editable={editable}
              onRemove={onRemove}
              spinning={spinning?.[offset + i] ?? false}
            />
          );
        })}
      </View>
    </View>
  );
  return (
    <View style={styles.slots} accessibilityLabel={t.slotsLabel(lineup.length)}>
      {only !== 'M' && group('F', 0)}
      {only !== 'F' && group('M', PER_GENDER)}
    </View>
  );
}

// Nations that roll by like a slot machine reel while "Fammi una squadra" spins (A5).
const REEL = ['ITA', 'SUI', 'AUT', 'NOR', 'FRA', 'USA', 'GER', 'SWE', 'SLO', 'CAN'];
const BACKGROUND = slotBackground();

interface SlotProps {
  index: number;
  gender: 'M' | 'F';
  athlete: ListedAthlete | null;
  captain: boolean;
  editable: boolean;
  onRemove: (id: number) => void;
  spinning: boolean;
}

function Slot({ index, gender, athlete, captain, editable, onRemove, spinning }: SlotProps) {
  const reduceMotion = useReducedMotion();
  const width = useSlotWidth();
  const height = Math.round((width * SLOT.height) / SLOT.width);

  // Breathing a little, out of step between the slots (prototype: "idle").
  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    const period = 2200 + (index % 3) * 300;
    breath.set(withDelay((index * 270) % 900, withRepeat(withTiming(1, { duration: period, easing: Easing.linear }), -1)));
  }, [breath, index, reduceMotion]);

  // A hop (about 0.6 s) when an athlete arrives, and the colours roll for a moment
  // before stopping on the nation's (P9, 23/11).
  const hop = useSharedValue(0);
  const previous = useRef(athlete?.id ?? null);
  const [rolling, setRolling] = useState(false);
  useEffect(() => {
    const was = previous.current;
    previous.current = athlete?.id ?? null;
    if (!athlete || was === athlete.id || reduceMotion) return;
    hop.set(0);
    hop.set(withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }));
    setRolling(true);
    const id = setTimeout(() => setRolling(false), 450);
    return () => clearTimeout(id);
  }, [athlete, hop, reduceMotion]);

  const skierStyle = useAnimatedStyle(() => {
    const b = breath.value * Math.PI * 2;
    const h = hop.value;
    // hop: down a little, up 10, back down (squash and stretch as in the prototype)
    const up = h < 0.2 ? -h * 5 : h < 0.5 ? -1 + ((h - 0.2) / 0.3) * 11 : h < 0.8 ? 10 - ((h - 0.5) / 0.3) * 10 : 0;
    const sx = h < 0.2 ? 1 + h * 0.3 : h < 0.5 ? 0.96 : h < 0.8 ? 1.05 : 1 + (1 - h) * 0.25;
    const sy = h < 0.2 ? 1 - h * 0.5 : h < 0.5 ? 1.05 : h < 0.8 ? 0.94 : 1 - (1 - h) * 0.3;
    return {
      transform: [
        { translateY: (-up * height) / SLOT.height - Math.abs(Math.sin(b * 2)) * 0.6 },
        { rotate: `${Math.sin(b) * 1.6}deg` },
        { scaleX: h > 0 && h < 1 ? sx : 1 },
        { scaleY: h > 0 && h < 1 ? sy : 1 },
      ],
    };
  });

  const [reel, setReel] = useState(() => (index * 3) % REEL.length);
  const turning = spinning || rolling;
  useEffect(() => {
    if (!turning) return;
    const id = setInterval(() => setReel((r) => (r + 1) % REEL.length), 90);
    return () => clearInterval(id);
  }, [turning]);

  const nation = turning ? REEL[reel] : (athlete?.nation ?? null);
  // Grey until an athlete is chosen (P9, 23/11), then the nation's colours.
  const empty = !turning && !athlete;
  const xml = useMemo(() => slotSkier({ gender, nation, captain: !turning && captain, empty }), [gender, nation, captain, turning, empty]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        athlete ? `${athlete.first_name} ${athlete.last_name}${captain ? `, ${strings.team.captain}` : ''}. ${editable ? t.tapToRemove : ''}` : t.empty
      }
      disabled={!athlete || !editable}
      onPress={() => athlete && onRemove(athlete.id)}
      style={[styles.slot, { width, height }]}>
      <Illustration xml={BACKGROUND} style={StyleSheet.absoluteFill} />
      <Animated.View
        style={[StyleSheet.absoluteFill, { transformOrigin: `${(SLOT.feetX / SLOT.width) * 100}% ${(SLOT.feetY / SLOT.height) * 100}%` }, skierStyle]}>
        <Illustration xml={xml} style={StyleSheet.absoluteFill} />
      </Animated.View>
      {/* No initials on the slot (Luca, 16/11): the suit in the nation's colours is enough. */}
    </Pressable>
  );
}

/** Credits spent, smoothly moving to the new value (so the snowcat drives, not jumps). */
function useTween(target: number, ms: number, enabled: boolean) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (!enabled) {
      from.current = target;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no animation: jump to the value
      setValue(target);
      return;
    }
    const start = from.current;
    const began = Date.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (Date.now() - began) / ms);
      const v = start + (target - start) * (1 - (1 - k) ** 3);
      setValue(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, enabled]);
  return value;
}

/** Budget as a slope groomed by the snowcat, without numbers (A4); red and shaking when over the budget. */
export function BudgetSlope({ lineup, compact }: { lineup: ListedAthlete[]; /** Bar only, low (inside the bottom bar). */ compact?: boolean }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const { budget } = useTeam();
  const { spent, remaining } = summarizeLineup(lineup, budget);
  const over = remaining < 0;
  const v = useTween((spent / budget) * 100, 500, !reduceMotion);
  const xml = useMemo(() => budgetBar(v), [v]);

  const shake = useSharedValue(0);
  useEffect(() => {
    if (!over || reduceMotion) return;
    shake.set(withRepeat(withSequence(...[-3, 3, -2, 2, 0].map((x) => withTiming(x, { duration: 70 }))), 3));
  }, [over, spent, shake, reduceMotion]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  return (
    <Animated.View
      style={[styles.budget, compact && styles.budgetColumn, shakeStyle]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t.budgetLabel(spent, remaining)}
      accessibilityValue={{ min: 0, max: budget, now: Math.min(spent, budget) }}>
      {!compact && (
        <ThemedText type="caption" style={[styles.groupLabel, { color: over ? theme.danger : theme.textSecondary }]}>
          {over ? t.overBudget : t.budget.toUpperCase()}
        </ThemedText>
      )}
      <Illustration xml={xml} style={[styles.budgetBar, compact && styles.budgetCompact]} />
      {/* The number too (UX 18/11): how many credits are left is what matters while picking. */}
      {compact && (
        <ThemedText type="caption" style={[styles.left, { color: over ? theme.danger : theme.textSecondary }]}>
          {over ? t.over(-remaining) : t.left(remaining)}
        </ThemedText>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slots: {
    gap: Spacing.two,
    alignItems: 'center',
  },
  group: {
    gap: Spacing.one,
  },
  groupLabel: {
    fontWeight: 700,
    letterSpacing: 0.6,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  slot: {
    borderRadius: Radius.small + 4,
    overflow: 'hidden',
  },
  budget: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  budgetBar: {
    flex: 1,
    height: 34,
    maxWidth: (34 * BUDGET_BAR.width) / BUDGET_BAR.height,
  },
  // Column in the bottom bar: the slope takes the whole width of the middle of the bar. With
  // flex: 1 in a column it had no width nor height on Android and iPhone, so the snowcat
  // vanished and only "Restano N fiocchi" showed (Luca, 16/12).
  budgetColumn: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 0,
  },
  left: {
    fontWeight: 700,
    textAlign: 'center',
  },
  // Bigger in the bottom bar (Luca, 22/11): the snowcat reads at a glance.
  budgetCompact: {
    flex: 0,
    width: '100%',
    alignSelf: 'center',
    height: 48,
    maxWidth: (48 * BUDGET_BAR.width) / BUDGET_BAR.height,
  },
});
