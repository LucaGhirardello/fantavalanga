import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { deleteMyAccount } from '@/features/account/delete-account';
import { useTeam } from '@/features/team/team-context';
import { useTheme } from '@/hooks/use-theme';
import { errorHaptic } from '@/lib/haptics';
import { useAuth } from '@/lib/auth';

const t = strings.deleteAccount;

/**
 * "Elimina account" (L3): what goes and the button, two taps with a confirmation.
 * Public page too (fantavalanga.com/elimina-account, the web address Google asks for):
 * without an account it explains how to do it.
 */
export default function DeleteAccountScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const { state } = useTeam();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      await deleteMyAccount(state?.team ? [state.team.id] : []);
      router.replace('/login');
    } catch {
      errorHaptic();
      setError(t.error);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ThemedText>{t.intro}</ThemedText>
      <Card>
        {t.what.map((line) => (
          <ThemedText key={line} type="small">
            • {line}
          </ThemedText>
        ))}
      </Card>
      <ThemedText type="small" themeColor="textSecondary">
        {t.final}
      </ThemedText>
      {session ? (
        <View style={styles.actions}>
          {!confirm ? (
            <Button label={t.button} variant="secondary" onPress={() => setConfirm(true)} />
          ) : (
            <Card style={[styles.confirm, { borderColor: theme.danger }]}>
              <ThemedText type="smallBold">{t.confirmTitle}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t.confirmText(session.user.email ?? '')}
              </ThemedText>
              <Button label={t.confirmButton} onPress={run} loading={busy} />
              <Button label={t.cancel} variant="secondary" onPress={() => setConfirm(false)} disabled={busy} />
            </Card>
          )}
          {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
        </View>
      ) : (
        t.howTo.map((line) => (
          <ThemedText key={line} type="small">
            {line}
          </ThemedText>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: Spacing.two,
  },
  confirm: {
    gap: Spacing.two,
    borderWidth: 1.5,
  },
});
