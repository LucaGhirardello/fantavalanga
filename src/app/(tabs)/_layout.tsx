import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/tabs';
import type { ColorValue } from 'react-native';

import { strings } from '@/constants/strings';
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

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: theme.accent }}>
      <Tabs.Screen
        name="index"
        options={{
          title: strings.athletes.title,
          tabBarLabel: strings.tabs.athletes,
          tabBarIcon: (props) => <TabIcon name="list" {...props} />,
        }}
      />
      <Tabs.Screen
        name="team"
        options={{
          title: strings.team.title,
          tabBarLabel: strings.tabs.team,
          tabBarIcon: (props) => <TabIcon name="people" {...props} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: strings.account.title,
          tabBarLabel: strings.tabs.account,
          tabBarIcon: (props) => <TabIcon name="person-circle" {...props} />,
        }}
      />
    </Tabs>
  );
}
