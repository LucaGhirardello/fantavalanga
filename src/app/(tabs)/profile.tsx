import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CalendarCard } from '@/calendar/calendar-card';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { PressableScale } from '@/components/pressable-scale';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Wordmark } from '@/components/wordmark';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useIsAdmin } from '@/features/admin/use-is-admin';
import { PushSettings } from '@/features/push/push-settings';
import { useTeam } from '@/features/team/team-context';
import { useTour } from '@/features/tour/tour-context';
import { useTheme } from '@/hooks/use-theme';
import { useAppearance, type AppearanceChoice } from '@/lib/appearance';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const t = strings.menu;
type Icon = React.ComponentProps<typeof Ionicons>['name'];
const CHOICES: AppearanceChoice[] = ['system', 'light', 'dark'];

/** Profile tab: who you are, the screens that are not tabs, light/dark and sign out. */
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

      <Group title={t.gameSection}>
        {session && <Item icon="stats-chart-outline" label={t.points} onPress={() => go('/points')} />}
        {state?.team && <Item icon="camera-outline" label={strings.teamPhoto.title} onPress={() => go('/team-photo')} />}
        <Item icon="pricetags-outline" label={t.prices} onPress={() => go('/prices')} />
        <Item icon="book-outline" label={t.rules} onPress={() => go('/rules')} />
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

      <Group title={t.appearance}>
        <AppearancePicker />
      </Group>
      <ThemedText type="footnote" themeColor="textSecondary" style={styles.hint}>
        {t.appearanceHint}
      </ThemedText>

      <Group title={t.appSection}>
        <Item icon="shield-checkmark-outline" label={t.privacy} onPress={() => go('/privacy')} last={!session} />
        {session && (
          <Item
            icon="log-out-outline"
            label={t.logout}
            danger
            last
            onPress={() => {
              void supabase.auth.signOut();
            }}
          />
        )}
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

/** Automatic / Light / Dark, as a segmented control. */
function AppearancePicker() {
  const theme = useTheme();
  const { choice, setChoice } = useAppearance();
  return (
    <View accessibilityRole="radiogroup" style={[styles.segments, { backgroundColor: theme.backgroundSelected }]}>
      {CHOICES.map((c) => {
        const selected = c === choice;
        return (
          <PressableScale
            key={c}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => setChoice(c)}
            style={[styles.segment, selected && { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type={selected ? 'smallBold' : 'small'}>{t.appearanceChoices[c]}</ThemedText>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** A grouped list: footnote title over a white rounded card (iOS settings style). */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.group}>
      <ThemedText type="footnote" themeColor="textSecondary" style={styles.groupTitle}>
        {title.toUpperCase()}
      </ThemedText>
      <View style={[styles.groupBox, { backgroundColor: theme.backgroundElement }]}>{children}</View>
    </View>
  );
}

function Item({ icon, label, onPress, danger, last }: { icon: Icon; label: string; onPress: () => void; danger?: boolean; last?: boolean }) {
  const theme = useTheme();
  const color = danger ? theme.danger : theme.text;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} pressedScale={0.99} style={styles.item}>
      <Ionicons name={icon} size={22} color={danger ? theme.danger : theme.accent} />
      <View style={[styles.itemBody, !last && { borderBottomColor: theme.backgroundSelected, borderBottomWidth: StyleSheet.hairlineWidth }]}>
        <ThemedText style={[styles.flex, { color }]}>{label}</ThemedText>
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
  group: {
    gap: Spacing.one + Spacing.half,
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
