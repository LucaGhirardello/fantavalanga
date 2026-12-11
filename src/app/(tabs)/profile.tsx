import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CalendarCard } from '@/calendar/calendar-card';
import { usePanelStyle } from '@/components/panel';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Wordmark } from '@/components/wordmark';
import { strings } from '@/constants/strings';
import { BrandFonts, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useIsAdmin } from '@/features/admin/use-is-admin';
import { PushSettings } from '@/features/push/push-settings';
import { canAddToHome } from '@/features/home-screen/add-to-home';
import { useTeam } from '@/features/team/team-context';
import { useTour } from '@/features/tour/tour-context';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const t = strings.menu;
type Icon = React.ComponentProps<typeof Ionicons>['name'];

/** Profile tab: who you are, the screens that are not tabs, and sign out. */
export default function ProfileScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const { state } = useTeam();
  const admin = useIsAdmin();
  const { resetIntro, start } = useTour();
  const name = state?.team?.name ?? null;
  const go = (href: Href) => router.push(href);

  return (
    <Screen title={strings.tabs.profile}>
      <Card>
        <ThemedText type="subtitle" numberOfLines={2}>
          {name ? t.hello(name) : t.guest}
        </ThemedText>
        {session ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {session.user.email}
          </ThemedText>
        ) : (
          <View style={styles.login}>
            <ThemedText type="small" themeColor="textSecondary">
              {strings.account.loginNeeded}
            </ThemedText>
            <Button label={strings.login.button} onPress={() => router.push('/login')} />
          </View>
        )}
      </Card>

      {/* P3 (prova del 23/11): Profilo → Il mio account → Elimina account; at the top since 23/11 (Luca). */}
      {session && (
        <Group title={t.accountSection}>
          {state?.team && <Item icon="create-outline" label={strings.teamName.title} onPress={() => go('/team-name')} />}
          <Item icon="trash-outline" label={t.deleteAccount} onPress={() => go('/elimina-account')} />
          <Item
            icon="log-out-outline"
            label={t.logout}
            danger
            last
            onPress={() => {
              void supabase.auth.signOut();
            }}
          />
        </Group>
      )}

      <Group title={t.gameSection}>
        {session && <Item icon="stats-chart-outline" label={t.points} onPress={() => go('/points')} />}
        {state?.team && <Item icon="camera-outline" label={strings.teamPhoto.title} onPress={() => go('/team-photo')} />}
        <Item icon="pricetags-outline" label={t.prices} onPress={() => go('/prices')} />
        <Item icon="book-outline" label={t.rules} onPress={() => go('/rules')} />
        {/* Only on the website in a browser tab (Luca, 24/11): never in the apps. */}
        {canAddToHome() && <Item icon="add-circle-outline" label={strings.addToHome.title} onPress={() => go('/add-to-home')} />}
        <Item icon="compass-outline" label={t.tour} onPress={() => setTimeout(start, 50)} />
        <Item
          icon="help-circle-outline"
          label={t.tutorial}
          last={!admin}
          onPress={() => {
            resetIntro();
            router.navigate('/');
          }}
        />
        {admin && <Item icon="construct-outline" label={t.admin} onPress={() => go('/admin')} />}
        {admin && <Item icon="refresh-outline" label={strings.tryout.title} onPress={() => go('/prova')} last />}
      </Group>

      {session && (
        <Group title={strings.notifications.title}>
          <PushSettings />
        </Group>
      )}
      {/* The races in the phone's calendar (was in the Races tab, UX 18/11). */}
      <CalendarCard />

      {/* No light/dark picker any more (Luca, 21/11): every page sits on the venue's scene. */}

      <Group title={t.appSection}>
        <Item icon="shield-checkmark-outline" label={t.privacy} onPress={() => go('/privacy')} last />
      </Group>

      <View style={styles.wordmark}>
        <Wordmark size={15} />
        <ThemedText type="caption" style={{ color: theme.textSecondary }}>
          {strings.tagline}
        </ThemedText>
      </View>
    </Screen>
  );
}

/** A grouped list: footnote title over a white rounded card (iOS settings style). */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const panel = usePanelStyle();
  return (
    <View style={styles.group}>
      <ThemedText type="footnote" themeColor="textSecondary" style={styles.groupTitle}>
        {title.toUpperCase()}
      </ThemedText>
      <View style={[styles.groupBox, ...panel]}>{children}</View>
    </View>
  );
}

function Item({ icon, label, onPress, danger, last }: { icon: Icon; label: string; onPress: () => void; danger?: boolean; last?: boolean }) {
  const theme = useTheme();
  const color = danger ? theme.danger : theme.text;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} pressedScale={0.99} style={styles.item}>
      <Ionicons name={icon} size={22} color={danger ? theme.danger : theme.ice} />
      <View style={[styles.itemBody, !last && { borderBottomColor: theme.backgroundSelected, borderBottomWidth: StyleSheet.hairlineWidth }]}>
        <ThemedText style={[styles.flex, styles.itemLabel, { color }]}>{label}</ThemedText>
        {!danger && <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  login: {
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  // Same space above and below the section titles (Luca, 23/11): 12 and 12 (the content gap is 16).
  group: {
    gap: Spacing.three - Spacing.one,
    marginTop: -Spacing.one,
  },
  groupTitle: {
    paddingHorizontal: Spacing.three,
  },
  groupBox: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingLeft: Spacing.three,
    minHeight: MinTouch + 4,
  },
  itemBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    paddingRight: Spacing.three,
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  // Menu labels in the brand's font (11/12).
  itemLabel: {
    fontFamily: BrandFonts.medium,
  },
  segments: {
    flexDirection: 'row',
    margin: Spacing.two,
    padding: Spacing.half,
    borderRadius: Radius.small,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.small - 2,
  },
  hint: {
    paddingHorizontal: Spacing.three,
    marginTop: -Spacing.two,
  },
  wordmark: {
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.three,
  },
});
