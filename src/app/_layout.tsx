import { DarkTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { strings } from '@/constants/strings';
import { Colors } from '@/constants/theme';
import { TeamProvider } from '@/features/team/team-context';
import { TourProvider } from '@/features/tour/tour-context';
import { AuthProvider } from '@/lib/auth';

// Navigation colors (headers, tab bar, screen background) from the app palette.
const c = Colors.dark;
const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: c.accent,
    background: c.background,
    card: c.bar,
    text: c.text,
    border: c.backgroundSelected,
    notification: c.danger,
  },
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <TeamProvider>
        <TourProvider>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style="light" />
          <Stack screenOptions={{ title: strings.appName }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: strings.appName }} />
            <Stack.Screen name="login" options={{ title: strings.login.title, headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="pick" options={{ title: strings.team.pick.title, presentation: 'modal' }} />
            <Stack.Screen name="admin" options={{ headerShown: false, title: strings.admin.title }} />
            <Stack.Screen name="league" options={{ title: strings.leagues.league }} />
            <Stack.Screen name="menu" options={{ title: strings.header.menu, presentation: 'modal' }} />
            <Stack.Screen name="prova" options={{ title: strings.tryout.title }} />
            <Stack.Screen name="privacy" options={{ title: strings.legal.privacyTitle }} />
            <Stack.Screen name="eliminazione-dati" options={{ title: strings.legal.deletionTitle }} />
            <Stack.Screen name="intro" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
            <Stack.Screen name="account" options={{ title: strings.account.title }} />
            <Stack.Screen name="points" options={{ title: strings.points.title }} />
            <Stack.Screen name="standings" options={{ title: strings.standings.title }} />
            <Stack.Screen name="athletes" options={{ title: strings.athleteStandings.title }} />
            <Stack.Screen name="prices" options={{ title: strings.prices.title }} />
            <Stack.Screen name="race" options={{ title: strings.race.title }} />
            <Stack.Screen name="athlete" options={{ title: strings.athleteCard.title }} />
            <Stack.Screen name="join" options={{ title: strings.leagues.league }} />
          </Stack>
        </ThemeProvider>
        </TourProvider>
      </TeamProvider>
    </AuthProvider>
  );
}
