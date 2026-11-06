import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View, type ColorValue } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTour, useTourTarget, type TourStep } from '@/features/tour/tour-context';
import { TourOverlay } from '@/features/tour/tour-overlay';
import { useTheme } from '@/hooks/use-theme';

interface TabIconProps {
  name: React.ComponentProps<typeof Ionicons>['name'];
  color: ColorValue;
  size: number;
  /** Section the guided tour lights up on this icon. */
  tour: TourStep;
}

// The tab bar passes a generic ColorValue; the icon font only takes strings.
function TabIcon({ name, color, size, tour }: TabIconProps) {
  const { ref, onLayout } = useTourTarget(tour);
  return (
    <View ref={ref} onLayout={onLayout}>
      <Ionicons name={name} color={typeof color === 'string' ? color : undefined} size={size} />
    </View>
  );
}

function HeaderButton({ icon, label, onPress, tour }: { icon: TabIconProps['name']; label: string; onPress: () => void; tour: TourStep }) {
  const theme = useTheme();
  const { ref, onLayout } = useTourTarget(tour);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={styles.headerButton}>
      <View ref={ref} onLayout={onLayout}>
        <Ionicons name={icon} size={24} color={theme.text} />
      </View>
    </Pressable>
  );
}

/** Our wordmark in the header: "Fanta" light, "VALANGA" bold, with a snowflake. */
function Wordmark() {
  const theme = useTheme();
  const [first, rest] = [strings.appName.slice(0, 5), strings.appName.slice(5)];
  return (
    <View style={styles.wordmark} accessibilityRole="header" accessibilityLabel={strings.appName}>
      <Ionicons name="snow" size={18} color={theme.accent} />
      <ThemedText style={styles.wordLight}>{first}</ThemedText>
      <ThemedText style={[styles.wordBold, { color: theme.highlight }]}>{rest.toUpperCase()}</ThemedText>
    </View>
  );
}

// Five tabs (structure modelled on FantaSanremo's app, decided by Luca on 05/11/2026):
// team, leagues, Super Lega, races, rules. Header: standings on the left, menu on the right.
export default function TabsLayout() {
  const theme = useTheme();
  const { introSeen } = useTour();

  const pathname = usePathname();
  const onTab = ['/', '/leagues', '/super-league', '/races', '/rules'].includes(pathname);

  // First visit on this device: the intro slides, then the guided tour
  // (only on a tab, not over another screen such as /prova).
  useEffect(() => {
    if (introSeen === false && onTab) router.push('/intro');
  }, [introSeen, onTab]);

  return (
    <View style={styles.fill}>
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.accent,
        headerTitle: () => <Wordmark />,
        headerTitleAlign: 'center',
        headerLeft: () => (
          <HeaderButton icon="trophy-outline" label={strings.header.standings} tour="standings" onPress={() => router.push('/standings')} />
        ),
        headerRight: () => (
          <HeaderButton icon="menu" label={strings.header.menu} tour="menu" onPress={() => router.push('/menu')} />
        ),
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: strings.team.title, tabBarLabel: strings.tabs.team, tabBarIcon: (p) => <TabIcon name="shield" tour="team" {...p} /> }}
      />
      <Tabs.Screen
        name="leagues"
        options={{ title: strings.leagues.title, tabBarLabel: strings.tabs.leagues, tabBarIcon: (p) => <TabIcon name="people" tour="leagues" {...p} /> }}
      />
      <Tabs.Screen
        name="super-league"
        options={{
          title: strings.superLeague.title,
          tabBarLabel: strings.tabs.superLeague,
          tabBarIcon: (p) => <TabIcon name="ribbon" tour="superLeague" {...p} />,
        }}
      />
      <Tabs.Screen
        name="races"
        options={{ title: strings.calendar.title, tabBarLabel: strings.tabs.races, tabBarIcon: (p) => <TabIcon name="flag" tour="races" {...p} /> }}
      />
      <Tabs.Screen
        name="rules"
        options={{ title: strings.rules.title, tabBarLabel: strings.tabs.rules, tabBarIcon: (p) => <TabIcon name="book" tour="rules" {...p} /> }}
      />
    </Tabs>
    <TourOverlay />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  wordmark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  wordLight: {
    fontSize: 18,
    fontWeight: 300,
    letterSpacing: 0.5,
  },
  wordBold: {
    fontSize: 18,
    fontWeight: 800,
    letterSpacing: 1.5,
  },
  headerButton: {
    paddingHorizontal: Spacing.three,
  },
});
