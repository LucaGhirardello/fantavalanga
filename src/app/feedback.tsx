import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { LEGAL, strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { currentLang } from '@/i18n/locale';
import { useAuth } from '@/lib/auth';
import { errorHaptic, successHaptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';

const t = strings.feedback;
const MAX = 2000;

/**
 * Profilo → Lasciaci un feedback (Luca, 17/12/2026): a free message to the team, saved in
 * Supabase (send_feedback) and read in the admin panel. Without an account: the email address.
 */
export default function FeedbackScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mail = () => void Linking.openURL(`mailto:${LEGAL.contact}`);

  if (!session) {
    return (
      <Screen>
        <ThemedText>{t.loginNeeded}</ThemedText>
        <Button label={LEGAL.contact} variant="secondary" onPress={mail} />
        <Button label={strings.login.button} onPress={() => router.push('/login')} />
      </Screen>
    );
  }

  const valid = message.trim().length >= 3;

  async function send() {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc('send_feedback', {
      p_message: message.trim().slice(0, MAX),
      p_language: currentLang(),
      p_platform: Platform.OS,
    });
    setBusy(false);
    if (e) {
      errorHaptic();
      setError(e.message.includes('too many') ? t.tooMany : t.error);
      return;
    }
    successHaptic();
    setSent(true);
    setMessage('');
  }

  if (sent) {
    return (
      <Screen>
        <ThemedText type="subtitle">{t.sent}</ThemedText>
        <Button label={t.another} variant="secondary" onPress={() => setSent(false)} />
      </Screen>
    );
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <ThemedText>{t.intro}</ThemedText>
      <TextField
        label={t.label}
        placeholder={t.placeholder}
        value={message}
        onChangeText={(v) => {
          setMessage(v);
          setError(null);
        }}
        multiline
        maxLength={MAX}
        textAlignVertical="top"
        style={styles.input}
      />
      <Button label={t.send} onPress={send} loading={busy} disabled={!valid} />
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
      <View style={styles.mail}>
        <ThemedText type="small" themeColor="textSecondary" onPress={mail}>
          {t.email(LEGAL.contact)}
        </ThemedText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 160,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  mail: {
    marginTop: Spacing.two,
  },
});
