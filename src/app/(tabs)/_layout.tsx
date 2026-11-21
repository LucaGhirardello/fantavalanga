import { Redirect, router, usePathname } from "expo-router";
import { Tabs } from "expo-router/tabs";
import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChromeContext } from "@/components/chrome";
import { TabBar, type TabMeta } from "@/components/tab-bar";
import { strings } from "@/constants/strings";
import { Spacing, TabBarSpace } from "@/constants/theme";
import { useTour } from "@/features/tour/tour-context";
import { TourOverlay } from "@/features/tour/tour-overlay";
import { Glass } from "@/grafica/glass";
import { useScene } from "@/grafica/scene-context";
import { useAuth } from "@/lib/auth";
import { autoEnablePush } from "@/features/push/push";
import { useTeam } from "@/features/team/team-context";

// Five tabs (SPEC 5b, S3, chosen by Luca on 07/11/2026; leagues and races swapped
// on 12/11): team (with points), leagues (with Super Lega), standings, races, profile.
const META: Record<string, TabMeta> = {
  index: { icon: "shield-outline", iconActive: "shield", tour: "team" },
  races: { icon: "flag-outline", iconActive: "flag", tour: "races" },
  standings: {
    icon: "podium-outline",
    iconActive: "podium",
    tour: "standings",
  },
  leagues: { icon: "people-outline", iconActive: "people", tour: "leagues" },
  profile: {
    icon: "person-circle-outline",
    iconActive: "person-circle",
    tour: "profile",
  },
};
const TAB_PATHS = ["/", "/races", "/standings", "/leagues", "/profile"];

export default function TabsLayout() {
  const { introSeen } = useTour();
  const insets = useSafeAreaInsets();
  const compact = useSharedValue(0);
  const chrome = useMemo(
    () => ({
      compact,
      bottomSpace: TabBarSpace + Math.max(insets.bottom, Spacing.three),
    }),
    [compact, insets.bottom],
  );

  const pathname = usePathname();
  const onTab = TAB_PATHS.includes(pathname);

  const { session, loading } = useAuth();

  // First visit on this device: the intro slides, then the guided tour
  // (only on a tab, not over another screen such as /prova, and after signing in).
  useEffect(() => {
    if (session && introSeen === false && onTab) router.push("/intro");
  }, [session, introSeen, onTab]);

  // Notifications on by default once the team exists (Luca, 21/11): the first tap asks
  // the browser's permission (or subscribes silently if it was already allowed).
  const { state: teamState } = useTeam();
  const hasTeam = !!teamState?.team?.first_round_number;
  useEffect(() => {
    if (!session || !hasTeam) return;
    let cleanup = () => {};
    let active = true;
    void autoEnablePush().then((c) => {
      if (active) cleanup = c;
      else c();
    });
    return () => {
      active = false;
      cleanup();
    };
  }, [session, hasTeam]);

  // Sign in first, as in FantaSanremo's app (decided by Luca, 06/11/2026).
  // Standings stay readable without an account.
  if (!loading && !session && pathname !== "/standings")
    return <Redirect href="/login" />;

  return (
    <ChromeContext.Provider value={chrome}>
      <SceneTabs>
          <Tabs
            tabBar={(props) => (
              <TabBar {...props} meta={META} compact={compact} />
            )}
            screenOptions={{ headerShown: false }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: strings.team.title,
                tabBarLabel: strings.tabs.team,
              }}
            />
            <Tabs.Screen
              name="leagues"
              options={{
                title: strings.leagues.title,
                tabBarLabel: strings.tabs.leagues,
              }}
            />
            <Tabs.Screen
              name="standings"
              options={{
                title: strings.standings.title,
                tabBarLabel: strings.tabs.standings,
              }}
            />
            <Tabs.Screen
              name="races"
              options={{
                title: strings.calendar.title,
                tabBarLabel: strings.tabs.races,
              }}
            />
            <Tabs.Screen
              name="profile"
              options={{
                title: strings.tabs.profile,
                tabBarLabel: strings.tabs.profile,
              }}
            />
          </Tabs>
          <TourOverlay />
      </SceneTabs>
    </ChromeContext.Provider>
  );
}

/**
 * Every tab over the scene of this week (SPEC 5b, H2; extended to all tabs by
 * Luca on 16/11): white text and frosted glass cards tinted with the scene.
 * Each screen draws the scene itself (Screen, Message), so the tabs stay opaque
 * and the ones not shown do not show through.
 */
function SceneTabs({ children }: { children: React.ReactNode }) {
  const scene = useScene();
  return (
    <View style={styles.fill}>
      <Glass tint={scene.info.glass}>{children}</Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
