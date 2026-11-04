import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useIsAdmin } from '@/features/admin/use-is-admin';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function AccountScreen() {
  const { session } = useAuth();
  const admin = useIsAdmin();
  return (
    <ThemedView style={styles.container}>
      <View style={styles.content}>
        <Button label={strings.rules.title} variant="secondary" onPress={() => router.push('/rules')} />
        <Button label={strings.calendar.title} variant="secondary" onPress={() => router.push('/calendar')} />
        {session ? (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              {strings.account.signedInAs}
            </ThemedText>
            <ThemedText type="smallBold">{session.user.email}</ThemedText>
            {admin && <Button label={strings.account.admin} onPress={() => router.push('/admin')} />}
            <Button label={strings.account.signOut} variant="secondary" onPress={() => supabase.auth.signOut()} />
          </>
        ) : (
          <>
            <ThemedText>{strings.account.loginNeeded}</ThemedText>
            <Button label={strings.login.button} onPress={() => router.push('/login')} />
          </>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: 420,
    gap: Spacing.three,
  },
});
