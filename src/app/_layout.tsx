import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { strings } from '@/constants/strings';
import { TeamProvider } from '@/features/team/team-context';
import { AuthProvider } from '@/lib/auth';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <AuthProvider>
      <TeamProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <Stack screenOptions={{ title: strings.appName }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: strings.appName }} />
            <Stack.Screen name="login" options={{ title: strings.login.title, presentation: 'modal' }} />
            <Stack.Screen name="pick" options={{ title: strings.team.pick.title, presentation: 'modal' }} />
            <Stack.Screen name="admin" options={{ headerShown: false, title: strings.admin.title }} />
            <Stack.Screen name="league" options={{ title: strings.leagues.league }} />
            <Stack.Screen name="calendar" options={{ title: strings.calendar.title }} />
            <Stack.Screen name="rules" options={{ title: strings.rules.title }} />
            <Stack.Screen name="race" options={{ title: strings.race.title }} />
            <Stack.Screen name="join" options={{ title: strings.leagues.league }} />
          </Stack>
        </ThemeProvider>
      </TeamProvider>
    </AuthProvider>
  );
}
