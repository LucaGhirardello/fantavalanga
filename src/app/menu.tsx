import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useIsAdmin } from '@/features/admin/use-is-admin';
import { useTeam } from '@/features/team/team-context';
import { useTour } from '@/features/tour/tour-context';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const t = strings.menu;
type Icon = React.ComponentProps<typeof Ionicons>['name'];

/** The ☰ menu: profile and the screens that are not tabs. */
export default function MenuScreen() {
  const { session } = useAuth();
  const { state } = useTeam();
  const admin = useIsAdmin();
  const { resetIntro } = useTour();
  const name = state?.team?.name ?? null;

  // Replace the menu with the chosen screen, so "back" returns to the tabs.
  const go = (href: Href) => router.replace(href);

  return (
    <Screen>
      <Card onPress={() => go(session ? '/account' : '/login')}>
        <ThemedText type="subtitle" numberOfLines={2}>
          {name ? t.hello(name) : t.guest}
        </ThemedText>
        {session && !name && (
          <ThemedText type="small" numberOfLines={1}>
            {session.user.email}
          </ThemedText>
        )}
        <ThemedText type="small" themeColor="textSecondary">
          {session ? t.profile : t.login}
        </ThemedText>
      </Card>
      <View>
        <Item icon="podium-outline" label={t.standings} onPress={() => go('/standings')} />
        {session && <Item icon="stats-chart-outline" label={t.points} onPress={() => go('/points')} />}
        <Item icon="trending-up-outline" label={t.athletes} onPress={() => go('/athletes')} />
        <Item icon="pricetags-outline" label={t.prices} onPress={() => go('/prices')} />
        <Item icon="flag-outline" label={t.races} onPress={() => go('/races')} />
        <Item icon="book-outline" label={t.rules} onPress={() => go('/rules')} />
        <Item
          icon="help-circle-outline"
          label={t.tutorial}
          onPress={() => {
            resetIntro();
            router.back();
          }}
        />
        {admin && <Item icon="construct-outline" label={t.admin} onPress={() => go('/admin')} />}
        {admin && <Item icon="refresh-outline" label={strings.tryout.title} onPress={() => go('/prova')} />}
        {session && (
          <Item
            icon="log-out-outline"
            label={t.logout}
            danger
            onPress={() => {
              void supabase.auth.signOut();
              router.back();
            }}
          />
        )}
      </View>
    </Screen>
  );
}

function Item({ icon, label, onPress, danger }: { icon: Icon; label: string; onPress: () => void; danger?: boolean }) {
  const theme = useTheme();
  const color = danger ? theme.danger : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.item, { borderBottomColor: theme.backgroundSelected }, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={danger ? theme.danger : theme.accent} />
      <ThemedText style={{ color }}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.6,
  },
});
