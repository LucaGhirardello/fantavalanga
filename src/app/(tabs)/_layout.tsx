import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { Pressable, StyleSheet, type ColorValue } from 'react-native';

import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface TabIconProps {
  name: React.ComponentProps<typeof Ionicons>['name'];
  color: ColorValue;
  size: number;
}

// The tab bar passes a generic ColorValue; the icon font only takes strings.
function TabIcon({ name, color, size }: TabIconProps) {
  return <Ionicons name={name} color={typeof color === 'string' ? color : undefined} size={size} />;
}

function HeaderButton({ icon, label, onPress }: { icon: TabIconProps['name']; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={styles.headerButton}>
      <Ionicons name={icon} size={24} color={theme.text} />
    </Pressable>
  );
}

// Five tabs (structure modelled on FantaSanremo's app, decided by Luca on 05/11/2026):
// team, leagues, Super Lega, races, rules. Header: standings on the left, menu on the right.
export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.accent,
        headerTitle: strings.appName,
        headerTitleAlign: 'center',
        headerLeft: () => (
          <HeaderButton icon="trophy-outline" label={strings.header.standings} onPress={() => router.push('/standings')} />
        ),
        headerRight: () => <HeaderButton icon="menu" label={strings.header.menu} onPress={() => router.push('/menu')} />,
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: strings.team.title, tabBarLabel: strings.tabs.team, tabBarIcon: (p) => <TabIcon name="shield" {...p} /> }}
      />
      <Tabs.Screen
        name="leagues"
        options={{ title: strings.leagues.title, tabBarLabel: strings.tabs.leagues, tabBarIcon: (p) => <TabIcon name="people" {...p} /> }}
      />
      <Tabs.Screen
        name="super-league"
        options={{
          title: strings.superLeague.title,
          tabBarLabel: strings.tabs.superLeague,
          tabBarIcon: (p) => <TabIcon name="ribbon" {...p} />,
        }}
      />
      <Tabs.Screen
        name="races"
        options={{ title: strings.calendar.title, tabBarLabel: strings.tabs.races, tabBarIcon: (p) => <TabIcon name="flag" {...p} /> }}
      />
      <Tabs.Screen
        name="rules"
        options={{ title: strings.rules.title, tabBarLabel: strings.tabs.rules, tabBarIcon: (p) => <TabIcon name="book" {...p} /> }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerButton: {
    paddingHorizontal: Spacing.three,
  },
});
