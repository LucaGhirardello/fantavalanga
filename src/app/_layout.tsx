import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { strings } from '@/constants/strings';
import { TeamProvider } from '@/features/team/team-context';
import { TourProvider } from '@/features/tour/tour-context';
import { AuthProvider } from '@/lib/auth';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <AuthProvider>
      <TeamProvider>
        <TourProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <Stack screenOptions={{ title: strings.appName }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: strings.appName }} />
            <Stack.Screen name="login" options={{ title: strings.login.title, presentation: 'modal' }} />
            <Stack.Screen name="pick" options={{ title: strings.team.pick.title, presentation: 'modal' }} />
            <Stack.Screen name="admin" options={{ headerShown: false, title: strings.admin.title }} />
            <Stack.Screen name="league" options={{ title: strings.leagues.league }} />
            <Stack.Screen name="menu" options={{ title: strings.header.menu, presentation: 'modal' }} />
            <Stack.Screen name="intro" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
            <Stack.Screen name="account" options={{ title: strings.account.title }} />
            <Stack.Screen name="points" options={{ title: strings.points.title }} />
            <Stack.Screen name="standings" options={{ title: strings.standings.title }} />
            <Stack.Screen name="athletes" options={{ title: strings.athleteStandings.title }} />
            <Stack.Screen name="prices" options={{ title: strings.prices.title }} />
            <Stack.Screen name="race" options={{ title: strings.race.title }} />
            <Stack.Screen name="join" options={{ title: strings.leagues.league }} />
          </Stack>
        </ThemeProvider>
        </TourProvider>
      </TeamProvider>
    </AuthProvider>
  );
}
