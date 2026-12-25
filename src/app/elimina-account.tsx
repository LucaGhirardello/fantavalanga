import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { APPLE_MANUAL_URL, disconnectApple, usesApple } from '@/features/account/apple-disconnect';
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
 * Signed in with Apple (Apple TN3194): on iPhone the app first disconnects FantaValanga
 * from the person's Apple ID; where it can't, the account is deleted all the same and
 * the last screen says how to remove it in the Apple ID settings.
 */
export default function DeleteAccountScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const { state } = useTeam();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appleCancelled, setAppleCancelled] = useState(false);
  const [appleManual, setAppleManual] = useState(false);
  const apple = usesApple(session?.user);

  async function run(withoutApple = false) {
    setBusy(true);
    setError(null);
    setAppleCancelled(false);
    try {
      const disconnect = apple && !withoutApple ? await disconnectApple() : 'manual';
      if (disconnect === 'cancelled') {
        // Closed Apple's sheet: nothing deleted, they choose again.
        setAppleCancelled(true);
        setBusy(false);
        return;
      }
      await deleteMyAccount(state?.team ? [state.team.id] : []);
      if (apple && disconnect === 'manual') setAppleManual(true);
      else router.replace('/login');
    } catch {
      errorHaptic();
      setError(t.error);
      setBusy(false);
    }
  }

  // Deleted, but still linked to the Apple ID: how to finish in Apple's settings.
  if (appleManual) {
    return (
      <Screen>
        <Card style={styles.done}>
          <ThemedText type="smallBold">{t.appleDoneTitle}</ThemedText>
          <ThemedText type="small">{t.appleDoneText}</ThemedText>
          <Button label={t.appleHelp} variant="secondary" onPress={() => void Linking.openURL(APPLE_MANUAL_URL)} />
          <Button label={t.appleDoneButton} onPress={() => router.replace('/login')} />
        </Card>
      </Screen>
    );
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
        {strings.legal.backups}
      </ThemedText>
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
              {apple && Platform.OS === 'ios' && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t.appleConfirm}
                </ThemedText>
              )}
              {appleCancelled && <ThemedText type="small">{t.appleCancelled}</ThemedText>}
              <Button label={t.confirmButton} onPress={() => void run()} loading={busy} />
              {appleCancelled && <Button label={t.appleSkip} variant="secondary" onPress={() => void run(true)} disabled={busy} />}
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
  done: {
    gap: Spacing.two,
  },
});
