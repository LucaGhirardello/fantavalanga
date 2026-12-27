import Ionicons from '@expo/vector-icons/Ionicons';
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type Theme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Launch } from '@/components/launch';
import { strings } from '@/constants/strings';
import { BrandFonts, Colors } from '@/constants/theme';
import { NotificationTaps } from '@/features/push/notification-taps';
import { SCENE_BASE } from '@/grafica/scene-backdrop';
import { TeamProvider } from '@/features/team/team-context';
import { TourProvider } from '@/features/tour/tour-context';
import { OnScene } from '@/grafica/on-scene';
import { SceneProvider } from '@/grafica/scene-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { AppearanceProvider } from '@/lib/appearance';
import { LanguageProvider, Relabel } from '@/i18n/language';
import { AuthProvider } from '@/lib/auth';
import { Sentry, sentryOn } from '@/lib/sentry';
import { webBlur } from '@/lib/web-style';

// Detail screens open as panels from the bottom (S4): the route is a
// transparent modal and the screen draws its own <Sheet>.
const sheet = { presentation: 'transparentModal', headerShown: false, animation: 'none', contentStyle: { backgroundColor: 'transparent' } } as const;

// Pages opened from the tabs, over this week's scene with the glass palette, the whole
// page inside it (UX 18/11: one style in the whole app). Tabs, login and /prova bring their
// own; sheets draw a dark panel; the admin pages stay plain.
const ON_SCENE = new Set(['accedi-app', 'league', 'league-form', 'super-league', 'rules', 'privacy', 'eliminazione-dati', 'elimina-account', 'team-name', 'feedback', 'stop-mail', 'points', 'team-points', 'prices', 'join']);

function RootLayout() {
  // The wordmark's font (Fredoka SemiBold, bundled): the name shows in the system font
  // for the instant it takes to load.
  useFonts({ Fredoka_500Medium, Fredoka_600SemiBold });
  return (
    <GestureHandlerRootView style={styles.fill}>
      <LanguageProvider>
        <AppearanceProvider>
          <AuthProvider>
            <TeamProvider>
              <TourProvider>
                {/* A new language draws every screen again (17/12). */}
                <Relabel>
                  {/* This week's scene: behind the tabs, the login and /prova (H2). */}
                  <SceneProvider>
                    <Navigation />
                  </SceneProvider>
                </Relabel>
                <Launch />
              </TourProvider>
            </TeamProvider>
          </AuthProvider>
        </AppearanceProvider>
      </LanguageProvider>
    </GestureHandlerRootView>
  );
}

function Navigation() {
  const scheme = useColorScheme();
  // Navigation colors (headers, screen background) from the app palette.
  const navigationTheme = useMemo<Theme>(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    const c = Colors[scheme];
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: c.accent,
        // Night blue behind every screen, so no white shows between tabs (21/11/2026).
        background: SCENE_BASE,
        card: SCENE_BASE,
        text: c.text,
        border: c.barBorder,
        notification: c.danger,
      },
    };
  }, [scheme]);

  return (
    <ThemeProvider value={navigationTheme}>
      <NotificationTaps />
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenLayout={({ children, route }) => (ON_SCENE.has(route.name) ? <OnScene>{children}</OnScene> : children)}
        screenOptions={({ route, navigation }) => ({
          // A page opened straight from a link (an invite, a reload on the web) has nothing to go
          // back to: a back arrow to the right tab instead, so nobody is stuck (Luca, 24/11).
          ...(navigation.canGoBack() ? {} : { headerLeft: () => <HomeButton to={LEAGUE_PAGES.has(route.name) ? '/leagues' : '/'} /> }),
          title: strings.appName,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          // Pages opened from the tabs: no coloured band (Luca, 21/11), the title in white
          // straight over the scene; the page leaves room for it (Screen reads its height).
          headerTransparent: true,
          headerStyle: { backgroundColor: 'transparent' },
          // A light frosted glass, as iOS navigation bars, so the list does not run under the title.
          headerBackground: () => <View style={[StyleSheet.absoluteFill, webBlur, styles.headerGlass]} />,
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { color: '#FFFFFF', fontFamily: BrandFonts.semibold, fontWeight: 'normal' },
        })}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: strings.appName }} />
        <Stack.Screen name="login" options={{ title: strings.login.title, headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="scopri" options={{ title: strings.appName, headerShown: false }} />
        <Stack.Screen name="accedi-app" options={{ title: strings.login.appBridge.title, headerShown: false }} />
        <Stack.Screen name="admin" options={{ headerShown: false, title: strings.admin.title }} />
        <Stack.Screen name="league" options={{ title: strings.leagues.league }} />
        <Stack.Screen name="super-league" options={{ title: strings.superLeague.title }} />
        <Stack.Screen name="rules" options={{ title: strings.rules.title }} />
        <Stack.Screen name="prova" options={{ title: strings.tryout.title, headerShown: false }} />
        <Stack.Screen name="privacy" options={{ title: strings.legal.privacyTitle }} />
        <Stack.Screen name="eliminazione-dati" options={{ title: strings.legal.deletionTitle }} />
        <Stack.Screen name="elimina-account" options={{ title: strings.deleteAccount.title }} />
        <Stack.Screen name="team-name" options={{ title: strings.teamName.title }} />
        <Stack.Screen name="feedback" options={{ title: strings.feedback.title }} />
        <Stack.Screen name="stop-mail" options={{ title: strings.stopMail.title }} />
        <Stack.Screen name="intro" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="points" options={{ title: strings.points.title }} />
        <Stack.Screen name="team-points" options={{ title: strings.points.otherTitle }} />
        <Stack.Screen name="prices" options={{ title: strings.prices.title }} />
        <Stack.Screen name="race" options={{ title: strings.race.title, ...sheet }} />
        <Stack.Screen name="athlete" options={{ title: strings.athleteCard.title, ...sheet }} />
        <Stack.Screen name="compare" options={{ title: strings.compare.title, ...sheet }} />
        <Stack.Screen name="add-to-home" options={{ title: strings.addToHome.title, ...sheet }} />
        <Stack.Screen name="notifications" options={{ title: strings.notifications.askTitle, ...sheet }} />
        <Stack.Screen name="team-photo" options={{ title: strings.teamPhoto.title, ...sheet }} />
        <Stack.Screen name="league-photo" options={{ title: strings.leaguePhoto.title, ...sheet }} />
        <Stack.Screen name="team-card" options={{ title: strings.teamCard.title, ...sheet }} />
        <Stack.Screen name="story" options={{ title: strings.story.title, headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="presentation" options={{ title: strings.team.title, headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="join" options={{ title: strings.leagues.invite.title }} />
      </Stack>
    </ThemeProvider>
  );
}

const LEAGUE_PAGES = new Set(['league', 'league-form', 'super-league', 'join']);

function HomeButton({ to }: { to: '/' | '/leagues' }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={strings.common.back} hitSlop={12} onPress={() => router.replace(to)} style={styles.homeButton}>
      <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  homeButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  // Night blue glass, as the tab bar: the bars read as the brand over any scene (11/12).
  headerGlass: {
    backgroundColor: 'rgba(14, 34, 64, 0.55)',
  },
  fill: {
    flex: 1,
  },
});

// Errors reported to Sentry when its DSN is set (L4).
export default sentryOn ? Sentry.wrap(RootLayout) : RootLayout;
